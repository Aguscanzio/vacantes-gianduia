import {unzipSync,strFromU8} from 'fflate'

export async function workbook(file){
 const bytes=new Uint8Array(await file.arrayBuffer())
 let total=0
 const zip=unzipSync(bytes,{filter:f=>{
  if(!/^xl\/(?:workbook\.xml|_rels\/workbook\.xml\.rels|sharedStrings\.xml|styles\.xml|worksheets\/[^/]+\.xml)$/.test(f.name))return false
  total+=f.originalSize
  if(total>80000000)throw Error('La planilla descomprimida supera el límite de lectura.')
  return true
 }})
 const parse=p=>{
  if(!zip[p])return null
  const doc=new DOMParser().parseFromString(strFromU8(zip[p]),'application/xml')
  if(doc.querySelector('parsererror'))throw Error('La planilla no tiene un formato válido.')
  return doc
 }
 const tags=(n,t)=>n?[...n.getElementsByTagName(t)]:[]
 const book=parse('xl/workbook.xml'),rels=parse('xl/_rels/workbook.xml.rels')
 if(!book||!rels)throw Error('Elegí un archivo XLSX válido.')
 const targets=new Map(tags(rels,'Relationship').map(r=>[r.getAttribute('Id'),r.getAttribute('Target')]))
 const strings=tags(parse('xl/sharedStrings.xml'),'si').map(x=>tags(x,'t').map(n=>n.textContent).join(''))
 const styles=parse('xl/styles.xml'),custom=new Map(tags(styles,'numFmt').map(x=>[+x.getAttribute('numFmtId'),x.getAttribute('formatCode')]))
 const xfs=tags(styles?.getElementsByTagName('cellXfs')[0],'xf').map(x=>+x.getAttribute('numFmtId'))
 const epoch=tags(book,'workbookPr')[0]?.getAttribute('date1904')
 const date1904=epoch==='1'||epoch==='true'
 function dateValue(n){
  const ms=Date.UTC(date1904?1904:1899,date1904?0:11,date1904?1:30)+Math.floor(n)*86400000
  const d=new Date(ms);return Number.isNaN(d.getTime())?String(n):d.toISOString().slice(0,10)
 }
 const sheets=[]
 for(const sheet of tags(book,'sheet').slice(0,25)){
  const target=targets.get(sheet.getAttribute('r:id'))
  if(!target)continue
  const p=target.startsWith('/')?target.slice(1):'xl/'+target.replace(/^\.\//,'')
  const doc=parse(p),rows=[]
  for(const row of tags(doc,'row').slice(0,5010)){
   const cells=[]
   for(const cell of tags(row,'c')){
    const ref=cell.getAttribute('r')?.match(/^[A-Z]+/)?.[0]||''
    let col=0;for(const ch of ref)col=col*26+ch.charCodeAt(0)-64
    if(col<1||col>80)continue
    const type=cell.getAttribute('t'),v=tags(cell,'v')[0]?.textContent??''
    let value=v
    if(type==='s')value=strings[+v]||''
    else if(type==='inlineStr')value=tags(cell,'t').map(x=>x.textContent).join('')
    else if(type==='b')value=v==='1'?'Sí':'No'
    else if(type==='e')value=''
    else if(type!=='str'&&v!==''&&Number.isFinite(+v)){
     const fmt=xfs[+(cell.getAttribute('s')||0)],code=(custom.get(fmt)||'').replace(/"[^"]*"|\[[^\]]*\]|\\./g,'')
     if(fmt>=14&&fmt<=22||fmt>=45&&fmt<=47||/[dy]/i.test(code))value=dateValue(+v)
    }
    cells[col-1]=String(value).trim().slice(0,180)
   }
   const line=Array.from(cells,x=>x||'')
   while(line.length&&!line.at(-1))line.pop()
   if(line.length)rows.push(line)
  }
  if(rows.length>1)sheets.push({title:sheet.getAttribute('name'),rows})
 }
 return sheets
}

