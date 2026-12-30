import {createClient} from '@supabase/supabase-js'
import * as pdf from 'pdfjs-dist'
import * as mammoth from 'mammoth'
import {createWorker} from 'tesseract.js'
import {workbook} from './workbook.js'

const url=process.env.PUBLIC_SUPABASE_URL, key=process.env.PUBLIC_SUPABASE_KEY
const $=s=>document.querySelector(s)
const gate=$('#webGate'), message=$('#webMessage'), form=$('#webLogin')
const fail=e=>{throw Error(e?.message||String(e))}
let client,worker
pdf.GlobalWorkerOptions.workerSrc='/assets/pdf.worker.min.mjs'
async function ocr(image){
 if(!worker)worker=await createWorker('spa',1,{workerPath:'/assets/worker.min.js',corePath:'/assets/core',langPath:'/assets/lang'})
 return (await worker.recognize(image)).data.text
}
async function extract(file){
 const ext=file.name.split('.').pop().toLowerCase()
 let text='',flag=false,mode='Texto'
 try{
  if(ext==='pdf'){
   const doc=await pdf.getDocument({data:new Uint8Array(await file.arrayBuffer()),isEvalSupported:false}).promise
   if(doc.numPages>20)flag=true
   for(let i=1;i<=Math.min(doc.numPages,20);i++){
    const page=await doc.getPage(i),content=await page.getTextContent()
    let t=content.items.map(x=>x.str+(x.hasEOL?'\n':' ')).join('')
    if(t.trim().length<65){
     const viewport=page.getViewport({scale:1.8}),canvas=document.createElement('canvas')
     canvas.width=viewport.width;canvas.height=viewport.height
     await page.render({canvas,viewport}).promise
     t=await ocr(canvas);mode='OCR'
    }
    text+=t+'\n'
   }
   await doc.destroy()
  }else if(ext==='docx'){
   text=(await mammoth.extractRawText({arrayBuffer:await file.arrayBuffer()})).value
  }else if(ext==='doc'){
   throw Error('Convertí el archivo Word .doc a .docx o PDF para leerlo en la web.')
  }else if(['png','jpg','jpeg','jfif','webp','bmp'].includes(ext)){
   text=await ocr(file);mode='OCR'
  }else throw Error('Formato no compatible. Usá PDF, DOCX o imagen PNG/JPG.')
 }catch(e){if(!text)throw e;flag=true}
 return {text:text.trim().slice(0,100000),mode,flag:flag||text.trim().length<55||text.length>100000}
}
function sha(bytes){return crypto.subtle.digest('SHA-256',bytes).then(b=>Array.from(new Uint8Array(b),x=>x.toString(16).padStart(2,'0')).join(''))}
async function query(action,obj={}){
 if(action.startsWith('perfil.'))return extract(obj)
 if(action==='nomina'||action==='excel')return workbook(obj)
 if(action==='ping')return true
 if(action==='scan')return {pending:[],ignored:[]}
 if(action==='save'){
  const {data,error}=await client.rpc('vacantes_save',{expected:obj.rev,new_body:obj.state})
  if(error)fail(error);return data
 }
 if(action==='load'){
  const {data:state,error}=await client.from('vacantes_state').select('rev,body').eq('id',1).single()
  if(error||!state)throw Error('Falta importar la base inicial en Supabase.')
  const cvs=[]
  for(let start=0;;start+=200){
   const {data,error}=await client.from('vacantes_cv').select('id,path,body').order('id').range(start,start+199)
   if(error)fail(error)
   cvs.push(...data.map(r=>({...r.body,id:r.id,file:r.body.originalName||r.path})))
   if(data.length<200)break
  }
  return {rev:state.rev,state:state.body,cvs}
 }
 if(action==='open'||action==='read'){
  const popup=action==='open'?window.open('about:blank','_blank'):null
  try{
   const id=obj.id||window.C?.find(c=>c.file===obj.name)?.id
   const {data:row,error}=await client.from('vacantes_cv').select('path,body').eq('id',id||'').single()
   if(error||!row)throw Error('No se encontró el archivo.')
   const {data,error:err}=await client.storage.from('vacantes-cv').download(row.path)
   if(err)fail(err)
   if(action==='open'){
    const link=URL.createObjectURL(data)
    if(popup)popup.location.href=link
    else{const a=document.createElement('a');a.href=link;a.download=row.path;a.click()}
    setTimeout(()=>URL.revokeObjectURL(link),120000);return true
   }
   const f=new File([data],row.path),parsed=await extract(f)
   const {error:e}=await client.from('vacantes_cv').update({body:{...row.body,...parsed}}).eq('id',id)
   if(e)fail(e);return parsed.flag?'revisar':'nuevo'
  }catch(e){popup?.close();throw e}
 }
 if(action==='folder'){document.querySelector('#webFiles').click();return true}
 if(action==='backup'){
  const d=await query('load'),blob=new Blob([JSON.stringify(d)],{type:'application/json'})
  const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='Vacantes-datos.json';a.click()
  setTimeout(()=>URL.revokeObjectURL(a.href),30000);return true
 }
 throw Error('Acción no disponible en la web.')
}
async function upload(files){
 const status=$('#status')
 let ok=0,dup=0,errors=[]
 for(const [i,f] of [...files].entries()){
  status.textContent='Procesando '+(i+1)+' de '+files.length+' · '+f.name
  try{
   if(f.size>30000000)throw Error('Supera los 30 MB.')
   const ext=f.name.split('.').pop().toLowerCase()
   if(!['pdf','docx','png','jpg','jpeg','jfif','webp','bmp'].includes(ext))throw Error('Convertí el archivo a PDF, DOCX o PNG/JPG.')
   const id=await sha(await f.arrayBuffer())
   const {data:existing,error:lookup}=await client.from('vacantes_cv').select('id').eq('id',id).maybeSingle()
   if(lookup)fail(lookup)
   if(existing){dup++;continue}
   const parsed=await extract(f),path=id+'.'+ext
   const {error:storageError}=await client.storage.from('vacantes-cv').upload(path,f,{upsert:false,contentType:f.type||'application/octet-stream'})
   if(storageError&&!String(storageError.message).includes('already exists'))fail(storageError)
   const {error}=await client.from('vacantes_cv').insert({id,path,body:{id,...parsed,date:new Date().toISOString().slice(0,10),originalName:f.name}})
   if(error)fail(error)
   ok++
  }catch(e){errors.push(f.name+': '+e.message)}
 }
 status.textContent=ok+' nuevos · '+dup+' duplicados · '+errors.length+' errores'
 if(errors.length)alert(errors.slice(0,12).join('\n'))
 if(window.refreshVacantes)await window.refreshVacantes()
}
async function start(){
 if(!url||!key){message.textContent='Configurá PUBLIC_SUPABASE_URL y PUBLIC_SUPABASE_KEY al publicar.';form.hidden=true;return}
 client=createClient(url,key)
 const {data:{session}}=await client.auth.getSession()
 if(!session)return
 const {data:allowed,error}=await client.rpc('vacantes_allowed')
 if(error||!allowed){await client.auth.signOut();message.textContent='Esta cuenta todavía no tiene acceso a VACANTES.';return}
 window.webRequest=query
 let lastCount
 setInterval(async()=>{
  if(document.hidden||document.querySelector('dialog[open]')||document.activeElement?.matches('input,textarea,select')||!window.vacantesRev)return
  try{
   const [{data:state,error},{count,error:ce}]=await Promise.all([
    client.from('vacantes_state').select('rev').eq('id',1).single(),
    client.from('vacantes_cv').select('id',{count:'exact',head:true})
   ])
   if(error||ce)return
   if(state.rev!==window.vacantesRev()||(lastCount!==undefined&&count!==lastCount))await window.refreshVacantes()
   lastCount=count
  }catch{}
 },30000)
 gate.hidden=true
 document.querySelector('#webFiles').onchange=async e=>{const files=[...e.target.files];e.target.value='';if(files.length)await upload(files).catch(e=>alert(e.message))}
 $('#webLogout').onclick=async()=>{await client.auth.signOut();location.reload()}
 const script=document.createElement('script');script.src='/ui.js';document.body.append(script)
}
form.onsubmit=async e=>{
 e.preventDefault();message.textContent='Ingresando…'
 const {error}=await client.auth.signInWithPassword({email:$('#webEmail').value,password:$('#webPassword').value})
 if(error){message.textContent='No se pudo ingresar. Revisá tus datos.';return}
 await start().catch(e=>message.textContent=e.message)
}
start().catch(e=>message.textContent=e.message)



