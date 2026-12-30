'use strict'
const $=s=>document.querySelector(s),view=$('#view'),dlg=$('#dlg'),key=location.hash.slice(1)
const esc=s=>String(s??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'","&#39;")
const norm=s=>String(s).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim()
const paths=['M3 10L12 3L21 10V21H15V14H9V21H3Z','M3 7H21V21H3ZM8 7V3H16V7M3 12H21M12 11V14','M5 3H15L20 8V21H5ZM14 3V9H20M9 13H16M9 17H14','M4 5H20V21H4ZM8 3V7M16 3V7M4 10H20M8 15L11 18L16 13','M5 4H19V21H5ZM9 8H15M9 12H15M9 16H12','M20 11A8 8 0 1 0 18 18M20 4V11H13']
paths.push('M9 11A4 4 0 1 0 9 3A4 4 0 1 0 9 11M2 21V18Q9 10 16 18V21M16 4Q23 8 16 11M18 15Q22 16 22 21')
const icon=i=>'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+paths[i]+'"/></svg>'
const btn=(a,t,id='',cl='')=>'<button type="button" class="'+cl+'" data-a="'+a+'" data-id="'+esc(id)+'">'+t+'</button>'
const tag=(t,c='')=>'<span class="tag '+c+'">'+esc(t)+'</span>'
const opts=(pairs,selected)=>pairs.map(([id,t])=>'<option value="'+esc(id)+'" '+(id===selected?'selected':'')+'>'+esc(t)+'</option>').join('')
paths.push('M8 2H16V8H8ZM12 8V12M5 16V12H19V16M2 16H8V22H2ZM16 16H22V22H16Z')
paths[7]='M3 3V21H22M7 17V12M13 17V5M19 17V9'
paths[8]='M5 4H19V22H5ZM9 4V2H15V4M8 9H16M8 13H16M8 17H13'
const pages=['Panel','General','Base de CV','Seguimiento','Descriptivos','Nómina','Organigrama','Indicadores','Búsquedas']
const stages=['Sin vincular','En revisión','Contactado','Entrevista','Propuesta','Ingresó','Reserva','No continúa']
let S,C,rev,page=0,job='',search='',filter='',scanning=false,report='',timer,cache={},limit=60
function cvContact(src){
 const email=src.match(/[\w.+-]+@[\w-]+(?:\.[\w-]+)*\.[a-z]{2,}/i)?.[0]||''
 const phones=[]
 for(const line of src.split(/\r?\n/)){
  const labeled=/(tel[eé]fono|tel\b|celular|cel\b|whatsapp|m[oó]vil|contacto)/i.test(line)
  if(!labeled&&/\b(dni|cuil|cuit|documento|legajo|fecha)\b/i.test(line))continue
  for(const m of line.matchAll(/(?:\+?54[ .-]*(?:9[ .-]*)?)?\(?0?\d{2,4}\)?[ .-]*(?:15[ .-]*)?\d{3,4}[ .-]*\d{4}\b/g)){
   const num=m[0].trim(),digits=num.replace(/\D/g,'')
   if(digits.length<10||digits.length>15||(!labeled&&!num.startsWith('+')&&digits.length>11))continue
   phones.push([labeled?2:num.startsWith('+')?1:0,num])
  }
 }
 return [email,phones.sort((a,b)=>b[0]-a[0])[0]?.[1]].filter(Boolean).join(' · ')
}
function cvDesk(){
 const emptyBase=!C.length,review=C.filter(flag).length
 const actions='<div class="row">'+btn('folder','Abrir carpeta CV','','cta')+btn('previewCV','Probar lectura')+'</div>'
 if(!emptyBase)return '<div class="cvReady"><div><b>'+C.length+' CV únicos</b> · '+review+' para revisar '+(review?btn('review','Ver pendientes','','plain'):'')+'</div>'+actions+'</div>'
 return '<div class="cvStart"><div class="cvIntro"><div class="cvMark">'+icon(2)+'</div><div><div class="cap">Escritorio / CV</div><h2>Prepará tu primera carga</h2><p>Guardá los archivos de Computrabajo en la carpeta CV. Podés usar subcarpetas y conservar los nombres originales.</p>'+actions+'</div></div><div class="cvGuide"><div><b>1 · Guardá los originales</b><p>PDF, Word o imágenes de hasta 30 MB por archivo. Para fotos, usá una imagen nítida de la hoja completa.</p></div><div><b>2 · Actualizá la base</b><p>Usá Actualizar CV o volvé a abrir VACANTES. Los archivos idénticos se cuentan una sola vez.</p></div><div><b>3 · Revisá las fichas</b><p>Verificá el texto y los datos de contacto. Cada ficha muestra las menciones encontradas para las vacantes abiertas.</p></div></div><div class="cvHelp">¿Querés probar un archivo sin guardarlo? Elegí <b>Probar lectura</b> y buscá un CV fuera de la carpeta del escritorio.</div></div>'
}
function previewCV(){
 modal('Probar lectura','<p>Elegí un archivo fuera de la carpeta CV. La prueba se procesa en esta PC y no crea una ficha.</p><label>PDF, Word o imagen · hasta 30 MB<input type="file" id="cvTry" accept=".pdf,.doc,.docx,.png,.jpg,.jpeg,.jfif,.webp,.bmp,.tif,.tiff"></label><div id="cvPreview" aria-live="polite"></div>')
 const input=$('#cvTry'),result=$('#cvPreview')
 input.onchange=async()=>{
  const f=input.files[0];if(!f)return
  input.disabled=true;result.textContent='Leyendo el documento…'
  try{
   const ext=f.name.split('.').pop().toLowerCase()
   if(!['pdf','doc','docx','png','jpg','jpeg','jfif','webp','bmp','tif','tiff'].includes(ext))throw Error('Elegí un PDF, Word o una imagen compatible.')
   if(f.size>30000000)throw Error('El archivo supera los 30 MB.')
   const v=await request('perfil.'+ext,f)
   if(!dlg.open||!input.isConnected)return
   if(!v.text.trim())throw Error('No se pudo leer texto. Revisá si el archivo está protegido, dañado o si la imagen necesita más nitidez.')
   const c={id:'preview',file:f.name,text:v.text}
   const hits=searchable().map(([k,j])=>{
    const {found,type}=evidence(c,j)
    if(!found.length)return ''
    return '<div class="box pad"><h3>'+esc(cvLabel(k,j))+'</h3>'+tag(kindLabel[type])+found.map(([w,line])=>'<blockquote><b>'+esc(w)+'</b> · '+esc(proof(c,w,line))+'</blockquote>').join('')+'</div>'
   }).join('')
   result.innerHTML='<div class="cvCheck">'+tag(v.flag?'Revisar lectura':'Texto detectado',v.flag?'warm':'')+' '+esc(v.text.length)+' caracteres</div><h3>'+esc(suggested(c))+'</h3>'+tag(readFacts(c).loc.place)+'<p>'+esc(cvContact(v.text)||'Sin contacto detectado')+'</p><details open><summary>Texto leído</summary><pre>'+esc(v.text)+'</pre></details><h3>Menciones en vacantes abiertas y programadas</h3>'+(hits||'<p>No encontramos los términos configurados. Podés revisarlos en Descriptivos.</p>')+'<p class="muted">Confirmá los datos en el original. Para incorporarlo a la base, guardalo en Escritorio / CV y usá Actualizar CV.</p>'
  }catch(e){result.textContent=e.message}finally{input.disabled=false}
 }
}

function suggested(c){
 let file=c.file.split(/[\\/]/).pop().replace(/\.[^.]+$/,'').replace(/[_]+/g,' ')
 let labelled=text(c).replace(/\r/g,'\n').match(/^(?:nombre(?: completo| y apellido)?|apellido y nombre)[ \t]*[:\-][ \t]*([a-záéíóúüñ' .-]{4,65})$/im)
 if(labelled&&labelled[1].trim().split(/\s+/).length>=2)return labelled[1].trim()
 return file
}
const jobs=()=>Object.entries(S.jobs),links=()=>Object.values(S.links),person=c=>S.people[c.id]||{},name=c=>person(c).name||suggested(c),text=c=>person(c).text??c.text
const label=j=>j.title+' · '+j.site,profile=j=>S.profiles[norm(j.title)]||{},rawNeeded=(k,j)=>Math.max(0,j.count-j.filled-links().filter(l=>l.job===k&&l.stage==='Ingresó'&&!l.included).length)
let calendarDay='',scheduled=new Map()
function calendar(){
 calendarDay=kToday()
 scheduled=new Map()
 for(const r of cases().filter(planned)){
  if(!scheduled.has(r.key))scheduled.set(r.key,[])
  scheduled.get(r.key).push(r)
 }
 for(const rows of scheduled.values())rows.sort((a,b)=>a.start.localeCompare(b.start))
}
const later=k=>scheduled.get(k)||[]
const needed=(k,j)=>Math.max(0,rawNeeded(k,j)-later(k).length)
const searchable=()=>jobs().filter(([k,j])=>rawNeeded(k,j)>0)
const cvLabel=(k,j)=>label(j)+(later(k).length?(needed(k,j)?' · También programada':' · Programada '+kFmt(later(k)[0].start)):'')
const active=()=>jobs().filter(([k,j])=>needed(k,j)>0)
const shortDate=x=>x?x.slice(0,10).split('-').reverse().join('/')+' '+x.slice(11,16):''
const dict={'operario de pasteleria':'pastelería | pastelero | pastelera, repostería, elaboración de tortas, confitería','operario de paletas':'paletas | palitos helados, fabricación de helados | producción de helados, industria alimenticia | manipulación de alimentos','bachero':'bachero | bachera | bacha | lavaplatos, lavado de vajilla | lavado de platos, limpieza de cocina | limpieza de utensilios','despachante':'despachante | despacho de helados | despacho de pedidos, heladería | heladero | heladera de mostrador, atención al cliente | atención al público | atención en mostrador, manejo de caja | cajero | cajera','pastelero':'pastelería | pastelero | pastelera, repostería | repostero | repostera, decoración de tortas | elaboración de tortas, panificación | confitería','fabricante de paletas':'paletas | palitos helados | paletería, elaboración de helados | fabricación de helados | producción de helados, industria alimenticia | producción de alimentos | fábrica de helados, manipulación de alimentos | buenas prácticas de manufactura','supervisor general punto de venta':'supervisor | supervisora | supervisión de locales, encargado de local | encargada de local | jefe de sucursal | gerente de tienda, personal a cargo | manejo de equipos | liderazgo de equipos, punto de venta | locales comerciales | cadena de locales'}
function autoTerms(j){
 const full=norm(j.title),site=norm(j.site)
 const role=(site&&full.endsWith(' '+site)?full.slice(0,-site.length-1):full).replace(/ (de )?fabrica$/,'')||full
 if(dict[role])return dict[role]
 if(/\bhelados?\b/.test(role)&&/\b(fabricantes?|elaborador[ae]?s?|fabricacion|elaboracion|produccion|operari[oa]s?)\b/.test(role)){
  return 'fabricante de helados | fabricante de helado | fabricantes de helados | maestro heladero | maestra heladera | heladero artesanal, fabricación de helados | fabricación de helado | elaboración de helados | elaboración de helado | elaborador de helados | elaboradora de helados | elaboraba helados, producción de helados | producción de helado | fábrica de helados | planta de helados | operario de heladería | operaria de heladería | producción en heladería'
 }
 const base=role.replace(/^(?:analista|asistente|auxiliar|operari[oa]|encargad[oa]|responsable|jefe|jefa|supervisor[a]?|tecnic[oa]) (?:general )?(?:de |en |del )?(?:la )?/,'')
 const variants=new Set([role])
 const alt=role.replace(/^(cajer|cociner|reposter|pasteler|bacher|helader|operari|encargad|tecnic|administrativ|repartid)([oa])\b/,(_,x,v)=>x+(v==='o'?'a':'o')).replace(/^supervisor(a?)\b/,(_,a)=>a?'supervisor':'supervisora')
 variants.add(alt)
 if(base.length>3&&!/^(fabrica|produccion|general|local|turno|oficina|planta|sucursal|personal|ventas)$/.test(base))variants.add(base)
 return [...variants].join(' | ')
}
const terms=j=>profile(j).terms??autoTerms(j)
const compiled=new Map()
function criteria(j){
 const key=JSON.stringify([j.title,j.site,profile(j).terms])
 if(!compiled.has(key))compiled.set(key,terms(j).split(/[,\n;]/).map(g=>g.split('|').map(norm).filter(Boolean)).filter(a=>a.length))
 return compiled.get(key)
}
const defaultCities='Rosario, Funes, Roldán, Pérez, Granadero Baigorria, Villa Gobernador Gálvez, Ibarlucea, Soldini, Capitán Bermúdez, San Lorenzo'
const cities=()=>S.cvCities??defaultCities
const splitWords=t=>[...new Set(t.split(/[,;|\n]/).map(norm).filter(Boolean))]
const cityAlias={'vgg':'villa gobernador galvez','villa g galvez':'villa gobernador galvez','villa gdor galvez':'villa gobernador galvez','gdor galvez':'villa gobernador galvez','g baigorria':'granadero baigorria','g ro baigorria':'granadero baigorria','baigorria':'granadero baigorria','cap bermudez':'capitan bermudez','rosario sf':'rosario'}
const canonical=x=>cityAlias[x]||x
const knownCities=defaultCities+', Córdoba, Buenos Aires, CABA, Capital Federal, Santa Fe Capital, Paraná, Mendoza, Rafaela, Venado Tuerto, Villa Constitución, Casilda, Sunchales, San Nicolás, San Nicolás de los Arroyos, Arroyo Seco, Alvear, Pueblo Esther, Puerto General San Martín, Buenos Aires Capital, Resistencia, Posadas, La Plata, Tucumán, Mar del Plata, Villa María, Río Cuarto, Santa Rosa, Reconquista, Rosario de la Frontera, Villa Carlos Paz'
let cityConfig,zoneFilter='',facts=new WeakMap()
function locationConfig(){
 if(cityConfig?.key===cities())return cityConfig
 const names=new Map([...knownCities.split(','),...cities().split(/[,;\n]/)].map(v=>[norm(v),v.trim()]))
 return cityConfig={key:cities(),allow:new Set(splitWords(cities()).map(canonical)),names}
}
function cityEvidence(c,lines){
 const cfg=locationConfig(),manual=person(c).cvCity?.trim()
 const pick=(city,quote)=>({place:cfg.names.get(city)||manual||city,zone:cfg.allow.has(city)?'in':'out',quote})
 if(manual)return pick(canonical(norm(manual)),'Localidad revisada en la ficha')
 let hits=new Map(),best=0
 for(let i=0;i<lines.length;i++){
  let {raw,n,section}=lines[i]
  const columns=raw.split(/[•|·📞✉]|\s{4,}/u).map(x=>x.trim()).filter(Boolean)
  const contactCol=columns.find(x=>/^(?:localidad|domicilio|direccion|ubicacion|residencia|ciudad)\b/.test(norm(x)))
  if(contactCol||columns.length>1&&/(@|\d{6}|📞)/.test(raw)){
   raw=contactCol||columns.find(x=>cfg.names.has(canonical(norm(x).replace(/ (santa fe|argentina|santa fe argentina)$/,''))))||raw
   n=norm(raw)
  }
  if(!n||n.length>160||/nacimiento|naci en|universidad|instituto|colegio|escuela|municipalidad|trasladarme|mudanza|relocalizacion/.test(n))continue
  const label=/^(?:localidad|ciudad|residencia|ubicacion|domicilio|direccion|lugar de residencia|ciudad de residencia|resido en|vivo en|actualmente vivo en|radicado en|radicada en)(?: actual)?(?: en)?(?: de)?(?: |$)/
  const prev=lines[i-1]?.n||'',named=label.test(n)||label.test(prev)&&!prev.replace(label,'')
  if(!named&&(section==='job'||section==='study'||/nacimiento|universidad|escuela|empresa|empleador/.test(prev)))continue
  let v=n.replace(label,'').replace(/^(?:argentina |santa fe |[0-9]{4} )/,'').replace(/(?: argentina)?(?: provincia de)?(?: santa fe| sta fe| sf)?(?: argentina)?(?: [0-9]{4})?$/,'')
  if(!v)continue
  if(!named&&/\b(?:empresa|sucursal|universidad|ventas|vendedor|vendedora|empleo|trabajo|club|escuela|colegio|natal|comercio|empleador|heladeria|local|facultad|secundaria|secundario|primaria|primario)\b/.test(n))continue
  const hasNumber=/\b\d{1,5}\b/.test(v)
  if((named||i<20&&section!=='job'&&section!=='study')&&hasNumber&&!/\b(?:19[89]\d|20[012]\d) (?:a|hasta|al|20[012]\d|actualidad)\b/.test(v)){
   const tail=v.match(/\b\d{1,5}(?: piso \d+)?(?: depto \w+)? ([a-z ]+)$/)?.[1]
   if(tail&&cfg.names.has(canonical(tail)))v=tail
  }
  let city=canonical(v)
  if(!cfg.names.has(city)&&named&&/^(?:localidad|ciudad|residencia|ubicacion|vivo en|resido en)\b/.test(n)&&/^[a-z ]{3,42}$/.test(v)&&!/\b(?:provincia|zona|barrio|calle|actual|argentina|centro|santa fe|sin especificar)\b/.test(v)){
   if(best<3){hits.clear();best=3}
   hits.set(city,raw);continue
  }
  if(!cfg.names.has(city)){
   const tail=raw.split(/[,;·|–\/-]|\s{3,}/).map(norm).filter(x=>x&&!/^(santa fe|argentina|sf|sta fe)$/.test(x)).pop()
   city=canonical(tail||'')
   if(!cfg.names.has(city)||!named&&!(i<20&&(hasNumber||/[,\/-] *(?:rosario|funes|roldan|villa gobernador galvez)(?:[,. ]|$)/i.test(raw)&&!/(empresa|local|sucursal|trabajo|nacional|club|escuela|curso|instituto|secundario|heladeria)/.test(n))))continue
  }
  if(!named&&(i>24&&section!=='contact'||n===city&&['perez','roldan','funes','san lorenzo','rosario'].includes(city)&&section!=='contact'&&!/contacto|domicilio|telefono|email|@|\d{6}/i.test(lines.slice(Math.max(0,i-2),i+3).map(x=>x.raw).join(' '))))continue
  if(!named&&/\b(?:enero|febrero|marzo|abril|mayo|junio|julio|agosto|septiembre|octubre|noviembre|diciembre|desde|hasta|actualidad|nacido|nacida)\b/.test(n))continue
  const strength=named?3:section==='contact'?2:1
  if(strength>best){hits.clear();best=strength}
  if(strength===best)hits.set(city,raw)
 }
 if(hits.size===1){
  const [city,quote]=hits.entries().next().value
  return cfg.names.has(city)?pick(city,quote):{place:city+' · A verificar',zone:'check',quote}
 }
 return {place:'Localidad a verificar',zone:'check',quote:hits.size?'Hay varias localidades posibles.':'Sin una localidad clara en los datos de contacto.'}
}
function readFacts(c){
 if(facts.has(c))return facts.get(c)
 let section='',lines=[]
 for(const raw of text(c).replace(/([a-záéíóúñ])-\s*\r?\n\s*([a-záéíóúñ])/gi,'$1$2').split(/[\r\n]+/).map(x=>x.trim()).filter(Boolean)){
  const n=norm(raw)
  if(/^(?:mi |mis )?(?:experiencias?(?: laborales?| profesionales?| de trabajo)?|historial laboral|antecedentes laborales|trayectoria laboral|empleos|trabajos realizados|actividad laboral|experiencia laboral|experiencia profesional)\b/.test(n))section='job'
  else if(/^(?:educacion|formacion|estudios|cursos|capacitaciones|titulos|datos academicos|historial academico)\b/.test(n))section='study'
  else if(/^(?:contacto|datos (?:personales|de contacto)|informacion personal|datos de contacto)\b/.test(n))section='contact'
  else if(/^(?:objetivo|habilidades|aptitudes|idiomas|referencias|sobre mi|perfil|competencias|conocimientos)\b/.test(n))section='other'
  lines.push({raw,n,section})
 }
 const loc=cityEvidence(c,lines),data={lines,loc}
 facts.set(c,data);return data
}
const ice='fabricante de helados, fabricante de helado, maestro heladero, maestra heladera, elaboración de helados, fabricación de helados, producción de helados, elaboración de helado, fabricación de helado, producción de helado, elaborador de helados, elaboradora de helados, elaboraba helados, heladero artesanal, fabricación artesanal de helados, elaboración artesanal de helados, producción artesanal de helados, elaborador de helado, preparacion de helados, producción de cremas heladas, elaboración de cremas heladas, fabricaba helados, fabricacion de cremas heladas'
const sectorIce='heladería, heladerías, heladero, heladera de mostrador, despacho de helados, fábrica de helados, planta de helados, producción de alimentos, industria alimenticia, industria alimentaria, operario de heladería, operaria de heladería'
function roleWords(j){
 const t=norm(j.title),manual=profile(j)
 let direct=t,related=''
 if(/helados?/.test(t)&&/fabric|elabor|produc|operari/.test(t)){direct=ice;related=sectorIce}
 else if(/paletas/.test(t)){direct='fabricante de paletas, elaboración de paletas, producción de paletas, fabricación de paletas, paletería, paletero, paletera, fabricación de palitos helados';related=ice+', '+sectorIce}
 else if(/pasteler/.test(t)){direct='pastelero, pastelera, ayudante de pastelería, auxiliar de pastelería, operario de pastelería, operaria de pastelería, elaboración de tortas, repostero, repostera, decoración de tortas';related='pastelería, repostería, confitería, panadería, panadero, panadera, panificación'}
 else if(/^bacher/.test(t)){direct='bachero, bachera, bacha, lavaplatos, lavacopas, lavado de vajilla, lavado de platos, lavavajillas';related='ayudante de cocina, auxiliar de cocina, limpieza de cocina, limpieza de utensilios, cocinero, cocinera, cocina industrial, peón de cocina'}
 else if(/^despachante/.test(t)){direct='despachante de helados, despacho de helados, heladero, heladera de mostrador, despachante de mostrador, atención en heladería, vendedor de helados, venta de helados';related='heladería, heladerías, atención en mostrador, atención al mostrador, mostrador de heladería, cafetería, barista, mozo, moza, gastronomía, camarero, camarera'}
 else if(/supervis.*punto de venta/.test(t)){direct='supervisor de ventas, supervisora de ventas, supervisor de locales, supervisora de locales, supervisor de sucursales, supervisora de sucursales, supervisión de locales, supervisor de punto de venta, supervisora de punto de venta';related='encargado de local, encargada de local, jefe de sucursal, jefa de sucursal, gerente de tienda, encargado de sucursal, encargada de sucursal, encargado de salón, encargada de salón'}
 else {direct=autoTerms(j).split(/[|,]/).filter(x=>norm(x).split(' ').length===t.split(' ').length).join(',')||t;related=autoTerms(j)}
 return [manual.direct??direct,manual.related??related]
}
const wordCache=new WeakMap()
function roleRules(j){
 if(!wordCache.has(j)){
  const [direct,related]=roleWords(j).map(splitWords)
  wordCache.set(j,{direct,related})
 }
 return wordCache.get(j)
}
function extractHits(c,j){
 const {lines,loc}=readFacts(c),{direct,related}=roleRules(j)
 const hay=c.hay??=(' '+lines.map(x=>x.n).filter(Boolean).join(' ')+' ')
 const possible=arr=>arr.filter(w=>hay.includes(' '+w+' '))
 const a=possible(direct),b=possible(related)
 let hit,mention
 if(a.length||b.length)for(let i=0;i<lines.length;i++){
  const {raw,n,section}=lines[i],next=lines[i+1],prev=lines[i-1]
  const span=' '+n+' '+(next?.section===section?next.n:'')+' '
  const find=ws=>ws.find(w=>span.includes(' '+w+' ')&&span.indexOf(' '+w+' ')<=n.length)
  const w=find(a)||find(b)
  if(!w)continue
  const quote=(' '+n+' ').includes(' '+w+' ')?raw:raw+' '+next.raw
  const at=norm(quote).indexOf(w),excerpt=quote.length<42&&next&&next.section===section&&!/@|\d{7}/.test(next.raw)?quote+' · '+next.raw.slice(0,75):quote.slice(Math.max(0,at-45),at+105)
  mention??={w,excerpt}
  const negative=/\b(?:sin experiencia|sin tener experiencia|no posee experiencia|sin experiencia previa|no poseo experiencia|no tengo experiencia|no cuento con|nunca trabaje|sin conocimientos|me gustaria|busco|buscando|objetivo|aspirante|curso|cursos|estudiante|diploma|capacitacion|escuela|formacion|titulo|certificado|deseo|aprendiendo)\b/
  if(negative.test(norm(quote))||negative.test(prev?.n||'')&&prev.n.length<42&&!/\d{4}/.test(n))continue
  const worked=/\b(?:trabaje|trabajo como|trabajando|desempen[eao]|experiencia (?:en|como)|anos como|meses como|puesto|funciones|tareas realizadas|empleada de|empleado de)\b/.test(n)
  const dated=/\b(?:19[89]\d|20[012]\d|actualidad|[1-9]\d? (?:meses|anos))\b/.test([prev?.n,n,next?.n].join(' '))
  const near=lines.slice(Math.max(0,i-3),i+3).map(x=>x.n).join(' ')
  const datedJob=dated&&/\b(?:actualidad|actualmente|desde|hasta|20[012]\d (?:a |al )?20[012]\d|enero|febrero|marzo|abril|mayo|junio|julio|agosto|septiembre|octubre|noviembre|diciembre|tareas|funciones|empleador|empresa|meses|anos de experiencia)\b/.test(near)
  if(!worked&&section!=='job'&&!datedJob)continue
  if(section==='study'&&!worked)continue
  if(section==='other'&&!worked&&!datedJob)continue
  if(section==='contact'&&!worked&&!datedJob)continue
  if(/\b(?:heladera|heladero)\b/.test(w)&&/\b(?:reparacion|reparaciones|electrodomesticos|refrigeracion)\b/.test(n))continue
  const type=a.includes(w)?'direct':'related'
  if(!hit||type==='direct')hit={type,w,excerpt}
  if(type==='direct')break
 }
 return {...(hit||mention||{}),type:hit?.type||(mention?'mention':'none'),loc}
}
const kindLabel={direct:'Experiencia en el puesto',related:'Experiencia en el rubro',mention:'Mención sin contexto laboral',none:'Sin coincidencias'}
const expHit=e=>['direct','related'].includes(e.type)
function evidence(c,j){
 const id=JSON.stringify([c.id,j.title,j.site])
 if(c.id!=='preview'&&cache[id])return cache[id]
 const result=extractHits(c,j)
 let found=[],miss=[]
 if(result.w)found.push([result.w,result.excerpt])
 for(const words of criteria(j)){
  let w=words.find(x=>c.hay.includes(' '+x+' '))
  if(!w){miss.push(words[0]);continue}
  if(w===result.w)continue
  if(result.type==='none')result.type='mention'
  found.push([w,null])
 }
 const data={...result,found,miss}
 if(c.id!=='preview')cache[id]=data
 return data
}
function proof(c,w,line){
 if(line)return line
 const src=text(c),n=norm(src),i=n.indexOf(w)
 const part=readFacts(c).lines.find(x=>(' '+x.n+' ').includes(' '+w+' '))
 if(!part)return n.slice(Math.max(0,i-50),i+110)
 const at=part.n.indexOf(w)
 return part.raw.slice(Math.max(0,at-50),at+110)
}
function citySettings(){
 modal('Zona de búsqueda',area('Localidades incluidas, separadas por comas','cities',cities(),4)+'<p>Se aplica a todas las vacantes. Podés corregir la localidad desde la ficha de cada CV. Los casos dudosos siguen disponibles para revisar.</p>',d=>{
 if(!norm(d.cities))throw Error('Indicá al menos una localidad.')
 return save(s=>s.cvCities=d.cities.trim(),'Zona actualizada')
 })
}


function cvHeading(c,fallback=''){
 return '<div class="cvHeading"><b>'+esc(c?name(c):fallback)+'</b>'+(c?btn('open','Abrir CV ↗',c.id,'cvOpen'):'')+'</div>'
}
function filteredCVs(j,targets,q){
 const groups={direct:[],related:[],mention:[],none:[]},counts={in:0,out:0,check:0}
 for(const c of C){
  if(q&&!norm(name(c)+' '+c.file+' '+(person(c).contact||'')).includes(q)&&!(c.hay??=(' '+norm(text(c))+' ')).includes(q))continue
  const hits=(j?[[job,j]]:targets).map(([k,v])=>({k,v,e:evidence(c,v)})).filter(x=>x.e.found.length)
  const first=hits.find(x=>x.e.type==='direct')||hits.find(x=>x.e.type==='related')||hits[0]
  const type=first?.e.type||'none',loc=readFacts(c).loc
  const saved=links().filter(l=>l.cv===c.id&&(!job||l.job===job))
  if(filter==='work'&&!['direct','related'].includes(type)||['direct','related','mention','none'].includes(filter)&&type!==filter||filter==='yes'&&!hits.length||filter==='flag'&&!flag(c)||filter==='new'&&saved.length)continue
  counts[loc.zone]++
  if(zoneFilter&&loc.zone!==zoneFilter)continue
  groups[type].push({c,hits,first,saved,loc,type})
 }
 const all=Object.values(groups).flat()
 const zoneBar='<div class="cityBar">'+[['','Todas las zonas'],['in','En zona'],['check','A verificar'],['out','Fuera de zona']].map(([k,t])=>btn('zone',t+' · '+(k?counts[k]:counts.in+counts.out+counts.check),k,k===zoneFilter?'cta':'')).join('')+btn('cities','Editar zona','','plain')+'</div>'
 const overview='<div class="cvLegend">'+Object.entries(groups).filter(([,a])=>a.length).map(([k,a])=>'<span><b>'+a.length+'</b> '+kindLabel[k]+'</span>').join('')+'</div>'
 const rows=all.slice(0,limit).map(({c,hits,first,saved,loc,type})=>{
  const e=first?.e
  const note=e?.excerpt?'<small>'+esc(e.excerpt)+'</small>':''
  const titles=j?(e?.found||[]).map(([w])=>tag(w)).join(''):hits.filter(x=>x.e.type===type).map(x=>tag(cvLabel(x.k,x.v))).join('')
  return '<div class="item"><div>'+cvHeading(c)+'<small>'+esc(c.file)+'</small>'+tag(loc.place,loc.zone==='in'?'':'warm')+(flag(c)?tag('Revisar lectura','warm'):'')+'</div><div><b>'+kindLabel[type]+'</b>'+note+'</div><div>'+titles+saved.map(l=>tag(l.stage,'warm')).join('')+'</div>'+btn('cv','Ver ficha',c.id)+'</div>'
 })
 $('#list').innerHTML=zoneBar+'<div class="bar"><h3>'+all.length+' resultados</h3>'+(j?btn('profile','Criterios del puesto',job):'')+'</div>'+overview+'<p class="muted">Primero el puesto, luego el rubro. Revisá los fragmentos y la localidad antes de vincular. Podés ampliar el filtro a todos los CV.</p><div class="box">'+(rows.join('')||empty('Sin resultados con estos filtros','Probá otra zona o revisá las menciones sin contexto laboral.',btn('resetCV','Mostrar todos los CV')))+'</div>'+(all.length>limit?btn('more','Mostrar más'):'')
}


const flag=c=>c.flag&&!person(c).checked
async function request(action,obj={}){
 const r=await fetch('/'+action,{method:'POST',headers:{'X-Key':key},body:obj instanceof File?obj:JSON.stringify(obj)})
 const v=await r.json();if(!r.ok)throw Error(v.error||'Sesión vencida. Abrí el acceso del escritorio.');return v
}
function toast(t){clearTimeout(timer);$('#toast').textContent=t;timer=setTimeout(()=>$('#toast').textContent='',4200)}
function err(e){if(dlg.open){$('#error').textContent=e.message;$('#error').scrollIntoView()}else alert(e.message)}
async function load(){
 const d=await request('load')
 if(!S||(!dlg.open&&d.rev>=rev)){S=d.state;rev=d.rev}
 C=d.cvs;cache={}
 const input=document.activeElement,typing=input?.id==='query'&&page===2
 const caret=typing?[input.selectionStart,input.selectionEnd]:null
 render()
 if(typing){$('#query').focus({preventScroll:true});$('#query').setSelectionRange(...caret)}
}
async function save(fn,msg='Cambios guardados'){
 let next=structuredClone(S);fn(next)
 rev=await request('save',{rev,state:next});const old=S;S=next;cache={}
 if(old.cvCities!==S.cvCities)facts=new WeakMap()
 for(const c of C)if(old.people[c.id]?.text!==person(c).text||old.people[c.id]?.cvCity!==person(c).cvCity){facts.delete(c);delete c.hay}
 dlg.close();render();toast(msg)
}
function go(p,k='',f=''){page=+p;job=k;search='';filter=f;zoneFilter=f==='work'?'in':'';limit=60;dlg.close();render();window.scrollTo(0,0)}
function modal(title,html,submit,action='Guardar'){
 dlg.innerHTML='<div class="between"><h2>'+esc(title)+'</h2>'+btn('close','Cerrar ×','','plain')+'</div><form>'+html+'<div id="error" class="error"></div>'+(submit?'<div class="foot"><button class="cta">'+esc(action)+'</button></div>':'')+'</form>'
 $('form').onsubmit=async e=>{e.preventDefault();if(!submit)return;let b=e.submitter;if(b)b.disabled=true;try{await submit(Object.fromEntries(new FormData(e.target)))}catch(ex){err(ex)}finally{if(b)b.disabled=false}}
 if(!dlg.open)dlg.showModal();dlg.scrollTop=0
}
let lastFailures=''
async function scan(auto=false){
 if(scanning)return
 scanning=true;let status=$('#status'),b=$('[data-a=scan]');b.disabled=true
 try{
 if(!auto)status.textContent='Revisando la carpeta CV…'
 let {pending,ignored}=await request('scan'),n=0,dups=0,errors=[],i=0
 if(auto&&(!pending.length||JSON.stringify(pending)===lastFailures))return
 const failed=[]
 for(let file of pending){
  status.innerHTML='<progress max="'+pending.length+'" value="'+i+'"></progress> Leyendo '+(++i)+' de '+pending.length+' · '+esc(file)
  try{let result=await request('read',{name:file});if(result==='repetido')dups++;else n++;if(i%20===0&&!dlg.open)await load()}catch(e){failed.push(file);errors.push(file+' · '+e.message)}
 }
 lastFailures=JSON.stringify(failed)
 await load()
 report='Escritorio / CV &nbsp; · &nbsp; '+C.length+' archivos únicos &nbsp; · &nbsp; '+n+(n===1?' nuevo':' nuevos')+' &nbsp; · &nbsp; '+dups+(dups===1?' duplicado':' duplicados')+' &nbsp; · &nbsp; '+new Date().toLocaleTimeString('es-AR',{hour:'2-digit',minute:'2-digit'})
 if(errors.length+ignored.length)report+='<details><summary>Sin importar ('+(errors.length+ignored.length)+')</summary>'+[...errors,...ignored].map(esc).join('<br>')+'</details>'
 status.innerHTML=report
 }finally{b.disabled=false;scanning=false}
}
function empty(t,p,button=''){return '<div class="empty"><h3>'+t+'</h3><p>'+p+'</p>'+button+'</div>'}
function jobRow([k,j],future=false){
 let a=future?later(k).length:needed(k,j),equipo=indexTeam().team[k]||[],pool=C.map(c=>evidence(c,j)).filter(expHit),local=pool.filter(e=>e.loc.zone==='in'),direct=local.filter(e=>e.type==='direct').length,check=pool.filter(e=>e.loc.zone==='check').length
 return '<div class="item"><div><b>'+esc(j.title)+'</b><small>'+esc(j.site)+'</small>'+typeSummary(future?later(k):openFor(k))+btn('team',equipo.length+(equipo.length===1?' vinculado':' vinculados')+(equipo.some(r=>replacement(k,r))?' · Reemplazo':equipo.some(r=>suggestedReplacement(k,r))?' · Verificar reemplazo':''),k,'stafflink')+'</div><div>'+(future?tag(a+(a===1?' programada':' programadas'),'gray')+'<small>'+[...new Set(later(k).map(r=>kFmt(r.start)))].join(' · '):tag(a+' por cubrir','warm')+'<small>'+(j.count-later(k).length-a)+' de '+(j.count-later(k).length)+' ingresos')+'</small></div><div>'+btn('match',local.length+' CV en zona',k,'plain')+'<small>'+direct+' del puesto · '+(local.length-direct)+' del rubro</small>'+(check?btn('verify',check+' sin zona clara',k,'plain'):'')+'</div><div class="row">'+btn('browse','Ver CV',k)+btn('job','Editar',k,'plain')+'</div></div>'
}
function render(){
 calendar()
 if(page!==6){document.body.classList.remove('mapPage','mapLarge');chartWatch?.disconnect();chartWide=false}
 document.body.classList.toggle('overview',page===1)
 $('nav').innerHTML=[0,8,1,7,6,2,3,4,5].map(i=>btn('go',icon(i)+pages[i],String(i),i===page?'active':'')).join('')
 $('#heading').textContent=page===0?'Panel de selección':page===1?'General de vacantes':pages[page]
 let open=active(),total=open.reduce((a,[k,j])=>a+needed(k,j),0)
 $('[data-a=import]').textContent=page===8?'Ver indicadores':'Registro de búsquedas'
 if(page===8){casesPage();return}
 if(page===7){indicators();return}
 if(page===5){personnel();return}
 if(page===6){orgHome();return}
 if(page===0){
 let agenda=links().filter(l=>l.stage==='Entrevista').sort((a,b)=>(a.date||'z').localeCompare(b.date||'z'))
 let metrics=[[2,C.length,'CV en la base','all'],[3,links().filter(l=>l.stage==='Entrevista').length,'Entrevistas','interviews'],[4,C.filter(flag).length,'Lecturas a revisar','review']]
 view.innerHTML='<div class="banner"><b>'+total+'</b><div><h2>'+(total===1?'Vacante por cubrir':'Vacantes por cubrir')+'</h2><p>'+open.length+' búsquedas abiertas · '+new Set(open.map(([k,j])=>j.site)).size+' áreas y sucursales</p></div></div><div class="metrics">'+metrics.map(([i,n,t,a])=>btn(a,'<div class="icon">'+icon(i)+'</div><strong>'+n+'</strong><span>'+t+'</span>','','metric')).join('')+'</div><div class="between"><h2>Búsquedas abiertas</h2>'+btn('job','＋ Nueva vacante')+'</div>'+(C.length?'':'<div class="hint">Guardá los archivos de Computrabajo en <b>Escritorio / CV</b> y pulsá <b>Actualizar CV</b>. '+btn('folder','Abrir carpeta ↗','','plain')+'</div>')+'<div class="box">'+(open.map(x=>jobRow(x)).join('')||empty('Sin búsquedas abiertas','Podés iniciar una búsqueda o programarla para más adelante.'))+'</div>'
 if(scheduled.size)view.innerHTML+='<div class="between"><h2>Búsquedas programadas</h2></div><p class="muted">Podés revisar CV y coordinar entrevistas desde ahora. Cada lugar se suma al total en su fecha de inicio.</p><div class="box">'+[...scheduled.keys()].filter(k=>S.jobs[k]).sort((a,b)=>later(a)[0].start.localeCompare(later(b)[0].start)).map(k=>jobRow([k,S.jobs[k]],true)).join('')+'</div>'
 if(agenda.length)view.innerHTML+='<div class="between"><h2>Agenda de entrevistas</h2>'+btn('interviews','Ver todas','','plain')+'</div><div class="box">'+agenda.slice(0,6).map(l=>{
 let c=C.find(c=>c.id===l.cv)
 return '<div class="item">'+cvHeading(c,l.name)+'<span>'+esc(label(S.jobs[l.job]))+'</span><div>'+tag(shortDate(l.date)||'Sin fecha',!l.date||new Date(l.date)<new Date()?'warm':'')+'</div>'+btn('link','Seguimiento',l.cv+'|'+l.job)+'</div>'
 }).join('')+'</div>'
 }else if(page===1){
 general()
 }else if(page===4){
 view.innerHTML='<p>Un descriptivo por puesto, compartido entre sucursales. Revisá los términos antes de usarlos para buscar en los CV.</p><div class="box">'+jobs().filter(([k,j],i,a)=>a.findIndex(([,v])=>norm(v.title)===norm(j.title))===i).map(([k,j])=>'<div class="pad between"><div><h3>'+esc(j.title)+'</h3>'+tag(profile(j).file|| (profile(j).terms?'Criterios propios':'Términos iniciales'),profile(j).terms?'':'warm')+'</div>'+btn('profile','Ver descriptivo',k)+'</div>').join('')+'</div>'
 }else{
 if(page===2&&!C.length){view.innerHTML=cvDesk();return}
 let filters=page===2?[['','Todos los CV'],['work','Puesto y rubro'],['direct','Solo el puesto'],['related','Solo el rubro'],['mention','Solo menciones sin contexto'],['yes','Todas las menciones'],['none','Sin menciones'],['flag','Revisar lectura'],['new','Sin seguimiento']]:[['','Todas las etapas'],...stages.slice(1).map(t=>[t,t])]
 view.innerHTML=(page===2?cvDesk():'')+'<div class="filters"><input id="query" placeholder="Buscar por nombre, experiencia o texto…" value="'+esc(search)+'"><select id="job">'+opts([['','Todas las vacantes'],...jobs().filter(([k,j])=>rawNeeded(k,j)||k===job||links().some(l=>l.job===k)).map(([k,j])=>[k,cvLabel(k,j)])],job)+'</select><select id="filter">'+opts(filters,filter)+'</select></div><div id="list"></div>'
 $('#query').oninput=e=>{search=e.target.value;limit=60;list()}
 $('#job').onchange=e=>{job=e.target.value;if(page===2){filter=job?'work':'';zoneFilter=job?'in':'';$('#filter').value=filter}limit=60;list()}
 $('#filter').onchange=e=>{filter=e.target.value;limit=60;list()}
 list()
 }
}

function list(){
 let rows=[],q=norm(search),j=S.jobs[job],targets=searchable()
 if(page===2)return filteredCVs(j,targets,q)
 {
 for(let l of links().sort((a,b)=>(a.date||'z').localeCompare(b.date||'z'))){
 let c=C.find(c=>c.id===l.cv),v=S.jobs[l.job]
 if(!v||job&&job!==l.job||filter&&filter!==l.stage||q&&!norm((c?name(c):l.name)+' '+l.notes+' '+label(v)).includes(q))continue
 rows.push('<div class="item"><div>'+cvHeading(c,l.name)+'<small>'+esc(label(v))+'</small></div><div>'+tag(l.stage)+'<small>'+esc(shortDate(l.date))+'</small></div><div>'+esc(l.notes.slice(0,90))+'</div>'+(c?btn('link','Seguimiento',l.cv+'|'+l.job):btn('link','CV fuera de carpeta',l.cv+'|'+l.job))+'</div>')
 }
 }
 $('#list').innerHTML=(page===2?'<p class="muted">Se buscan menciones literales de experiencia. Verificá el contexto, la disponibilidad y los requisitos con cada persona.</p>':'')+'<div class="bar"><h3>'+rows.length+' resultados</h3>'+(j?btn('profile','Criterios del puesto',job):'')+'</div><div class="box">'+(rows.slice(0,limit).join('')||empty('Sin resultados',C.length?'Probá con otro filtro o vinculá una ficha a una vacante.':'Guardá los CV en la carpeta del escritorio y actualizá la base.',C.length?btn('all','Ver todos los CV'):btn('folder','Abrir carpeta CV')))+'</div>'+(rows.length>limit?btn('more','Mostrar más'):'')
}
function input(t,id,v='',type='text',other=''){return '<label>'+t+'<input type="'+type+'" name="'+id+'" value="'+esc(v)+'" '+other+'></label>'}
function area(t,id,v='',n=3){return '<label>'+t+'<textarea name="'+id+'" rows="'+n+'">'+esc(v)+'</textarea></label>'}
function editJob(k){
 let j=S.jobs[k]||{title:'',site:'',count:1,filled:0,note:''}
 modal('Editar puesto',input('Puesto','title',j.title,'text','required')+input('Sucursal o área','site',j.site,'text','required')+area('Observaciones del puesto','note',j.note)+'<p>Las cantidades se actualizan desde las fichas de búsqueda.</p>',async d=>{
  let id=norm(d.site+' '+d.title);if(k&&id===norm(j.site+' '+j.title))id=k
  if(!norm(d.site)||!norm(d.title)||id!==k&&Object.hasOwn(S.jobs,id))throw Error('Completá puesto y sucursal sin repetir una búsqueda existente.')
  if(k&&terminalRole(d.title)&&jobs().some(([id,j])=>hierarchy(id,j).boss===k))throw Error('Reasigná primero los puestos que dependen de este cargo.')
  d={...j,...d}
  await save(s=>{if(k&&id!==k){
   for(let obj of [s.structure,s.replace])if(obj?.[k]){obj[id]=obj[k];delete obj[k]}
   for(let h of Object.values(s.structure||{}))if(h.boss===k)h.boss=id
   for(let [pid,v] of Object.entries(s.assignments||{}))if(v===k)s.assignments[pid]=id
   for(let r of s.staff||[])if(resolve(r)[0]===k)(s.assignments??={})[staffKey(r)]=id
   delete s.jobs[k];for(let [a,l] of Object.entries(s.links))if(l.job===k){delete s.links[a];l.job=id;s.links[l.cv+'|'+id]=l}
   if(!s.profiles[norm(d.title)]&&profile(j).terms)s.profiles[norm(d.title)]=profile(j)
  }s.jobs[id]=d
  for(let r of s.sgcv.rows)if(r.key===k){
   r.key=id;r.site=d.site;r.title=d.title
   if(r.link)r.link=r.link.split('|')[0]+'|'+id
  }})
  if(job===k&&k){job=id;render()}
 })
}
function editProfile(k){
 let j=S.jobs[k],p=profile(j),file=p.file||''
 modal(j.title,'<p class="muted">Cargá el descriptivo en PDF, Word o imagen. Seleccioná una frase del texto y usá el botón para agregarla a la búsqueda.</p><label>Descriptivo del puesto<input id="desc" type="file" accept=".pdf,.doc,.docx,image/*"></label><div id="filename">'+esc(file)+'</div>'+area('Contenido del descriptivo','desc',p.desc,7)+btn('phrase','＋ Agregar frase seleccionada')+'<div id="suggest"></div>'+area('Experiencia directa · cargos o tareas','direct',roleWords(j)[0],3)+area('Experiencia en el rubro · actividades afines','related',roleWords(j)[1],3)+area('Otras menciones y habilidades','terms',terms(j),3)+'<p class="muted">Los dos primeros campos buscan frases en contexto laboral. El último permite consultar menciones adicionales. Separá criterios con comas y sinónimos con |. Por ejemplo, pastelería | repostería, decoración de tortas. Usá solo requisitos laborales. Los cambios se aplican a todos los CV.</p>',d=>{
  if(!norm(d.direct+d.related+d.terms))throw Error('Agregá al menos un término.')
  return save(s=>s.profiles[norm(j.title)]={...d,file},'Criterios actualizados')
 })
 recommend();$('textarea[name=desc]').oninput=recommend
 $('#desc').onchange=async e=>{
  let f=e.target.files[0];if(!f)return
  let form=$('form'),b=$('.foot button');b.disabled=true;$('#filename').textContent='Leyendo…'
  try{let v=await request('perfil.'+f.name.split('.').pop().toLowerCase(),f)
  if(form!==$('form'))return
  if(!v.text)throw Error('No se detectó texto. Podés pegarlo manualmente.')
  file=f.name;$('#filename').textContent=file+(v.flag?' · Revisá el texto extraído':'');form.querySelector('textarea[name=desc]').value=v.text;recommend()
  }catch(ex){err(ex)}finally{b.disabled=false}
 }
}
function ficha(id){
 let c=C.find(v=>v.id===id),p=person(c),src=text(c)
 let linked=links().filter(l=>l.cv===id).map(l=>l.job)
 let options=jobs().filter(([k,j])=>rawNeeded(k,j)||linked.includes(k)||job===k).sort(([a,x],[b,y])=>Number(b===job)-Number(a===job)||['direct','related','mention','none'].indexOf(evidence(c,x).type)-['direct','related','mention','none'].indexOf(evidence(c,y).type))
 modal('Ficha del CV','<div class="wrap">'+esc(c.file)+' · '+esc(shortDate(c.date))+'</div><div class="row">'+btn('open','Abrir original ↗',id)+btn('retry','Volver a leer',id,'plain')+tag(c.mode,'gray')+'</div>'+(flag(c)?'<div class="hint">Lectura incompleta o breve. Verificá el original y corregí el texto.</div>':'')+'<div class="two">'+input('Nombre para mostrar','name',name(c))+input('Contacto','contact',p.contact??cvContact(src))+'</div><div class="hint"><b>'+esc(readFacts(c).loc.place)+'</b><small>'+esc(readFacts(c).loc.quote)+'</small>'+input('Corregir localidad (dejá vacío para detectar automáticamente)','cvCity',p.cvCity||'')+'</div><details><summary>Ver y corregir texto leído</summary>'+area('Texto usado para las búsquedas','text',src,10)+'<label><input type="checkbox" style="display:inline;width:auto" name="checked" '+(p.checked?'checked':'')+'> Revisé el original</label></details><div class="bar"><h2>Vacantes y evidencias</h2></div><small>Las menciones no confirman experiencia ni disponibilidad. Guardá tus correcciones antes de abrir el seguimiento.</small>'+options.map(([k,j])=>{
 let {found,miss,type}=evidence(c,j),l=S.links[id+'|'+k]
 return '<div class="box pad"><h3>'+esc(cvLabel(k,j))+'</h3><p>'+esc(j.note)+'</p>'+tag(kindLabel[type],type==='mention'?'warm':'')+(l?tag(l.stage,'warm'):'')+(found.map(([w,line])=>'<blockquote><b>'+esc(w)+'</b> · '+esc(proof(c,w,line))+'</blockquote>').join('')||'<p>Sin menciones detectadas.</p>')+(miss.length?'<small>Por verificar · '+esc(miss.join(', '))+'</small>':'')+'<div class="bar">'+btn('link',l?'Editar seguimiento':'Vincular a esta vacante',id+'|'+k)+'</div></div>'
 }).join(''),d=>save(s=>s.people[id]={...d,checked:!!d.checked}),'Guardar ficha')
}
function track(id){
 let [uid,k]=id.split('|'),c=C.find(x=>x.id===uid),j=S.jobs[k],l=S.links[id]||{},who=c?name(c):l.name
 const available=openFor(k)
 const slot=available.length>1?'<label id="slotBox" hidden>Vacante a cubrir<select name="slot">'+opts(available.map(x=>[String(x.line),'N.º '+x.line+' · '+kFmt(x.start)+' · '+(x.motive||x.notes||x.title)]),'')+'</select></label>':''
 modal('Seguimiento',slot+(l.caseLine?btn('editCase','Ver ingreso registrado',l.caseLine):'')+cvHeading(c,who)+'<p>'+esc(label(j))+'</p>'+ (c?btn('cv','Volver a la ficha',uid,'plain'):'')+'<label>Etapa<select name="stage">'+opts(stages.slice(l.stage?0:1).map(t=>[t,t]),l.stage||'En revisión')+'</select></label>'+input('Fecha y hora de entrevista o ingreso','date',l.date,'datetime-local')+area('Sondeo, disponibilidad y próximos pasos','notes',l.notes,5)+(l.history?.length?'<details><summary>Historial de etapas</summary>'+l.history.map(h=>'<p>'+esc(h.at)+' · '+esc(h.stage)+(h.date?' · '+esc(shortDate(h.date)):'')+'</p>').join('')+'</details>':'')+'<div class="hint">Al elegir Ingresó vas a confirmar los datos en la ficha de búsqueda. Si cambiás de etapa después, se reabre ese lugar.</div>',async d=>{
 if(d.stage==='Ingresó'&&l.stage!=='Ingresó'&&!needed(k,j))throw Error(later(k).length?'Podés coordinar entrevistas. El ingreso se habilita al abrirse la vacante.':'Esta vacante ya está cubierta.')
 if(d.stage==='Ingresó'&&links().some(a=>a.cv===uid&&a.job!==k&&a.stage==='Ingresó'))throw Error('Ya figura un ingreso de esta persona en otra búsqueda.')
 if(d.stage==='Sin vincular'&&!confirm('¿Quitar el vínculo y sus notas?'))return
 const slot=caseFor(d.slot)||available[0];delete d.slot
 const value={...l,...d,history:[...(l.history||[]),...(l.stage!==d.stage||l.date!==d.date?[{at:new Date().toLocaleString('es-AR'),stage:d.stage,date:d.date}]:[])],name:who,cv:uid,job:k,included:false}
 if(d.stage==='Ingresó'){
  const target=l.caseLine?caseFor(l.caseLine):slot
  if(!target)throw Error('No hay ficha de búsqueda abierta.')
  return editCase(target.line,'',false,{id,value,name:who,date:d.date})
 }
 if(l.caseLine&&!confirm('Se reabrirá la búsqueda y se quitarán los datos de ingreso y evaluación de esa ficha. ¿Continuar?'))return
 await save(s=>{
  if(l.caseLine){
   const r=s.sgcv.rows.find(x=>x.line===l.caseLine)
   Object.assign(r,{status:'Abierta',hire:'',end:'',chosen:'',exit:'',reason:'',trial:''})
   delete r.link;delete value.caseLine
  }
  if(d.stage==='Sin vincular')delete s.links[id];else s.links[id]=value
  if(d.stage==='Entrevista'&&available.length===1){
   const r=s.sgcv.rows.find(x=>x.line===available[0].line)
   if(!r.interviews.split('\n').some(t=>norm(t)===norm(who)))r.interviews=[r.interviews,who].filter(Boolean).join('\n')
  }
  refreshJobs(s)
 })
 })
 const stage=dlg.querySelector('[name=stage]')
 stage.onchange=()=>{if($('#slotBox'))$('#slotBox').hidden=stage.value!=='Ingresó';if(stage.value==='Ingresó'&&l.stage!=='Ingresó')dlg.querySelector('[name=date]').value=''}
}
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&chartWide&&!dlg.open){chartWide=false;orgHome()}})
document.addEventListener('click',async e=>{
 const b=e.target.closest('button[data-a]');if(!b)return
 let {a,id}=b.dataset
 try{switch(a){
 case 'staff':$('#staff').click();break
 case 'suggest':{let t=$('textarea[name=terms]');t.value+='\n'+id;b.remove();break}
 case 'only':orgOpen=!orgOpen;orgHome();break
 case 'clearOrg':orgSector=orgArea=orgQuery='';orgOpen=false;orgHome();break
 case 'assign':assign(id);break
 case 'unlinked':staffFilter='pending';staffSearch='';go(5);break
 case 'divisionMap':if(chartScope==='Fábrica'&&['Producción','Calidad'].includes(id))chartStack.push([chartScope,chartFocus,chartAll]);else chartReset();chartScope=id;orgMode='map';orgHome();break
 case 'pdvMap':chartReset();chartScope='Puntos de venta';orgMode='map';orgHome();break
 case 'chart':chartReset();orgMode='map';orgHome();break
 case 'openBranch':mapOpen(id);break
 case 'personsTab':orgMode='people';orgHome();break
 case 'rolesTab':orgMode='roles';orgHome();break
 case 'changeLine':changeLine(id);break
 case 'focusPerson':case 'rootTree':case 'pendingTree':case 'wholeTree':case 'branches':
  focusId=id;pendingOnly=a==='pendingTree';peopleQuery=a==='wholeTree'?'*':a==='branches'?'#':'';orgMode='people';orgHome();window.scrollTo(0,0);break
 case 'team':showTeam(id);break
 case 'go':go(id);break
 case 'resetGrid':areaFilter=stateFilter=generalQuery='';gridScroll={};general();break
 case 'job':jobCases(id);break
 case 'browse':go(2,id,'work');break
 case 'match':go(2,id,'work');break
 case 'verify':go(2,id,'work');zoneFilter='check';list();break
 case 'cities':citySettings();break
 case 'zone':zoneFilter=id;limit=60;list();break
 case 'resetCV':go(2,job);break
 case 'all':go(2);break
 case 'interviews':go(3,'','Entrevista');break
 case 'review':go(2,'','flag');break
 case 'profile':editProfile(id);break
 case 'phrase':{let t=$('textarea[name=desc]'),v=t.value.slice(t.selectionStart,t.selectionEnd).trim()
 if(!v)throw Error('Seleccioná una palabra o frase del descriptivo.')
 $('textarea[name=terms]').value+='\n'+v;$('#error').textContent='';break}
 case 'previewCV':previewCV();break
 case 'cv':ficha(id);break
 case 'link':track(id);break
 case 'open':await request('open',{name:C.find(x=>x.id===id).file,id});break
 case 'retry':{if(!confirm('Se leerá de nuevo el original. ¿Reemplazar el texto corregido?'))break
 b.disabled=true;await request('read',{name:C.find(x=>x.id===id).file,force:true});await load();await save(s=>{if(s.people[id]){delete s.people[id].text;delete s.people[id].checked}});ficha(id);break}
 case 'close':dlg.close();break
 case 'more':limit+=60;list();break
 case 'import':go(page===8?7:8);break
 case 'newCase':editCase('',id);break
 case 'editCase':editCase(id);break
 case 'retro':editCase('','',true);break
 case 'clearCases':resetCases();casesPage();break
 case 'catalog':editJob(id);break
 case 'folder':await request('folder');break
 case 'scan':await scan();break
 case 'backup':await request('backup');toast('Respaldo de datos creado. Conservá aparte la carpeta CV.');break
 }}catch(ex){b.disabled=false;err(ex)}
})
$('[data-a=scan]').innerHTML=icon(5)+'Actualizar CV'
setInterval(()=>request('ping').catch(()=>$('#status').textContent='Sin conexión local. Volvé a abrir la aplicación.'),60000)
function checkDay(){
 if(S&&!document.hidden&&!dlg.open&&calendarDay!==kToday())render()
}
setInterval(checkDay,30000)
document.addEventListener('visibilitychange',checkDay)
dlg.addEventListener('close',checkDay)
async function checkInbox(){
 if(!S||document.hidden||dlg.open||scanning||![0,2].includes(page)||document.activeElement.matches('input,textarea,select'))return
 try{await scan(true)}catch(e){toast('No se pudo revisar la carpeta. Usá Actualizar CV.')}
}
setInterval(checkInbox,60000)
load().then(()=>scan()).catch(err)

function recommend(){
 let src=' '+norm($('textarea[name=desc]').value)+' ',now=' '+norm($('textarea[name=terms]').value)+' '
 let concepts=[...new Set([...Object.values(dict).flatMap(x=>x.split(/[,|]/).map(s=>s.trim())),...'control de stock,atención al público,armado de pedidos,reposición,control de calidad,manejo de personal,capacitación de personal,gestión de equipos,cierre de caja,ventas,apertura y cierre,inventarios,indicadores de gestión,coordinación de equipos,seguridad alimentaria,inocuidad,BPM,POES,HACCP,limpieza y desinfección,utensilios,producción,gastronomía,helados,chocolatería,panadería,amasado,horneado,cámara de frío,cadena de frío,maquinaria,excel,sistema de gestión,turnos rotativos,mantenimiento preventivo,logística,almacén,manejo de alimentos,cocina industrial,despacho,control de mercadería,supervisión de equipos,coordinación de personal,liderazgo,franquicias'.split(',')])]
 let picked=concepts.filter(t=>src.includes(' '+norm(t)+' ')&&!now.includes(' '+norm(t)+' '))
 $('#suggest').innerHTML=picked.length?'<div class="hint"><p>Sumá términos encontrados en el descriptivo</p>'+picked.map(t=>btn('suggest','＋ '+esc(t),t,'plain')).join('')+'</div>':''
}
$('#staff').onchange=async e=>{
 let f=e.target.files[0];e.target.value='';if(!f)return
 try{
 let sheets=await request('nomina',f),people=[]
 let lr=sheets.find(x=>norm(x.title)==='legajos')?.rows
 if(lr){
 let h=lr[0].map(norm),get=(r,t)=>String(r[h.indexOf(t)]||'').trim()
 if(!['legajo','empleado','sector','sucursal','puesto','estado','fecha baja','empresa'].every(t=>h.includes(t)))throw Error('Faltan columnas en Legajos. Revisá el formato.')
 people=lr.slice(1).filter(r=>norm(get(r,'estado'))==='activo'&&!get(r,'fecha baja')&&norm(get(r,'empresa'))==='gianduia').map(r=>({id:get(r,'legajo'),name:get(r,'empleado'),sector:get(r,'sector'),site:get(r,'sucursal'),role:get(r,'puesto')}))
 if(!people.length||people.some(r=>!r.id||!r.name)||new Set(people.map(r=>r.id)).size!==people.length)throw Error('Revisá los legajos activos, faltantes o duplicados.')
 return modal('Actualizar legajos','<p>'+people.length+' activos de Gianduia sin fecha de baja. Se conservan las vinculaciones manuales por legajo. No se cambian las vacantes.</p>',()=>save(s=>{s.staff=people;s.staffFile=f.name}),'Actualizar nómina')
 }
 modal('Importar nómina','<p>Se guardan solo los campos que elijas. Usá una hoja con personal activo. Esta carga reemplaza la nómina anterior.</p><label>Hoja<select id="sheet">'+opts(sheets.map((s,i)=>[i,s.title]),0)+'</select></label><label>Fila de títulos<select id="header"></select></label><div id="mapping"></div><div id="sample"></div>',async()=>{
 if(!people.length)throw Error('Seleccioná las columnas y revisá la vista previa.')
 await save(s=>{s.staff=people;s.staffFile=f.name})
 },'Confirmar nómina')
 function sheet(){
 let rows=sheets[$('#sheet').value].rows
 $('#header').innerHTML=opts(rows.slice(0,30).map((r,i)=>[i,(i+1)+' · '+r.filter(Boolean).join(' · ').slice(0,72)]),0)
 header()
 }
 function header(){
 let row=sheets[$('#sheet').value].rows[$('#header').value]
 let fields=[['Nombre o apellido',/nombre|apellido/],['Segundo campo de nombre (opcional)',/^$/],['Área o sucursal',/sucursal|sector|area|local|establecimiento/],['Puesto',/puesto|funcion|cargo|categoria/]]
 $('#mapping').innerHTML=fields.map(([t,re],n)=>'<label>'+t+'<select id="col'+n+'">'+opts([['','Elegir…'],...row.map((s,i)=>[i,s||'Columna '+(i+1)])],n===1?'':row.findIndex(s=>re.test(norm(s))))+'</select></label>').join('')
 $('#mapping').onchange=sample;sample()
 }
 function sample(){
 let cols=[0,1,2,3].map(n=>$('#col'+n).value),rows=sheets[$('#sheet').value].rows.slice(+$('#header').value+1)
 people=[]
 if(!cols[0]||new Set(cols.filter(Boolean)).size!==cols.filter(Boolean).length){$('#sample').textContent='Elegí columnas distintas.';return}
 people=rows.filter(r=>r[cols[0]]).map(r=>({name:[r[cols[0]],r[cols[1]]].filter(Boolean).join(' '),site:r[cols[2]]||'',role:r[cols[3]]||''}))
 $('#sample').innerHTML='<b>'+people.length+' filas · Vista previa</b>'+people.slice(0,4).map(x=>'<p>'+esc([x.name,x.site,x.role].join(' · '))+'</p>').join('')+'<small>Se revisan las primeras 5.010 filas y 80 columnas.</small>'
 }
 $('#sheet').onchange=sheet;$('#header').onchange=header;sheet()
 }catch(ex){err(ex)}
}

let areaFilter='',stateFilter='',generalQuery='',gridScroll={}
const admissions=k=>links().filter(l=>l.job===k&&l.stage==='Ingresó'&&!l.included).length
function general(){
 let sites=[...new Set(jobs().map(([,j])=>j.site))]
 if(!sites.includes(areaFilter))areaFilter=''
 view.innerHTML='<div class="between"><h2>Vacantes e ingresos</h2>'+btn('job','＋ Nueva vacante','','cta')+'</div><div class="filters"><input id="gq" type="search" placeholder="Buscar puesto u observación" value="'+esc(generalQuery)+'"><select id="gs">'+opts([['','Todas las sucursales y áreas'],...sites.map(x=>[x,x])],areaFilter)+'</select><select id="gt">'+opts([['','Todos los estados'],['open','Por cubrir'],['done','Cubiertas'],['zero','Sin vacantes']],stateFilter)+'</select>'+btn('resetGrid','Limpiar','','plain')+'</div><div id="grids"></div>'
 function change(){generalQuery=$('#gq').value;areaFilter=$('#gs').value;stateFilter=$('#gt').value;gridScroll={};drawGrid()}
 $('#gq').oninput=$('#gs').onchange=$('#gt').onchange=change
 drawGrid()
}
function drawGrid(){
 const members=indexTeam().team
 const rows=jobs().map(([k,j])=>({k,j,n:j.count-later(k).length,m:j.filled+admissions(k),left:needed(k,j)})).filter(({j,left,n})=>
 (!areaFilter||areaFilter===j.site)&&norm(j.site+' '+j.title+' '+j.note).includes(norm(generalQuery))&&(!stateFilter||(stateFilter==='open'?left:stateFilter==='done'?n>0&&!left:!n)))
 const sum=(a,x)=>a.reduce((s,r)=>s+r[x],0)
 const amounts=a=>['n','m','left'].map(x=>'<td>'+sum(a,x)+'</td>').join('')
 function row({k,j,n,m,left}){
  let name=esc(j.title)+(k.endsWith(' #2')?' <small>2.ª fila</small>':'')
  return '<tr class="'+(left?'vacant':n?'complete':'idle')+'" data-key="'+esc(k)+'"><td>'+btn('job',name,k,'position')+typeSummary(openFor(k))+(later(k).length?tag('Programadas · '+later(k).length,'warm'):'')+btn('team',(members[k]||[]).length+((members[k]||[]).length===1?' vinculado':' vinculados'),k,'stafflink')+'</td><td>'+n+'</td><td>'+m+'</td><td>'+(left?btn('match',String(left),k,'balance'):'0')+'</td><td>'+esc(j.note)+'</td></tr>'
 }
 function block(title,a,id){
  if(!a.length)return ''
  let grouped=new Map()
  for(let r of a){let site=r.j.site;if(!grouped.has(site))grouped.set(site,[]);grouped.get(site).push(r)}
  return '<article class="matrix"><div class="between"><h3>'+title+'</h3>'+tag(sum(a,'left')+' por cubrir','warm')+'</div><div class="ledger" id="'+id+'"><table><thead><tr><th>Puesto</th><th>Vacantes</th><th>Ingresos</th><th>Saldo</th><th>Observaciones</th></tr></thead><tbody>'+[...grouped].map(([site,b])=>(id==='factory'?'':'<tr class="district"><th scope="row">'+esc(site)+'</th>'+amounts(b)+'<td></td></tr>')+b.map(row).join('')).join('')+'</tbody><tfoot><tr><th>Total</th>'+amounts(a)+'<td></td></tr></tfoot></table></div></article>'
 }
 $('#grids').innerHTML='<div class="summary"><span><b>'+rows.length+'</b> filas</span><span><b>'+sum(rows,'n')+'</b> vacantes</span><span><b>'+sum(rows,'m')+'</b> ingresos</span><span><b>'+sum(rows,'left')+'</b> por cubrir</span></div><p class="muted gridTip">Tocá el puesto para editarlo o el saldo destacado para ver los CV con coincidencias.</p>'+(rows.length?'<div class="blocks">'+block('Punto de venta y supervisión',rows.filter(r=>norm(r.j.site)!=='fabrica'),'stores')+block('Fábrica',rows.filter(r=>norm(r.j.site)==='fabrica'),'factory')+'</div>':empty('Sin resultados','Probá con otro puesto o limpiá los filtros.'))
 document.querySelectorAll('.ledger').forEach(e=>{e.scrollTop=gridScroll[e.id]||0;e.onscroll=()=>gridScroll[e.id]=e.scrollTop})
}


let orgArea='',orgQuery='',orgOpen=false,orgSector=''
function sectorFor(j){
 if(norm(j.site)!=='fabrica')return j.site
 const t=norm(j.title)
 for(let [pattern,title] of [[/planta|supervisor de produccion|ingeniero produccion/,'Dirección y producción'],[/calidad/,'Calidad'],[/compras/,'Compras'],[/mantenimiento/,'Mantenimiento'],[/administra/,'Administración'],[/rrhh/,'RRHH'],[/logistica|losgistica|almacen/,'Logística y almacén'],[/pasteleria|pizzero/,'Pastelería'],[/paleta/,'Paletas'],[/semielaborados/,'Semielaborados'],[/limpieza/,'Limpieza'],[/chocolateria/,'Chocolatería'],[/investigacion/,'Investigación y desarrollo'],[/pasta|popolo/,'Pastas Popolo'],[/helado|bachero|asistente de produccion/,'Helados']])if(pattern.test(t))return title
 return 'Otros'
}
function hierarchy(k,j){
 let sector=sectorFor(j),t=norm(j.title),factory=norm(j.site)==='fabrica',boss=''
 if(factory){
 let leaders={'Calidad':'supervisor de calidad','Compras':'encargado de compras','Mantenimiento':'ingeniero mantenimiento','Administración':'encargado de administracion','RRHH':'encargado de rrhh','Logística y almacén':'encargado de logistica','Pastelería':'encargado de pasteleria','Paletas':'encargado de paletas'}
 let head=leaders[sector],production=['Helados','Pastelería','Paletas','Chocolatería','Pastas Popolo','Semielaborados'].includes(sector)
 if(head&&t!==head)boss='fabrica '+head
 else if(production)boss='fabrica supervisor de produccion'
 else if(t!=='jefe de planta'&&!['Administración','RRHH'].includes(sector))boss='fabrica jefe de planta'
 }else if(norm(j.site)==='supervision'){
 if(!t.startsWith('supervisor general'))boss='supervision supervisor general punto de venta'
 }else boss=t==='encargado general'?'supervision supervisor de punto de venta':norm(j.site)+' encargado general'
 if(!S.jobs[boss]||boss===k)boss=''
 return {sector,boss,...S.structure?.[k]}
}
function staffKey(r){return r.id||norm(r.name+' '+r.site+' '+r.role)}
function resolve(r){
 if(r.caseKey)return [r.caseKey,'Ingreso confirmado']
 let custom=S.assignments?.[staffKey(r)]
 if(custom!==undefined&&(!custom||S.jobs[custom]))return [custom,'Manual']
 let a=norm(r.site),t=norm(r.role),sec=norm(r.sector||'')
 if(a==='sucursales')a='supervision'
 if(sec==='semielaborados'&&t==='asistente de produccion')return ['','Sector específico']
 let direct=a+' '+t
 if(Object.hasOwn(S.jobs,direct))return [direct,'Coincidencia directa']
 let aliases={'despachante de helados':'despachante','encargada general':'encargado general','sub encargado tn':'sub encargado turno noche','sub encargada tn':'sub encargado turno noche','sub encargado tm':'sub encargado turno manana','fabricante de helados':a==='fabrica'?'fabricante de helados fabrica':'fabricante de helado','operario de paletas part time':'operario de paletas','operario de almacen camara':'operario de almacen','cocinero de helados':'cocinero de helado','responsable de logistica':'encargado de logistica','responsable de administracion':'encargado de administracion','responsable de pasteleria':'encargado de pasteleria','responsable de paletas':'encargado de paletas','coordinadora general pto vta':'supervisor general punto de venta','analista de investigacion y desarrollo':'investigacion y desarrollo i d'}
 let k=a+' '+aliases[t]
 return S.jobs[k]?[k,'Equivalencia a revisar']:['','Sin vincular']
}
function indexTeam(){
 let team={},unlinked=[]
 for(let r of S.staff||[]){
  let [k,why]=resolve(r)
  if(k)(team[k]??=[]).push({...r,why})
  else unlinked.push(r)
 }
 return {team,unlinked}
}
function suggestedReplacement(k,r){
 let j=S.jobs[k],note=norm(j.note)
 if(!needed(k,j)||openFor(k).every(x=>x.vacType))return false
 let candidate=note.match(/^(?:por|reemplazo (?:de|por)) ([a-z]{3,})(?: |$)/)?.[1]
 return !!candidate&&norm(r.name).split(' ').includes(candidate)
}
function caseReplacement(k,r){return openFor(k).some(x=>x.vacType==='Reemplazo'&&norm(x.replaces||'')===norm(r.name))}
function replacement(k,r){return caseReplacement(k,r)||(S.replace?.[k]||[]).includes(staffKey(r))}
function showTeam(k){
 let {team}=indexTeam(),a=team[k]||[],j=S.jobs[k],h=hierarchy(k,j)
 let options=jobs().filter(([id,j])=>id!==k&&!terminalRole(j.title)).sort((a,b)=>Number(b[1].site===j.site)-Number(a[1].site===j.site)||a[1].title.localeCompare(b[1].title,'es')).map(([id,v])=>[id,label(v)])
 let people=a.map((r,i)=>'<div class="staffline"><div><b>'+esc(r.name)+'</b>'+btn('changeLine','Dependencias',staffKey(r),'plain')+'<small>'+esc(personTitle(r))+' · '+esc(r.sector||r.site)+' · '+esc(r.why)+'</small>'+(suggestedReplacement(k,r)&&!replacement(k,r)?tag('Posible reemplazo · verificar','warm'):'')+'</div><label><input type="checkbox" name="r'+i+'" '+(caseReplacement(k,r)?'checked disabled':replacement(k,r)?'checked':'')+'> Reemplazo</label></div>').join('')
 modal(j.title,'<p>'+esc(j.site)+' · '+a.length+(a.length===1?' vinculado · ':' vinculados · ')+needed(k,j)+' por cubrir</p><div class="hint">'+esc(j.note||'Sin observaciones')+'</div><div class="row">'+btn('job','Editar vacante',k)+btn('match','CV con menciones',k)+'</div><div class="box pad"><h3>Personal activo</h3>'+(k==='fabrica socio gerente'?'<p>Dirección compartida · '+jointName()+'</p>':'')+(people||'<p>Sin personas vinculadas. Revisá la pestaña Nómina.</p>')+'<small>Los reemplazos indicados en una ficha se editan desde Búsquedas. Marcá únicamente reemplazos confirmados. Esto no da de baja a nadie ni agrega vacantes.</small></div>'+input('Sector','sector',h.sector,'text','required')+'<label>Depende de<select name="boss">'+opts([['','Sin dependencia definida'],...options],h.boss)+'</select></label><small>Esta relación es entre puestos. Los responsables de cada persona se editan en Dependencias.</small>',async d=>{
 if(d.boss&&terminalRole(S.jobs[d.boss].title))throw Error('Un puesto operativo no puede tener personas a cargo.')
 let seen=new Set([k]),b=d.boss
 while(b&&S.jobs[b]){if(seen.has(b))throw Error('La dependencia formaría un círculo. Elegí otro puesto.');seen.add(b);b=hierarchy(b,S.jobs[b]).boss}
 let ids=a.filter((r,i)=>d['r'+i]).map(staffKey)
 if(ids.length>j.count)throw Error('Primero aumentá la cantidad de vacantes para registrar esos reemplazos.')
 await save(s=>{(s.structure??={})[k]={sector:d.sector.trim()||h.sector,boss:d.boss};(s.replace??={})[k]=ids})
 })
}
function org(){
 let {team,unlinked}=indexTeam()
 let items=jobs().map(([k,j])=>({k,j,...hierarchy(k,j),list:team[k]||[],left:needed(k,j),group:norm(j.site)==='fabrica'?'Fábrica':'Punto de venta'}))
 let sectors=[...new Set(items.filter(x=>!orgArea||x.group===orgArea).map(x=>x.sector))]
 if(!sectors.includes(orgSector))orgSector=''
 view.innerHTML='<div class="between"><h2>Gianduia · Estructura y dotación</h2>'+btn('unlinked',unlinked.length+' sin vincular','','plain')+'</div><div class="filters"><input id="oq" type="search" placeholder="Buscar persona, puesto o sector…" value="'+esc(orgQuery)+'"><select id="oa">'+opts([['','Toda la empresa'],['Fábrica','Fábrica'],['Punto de venta','Punto de venta']],orgArea)+'</select><select id="os">'+opts([['','Todos los sectores'],...sectors.map(x=>[x,x])],orgSector)+'</select>'+btn('only',orgOpen?'Ver todos':'Solo por cubrir','',orgOpen?'cta':'')+btn('clearOrg','Limpiar','','plain')+'</div><div id="orgbody"></div>'
 $('#oa').onchange=e=>{orgArea=e.target.value;orgSector='';orgHome()}
 $('#os').onchange=e=>{orgSector=e.target.value;draw()}
 $('#oq').oninput=e=>{orgQuery=e.target.value;draw()}
 function draw(){
 let q=norm(orgQuery),rows=items.filter(x=>(!orgArea||x.group===orgArea)&&(!orgSector||x.sector===orgSector)&&(!orgOpen||x.left)&&norm([x.j.title,x.j.site,x.sector,...x.list.map(r=>r.name+' '+r.role)].join(' ')).includes(q))
 let sum=a=>a.reduce((n,x)=>n+x.left,0),count=a=>a.reduce((n,x)=>n+x.list.length,0)
 let out='<div class="summary"><span><b>'+(S.staff||[]).length+'</b> activos en nómina</span><span><b>'+rows.length+'</b> puestos</span><span><b>'+count(rows)+'</b> vinculados</span><span><b>'+sum(rows)+'</b> por cubrir</span></div><p class="muted gridTip">Las líneas de esta vista agrupan puestos. Para consultar o editar responsables por legajo, usá Personas y dependencias.</p>'
 for(let g of ['Punto de venta','Fábrica']){
 let group=rows.filter(x=>x.group===g);if(!group.length)continue
 out+='<div class="orghead">'+esc(g)+' · '+count(group)+' vinculados · '+sum(group)+' por cubrir</div><div class="treegrid">'
 let groups=[...new Set(group.map(x=>x.sector))].sort((a,b)=>Number(b==='Supervisión')-Number(a==='Supervisión')||Number(b==='Dirección y producción')-Number(a==='Dirección y producción')||sum(group.filter(x=>x.sector===b))-sum(group.filter(x=>x.sector===a)))
 for(let s of groups){
 let part=group.filter(x=>x.sector===s),ids=new Set(part.map(x=>x.k)),seen=new Set()
 function node(x){
 if(seen.has(x.k))return ''
 seen.add(x.k)
 let children=part.filter(y=>y.boss===x.k),names=(x.k==='fabrica socio gerente'&&!x.list.some(r=>staffKey(r)===staffKey(partnerRecord()))?[...x.list,partnerRecord()]:x.list).map(r=>esc(r.name)+(norm(r.sector)==='oficina'?' · Oficina':'')+(replacement(x.k,r)?' · reemplazo':suggestedReplacement(x.k,r)?' · verificar':'')).join('<br>')
 let parent=x.boss&&!ids.has(x.boss)&&S.jobs[x.boss]?'Reporta a '+S.jobs[x.boss].title:''
 return '<li>'+(parent?'<small class="parent">↳ '+esc(parent)+'</small>':'')+'<button class="node '+(x.left?'hot':'')+'" data-a="team" data-id="'+esc(x.k)+'"><span>'+esc(x.j.title)+'</span><small>'+(x.k==='fabrica socio gerente'?'2 socios':x.list.length+(x.list.length===1?' vinculado':' vinculados'))+(x.left?' · '+x.left+' por cubrir':' · 0 vacantes')+'</small>'+(x.list.some(r=>replacement(x.k,r)||suggestedReplacement(x.k,r))?'<small>Reemplazo · revisar ficha</small>':'')+'</button>'+(names?'<details '+(q||orgSector||s==='Mantenimiento'?'open':'')+'><summary>Ver equipo</summary>'+names+'</details>':'')+(children.length?'<ul>'+children.map(node).join('')+'</ul>':'')+'</li>'
 }
 out+='<section class="tree"><div class="between"><h3>'+esc(s)+'</h3>'+tag(sum(part)+' por cubrir',sum(part)?'warm':'gray')+'</div><ul>'+part.filter(x=>!ids.has(x.boss)).sort((a,b)=>Number(!b.boss)-Number(!a.boss)||b.list.length-a.list.length).map(node).join('')+part.map(node).join('')+'</ul></section>'
 }
 out+='</div>'
 }
 let other=unlinked.filter(r=>(!orgArea||(norm(r.site)==='fabrica'?'Fábrica':'Punto de venta')===orgArea)&&(!orgSector||[norm(r.site),norm(r.sector)].includes(norm(orgSector)))&&norm([r.name,r.site,r.role,r.sector].join(' ')).includes(q))
 if(!orgOpen&&other.length){
 let sectors=new Map()
 for(let r of other){
 let key=norm(r.site)==='fabrica'?'Fábrica · '+(r.sector||'Otros'):r.site
 if(!sectors.has(key))sectors.set(key,[])
 sectors.get(key).push(r)
 }
 out+='<div class="orghead">Otros puestos y turnos por vincular · '+other.length+'</div><div class="treegrid">'+[...sectors].map(([key,a])=>'<section class="tree"><h3>'+esc(key)+'</h3>'+[...new Set(a.map(r=>r.role))].map(t=>'<details '+(q?'open':'')+'><summary>'+esc(t)+' ('+a.filter(r=>r.role===t).length+')</summary>'+a.filter(r=>r.role===t).map(r=>btn('assign',esc(r.name),String(S.staff.indexOf(r)),'plain')).join('')+'</details>').join('')+'</section>').join('')+'</div>'
 }
 $('#orgbody').innerHTML=out+(!rows.length&&!other.length?empty('Sin resultados','Probá con otro filtro.'):'')
 }
 draw()
}
let staffFilter='',staffSearch=''
function personnel(){
 let a=S.staff||[],{unlinked}=indexTeam()
 view.innerHTML='<div class="between"><h2>'+a.length+' personas activas</h2>'+btn('staff','Importar nómina .xlsx','','cta')+'</div><p class="muted">'+esc(S.staffFile)+' · '+(a.length-unlinked.length)+' vinculadas · '+unlinked.length+' sin vincular</p><div class="filters"><input id="personQ" type="search" placeholder="Persona, sucursal o puesto" value="'+esc(staffSearch)+'"><select id="personF">'+opts([['','Toda la nómina'],['pending','Sin vincular'],['review','Equivalencias a revisar'],['replace','Reemplazos y posibles reemplazos']],staffFilter)+'</select></div><div id="persons"></div>'
 function draw(){
 let out=[]
 a.forEach((r,i)=>{
 let [k,why]=resolve(r),j=S.jobs[k],rep=j&&replacement(k,r),possible=j&&suggestedReplacement(k,r)
 if(staffFilter==='pending'&&j||staffFilter==='review'&&!why.startsWith('Equivalencia')||staffFilter==='replace'&&!rep&&!possible||!searchMatch([r.name,personTitle(r),r.site,r.sector,j?.site,j?.title,mapArea(r)].join(' '),staffSearch))return
 out.push('<div class="item"><div><b>'+esc(r.name)+'</b><small>'+esc(r.site)+(norm(r.site)!==norm(mapArea(r))?' · '+esc(mapArea(r)):'')+'</small></div><div>'+esc(personTitle(r))+'<small>'+esc(why)+'</small></div><div>'+(j?btn('team',esc(j.title),k,'plain')+'<small>'+esc(j.site)+'</small>':tag('Sin vincular','gray'))+(rep?tag('Reemplazo confirmado'):possible?tag('Por confirmar','warm'):'')+'</div>'+'<div>'+btn('assign',j?'Cambiar puesto':'Asignar puesto',String(i))+btn('changeLine','Dependencias',staffKey(r),'plain')+'</div>'+'</div>')
 })
 $('#persons').innerHTML='<b>'+out.length+' resultados</b><div class="box">'+out.join('')+'</div>'
 }
 $('#personQ').oninput=e=>{staffSearch=e.target.value;draw()}
 $('#personF').onchange=e=>{staffFilter=e.target.value;draw()};draw()
}
function assign(i){
 let r=S.staff[+i],id=staffKey(r),[k]=resolve(r),current=S.jobs[k]
 let sites=[...new Set(jobs().map(([,j])=>j.site))].sort((a,b)=>a.localeCompare(b,'es'))
 let original=norm(r.site)==='sucursales'?'supervision':norm(r.site)
 let chosen=current?.site||sites.find(s=>norm(s)===original)||''
 let info='<div class="hint"><b>Según el legajo</b><br>'+esc([r.site,r.sector,r.role].filter(Boolean).join(' · '))+'</div>'
 let form=info+'<label>Sucursal<select name="branch" required>'+opts([['','Elegí la sucursal'],...sites.map(s=>[s,s])],chosen)+'</select></label><label>Puesto<select name="target" required></select></label><div id="choice"></div><div id="custom" hidden>'+input('Nombre del puesto','roleTitle','','text','maxlength="110"')+'<label>Sector<input name="areaName" list="areas" maxlength="80"><datalist id="areas"></datalist></label><label>Depende de<select name="manager"></select></label><small>El puesto se crea sin vacantes abiertas. Después podés editarlo en General.</small></div><p class="muted">Esta asignación conserva el legajo original y no cambia los cupos.</p>'
 modal(r.name,form,async d=>{
  let target=d.target
  if(target==='@none')target=''
  await save(s=>{
   if(target==='@new'){
    let title=d.roleTitle.trim().replace(/\s+/g,' '),sector=d.areaName.trim()
    if(!norm(title)||!norm(sector))throw Error('Completá el puesto y el sector.')
    target=norm(d.branch+' '+title)
    if(Object.hasOwn(s.jobs,target))throw Error('Ese puesto ya existe. Elegilo en el desplegable.')
    s.jobs[target]={site:d.branch,title,count:0,filled:0,note:''}
    ;(s.structure??={})[target]={sector,boss:d.manager}
   }
   if(target&&s.jobs[target]?.site!==d.branch)throw Error('Elegí un puesto de la sucursal indicada.')
   ;(s.assignments??={})[id]=target
   if(target!==k&&s.chartTitles)delete s.chartTitles[id]
   if(target!==k&&s.replace?.[k])s.replace[k]=s.replace[k].filter(x=>x!==id)
  },target?'Puesto asignado':'Vínculo quitado')
 },'Guardar asignación')
 const f=dlg.querySelector('form').elements
 function preview(){
  let target=f.target.value,create=target==='@new',j=S.jobs[target]
  $('#custom').hidden=!create
  for(let e of [f.roleTitle,f.areaName,f.manager])e.disabled=!create
  f.roleTitle.required=f.areaName.required=create
  let h=j&&hierarchy(target,j)
  $('#choice').innerHTML=j?'<div class="box pad"><div class="cap">Sector</div><b>'+esc(h.sector)+'</b>'+(h.boss&&S.jobs[h.boss]?'<p>Depende de '+esc(S.jobs[h.boss].title)+'</p>':'')+'<small>'+needed(target,j)+' por cubrir</small></div>':target==='@none'?'<p>Se quitará la asignación actual.</p>':''
 }
 function update(){
  let site=f.branch.value
  let subset=jobs().filter(([,j])=>j.site===site).sort((a,b)=>a[1].title.localeCompare(b[1].title,'es'))
  let roles=subset.map(([key,j])=>[key,j.title+(key.endsWith(' #2')?' (2)':'')])
  f.target.innerHTML=opts([['',site?'Elegí un puesto':'Elegí primero la sucursal'],['@new','＋ Crear y asignar puesto'],...roles,...(k?[['@none','Quitar asignación']]:[])],site===current?.site?k:'')
  f.target.disabled=!site
  f.manager.innerHTML=opts([['','Sin dependencia definida'],...roles.filter(([id])=>!terminalRole(S.jobs[id].title))],'')
  let sectors=[...new Set(subset.map(([key,j])=>hierarchy(key,j).sector))]
  $('#areas').innerHTML=sectors.map(v=>'<option value="'+esc(v)+'"></option>').join('')
  f.areaName.value=site===chosen&&norm(site)==='fabrica'?(sectors.find(v=>norm(v)===norm(r.sector))||r.sector||''):site==='Fábrica'?'':site
  preview()
 }
 f.branch.onchange=update;f.target.onchange=preview;update()
}

let orgMode='map',focusId='',peopleQuery='',pendingOnly=false
function terminalRole(title){
 return /\boperari[oa]s?\b/.test(norm(title))||/^(bachero|despachante|cajero|barista|seguridad|ayudante|fabricante|cocinero|asistente|pasante)\b/.test(norm(title))
}
function canManage(r){
 if(S.reporting?.leadExceptions?.[staffKey(r)])return true
 return !terminalRole(r.role)&&(['oficina','supervisor'].includes(norm(r.sector))||/\b(gerente|responsable|encargado|encargada|supervisor|coordinadora|coordinador|analista|referente|lider)\b/.test(norm(r.role)))
}
function personTitle(r){
 if(S.chartTitles?.[staffKey(r)])return S.chartTitles[staffKey(r)]
 let [key]=resolve(r),j=S.jobs[key]
 if(norm(r.sector)==='mantenimiento'||key==='fabrica supervisor de mantenimiento y manufactura')return j?.title||r.role
 let s=r.role||j?.title||'Puesto sin informar';if(norm(s)==='responsable producion popolo')return 'Responsable de producción Popolo'
 return s.slice(0,1).toUpperCase()+s.slice(1).toLowerCase().replace(/\b(rrhh|pcp|tn|tm|pto)\b/g,w=>w.toUpperCase()).replace('administracion','administración').replace('produccion','producción').replace('logistica','logística')
}
function partnerRecord(){return S.reporting?.partner||{id:'org-joint-partner',name:'Segundo socio gerente',role:'Socio gerente',sector:'Dirección',site:'Fábrica'}}
function jointName(){return [S.staff.find(r=>staffKey(r)===S.reporting?.root)?.name||'Socio gerente',partnerRecord().name].join(' y ')}
const pastryShifts=['Turno mañana','Turno intermedio','Turno tarde']
const pastry=r=>norm(mapArea(r))==='pasteleria'
function pastryRole(r){return personTitle(r).replace(/pasteleria/ig,'pastelería')}
function shiftOf(r){
 return r.caseShift||S.reporting?.shifts?.[staffKey(r)]||''
}
function hiringShift(row){
 if(row.orgShift!==undefined)return row.orgShift
 const t=norm(row.notes||'')
 const hits=pastryShifts.filter(x=>t.includes(norm(x).split(' ')[1]))
 return hits.length===1?hits[0]:''
}
function orgRoster(){
 const original=S.staff||[],list=original.map(r=>({...r}))
 const nameKey=s=>norm(s).split(' ').sort().join(' ')
 const byName=(name,site)=>list.filter(r=>nameKey(r.name)===nameKey(name)&&norm(r.site)===norm(site))
 const removed=new Set(),today=kToday()
 for(const row of cases()){
  if(!row.key||row.review||row.status!=='Ingreso'||!row.chosen||!row.hire)continue
  const j=S.jobs[row.key]
  if(!j)continue
  const h=hierarchy(row.key,j)
  const old=row.vacType==='Reemplazo'&&row.replaces?byName(row.replaces,j.site):[]
  const replaced=old.length===1?old[0]:null
  const replacedId=replaced?staffKey(replaced):''
  const incoming=row.hire>today
  const peers=original.filter(r=>resolve(r)[0]===row.key)
  const inherited=replacedId?S.reporting?.parents?.[replacedId]||[]:[]
  const peerBosses=[...new Set(peers.flatMap(r=>S.reporting?.parents?.[staffKey(r)]||[]))]
  const valid=ids=>[...new Set(ids)].filter(id=>original.some(r=>staffKey(r)===id&&canManage(r)))
  const explicit=row.orgBoss?valid([row.orgBoss]):[]
  const fallback=original.filter(r=>canManage(r)&&resolve(r)[0]===h.boss).map(staffKey)
  const up=explicit.length?explicit:valid(inherited).length?valid(inherited):valid(peerBosses).length?valid(peerBosses):fallback.length===1?fallback:[]
  const existing=byName(row.chosen,j.site).find(r=>!r.hireLine)
  if(!incoming&&replacedId&&(!existing||staffKey(existing)!==replacedId))removed.add(replacedId)
  if(existing){
   if(!incoming&&replacedId&&staffKey(existing)!==replacedId)existing.replacesId=replacedId
   continue
  }
  if(list.some(r=>nameKey(r.name)===nameKey(row.chosen)&&norm(r.site)===norm(j.site)))continue
  const sector=norm(j.site)==='fabrica'?h.sector:j.site
  list.push({id:'hire-'+row.line,name:row.chosen,role:j.title,site:j.site,sector,caseKey:row.key,caseShift:hiringShift(row),hireLine:row.line,hireDate:row.hire,ups:up,replacesId:!incoming?replacedId:'',incoming,ended:!!row.exit&&row.exit<=today})
 }
 return list.filter(r=>!removed.has(staffKey(r))&&!r.ended)
}
function shiftGroups(team,by,draw,lead=''){
 return [...pastryShifts,''].map((shift,i)=>{
  const members=team.filter(k=>shiftOf(by.get(k))===shift||!shift&&!pastryShifts.includes(shiftOf(by.get(k))))
  const chief=lead&&shiftOf(by.get(lead))===shift
  if(!members.length&&!chief)return ''
  const future=members.filter(k=>by.get(k).incoming).length
  const label=['Mañana','Intermedio','Tarde','Turno a confirmar'][i]
  return '<div class="pastryGroup shift'+i+'"><div class="shiftLabel">'+label+' · '+(members.length-future+Number(!!chief))+(future?' + '+future+' ingreso'+(future>1?'s':''):'')+'</div>'+members.map(draw).join('')+'</div>'
 }).join('')
}


function peopleGraph(joint=false,project=false){
 let config=S.reporting||{},list=project?orgRoster():S.staff||[],by=new Map(list.map(r=>[staffKey(r),r])),parents=new Map(),children=new Map()
 const partner=partnerRecord()
 const other=staffKey(partner)
 if(by.has(config.root)){
   list=list.filter(r=>staffKey(r)!==other)
   by.delete(other)
   if(!joint){list=[...list,partner];by.set(other,partner)}
 }
 const redirects=new Map(list.filter(r=>r.replacesId).map(r=>[r.replacesId,staffKey(r)]))
 for(let id of by.keys()){parents.set(id,[]);children.set(id,[])}
 for(let [id,r] of by){
  if(id===config.root||id===other)continue
  for(let rawBoss of new Set(r.hireLine?r.ups||[]:config.parents?.[id]||[])){
   const boss=redirects.get(rawBoss)||rawBoss
   if(!by.has(boss)||!canManage(by.get(boss))||id===boss)continue
   parents.get(id).push(boss);children.get(boss).push(id)
  }
 }
 if(!joint&&by.has(config.root)){
  for(let child of children.get(config.root)){parents.get(child).push(other);children.get(other).push(child)}
 }
 let pending=list.filter(r=>!config.localUnits?.[staffKey(r)]&&staffKey(r)!==config.root&&staffKey(r)!==other&&!parents.get(staffKey(r)).length)
 return {config,list,by,parents,children,pending,other,partner}
}
function orgHome(){
 chartWatch?.disconnect()
 if(orgMode!=='map')chartWide=false
 document.body.classList.toggle('mapPage',orgMode==='map')
 document.body.classList.toggle('mapLarge',chartWide)
 if(orgMode==='map')freshMap();else if(orgMode==='roles')org();else peopleTree()
 view.insertAdjacentHTML('afterbegin','<div class="orgtabs">'+btn('chart',mi('tree')+' Empresa','',orgMode==='map'&&!['Fábrica','Puntos de venta','Oficina','Producción','Calidad'].includes(chartScope)?'cta':'')+btn('divisionMap','Fábrica','Fábrica',orgMode==='map'&&chartScope==='Fábrica'?'cta':'')+btn('pdvMap','Puntos de venta','',orgMode==='map'&&chartScope==='Puntos de venta'?'cta':'')+['Oficina','Producción','Calidad'].map(t=>btn('divisionMap',t,t,orgMode==='map'&&chartScope===t?'cta':'')).join('')+btn('personsTab','Personas','',orgMode==='people'?'cta':'')+btn('rolesTab','Puestos y vacantes','',orgMode==='roles'?'cta':'')+'</div>')
}
function peopleTree(){
 const {config,list,by,parents,children,pending,other}=peopleGraph()
 if(!list.length){view.innerHTML=empty('Sin nómina','Importá los legajos para ver las dependencias.',btn('go','Ir a Nómina','5'));return}
 if(focusId===other)focusId=config.root
 if(!by.has(focusId))focusId=by.has(config.root)?config.root:staffKey(list[0])
 view.innerHTML='<div class="between"><h2>Dependencias por persona</h2>'+btn('rootTree','Volver a Dirección','','plain')+'</div><div class="filters"><input id="findStaff" type="search" placeholder="Buscar por nombre, puesto, sector o sucursal…" value="'+esc(['#','*'].includes(peopleQuery)?'':peopleQuery)+'">'+btn('pendingTree',pending.length+' sin superior definido','',pendingOnly?'cta':'')+btn('branches','Árbol completo')+btn('wholeTree','Toda la nómina')+'</div><div id="pgraph"></div>'
 function card(id,kind=''){
 if(id===config.root&&kind==='centerPerson')return '<div class="partnersBio">'+card(config.root,'centerPerson sharedHead')+card(other,'centerPerson sharedHead')+'</div>'
 let r=by.get(id),num=children.get(id).length,p=parents.get(id),src=config.sources?.[id]||''
 let title=personTitle(r),sector=norm(r.site)==='fabrica'?r.sector:r.site
 return '<section class="pcard '+kind+'"><button data-a="focusPerson" data-id="'+esc(id)+'"><span class="cap">'+esc(sector)+'</span><b>'+esc(r.name.replace('D´angelo','D’Angelo'))+'</b><span>'+esc(title)+'</span><small>'+(canManage(r)?(num?num+' a cargo directamente':'Equipo sin definir'):'Puesto operativo')+(p.length>1?' · '+p.length+' responsables':'')+'</small></button><div class="between">'+tag(id===config.root||id===other?'Dirección':!p.length?config.localUnits?.[id]||'Por definir':src==='Confirmado'?'Superior confirmado':src||'Revisar',!p.length&&!config.localUnits?.[id]&&id!==config.root&&id!==other||src.includes('revisar')?'warm':'gray')+btn('changeLine','Editar',id,'plain')+'</div></section>'
 }
 function draw(){
 const target=$('#pgraph'),q=norm(peopleQuery)
 if(peopleQuery==='#'){
 let marked=new Set()
 function branch(id){
 let r=by.get(id),kids=children.get(id),text=id===config.root?jointName()+' · Socios gerentes':esc(r.name)+' · '+esc(personTitle(r))
 if(marked.has(id))return '<div class="pBranch">'+btn('focusPerson',text,id,'plain')+tag('Compartido','gray')+'</div>'
 marked.add(id)
 return '<div class="pBranch">'+(kids.length?'<details open><summary>'+text+' · '+kids.length+'</summary>'+btn('focusPerson','Ver responsable y equipo',id,'plain')+kids.map(branch).join('')+'</details>':btn('focusPerson',text,id,'plain')+(parents.get(id).length>1?tag('Compartido','gray'):''))+'</div>'
 }
 let start=by.has(config.root)?branch(config.root):''
 for(let x of list)if(config.localUnits?.[staffKey(x)])start+='<h3>'+esc(config.localUnits[staffKey(x)])+'</h3>'+branch(staffKey(x))
 let remainder=pending.map(r=>branch(staffKey(r))).join('')
 target.innerHTML='<div class="bar"><h3>'+list.length+' personas en el organigrama</h3>'+btn('rootTree','Volver','','plain')+'</div><p class="muted">Una persona con dos superiores aparece en ambas ramas y se cuenta una sola vez. Abrí su ficha para revisar el origen de la dependencia.</p><div class="box pad">'+start+'</div>'+(remainder?'<h3>Sin superior confirmado</h3><div class="box pad">'+remainder+'</div>':'')
 return
 }
 if(q||pendingOnly||peopleQuery==='*'){
 let matches=(pendingOnly?pending:list).filter(r=>searchMatch([r.name,r.site,r.sector,r.role,personTitle(r),mapArea(r)].join(' '),q))
 target.innerHTML='<div class="bar"><h3>'+matches.length+' personas</h3>'+btn('rootTree','Limpiar','','plain')+'</div><div class="personGrid">'+matches.map(r=>card(staffKey(r))).join('')+'</div>'
 return
 }
 let selected=by.get(focusId),up=parents.get(focusId),down=children.get(focusId)
 let chain=[],cursor=focusId
 while(parents.get(cursor)?.length===1&&chain.length<list.length){cursor=parents.get(cursor)[0];if(chain.includes(cursor))break;chain.unshift(cursor)}
 if(focusId===config.root)down.sort((a,b)=>{const rank=v=>['gerente general','coordinador de rrhh','responsable de administracion'].indexOf(norm(by.get(v).role));return rank(a)-rank(b)})
 let trail=chain.slice(0,-1).map(i=>btn('focusPerson',esc(by.get(i).name),i,'plain')).join(' › ')
 target.innerHTML=(trail?'<div class="trail">'+trail+'</div>':'')+(up.length?'<div class="branchLabel">Depende de</div><div class="row parents">'+up.map(i=>btn('focusPerson',esc(by.get(i).name)+' · '+esc(personTitle(by.get(i))),i)).join('')+'</div><div class="lineage"></div>':'')+card(focusId,'centerPerson')+(!up.length&&focusId!==config.root?'<div class="hint">'+esc(config.localUnits?.[focusId]||config.pending?.[focusId]||'Superior pendiente de confirmar.')+'</div>':'')+(down.length?'<div class="lineage"></div><div class="branchLabel">Equipo directo · '+down.length+'</div><div class="personGrid direct">'+down.map(i=>card(i)).join('')+'</div>':'<div class="empty">'+(canManage(selected)?btn('changeLine','Asignar equipo',focusId):'Este puesto operativo no tiene personal a cargo.')+'</div>')+'<p class="muted gridTip">Abrí una persona para recorrer su equipo. Las referencias de 2025 se muestran solo para la nómina activa. Las búsquedas se consultan en Puestos y vacantes.</p>'
 if(focusId===config.root&&!down.includes(config.root)){
 let heads=pending.filter(r=>children.get(staffKey(r)).length)
 if(heads.length)target.innerHTML+='<div class="box pad"><h3>Otras ramas sin superior confirmado</h3>'+heads.map(r=>btn('focusPerson',esc(r.name)+' · '+esc(personTitle(r)),staffKey(r),'plain')).join('')+'</div>'
 }
 }
 $('#findStaff').oninput=e=>{peopleQuery=e.target.value;draw()};draw()
}
function changeLine(id){
 let {config,by,parents,children,list,other}=peopleGraph(true)
 if(id===other)id=config.root
 const r=by.get(id)
 if(by.has(config.root))by.set(config.root,{...by.get(config.root),name:jointName(),role:'Socios gerentes'})
 if(!r)return
 let up=new Set(parents.get(id)),down=new Set(children.get(id)),before=new Set(down)
 function descend(start,links){
 let seen=new Set([start]),q=[start]
 while(q.length)for(let x of links.get(q.pop())||[])if(!seen.has(x)){seen.add(x);q.push(x)}
 return seen
 }
 let below=descend(id,children),above=descend(id,parents)
 let head=id===config.root,lead=canManage(r)
 function editor(which,label){
 return '<div class="box pad"><h3>'+label+'</h3><div id="'+which+'List"></div><input class="lineQuery" id="'+which+'Query" type="search" placeholder="Buscar persona o sector"><div id="'+which+'Choices" class="lineChoices"></div></div>'
 }
 modal(head?jointName():r.name,'<p>'+esc(head?'Socios gerentes':personTitle(r))+' · '+esc(r.site)+' · '+esc(r.sector)+'</p>'+(pastry(r)?casePick('Turno de Pastelería','pastryShift',['',...pastryShifts],shiftOf(r)):'')+(head?'<div class="hint">Los cambios en el equipo directo se aplican a ambos socios gerentes.</div>':editor('up','Depende de'))+(lead?editor('down','Personal a cargo'):'<p class="hint">Los operarios no pueden tener personal a cargo.</p>')+'<p class="muted">Elegí un nombre para sumar un responsable o usá Reemplazar para dejar solo al nuevo. Los cambios se guardan por legajo sin modificar las vacantes.</p>',async data=>{
 let next=new Map([...parents].map(([k,v])=>[k,new Set(v)]))
 next.set(id,up)
 for(let k of before)if(!down.has(k))next.get(k).delete(id)
 for(let k of down)next.get(k).add(id)
 let seen=new Set(),path=new Set()
 function check(x){
 if(path.has(x))throw Error('Esa combinación genera una dependencia circular.')
 if(seen.has(x))return
 path.add(x)
 for(let b of next.get(x)){
 if(!canManage(by.get(b))||x===config.root)throw Error('Revisá los responsables asignados.')
 check(b)
 }
 path.delete(x);seen.add(x)
 }
 for(let k of next.keys())check(k)
 await save(s=>{
 let c=s.reporting??={parents:{},sources:{},pending:{}}
 if('pastryShift' in data)(c.shifts??={})[id]=data.pastryShift
 for(let [k,v] of next)if(v.size!==parents.get(k).length||parents.get(k).some(b=>!v.has(b))){
 if(v.size&&c.localUnits)delete c.localUnits[k];c.parents[k]=[...v];c.sources[k]='Manual';delete c.pending[k]
 }
 },'Dependencias guardadas')
 },'Guardar dependencias')
 function wire(which,selected,blocked){
 let query=$('#'+which+'Query'),box=$('#'+which+'List'),choices=$('#'+which+'Choices')
 function update(){
 let q=norm(query.value),pick=list.filter(x=>{
 let k=staffKey(x)
 return !blocked.has(k)&&!selected.has(k)&&k!==config.root&&!(which==='up'&&!canManage(x))&&searchMatch([x.name,x.role,x.site,x.sector,mapArea(x)].join(' '),q)
 })
 if(which==='up'&&by.has(config.root)&&!selected.has(config.root)&&!blocked.has(config.root)&&norm(by.get(config.root).name+' socio gerente').includes(q))pick.unshift(by.get(config.root))
 box.innerHTML=[...selected].map(k=>'<div class="between lineItem">'+esc(by.get(k).name)+'<button type="button" class="plain" data-cut="'+esc(k)+'">Quitar</button></div>').join('')||'<p class="muted">'+esc(which==='up'&&config.localUnits?.[id]||'Sin asignar')+'</p>'
 choices.innerHTML=pick.map(x=>'<div class="choiceRow"><button type="button" data-put="'+esc(staffKey(x))+'">'+esc(x.name)+'<small>'+esc(personTitle(x))+' · '+esc(mapArea(x))+'</small></button>'+(which==='up'&&selected.size?'<button type="button" class="swapLine" data-swap="'+esc(staffKey(x))+'">Reemplazar</button>':'')+'</div>').join('')||'<small>Sin coincidencias</small>'
 }
 query.oninput=update
 box.onclick=e=>{let b=e.target.closest('[data-cut]');if(b){selected.delete(b.dataset.cut);update()}}
 choices.onclick=e=>{let b=e.target.closest('[data-put],[data-swap]');if(b){if(b.dataset.swap)selected.clear();selected.add(b.dataset.put||b.dataset.swap);query.value='';update()}}
 update()
 }
 if(!head)wire('up',up,below)
 if(lead)wire('down',down,above)
}


let chartScope='',chartFocus='',chartAll=false,chartWide=false,chartStack=[],chartWatch,chartQuery=''
const mapIcons={
 tree:'M9 3H15V8H9ZM12 8V12M5 16V12H19V16M2 16H8V21H2ZM16 16H22V21H16Z',
 zoom:'M4 9V4H9M15 4H20V9M20 15V20H15M9 20H4V15',
 back:'M20 12H4M11 5L4 12L11 19',search:'M18 10A7 7 0 1 1 4 10A7 7 0 1 1 18 10M16 15L22 21',
 group:'M9 11A4 4 0 1 0 9 3A4 4 0 1 0 9 11M2 21V18Q9 10 16 18V21M16 4Q23 8 16 11M18 15Q22 16 22 21',
 fit:'M9 4V9H4M15 4V9H20M9 20V15H4M15 20V15H20',plus:'M5 12H19M12 5V19',minus:'M5 12H19',arrow:'M8 5L15 12L8 19'}
function mi(k){return '<svg aria-hidden="true" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="'+mapIcons[k]+'"/></svg>'}
function mapName(r){let alias=S.reporting?.aliases?.[staffKey(r)];return (r.name+(alias?' ('+alias+')':'')).trim().replace(/\s+/g,' ').replace('D´angelo','D’Angelo')}
function mapRole(r){
 const shift=shiftOf(r)
 if(r.hireLine||pastry(r))return pastryRole(r)+(shift?' · '+shift:'')+(r.incoming?' · Ingreso '+kFmt(r.hireDate):'')
 if(shift)return personTitle(r)+' · '+shift
 return personTitle(r).replace(/\b(jr|sr)\b/g,x=>x[0].toUpperCase()+x[1]).replace('Jr de marketing','Jr. de Marketing').replace('Responsable de marketing','Responsable de Marketing').replace('ingeniería y procesos','Ingeniería y Procesos').replace('Coordinadora general PTO vta','Coordinadora general de puntos de venta').replace('administracion','administración').replace('logistica','logística').replace('pasteleria','pastelería').replace('investigacion','investigación').replace('soluciones productivas','soluciones productivas').replace('Sr de','Sr. de').replace('Jr de','Jr. de')}
function searchMatch(v,q){
 const words=norm(v).split(' ')
 return norm(q).split(' ').every(w=>words.some(x=>x.includes(w==='mkt'?'marketing':w)))
}
function officeArea(r){
 const labels={'gerente general':'Gerencia general','encargado de compras':'Compras','analista jr de compras':'Compras','analista sr de pcp':'PCP','supervisor de mantenimiento y manufactura':'Mantenimiento','analista de procesos y soluciones productivas':'Procesos','soporte de ingenieria y procesos':'Logística','coordinador de produccion':'Planta','supervisor de calidad':'Calidad','pasante de calidad':'Calidad','encargado de administracion':'Administración','encargado de rrhh':'RRHH','responsable de marketing':'Marketing','investigacion y desarrollo i d':'I+D','analista jr de i d':'I+D','supervisor general punto de venta':'Puntos de venta'}
 return labels[(resolve(r)[0]||'').replace(/^(fabrica|supervision) /,'')]
}
function mapArea(r){
 if(norm(r.sector)==='oficina'&&officeArea(r))return officeArea(r)
 let key=resolve(r)[0],sector=S.structure?.[key]?.sector
 if(['marketing','logistica','mantenimiento','administracion'].includes(norm(sector||'')))return sector
 if(norm(r.role).includes('marketing'))return 'Marketing'
 if(norm(r.sector)==='chocolateria'&&(S.reporting?.parents?.[staffKey(r)]||[]).some(p=>norm(S.staff.find(x=>staffKey(x)===p)?.sector||'')==='pasteleria'))return 'Pastelería'
 let x=norm(r.site)==='fabrica'?r.sector:r.site
 let names={'orono':'Oroño','paseo pellegrini':'Paseo Pellegrini','almacen':'Almacén','logistica':'Logística','chocolateria':'Chocolatería','pasteleria':'Pastelería','sucursales':'Supervisión de sucursales','funes fisherton':'Funes - Fisherton','supervisor':'Supervisión de producción'}
 return names[norm(x)]||x.charAt(0).toUpperCase()+x.slice(1).toLowerCase()
}
function chartAreas(r){
 const k=resolve(r)[0],h=S.structure?.[k],groups=new Set([mapArea(r)])
 if(S.reporting?.localUnits?.[staffKey(r)])groups.add(S.reporting.localUnits[staffKey(r)])
 if(norm(r.site)!=='fabrica'&&norm(r.site)!=='sucursales'&&!groups.has('Administración'))groups.add(r.site.toLowerCase().replace(/(^| )\p{L}/gu,l=>l.toUpperCase()))
 if(norm(r.sector)==='oficina')groups.add('Oficina')
 if((S.reporting?.parents?.[staffKey(r)]||[]).some(p=>S.assignments?.[p]==='fabrica encargado de administracion'||S.assignments?.[p]==='alberdi administrativa contable')){
  groups.delete(mapArea(r));groups.add('Administración')
 }
 if((S.reporting?.parents?.[staffKey(r)]||[]).some(p=>['fabrica supervisor de calidad','fabrica pasante de calidad'].includes(S.assignments?.[p])))groups.add('Calidad')
 if(h?.sector&&['rrhh','calidad','administracion','procesos','planificacion','compras'].includes(norm(h.sector)))groups.add(h.sector)
 return [...groups]
}
function chartReset(){chartScope=chartFocus=chartQuery='';chartAll=false;chartStack=[]}
function retailBoss(){return (S.staff||[]).find(r=>resolve(r)[0]==='supervision supervisor general punto de venta'||norm(r.role)==='coordinadora general pto vta')}
function mapOpen(id){
 if(S.assignments?.[id]==='fabrica supervisor de produccion'){chartReset();chartScope='Producción';orgMode='map';dlg.close();orgHome();return}
 if(retailBoss()&&staffKey(retailBoss())===id){chartReset();chartScope='Puntos de venta';orgMode='map';dlg.close();orgHome();return}
 chartStack.push([chartScope,chartFocus,chartAll]);chartScope='';chartFocus=id;chartAll=false;chartQuery='';orgMode='map';dlg.close();orgHome()
}
function freshMap(){
 const g=peopleGraph(true,true),{config,list,by,parents,children,pending,partner,other}=g
 const detail=peopleGraph(false,true)
 if(!list.length){view.innerHTML=empty('Sin nómina','Importá los legajos para armar el mapa.',btn('go','Ir a Nómina','5'));return}
 if(chartFocus&&!by.has(chartFocus))chartReset()
 let sections=[...new Set(list.flatMap(chartAreas))].sort((a,b)=>a.localeCompare(b,'es'))
 const retailLead=retailBoss()?staffKey(retailBoss()):''
 const leadFor=key=>list.find(r=>resolve(r)[0]===key)?.id
 const gmId=leadFor('fabrica gerente general'),prodId=leadFor('fabrica supervisor de produccion')
 const qualityId=leadFor('fabrica supervisor de calidad')
 const qualityHeads=parents.get(qualityId)||[]
 const qualityTeam=new Set(qualityId?[qualityId]:[])
 for(const id of qualityTeam)for(const k of children.get(id)||[])qualityTeam.add(k)
 const sharedHead=qualityHeads.find(i=>children.get(i)?.includes(prodId))
 const office=chartScope==='Oficina'&&!!gmId,production=chartScope==='Producción'&&!!prodId
 sections=[...new Set(['Fábrica',...(retailLead?['Puntos de venta']:[]),'Oficina','Producción',...sections])]
 if(chartScope&&!sections.includes(chartScope))chartReset()
 const sales=chartScope==='Puntos de venta'&&!!retailLead,division=office||production
 const factory=chartScope==='Fábrica'
 const shopsTeam=new Set(retailLead?[retailLead]:[])
 for(const boss of shopsTeam)for(const child of children.get(boss)||[])shopsTeam.add(child)
 const localIds=list.map(staffKey).filter(i=>config.localUnits?.[i]&&!parents.get(i).length)
 const localStaff=i=>localIds.filter(k=>norm(by.get(k).site)===norm(by.get(i).site))
 for(const i of localIds)shopsTeam.add(i)
 const selected=chartScope==='Calidad'&&qualityId?list.filter(r=>qualityTeam.has(staffKey(r))||qualityHeads.includes(staffKey(r))):factory?list.filter(r=>!shopsTeam.has(staffKey(r))):sales?list.filter(r=>shopsTeam.has(staffKey(r))||staffKey(r)===config.root):chartScope?list.filter(r=>chartAreas(r).includes(chartScope)):list
 const ids=new Set(selected.map(staffKey))
 let root=chartFocus||config.root
 let candidates=chartFocus?[chartFocus]:[...ids].filter(i=>!parents.get(i).some(p=>ids.has(p)))
 let head=candidates.filter(i=>i===root||parents.get(i).length||children.get(i).some(x=>ids.has(x)))
 let waiting=candidates.filter(i=>!head.includes(i))
 if(chartFocus){head=[chartFocus];waiting=[]}
 if(!chartScope&&!chartAll&&!chartFocus&&head.includes(root))head=[root]
 if(chartScope)head.sort((a,b)=>children.get(b).length-children.get(a).length)
 const seats=active().reduce((a,[k,j])=>a+needed(k,j),0)
 let openMap=chartScope||chartAll||chartFocus
 let localVacancies=active().filter(([k,j])=>norm(j.site)===norm(chartScope)||norm(hierarchy(k,j).sector)===norm(chartScope)||norm(chartScope)==='supervision de sucursales'&&norm(j.site)==='supervision'||norm(chartScope)==='oficina'&&norm(j.site)==='fabrica'&&['rrhh','administracion','marketing','oficina'].includes(norm(hierarchy(k,j).sector)))
 if(production)localVacancies=active().filter(([k,j])=>norm(j.site)==='fabrica'&&['produccion','helados','pasteleria','paletas','chocolateria','pastas popolo','popolo','semielaborados'].includes(norm(hierarchy(k,j).sector)))
 if(sales)localVacancies=active().filter(([,j])=>norm(j.site)!=='fabrica')
 let localCount=localVacancies.reduce((acc,[k,j])=>acc+needed(k,j),0)
 let showTitle=chartFocus?'Equipo de '+mapName(by.get(chartFocus)):chartScope||'Toda la empresa'
 let controls='<div class="mapTools"><div class="mapScope"><select aria-label="Sector o sucursal" id="pickArea">'+opts([['','Toda la empresa'],...sections.map(a=>[a,a])],chartScope)+'</select></div><div class="look">'+mi('search')+'<input id="lookPerson" type="search" autocomplete="off" placeholder="Buscar persona o puesto…" aria-label="Buscar persona o puesto"><div id="found" hidden></div></div><button id="printButton" title="Imprimir o guardar como PDF">Imprimir / PDF</button><button id="levels">'+mi('tree')+(chartAll?'Por columnas':chartScope?'Empresa completa':'Vista horizontal')+'</button><button id="wide" title="Ampliar o reducir la vista" aria-label="Ampliar o reducir la vista">'+mi(chartWide?'fit':'zoom')+'</button></div>'
 view.innerHTML='<div class="mapBox">'+controls+'<div class="mapStatus"><div class="row">'+(openMap?'<button class="backMap">'+mi('back')+' Volver</button>':'')+'<strong>'+esc(showTitle)+'</strong><span id="scopeCount"></span></div><div class="row">'+(chartScope?(localCount?btn('showLocalVacancies',localCount+(localCount===1?' vacante':' vacantes')+' en el sector '+mi('arrow'),'','jobChip'):'<small>Sin vacantes en este sector</small>'):btn('pendingTree',pending.length+' sin superior','','waitChip')+btn('rolesTab',seats+' por cubrir '+mi('arrow'),'','jobChip'))+'</div></div><div class="viewport" id="viewport"><div class="sheet"><div class="forest"></div></div></div><div class="mapFoot"><small>Desplazate hacia abajo para ver cada rama. Seleccioná una persona para ver su equipo.</small><div><button id="smaller" title="Alejar">'+mi('minus')+'</button><button id="percent" title="Tamaño real">100%</button><button id="larger" title="Acercar">'+mi('plus')+'</button><button id="fit">'+mi('fit')+' Ajustar</button></div></div></div>'
 const frame=$('#viewport'),sheet=$('.sheet'),forest=$('.forest')
 let localButton=$('[data-a=showLocalVacancies]')
 if(localButton)localButton.onclick=()=>modal('Vacantes · '+chartScope,localVacancies.map(([k,j])=>'<div class="box pad"><h3>'+esc(j.title)+'</h3><p>'+needed(k,j)+' por cubrir · '+esc(j.site)+'</p>'+btn('team','Ver puesto',k)+'</div>').join(''))
 const cascade=(factory||!chartScope)&&!chartAll&&!chartFocus&&by.has(root)
 forest.classList.toggle('cascade',cascade)
 let seen=new Set(),visible=new Set(),limit=Infinity
 const above=new Map()
 function managers(i,seenIds=new Set()){
  if(above.has(i))return above.get(i)
  if(seenIds.has(i))return new Set()
  const result=new Set(parents.get(i)||[]);seenIds.add(i)
  for(const p of parents.get(i)||[])for(const b of managers(p,seenIds))result.add(b)
  above.set(i,result);return result
 }
 const kids=id=>children.get(id).filter(i=>(!chartScope||ids.has(i))&&!parents.get(i).some(p=>p!==id&&(!chartScope||ids.has(p))&&managers(p).has(id)))
 function card(id,level,color,compact=false){
  if(id!==config.root)return oneCard(id,level,color,compact)
  return '<div class="partners">'+oneCard(id,level,color,compact)+oneCard(other,level,color,compact)+'</div>'
 }
 function oneCard(id,level,color,compact=false){
  let r=detail.by.get(id),name=mapName(r),n=detail.children.get(id).filter(i=>!factory||ids.has(i)).length,role=mapRole(r),words=name.split(' '),initials=words[0][0]+(words[1]?.[0]||'')
  if(S.reporting?.shifts?.[id]&&parents.get(id)?.length>1)role+=' · '+parents.get(id).map(k=>mapName(by.get(k)).split(' ')[0]).join(' y ')
  if(!['fabrica','sucursales'].includes(norm(r.site))&&norm(r.site)!==norm(chartScope))role+=' · '+r.site.toLowerCase().replace(/(^| )\p{L}/gu,l=>l.toUpperCase())
  visible.add(id)
  const badge=n?'<span class="childCount" title="'+n+' personas a cargo">'+mi('group')+n+'</span>':''
  return '<button data-person="'+esc(id)+'" title="'+esc(name+' · '+role+' · '+mapArea(r))+'" class="mapNode tone'+color+(id===config.root||id===other?' director':'')+(compact?' compact':'')+'"><span class="monogram">'+esc(initials.toUpperCase())+'</span><span class="mapText"><b>'+esc(name)+'</b><span>'+esc(role)+'</span></span>'+badge+'</button>'
 }
 function isSemi(i){return norm(mapArea(by.get(i)))==='semielaborados'&&!kids(i).length}
 function semiBlock(people){
  people.forEach(i=>{seen.add(i);visible.add(i)})
  return '<div class="semiBlock tone6"><b>Semielaborados</b><small>Reporte directo a '+esc(mapName(by.get(prodId)))+'</small><div>'+people.map(i=>'<button data-person="'+esc(i)+'"><b>'+esc(mapName(by.get(i)))+'</b><small>'+esc(mapRole(by.get(i)))+'</small></button>').join('')+'</div></div>'
 }
 function group(nodes,depth,color){
  let arr=nodes.filter(x=>!seen.has(x))
  if(!arr.length)return ''
  arr.forEach(i=>seen.add(i))
  let next=[...new Set(arr.flatMap(kids))].filter(x=>!seen.has(x))
  if(arr.includes(config.root))next.sort((a,b)=>children.get(b).length-children.get(a).length)
  let stack=next.length>0&&(depth+1===limit&&next.length>1||next.every(i=>!kids(i).length)&&next.length>4)
  let html='<div class="branch tone'+color+'"><div class="headGroup'+(arr.length>1?' shared':'')+'">'+arr.map(id=>card(id,depth,color)).join('')+'</div>'
  if(next.length&&depth<limit){
   if(arr.some(i=>norm(mapArea(by.get(i)))==='paletas')&&next.every(i=>!kids(i).length)){
    html+='<div class="leafStack">'+next.map(i=>{seen.add(i);return card(i,depth+1,color,true)}).join('')+'</div>'
   }else if(stack){
    let fan=(chartScope||chartFocus)&&next.length>=4
    if(fan){
     let columns=Math.min(3,Math.ceil(next.length/2)),length=Math.ceil(next.length/columns)
     html+='<div class="branchRow fan">'
     for(let i=0;i<next.length;i+=length){
      html+='<div class="branch"><div class="leafStack">'+next.slice(i,i+length).map(x=>{seen.add(x);return card(x,depth+1,color,true)}).join('')+'</div></div>'
     }
     html+='</div>'
    }else html+='<div class="leafStack">'+next.map(x=>{seen.add(x);return card(x,depth+1,color,true)}).join('')+'</div>'
   }else{
    let sets=new Map()
    for(let i of next){
     let sig=arr.includes(prodId)&&isSemi(i)?'semi':arr.includes(retailLead)?'PDV':kids(i).length?JSON.stringify([...kids(i)].sort()):i
     if(!sets.has(sig))sets.set(sig,[])
     sets.get(sig).push(i)
    }
    html+='<div class="branchRow">'+[...sets.entries()].map(([key,set],i)=>key==='semi'?'<div class="branch">'+semiBlock(set)+'</div>':group(set,depth+1,depth===0?(i%5)+1:color)).join('')+'</div>'
   }
  }
  return html+'</div>'
 }
 function treeHtml(){
  let body=head.map((x,i)=>group([x],0,head.length===1?0:i%5+1)).join('')
  if(!body)return ''
  return '<div class="rootRow">'+body+'</div>'
 }
 function expandedTree(){
  const groupNodes=(arr,level,color)=>{
   const unique=arr.filter(x=>!seen.has(x))
   if(!unique.length)return ''
   unique.forEach(x=>seen.add(x))
   const next=[...new Set(unique.flatMap(kids))].filter(i=>!seen.has(i))
   if(level===0)next.sort((a,b)=>kids(b).length-kids(a).length)
   const joint=new Map()
   for(let i of next){
    const sig=unique.includes(prodId)&&isSemi(i)?'semi':unique.includes(retailLead)?'PDV':level>0&&kids(i).length?'team'+JSON.stringify([...kids(i)].sort()):i
    if(!joint.has(sig))joint.set(sig,[])
    joint.get(sig).push(i)
   }
   const count=[...joint].length
   const sub=[...joint.entries()].sort(([a],[b])=>Number(a==='semi')-Number(b==='semi')).map(([key,team],n)=>key==='semi'?'<div class="limb tier3">'+semiBlock(team)+'</div>':groupNodes(team,level+1,level===0?n%6+1:color)).join('')
   const nodes=unique.map(i=>card(i,level,color,level>1)).join('')
   const unit=unique.includes(prodId)?nodes+btn('divisionMap','Ver producción '+mi('arrow'),'Producción','plain'):unique.includes(retailLead)?nodes+btn('pdvMap','Ver sucursales '+mi('arrow'),'','plain'):unique.length>1?'<div class="sharedUnit"><small>Equipo compartido</small>'+nodes+'</div>':nodes
   const vertical=unique.some(i=>norm(mapArea(by.get(i)))==='paletas')
   const peers=!vertical&&level>0&&next.length>=2&&next.every(i=>!kids(i).length)&&count===next.length
   const sameRole=peers&&new Set(next.map(i=>mapRole(by.get(i)))).size===1
   const childList=!sub?'':peers?'<div class="peerSet'+(sameRole?' commonRole':'')+'"><div class="peerLabel">'+(sameRole?esc(mapRole(by.get(next[0]))):'Equipo directo')+'</div><div class="peerCards">'+sub+'</div></div>':'<div class="'+(level===0?'canopy':'twigs')+'">'+sub+'</div>'
   return '<div class="limb tier'+Math.min(level,3)+' tone'+color+'">'+unit+childList+'</div>'
  }
  let trunk=groupNodes([root],0,0)
  let rest=chartFocus?[]:[...ids].filter(i=>!visible.has(i)&&!parents.get(i).length)
  const others=rest.map((i,n)=>groupNodes([i],1,n%6+1)).join('')
  return '<div class="expandedTree">'+trunk+(others?'<div class="otherHeads"><div class="mapLabel">Sin superior definido · '+rest.length+'</div><div class="otherColumns">'+others+'</div></div>':'')+'</div>'
 }


  function salesTree(){
  const supervisor=retailLead,rootId=config.root,officers=children.get(supervisor)||[]
  let managers=[...new Set(officers.flatMap(i=>children.get(i)))].filter(i=>norm(by.get(i).role).startsWith('encargad'))
  const order=['alberdi','paseo pellegrini','funes','fisherton','orono']
  managers.sort((a,b)=>order.indexOf(norm(by.get(a).site))-order.indexOf(norm(by.get(b).site)))
  const staffOf=id=>[...new Set(children.get(id)||[])]
  function box(id,tone,extra=''){
   let r=by.get(id),name=mapName(r),role=mapRole(r)
   visible.add(id)
   return '<button class="saleMember tone'+tone+' '+extra+'" data-person="'+esc(id)+'"><b>'+esc(name)+'</b><small>'+esc(role)+'</small></button>'
  }
  function store(id,n){
   let r=by.get(id),site=mapArea(r),crew=staffOf(id),subs=crew.filter(i=>norm(by.get(i).role).startsWith('sub encargad')),others=crew.filter(i=>!subs.includes(i))
   let below=[...new Set(subs.flatMap(staffOf))].filter(i=>!crew.includes(i))
   let vacancies=active().filter(([,j])=>norm(j.site)===norm(r.site)).reduce((s,[k,j])=>s+needed(k,j),0)
   function section(title,arr,cl){
    return arr.length?'<div class="storeSection '+cl+'"><div class="sectionName">'+esc(title)+'</div>'+arr.map(i=>box(i,n+1)).join('')+'</div>':''
   }
   return '<div class="shop tone'+(n+1)+'"><div class="storeBody"><button class="shopTitle" data-shop="'+esc(site)+'" title="Ver solo esta sucursal"><span>'+esc(site)+'</span>'+mi('arrow')+'</button><div class="shopNumbers">'+(1+crew.length+below.length+localStaff(id).length)+' personas'+(vacancies?' · '+vacancies+' por cubrir':'')+'</div>'+box(id,n+1,'manager')+section('Subencargados',subs,'subs')+section('Equipo de los subencargados',below,'floor')+section('Reportan al encargado',others,'others')+localStaff(id).map(k=>section(config.localUnits[k],[k],'localAdmin')).join('')+'</div></div>'
  }
  const hasRoot=by.has(rootId)&&parents.get(supervisor).includes(rootId)
  return '<div class="retail">'+(hasRoot?card(rootId,0,0)+'<div class="retailLine"></div>':'')+card(supervisor,1,1)+'<div class="fork">'+officers.map(id=>'<div>'+card(id,2,1)+'</div>').join('')+'</div><div class="teamBus">Supervisión de puntos de venta</div><div class="shops">'+managers.map(store).join('')+'</div></div>'
 }

  function divisionTree(){
  const kidsOf=i=>children.get(i)||[],area=i=>mapArea(by.get(i))
  function person(i,n,lead=false){
   const r=by.get(i)
   visible.add(i)
   return '<button data-person="'+esc(i)+'" class="saleMember tone'+n+(lead?' manager':'')+'"><b>'+esc(mapName(r))+'</b><small>'+esc(mapRole(r))+'</small></button>'
  }
  function column(label,n,html){
   return '<div class="shop tone'+n+'"><div class="storeBody"><div class="shopTitle">'+esc(label)+'</div>'+html+'</div></div>'
  }
  function sub(i,n){
   if(visible.has(i))return ''
   return person(i,n)+descend(i,n)
  }
  function descend(i,n){
   let rows=kidsOf(i).map(k=>sub(k,n)).join('')
   return rows?'<div class="reports">'+rows+'</div>':''
  }
  const line='<div class="retailLine"></div>'
  if(production){
   let lanes=new Map(),semi=kidsOf(prodId).filter(isSemi)
   for(let i of kidsOf(prodId)){
    if(semi.includes(i))continue
    const key=kidsOf(i).length?i:area(i)
    if(!lanes.has(key))lanes.set(key,[])
    lanes.get(key).push(i)
   }
   const shared=new Set()
   for(const i of kidsOf(prodId))for(const k of kidsOf(i))if(parents.get(k).filter(p=>lanes.has(p)).length>1)shared.add(k)
   let order=['helados','pasteleria','paletas','popolo']
   const gel=icePair([...lanes.keys()].filter(i=>by.has(i)))
   const twin=gel.length?'<div class="shop gelShop">'+iceLayout(gel,i=>visible.add(i))+'</div>':''
   let cols=twin+[...lanes.values()].filter(([i])=>!gel.includes(i)).sort(([a],[b])=>order.indexOf(norm(area(a)))-order.indexOf(norm(area(b)))).map((group,j)=>{
    let first=group[0],n=(j+gel.length)%6+1,lead=kidsOf(first).length>0
    let body=lead&&pastry(by.get(first))?"":lead?person(first,n,true)+'<div class="sectionName">Equipo directo</div>'+kidsOf(first).filter(k=>!shared.has(k)).map(k=>sub(k,n)).join(''):'<div class="sectionName">Reporte directo</div>'+group.map(k=>person(k,n)).join('')
    if(lead&&pastry(by.get(first)))body=person(first,n,true)+shiftGroups(kidsOf(first).filter(k=>!shared.has(k)),by,k=>sub(k,n),first)
    return column(area(first),n,body)
   }).join('')
   let top=parents.get(prodId)
   const separate=semi.length?semiBlock(semi):''
   const sharedPanel=[...shared].filter(k=>!visible.has(k)).map(k=>'<div class="both tone1"><b>'+esc(area(k))+' · Equipo compartido</b><small>'+esc(parents.get(k).map(p=>mapName(by.get(p))).join(' y '))+'</small>'+sub(k,1)+'</div>').join('')
   return '<div class="retail division plant">'+(top.length===1?card(top[0],1,2)+line:'')+'<div class="plantHead">'+sharedPanel+card(prodId,2,1)+separate+'</div><div class="plantLabel">Encargados de producción</div><div class="shops">'+cols+'</div></div>'
  }
  function officeCol(i,j){
   let n=j%6+1,label=officeArea(by.get(i))||area(i)
   let body=person(i,n,true)
   if(i===retailLead)body+=btn('pdvMap','Ver sucursales '+mi('arrow'),'','plain')
   else if(kidsOf(i).includes(prodId)&&kidsOf(i).length>1){
    body+='<div class="splitPlant">'+kidsOf(i).map(k=>'<div><div class="sectionName">'+esc(k===prodId?'Producción':officeArea(by.get(k))||area(k))+'</div>'+person(k,n)+(k===prodId?btn('divisionMap','Ver producción '+mi('arrow'),'Producción','plain'):descend(k,n)+(k===qualityId?btn('divisionMap','Ver calidad '+mi('arrow'),'Calidad','plain'):''))+'</div>').join('')+'</div>'
   }else for(let k of kidsOf(i)){
    if(visible.has(k))continue
    let branch=k===prodId?'Producción':officeArea(by.get(k))
    if(branch&&branch!==label)body+='<div class="sectionName">'+esc(branch)+'</div>'
    body+=person(k,n)
    if(k===prodId)body+=btn('divisionMap','Ver producción '+mi('arrow'),'Producción','plain')
    else if(norm(by.get(k).sector)==='oficina'||branch==='Calidad')body+=descend(k,n)
    else if(kidsOf(k).length)body+=btn('openBranch','Ver equipo '+mi('arrow'),k,'plain')
   }
   return column(label,n,body)
  }
  const cols=kidsOf(gmId).slice().sort((a,b)=>area(a).localeCompare(area(b),'es')).map(officeCol).join('')
  const heads=leadRow(kidsOf(config.root),i=>i===gmId?person(i,1,true)+jump('general','Ver áreas'):i===retailLead?person(i,2,true)+btn('pdvMap','Ver sucursales '+mi('arrow'),'','plain'):person(i,4,true)+descend(i,4))
  return '<div class="retail division desks">'+card(config.root,0,0)+heads+'<div class="deptBar" data-dept="general">Áreas de '+esc(mapName(by.get(gmId)))+'</div><div class="shops">'+cols+'</div></div>'
 }
 function jump(key,label){return '<button class="goDept" data-scroll-dept="'+key+'">'+esc(label)+' ↓</button>'}
 function leadRow(ids,render){
  const label=i=>i===gmId?'Gerencia general':i===retailLead?'Puntos de venta':officeArea(by.get(i))||mapArea(by.get(i))
  const order=['Gerencia general','Administración','Marketing','RRHH','I+D']
  const rank=i=>i===retailLead?100:order.includes(label(i))?order.indexOf(label(i)):50
  const sorted=ids.slice().sort((a,b)=>rank(a)-rank(b))
  return '<div class="leadRow" style="--num:'+sorted.length+'">'+sorted.map((i,j)=>'<div class="leadSlot"><div class="leadBox tone'+(i===retailLead?2:[1,3,4,5,6][j%5])+'"><div class="unitName">'+esc(label(i))+'</div>'+render(i)+'</div></div>').join('')+'</div>'
 }
  function company(mode){
  const print=mode.startsWith('print'),store=mode==='printRetail',whole=mode==='company'
  const rootId=config.root,allKids=i=>children.get(i)||[],bosses=allKids(rootId)
  const drawn=new Set(),pages=[]
  function row(i,level=0,kind=''){
   if(!by.has(i)||drawn.has(i))return ''
   drawn.add(i)
   if(!print)visible.add(i)
   let r=by.get(i)
   let names=parents.get(i).filter(p=>p!==rootId)
   let note=names.length>1&&names.includes(prodId)===false&&names.some(p=>allKids(prodId).includes(p))?'<em>'+esc(names.map(p=>mapName(by.get(p))).join(' + '))+'</em>':''
   return '<button class="orgPerson '+kind+'" data-person="'+esc(i)+'" style="--indent:'+Math.min(level,3)+'"><b>'+esc(mapName(r))+'</b><small>'+esc(mapRole(r))+'</small>'+note+'</button>'
  }
  const heading=(title,body,t=1)=>'<div class="orgUnit tone'+t+'"><div class="unitName">'+esc(title)+'</div>'+body+'</div>'
  const block=(title,body)=>'<div class="orgBand">'+esc(title)+'</div>'+body
  const grid=(html,k)=>'<div class="orgGrid g'+k+'">'+html+'</div>'
  const direct=allKids(prodId),isShared=i=>parents.get(i).filter(p=>direct.includes(p)).length>1
  function tree(i,level=0){
   if(drawn.has(i))return ''
   const team=allKids(i)
   let out=row(i,level,level===0?'principal':team.length?'mid':'')
   if(pastry(by.get(i))&&team.length)return out+shiftGroups(team,by,k=>tree(k,level+1),i)
   if(i===prodId)return out+'<div class="seeTeams">'+(print?'Equipos en la página siguiente':btn('divisionMap','Ver producción '+mi('arrow'),'Producción','plain'))+'</div>'
   return out+team.filter(j=>!isShared(j)).map(j=>tree(j,level+1)).join('')
  }
  const label=i=>officeArea(by.get(i))||mapArea(by.get(i))
  const title=(name,count,link)=>'<div class="orgCap"><b>'+esc(name)+'</b><span>'+count+' personas</span>'+(print?'':(factory?'':btn('divisionMap','Ver área '+mi('arrow'),link,'plain')))+'</div>'
  const banner=i=>'<div class="orgBoss">'+row(i,0,'principal')+'</div>'
  const factoryCount=list.length-shopsTeam.size+1
  let office='',productionBody='',shops='',leaders=''
  if(!store){
   const areas=allKids(gmId).slice().sort((a,b)=>allKids(b).length-allKids(a).length)
   leaders=leadRow(bosses.filter(i=>whole||i!==retailLead),i=>{
    if(i===gmId)return row(i,0,'principal')+(print?'':jump('general','Ver áreas'))
    if(i===retailLead)return row(i,0,'principal')+allKids(i).map(k=>row(k,1)).join('')
    return tree(i)
   })
   function plantUnit(i,n){
    if(i!==sharedHead)return heading(label(i),tree(i),n%6+1)
    const top=row(i,0,'principal')
    const branches=[prodId,qualityId].map((k,idx)=>{
     const sector=idx?'Calidad':'Producción'
     const action=idx&&!print?btn('divisionMap','Ver calidad '+mi('arrow'),sector,'plain'):''
     return '<div class="plantBranch tone'+(idx?1:2)+'"><div class="unitName">'+sector+'</div>'+tree(k)+action+'</div>'
    }).join('')
    const extra=allKids(i).filter(k=>k!==prodId&&k!==qualityId).map(k=>tree(k,1)).join('')
    return '<div class="orgUnit plantFork tone'+(n%6+1)+'"><div class="unitName">'+esc(label(i))+'</div>'+top+'<div class="plantBranches"><i></i><i></i><i></i><i></i>'+branches+'</div>'+extra+'</div>'
   }
   if(areas.includes(sharedHead)){areas.splice(areas.indexOf(sharedHead),1);areas.splice(2,0,sharedHead)}
   office='<div data-dept="general">'+title('Fábrica · '+mapName(by.get(gmId)),factoryCount,'Fábrica')+'</div>'+grid(areas.map(plantUnit).join(''),6)
   if(prodId){
    const leads=direct.filter(i=>!isSemi(i)),semi=direct.filter(isSemi)
    const gel=icePair(leads)
    const twin=gel.length?iceLayout(gel,i=>{drawn.add(i);if(!print)visible.add(i)}):''
    const shared=[...new Set(leads.flatMap(allKids))].filter(i=>isShared(i)&&!drawn.has(i))
    const line=[...(parents.get(prodId)||[]),prodId].map(i=>mapName(by.get(i))).join('  ›  ')
    productionBody=block('Producción  ·  '+line,grid(twin+leads.filter(i=>!gel.includes(i)).sort((a,b)=>label(a).localeCompare(label(b),'es')).map((i,n)=>heading(label(i),tree(i),(n+gel.length)%6+1)).join(''),5))
    productionBody+=grid((shared.length?heading('Equipo compartido · Helados',shared.map(i=>tree(i,1)).join(''),1):'')+(semi.length?heading('Semielaborados · Reporte directo a '+mapName(by.get(prodId)),semi.map(i=>tree(i,1)).join(''),6):''),2)
   }
   const leftover=list.map(staffKey).filter(i=>i!==rootId&&!shopsTeam.has(i)&&!drawn.has(i))
   if(leftover.length)office+=block('Otras dependencias',grid(leftover.map(i=>tree(i)).join(''),4))
  }
  if(store||whole){
   let supervisors=allKids(retailLead)
   let heads=[...new Set(supervisors.flatMap(allKids))].sort((a,b)=>label(a).localeCompare(label(b),'es'))
   shops=whole?title('Sucursales · '+mapName(by.get(retailLead)),shopsTeam.size+2,'Puntos de venta'):title('Puntos de venta',shopsTeam.size+2,'Puntos de venta')+banner(retailLead)+grid(supervisors.map(i=>row(i,0,'mid')).join(''),2)
   shops+=(whole?'':'<div class="orgBand">Sucursales</div>')+grid(heads.map((i,n)=>{
    const subs=allKids(i).filter(k=>norm(by.get(k).role).startsWith('sub encargad'))
    const rest=allKids(i).filter(k=>!subs.includes(k))
    const crew=[...new Set(subs.flatMap(allKids))]
    return heading(label(i),row(i,0,'principal')+rest.map(k=>tree(k,1)).join('')+subs.map(k=>row(k,1,'mid')).join('')+'<div class="shiftLabel">Equipo de los subencargados</div>'+crew.map(k=>tree(k,1)).join('')+localStaff(i).map(k=>'<div class="shiftLabel localAdmin">'+esc(config.localUnits[k])+'</div>'+row(k)).join(''),n%6+1)
   }).join(''),5)
   const rest=[...shopsTeam].filter(i=>!drawn.has(i))
   if(rest.length)shops+=grid(rest.map(i=>tree(i)).join(''),2)
  }
  if(!print)return '<div class="overview '+(whole?'combined':'')+'">'+card(rootId,0,0)+leaders+'<div class="orgSides"><div class="factorySide">'+office+productionBody+'</div>'+(whole?'<div class="salesSide">'+shops+'</div>':'')+'</div></div>'
  const socios=mapName(by.get(rootId))+'  ·  '+mapName(detail.by.get(other))
  function page(title,html){
   pages.push('<section class="printSheet"><div class="paperHead"><img src="/logo.png"><div><b>'+esc(title)+'</b><small>Socios gerentes &nbsp; '+esc(socios)+'</small></div><span>'+new Date().toLocaleDateString('es-AR')+'<br>Hoja '+(pages.length+1)+'</span></div>'+html+'</section>')
  }
  if(store)page('Organigrama de puntos de venta',shops)
  else{
   page('Organigrama de fábrica',leaders+office)
   if(productionBody)page('Fábrica · Equipos de producción',productionBody)
  }
  return pages.join('')
 }
 function exportCharts(){
  const types=factory?['printFactory']:sales?['printRetail']:['printFactory','printRetail']
  const urls=[]
  const report=document.createElement('div')
  report.id='printOrg'
  document.body.append(report)
  try{
   const cards=types.map(type=>{
    const retail=type==='printRetail'
    const title=retail?'Puntos de venta':'Fábrica'
    const filename='Gianduia - Organigrama - '+title+'.pdf'
    report.innerHTML=company(type)
    const url=URL.createObjectURL(orgPDF(report.children,filename))
    urls.push(url)
    return '<div class="pdfRow"><div><h3>'+title+'</h3><small>A4 horizontal · '+report.children.length+(report.children.length===1?' página':' páginas')+'</small></div><div class="row"><a class="pdfSave" download="'+filename+'" href="'+url+'">Descargar PDF</a><a class="pdfOpen" target="_blank" rel="noopener" href="'+url+'">Abrir para imprimir ↗</a></div></div>'
   }).join('')
   modal('Organigramas en PDF',cards+'<p class="muted">Para imprimir, abrí el PDF y elegí el ícono de la impresora o presioná Ctrl + P. Si el visor tarda en abrir, descargá el archivo y abrilo desde Descargas.</p>')
   dlg.addEventListener('close',()=>setTimeout(()=>urls.forEach(url=>URL.revokeObjectURL(url)),120000),{once:true})
  }catch(e){
   urls.forEach(url=>URL.revokeObjectURL(url))
   modal('No se pudo generar el PDF','<p>'+esc(e.message)+'</p>')
  }finally{report.remove()}
 }
 const overview=cascade&&!!gmId&&!!retailLead
 frame.classList.toggle('retailView',sales||division||overview)
 forest.classList.toggle('cascade',cascade&&!overview)
 function icePair(leads){
  const pair=leads.filter(i=>norm(mapArea(by.get(i)))==='helados')
  if(pair.length!==2||pair.some(i=>!children.get(i).length||children.get(i).some(k=>children.get(k).length)))return []
  return pair.sort((a,b)=>mapName(by.get(a)).localeCompare(mapName(by.get(b)),'es'))
 }
 function iceLayout(pair,register,wide=false){
  const [am,pm]=pair
  const mutual=children.get(am).filter(i=>children.get(pm).includes(i))
  function badge(i,kind=''){
   register(i)
   const r=by.get(i)
   return '<button class="gelPerson '+kind+'" data-person="'+esc(i)+'"><b>'+esc(mapName(r))+'</b><small>'+esc(personTitle(r))+'</small></button>'
  }
  function lead(i,n){
   const shift=i===am?'Mañana':i===pm?'Tarde':'Responsable'
   return '<div class="gelLead tone'+n+'"><span>Helados · '+shift+'</span>'+badge(i,'manager')+'</div>'
  }
  function team(i,n){
   const own=children.get(i).filter(k=>!mutual.includes(k))
   const kitchen=own.filter(k=>/\bcocin/.test(norm(by.get(k).role)))
   function unit(label,crew){
    return crew.length?'<div class="gelUnit"><div>'+label+' <span>'+crew.length+'</span></div>'+crew.map(k=>badge(k)).join('')+'</div>':''
   }
   return '<div class="gelTeam tone'+n+'">'+unit('Fabricación',own.filter(k=>!kitchen.includes(k)))+unit('Cocina',kitchen)+'</div>'
  }
  const shared=mutual.length?'<div class="gelBridge"><div class="gelJoint"><span>'+(mutual.every(i=>config.shifts?.[i]==='Turno intermedio')?'Turno intermedio':'Equipo compartido')+'</span>'+mutual.map(i=>badge(i)).join('')+'<small>Reporta a ambos encargados</small></div></div>':''
  return '<div class="gelMap '+(wide?'gelWide ':'')+(shared?'linked':'')+'">'+lead(am,1)+shared+lead(pm,2)+team(am,1)+team(pm,2)+'</div>'
 }
 function pastryTeams(){
  const lead=head[0]
  if(head.length!==1||!lead||kids(lead).length+1!==ids.size||kids(lead).some(k=>kids(k).length))return treeHtml()
  const crew=[lead,...kids(lead)]
  return '<div class="pastryMap">'+shiftGroups(crew,by,k=>{
   visible.add(k)
   const r=by.get(k)
   return '<button data-person="'+esc(k)+'" class="pastryMember '+(k===lead?'pastryLead':r.incoming?'pastryFuture':'')+'"><b>'+esc(mapName(r))+'</b><small>'+esc(pastryRole(r))+'</small>'+(r.incoming?'<span>Ingreso confirmado · '+esc(kFmt(r.hireDate))+'</span>':'')+'</button>'
  })+'</div>'
 }
 function iceTeams(){
  const pair=icePair(head)
  if(!pair.length||[...ids].some(i=>!pair.includes(i)&&!pair.some(h=>kids(h).includes(i)))||pair.some(h=>children.get(h).some(i=>!ids.has(i))))return treeHtml()
  return iceLayout(pair,i=>visible.add(i),true)
 }

 let content=norm(chartScope)==='pasteleria'&&!chartFocus?pastryTeams():norm(chartScope)==='helados'?iceTeams():overview?company(factory?'factory':'company'):division?divisionTree():sales?salesTree():cascade?expandedTree():treeHtml()
 if(sales&&[...ids].some(i=>!visible.has(i))){
  visible.clear();frame.classList.remove('retailView');forest.classList.add('cascade')
  content=expandedTree()
 }
 if(!overview&&!division&&!sales&&(chartScope||chartAll)){
  for(const k of localIds)if(ids.has(k)&&!visible.has(k))content+='<div class="loose"><div class="mapLabel">'+esc(config.localUnits[k])+'</div>'+card(k,0,4,true)+'</div>'
 }
 let loose=waiting.filter(x=>!visible.has(x))
 if(!division&&!overview&&(chartScope||chartAll)&&loose.length){
  content+='<div class="loose"><div class="mapLabel">Sin superior definido · '+loose.length+'</div><div class="orphanGrid">'+loose.map(x=>card(x,0,4,true)).join('')+'</div></div>'
 }
 if(!cascade&&!chartScope&&!chartFocus&&!chartAll){
  let detached=candidates.filter(x=>x!==root&&kids(x).length)
  if(detached.length)content+='<div class="freeBranches"><span>Ramas sin superior definido</span>'+detached.map(x=>btn('openBranch',esc(mapName(by.get(x)))+' · '+esc(mapArea(by.get(x)))+' '+mi('arrow'),x,'plain')).join('')+'</div>'
 }
 forest.innerHTML=content||empty('Sin estructura definida','Podés asignar las dependencias desde Personas.')
 forest.querySelectorAll('[data-scroll-dept]').forEach(b=>b.onclick=()=>{
  const target=forest.querySelector('[data-dept="'+b.dataset.scrollDept+'"]')
  if(target)frame.scrollBy({top:target.getBoundingClientRect().top-frame.getBoundingClientRect().top-8,behavior:'smooth'})
 })
 forest.querySelectorAll('[data-shop]').forEach(b=>b.onclick=()=>{chartStack.push([chartScope,chartFocus,chartAll]);chartScope=b.dataset.shop;chartAll=false;orgHome()})
 let total=division||sales?visible:chartFocus?new Set([chartFocus]):ids
 if(chartFocus)for(let id of total)children.get(id).forEach(i=>total.add(i))
 if(visible.has(other))total.add(other)
 $('#scopeCount').textContent=visible.size===total.size?total.size+' personas':visible.size+' de '+total.size+' personas visibles'
 const incoming=[...visible].filter(i=>detail.by.get(i)?.incoming).length
 if(incoming)$('#scopeCount').textContent=(visible.size-incoming)+' en actividad · '+incoming+' ingreso'+(incoming===1?' confirmado':'s confirmados')
 $('#printButton').onclick=exportCharts
 if(chartScope||chartFocus){
  const counts=new Map()
  for(let i of visible){
   const r=detail.by.get(i)
   if(r.incoming)continue
   const role=mapRole(r).split(' · Turno')[0]
   counts.set(role,(counts.get(role)||0)+1)
  }
  const rows=[...counts].sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0],'es'))
  const html=rows.map(([k,n])=>'<span><b>'+n+'</b> '+esc(k)+'</span>').join('')
  if(rows.length<=8)frame.insertAdjacentHTML('beforebegin','<div class="roleTotals">'+html+'</div>')
  else{
   $('#scopeCount').insertAdjacentHTML('afterend','<button class="plain" id="roleDetail">Ver '+rows.length+' puestos</button>')
   $('#roleDetail').onclick=()=>modal(showTitle+' · '+visible.size+' personas','<div class="roleTotals detail">'+html+'</div>')
  }
 }
 function inspect(id){
  let {by,parents,children}=detail
  let r=by.get(id),pp=parents.get(id),cc=children.get(id),[key]=resolve(r),j=S.jobs[key]
  let linksTo=(arr)=>arr.map(x=>'<button type="button" class="mapLink" data-inspect="'+esc(x)+'"><span><b>'+esc(mapName(by.get(x)))+'</b><small>'+esc(mapRole(by.get(x)))+' · '+esc(mapArea(by.get(x)))+'</small></span>'+mi('arrow')+'</button>').join('')
  modal(mapName(r),'<p>'+esc(mapRole(r))+' · '+esc(mapArea(r))+'</p><div class="bar">'+(cc.length?btn('openBranch',mi('tree')+' Ver equipo',id===other?config.root:id,'cta'):'')+(r.hireLine?btn('editCase','Ver ingreso confirmado',r.hireLine):btn('changeLine','Editar dependencias',id))+(j?btn('team','Ver puesto',key):'')+'</div><div class="box pad"><h3>Depende de</h3>'+(pp.length?linksTo(pp):'<p>'+esc(id===config.root||id===other?'Dirección compartida · '+jointName():config.localUnits?.[id]||config.pending?.[id]||'Sin superior definido')+'</p>')+(pp.length?tag(r.hireLine?'Ingreso confirmado':config.sources?.[id]||'Revisar','gray'):'')+'</div>'+(cc.length?'<div class="box pad"><h3>Equipo directo · '+cc.length+'</h3>'+linksTo(cc)+'</div>':''))
  dlg.querySelectorAll('[data-inspect]').forEach(b=>b.onclick=()=>inspect(b.dataset.inspect))
 }
 let zoom=1,sw=0,sh=0
 function scale(z,center=true){
  const x=(frame.scrollLeft+frame.clientWidth/2-sheet.offsetLeft)/zoom,y=(frame.scrollTop+frame.clientHeight/2-sheet.offsetTop)/zoom
  zoom=Math.min(1.8,Math.max(.06,z))
  forest.style.transform='scale('+zoom+')'
  sheet.style.width=Math.ceil(sw*zoom)+'px';sheet.style.height=Math.ceil(sh*zoom)+'px'
  $('#percent').textContent=Math.round(zoom*100)+'%'
  frame.scrollLeft=center?(frame.scrollWidth-frame.clientWidth)/2:x*zoom+sheet.offsetLeft-frame.clientWidth/2
  frame.scrollTop=center?0:y*zoom+sheet.offsetTop-frame.clientHeight/2
 }
 function fit(all=false){
  sw=forest.offsetWidth;sh=forest.offsetHeight
  if(!sw||!sh)return
  let z=Math.min((frame.clientWidth-16)/sw,(frame.clientHeight-12)/sh,1.12)
  scale(all?z:(cascade||sales||division)?Math.max(division?.69:.72,Math.min(1.1,(frame.clientWidth-12)/sw)):Math.max(chartAll?.74:.66,z))
 }
 $('#larger').onclick=()=>scale(zoom*1.2,false)
 $('#smaller').onclick=()=>scale(zoom/1.2,false)
 $('#percent').onclick=()=>scale(1,false)
 $('#fit').onclick=()=>fit(true)
 $('#wide').onclick=()=>{chartWide=!chartWide;orgHome()}
 $('#levels').onclick=()=>{if(chartScope){chartReset()}else chartAll=!chartAll;orgHome()}
 $('#pickArea').onchange=e=>{chartReset();chartScope=e.target.value;orgHome()}
 if($('.backMap'))$('.backMap').onclick=()=>{if(chartStack.length)[chartScope,chartFocus,chartAll]=chartStack.pop();else chartReset();orgHome()}
 let drag=null,moved=false
 frame.onpointerdown=e=>{if(e.button!==0||e.pointerType==='touch')return;moved=false;drag=[e.clientX,e.clientY,frame.scrollLeft,frame.scrollTop]}
 frame.onpointermove=e=>{if(!drag)return;let dx=e.clientX-drag[0],dy=e.clientY-drag[1];if(Math.abs(dx)+Math.abs(dy)>4){moved=true;frame.setPointerCapture(e.pointerId);frame.scrollTo(drag[2]-dx,drag[3]-dy)}}
 frame.onpointerup=frame.onpointercancel=frame.onpointerleave=()=>{drag=null}
 frame.onclick=e=>{let b=e.target.closest('[data-person]');if(b&&(!moved||!e.detail))inspect(b.dataset.person);moved=false}
 let look=$('#lookPerson'),found=$('#found')
 look.oninput=()=>{
  let q=norm(look.value),results=detail.list.filter(r=>(!chartScope||visible.has(staffKey(r)))&&searchMatch([mapName(r),r.site,mapRole(r),mapArea(r)].join(' '),q))
  found.hidden=!q;found.innerHTML=results.map(r=>'<button data-result="'+esc(staffKey(r))+'"><b>'+esc(mapName(r))+'</b><small>'+esc(mapArea(r))+' · '+esc(mapRole(r))+'</small></button>').join('')||'<p>Sin resultados</p>'
 }
 found.onclick=e=>{let b=e.target.closest('[data-result]');if(b){found.hidden=true;inspect(b.dataset.result)}}
 look.onfocus=look.oninput
 look.onkeydown=e=>{if(e.key==='Enter')found.querySelector('button')?.click();if(e.key==='Escape')found.hidden=true}
 $('.look').onfocusout=e=>{if(!e.currentTarget.contains(e.relatedTarget))found.hidden=true}
 frame.onwheel=e=>{if(e.ctrlKey){e.preventDefault();scale(zoom*(e.deltaY>0?.9:1.1),false)}}
 chartWatch=new ResizeObserver(()=>fit());chartWatch.observe(frame)
 requestAnimationFrame(()=>{if(frame.isConnected)fit()})
}



// Export the local print layout as vector pages, independent of the print spooler.
function orgPDF(sheets,title){
 const objs=[null,'<< /Type /Catalog /Pages 2 0 R >>',null],pages=[]
 const put=s=>objs.push(s)-1
 const stream=(s,attrs='')=>'<< '+attrs+' /Length '+s.length+' >>\nstream\n'+s+'\nendstream'
 const fonts=['Helvetica','Helvetica-Bold','Times-Roman'].map(f=>put('<< /Type /Font /Subtype /Type1 /BaseFont /'+f+' /Encoding /WinAnsiEncoding >>'))
 const num=v=>String(Math.round(v*100)/100)
 const codes={'’':146,'‘':145,'–':150,'—':151,'›':155,'•':149,'“':147,'”':148,'…':133}
 const hex=t=>'<'+Array.from(t,c=>(codes[c]??(c.charCodeAt(0)<256?c.charCodeAt(0):63)).toString(16).padStart(2,'0')).join('')+'>'
 const color=s=>{
  const a=s.match(/[\d.]+/g)
  return !a||a[3]==='0'?null:a.slice(0,3).map(v=>num(v/255)).join(' ')
 }
 const logo=document.querySelector('.brand img')
 const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d')
 let imageId
 if(logo?.naturalWidth){
  canvas.width=480;canvas.height=Math.round(480*logo.naturalHeight/logo.naturalWidth)
  ctx.fillStyle='white';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(logo,0,0,canvas.width,canvas.height)
  imageId=put(stream(atob(canvas.toDataURL('image/jpeg',.96).split(',')[1]),'/Type /XObject /Subtype /Image /Width '+canvas.width+' /Height '+canvas.height+' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode'))
 }
 for(const sheet of sheets){
  const rect=sheet.getBoundingClientRect(),scale=Math.min(798/rect.width,551/rect.height)
  const X=x=>num((842-rect.width*scale)/2+(x-rect.left)*scale),Y=y=>num(573-(y-rect.top)*scale)
  const ops=[]
  function fill(x,y,w,h,col){
   if(col&&w>0&&h>0)ops.push(col+' rg '+X(x)+' '+Y(y+h)+' '+num(w*scale)+' '+num(h*scale)+' re f')
  }
  function lineText(t,r,st){
   t=t.trim().replace(/\s+/g,' ')
   if(!t)return
   const f=st.fontFamily.includes('Georgia')?2:+(Number(st.fontWeight)>=600)
   const size=parseFloat(st.fontSize)
   ctx.font=(f===1?'bold ':'')+size+'px '+(f===2?'Times New Roman':'Arial')
   const fit=Math.min(1.06,r.width/Math.max(1,ctx.measureText(t).width))
   ops.push('BT /F'+f+' '+num(size*scale)+' Tf '+color(st.color)+' rg '+num(fit*100)+' Tz '+X(r.left)+' '+Y(r.top+r.height/2+size*.34)+' Td '+hex(t)+' Tj ET')
  }
  function paint(el){
   const r=el.getBoundingClientRect(),st=getComputedStyle(el)
   if(!r.width||!r.height||st.visibility==='hidden')return
   fill(r.x,r.y,r.width,r.height,color(st.backgroundColor))
   for(const side of ['Top','Bottom','Left','Right']){
    const v=parseFloat(st['border'+side+'Width'])
    if(v)fill(side==='Right'?r.right-v:r.x,side==='Bottom'?r.bottom-v:r.y,['Top','Bottom'].includes(side)?r.width:v,['Left','Right'].includes(side)?r.height:v,color(st['border'+side+'Color']))
   }
   if(el.tagName==='IMG'&&imageId){
    const m=Math.min(r.width/canvas.width,r.height/canvas.height),w=m*canvas.width,h=m*canvas.height
    ops.push('q '+num(w*scale)+' 0 0 '+num(h*scale)+' '+X(r.x+(r.width-w)/2)+' '+Y(r.y+(r.height+h)/2)+' cm /Logo Do Q')
   }
   if(el.classList.contains('gelBridge')){
    const c='0.6 0.45 0.3'
    for(const x of [.24,.76])fill(r.x+r.width*x,r.y,1.6,11,c)
    fill(r.x+r.width*.24,r.y+10,r.width*.52,1.6,c);fill(r.x+r.width/2,r.y+10,1.6,10,c)
   }
   for(const node of el.childNodes){
    if(node.nodeType===1){paint(node);continue}
    if(node.nodeType!==3||!node.data.trim())continue
    const range=document.createRange()
    range.selectNodeContents(node)
    if(range.getClientRects().length===1){lineText(node.data,range.getBoundingClientRect(),st);continue}
    let last,start=0
    for(let i=0;i<node.length;i++){
     range.setStart(node,i);range.setEnd(node,i+1)
     const pos=range.getBoundingClientRect()
     if(last&&pos.width&&Math.abs(last.top-pos.top)>2){
      range.setStart(node,start);range.setEnd(node,i)
      lineText(node.data.slice(start,i),range.getBoundingClientRect(),st);start=i
     }
     if(pos.width)last=pos
    }
    range.setStart(node,start);range.setEnd(node,node.length)
    lineText(node.data.slice(start),range.getBoundingClientRect(),st)
   }
  }
  paint(sheet)
  const content=put(stream(ops.join('\n')))
  pages.push(put('<< /Type /Page /Parent 2 0 R /MediaBox [0 0 842 595] /Resources << /Font << '+fonts.map((x,i)=>'/F'+i+' '+x+' 0 R').join(' ')+' >> '+(imageId?'/XObject << /Logo '+imageId+' 0 R >>':'')+' >> /Contents '+content+' 0 R >>'))
 }
 objs[2]='<< /Type /Pages /Count '+pages.length+' /Kids ['+pages.map(i=>i+' 0 R').join(' ')+'] >>'
 const info=put('<< /Title '+hex(title)+' >>')
 let pdf='%PDF-1.4\n%\xE2\xE3\xCF\xD3\n',xref='0000000000 65535 f \n'
 for(let i=1;i<objs.length;i++){
  xref+=String(pdf.length).padStart(10,'0')+' 00000 n \n'
  pdf+=i+' 0 obj\n'+objs[i]+'\nendobj\n'
 }
 pdf+='xref\n0 '+objs.length+'\n'+xref+'trailer\n<< /Size '+objs.length+' /Root 1 0 R /Info '+info+' 0 R >>\nstartxref\n'+pdf.length+'\n%%EOF\n'
 return new Blob([Uint8Array.from(pdf,c=>c.charCodeAt(0))],{type:'application/pdf'})
}

// Indicadores SGCV. La importación es independiente de las vacantes operativas.
let kTab=0,kFilter={}
const kToday=()=>new Date().toLocaleDateString('sv-SE')
const kDays=(a,b)=>a&&b&&b>=a?(Date.parse(b)-Date.parse(a))/86400000:null
const kFmt=x=>x?x.split('-').reverse().join('/'):'—'
const kAvg=(rows,key)=>rows.length? (rows.reduce((s,r)=>s+r[key],0)/rows.length).toLocaleString('es-AR',{minimumFractionDigits:1,maximumFractionDigits:1}):'—'
const kPct=(a,b)=>b?(a*100/b).toLocaleString('es-AR',{maximumFractionDigits:1})+' %':'—'
function kCalc(r,today){
 const status=norm(r.status),internal=status==='cubierta internamente',cancel=status==='cancelada',ok=!!r.hire&&!internal&&!cancel
 const span=kDays(r.start,r.end),valid=ok&&span!==null&&r.hire>=r.end
 const tenure=kDays(r.hire,r.exit)
 let result='No aplica'
 if(ok)result=r.exit?(['renuncia voluntaria','abandono de trabajo'].includes(norm(r.reason))?'Renuncia / abandono':'No aprobado'):(kDays(r.hire,today)??0)<180?'Pendiente':r.trial==='si'?'Aprobado':r.trial==='no'?'No aprobado':'A evaluar'
 const group=norm(r.site)==='fabrica'?'Fábrica':['Oroño','Paseo Pellegrini','Alberdi','Funes','Fisherton','Funes y Fisherton','Sucursales','Supervisión'].map(norm).includes(norm(r.site))?'Puntos de venta':'Otros'
 return {...r,group,vacType:vacType(r),year:r.start.slice(0,4)||'Sin fecha',month:r.start.slice(0,7)||'Sin fecha',ok,internal,cancel,valid,cover:valid?span:null,delay:valid?kDays(r.start,r.hire):null,band:span===null?4:span<=15?0:span<=30?1:span<=45?2:3,result,early:ok&&tenure!==null&&tenure<180}
}
function indicators(){
 const today=kToday(),all=cases().filter(r=>!r.review&&!planned(r)).map(r=>kCalc(r,today))
 const tabs=['Resumen','Tiempos por puesto','Calidad de ingresos','Detalle','Vacantes actuales']
 const live=kTab===4
 const filter=(key,caption,arr)=>'<select aria-label="'+caption+'" data-kfilter="'+key+'">'+opts([['',caption],...[...new Set(arr.map(r=>r[key]))].sort((a,b)=>a.localeCompare(b,'es')).map(x=>[x,x])],kFilter[key])+'</select>'
 for(let k in kFilter)if(kFilter[k]&&!all.some(r=>r[k]===kFilter[k]))delete kFilter[k]
 const rows=all.filter(r=>Object.entries(kFilter).every(([k,v])=>!v||r[k]===v))
 const hires=rows.filter(r=>r.ok),timed=hires.filter(r=>r.valid),n=rows.length,h=hires.length
 const count=f=>rows.filter(f).length,inside=count(r=>r.internal),cancel=count(r=>r.cancel),opened=count(r=>norm(r.status)==='abierta'),paused=count(r=>norm(r.status)==='en pausa')
 const fmt=(arr,key)=>arr.length?kAvg(arr,key)+' días':'—'
 const cards=items=>'<div class="kCards">'+items.map(([title,value,note])=>'<div><span>'+esc(title)+'</span><strong>'+esc(value)+'</strong><small>'+esc(note)+'</small></div>').join('')+'</div>'
 const panel=(title,html,sub='')=>'<section class="kPanel"><h3>'+esc(title)+'</h3>'+(sub?'<p>'+esc(sub)+'</p>':'')+html+'</section>'
 const bars=(items,total)=>items.map(([title,num,color])=>'<div class="kBar"><span>'+esc(title)+'</span><div><i style="width:'+(total?num*100/total:0)+'%;background:'+color+'"></i></div><b>'+num+'</b><small>'+kPct(num,total)+'</small></div>').join('')
 const table=(headers,data)=>'<div class="kScroll"><table><thead><tr>'+headers.map(x=>'<th>'+esc(x)+'</th>').join('')+'</tr></thead><tbody>'+data.map(row=>'<tr>'+row.map(v=>'<td>'+esc(v??'—')+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>'
 function breakdown(key,title){
  let groups=new Map()
  for(let r of rows){if(!groups.has(r[key]))groups.set(r[key],[]);groups.get(r[key]).push(r)}
  const data=[...groups].sort((a,b)=>key==='month'?b[0].localeCompare(a[0]):b[1].length-a[1].length).map(([k,rs])=>{
   const valid=rs.filter(r=>r.valid)
   return [k,rs.length,rs.filter(r=>r.ok).length,valid.length,fmt(valid,'cover'),fmt(valid,'delay'),rs.filter(r=>r.early).length]
  })
  return table([title,'Búsquedas','Ingresos','Con fechas','Cobertura','Hasta ingreso','Bajas < 180 d'],data)
 }
 
 const selector=filter('year','Año de inicio',all)+filter('month','Mes de inicio',all.filter(r=>!kFilter.year||r.year===kFilter.year))+filter('group','Todas las divisiones',all)+filter('site','Todas las sucursales',all.filter(r=>!kFilter.group||r.group===kFilter.group))+filter('title','Todos los puestos',all)+filter('status','Todos los estados',all)+filter('vacType','Todos los tipos',all)+'<button id="kClear">Limpiar</button>'
 const top='<div class="kTop"><div><b>Registro de VACANTES</b><small>'+all.length+' búsquedas · '+all.filter(r=>!r.start).length+' sin fecha de inicio · '+cases().filter(r=>r.review).length+' pendientes de revisión fuera de los cálculos</small></div>'+btn('go','Ver búsquedas','8')+'</div><div class="kTabs">'+tabs.map((t,i)=>'<button class="'+(i===kTab?'selected':'')+'" data-ktab="'+i+'">'+t+'</button>').join('')+'</div>'
 let body=''
 if(live){
  const act=active(),dated=cases().filter(r=>current(r)&&r.start)
  body=cards([['Por cubrir',act.reduce((v,[k,j])=>v+needed(k,j),0),'Lugares pendientes'],['Búsquedas activas',cases().filter(current).length,dated.length+' con fecha de inicio'],['CV únicos',C.length,'En la base local'],['Entrevistas',links().filter(l=>l.stage==='Entrevista').length,'En etapa de entrevista']])
  body+=panel('Lugares por cubrir',typeSummary(cases().filter(current)))+panel('Antigüedad de las búsquedas',cases().filter(current).map(r=>{
   const days=kDays(r.start,today)
   return '<div class="kLive"><b>'+esc(label(r))+'</b>'+typeBadge(r)+'<span>N.º '+r.line+'</span><span>'+esc(r.start?kFmt(r.start):'Sin inicio registrado')+'</span><strong>'+(days===null?'—':days+' días')+'</strong>'+btn('editCase',r.start?'Ver ficha':'Cargar inicio',r.line)+'</div>'
  }).join('')||'<p>No hay vacantes activas.</p>','Días corridos desde la apertura hasta hoy.')
 }else if(!n)body=empty('Sin registros',all.length?'Probá con otros filtros.':'Creá una ficha en Búsquedas para empezar.')
 else if(kTab===0){
  body=cards([['Tiempo de cobertura',fmt(timed,'cover'),timed.length+' ingresos con fechas válidas'],['Hasta el ingreso',fmt(timed,'delay'),'Desde el inicio de la búsqueda'],['Búsquedas cubiertas',h+inside,'De '+n+' búsquedas · '+kPct(h+inside,n)],['Ingresos efectivos',h,inside+' coberturas internas aparte']])
  const states=[['Ingresos',h,'#306857'],['Internas',inside,'#889968'],['Canceladas',cancel,'#b76944'],['Abiertas',opened,'#c99941'],['En pausa',paused,'#87829a']]
  const other=count(r=>!r.ok&&!r.internal&&!r.cancel&&!['abierta','en pausa'].includes(norm(r.status)))
  if(other)states.push(['Otros',other,'#afaaa1'])
  const bands=['0 a 15 días','16 a 30 días','31 a 45 días','Más de 45 días','Sin dato'].map((t,i)=>[t,hires.filter(r=>r.band===i).length,['#306857','#789374','#c99941','#b76944','#999'][i]]).filter((a,i)=>i<4||a[1])
  body+='<div class="kPair">'+panel('Resolución de búsquedas',bars(states,n),n+' búsquedas del registro')+panel('Plazo de cobertura',bars(bands,h),h+' ingresos efectivos')+'</div>'+panel('Tipo de vacante',breakdown('vacType','Tipo'),'Un nuevo recurso amplía la dotación prevista. Un reemplazo cubre un lugar existente.')+panel('Comparación por sucursal',breakdown('site','Sucursal'))+panel('Evolución mensual',breakdown('month','Mes de inicio'),'Agrupado por el mes en que comenzó cada búsqueda.')
 }else if(kTab===1){
  body=panel('Eficiencia por puesto',breakdown('title','Puesto'),'Promedios en días corridos. Ordenado por cantidad de búsquedas.')
 }else if(kTab===2){
  const quality=['Aprobado','No aprobado','Renuncia / abandono','Pendiente','A evaluar'].map((t,i)=>[t,hires.filter(r=>r.result===t).length,['#306857','#b76944','#a85d54','#c99941','#6c778b'][i]])
  const early=hires.filter(r=>r.early).length
  body=cards([['Ingresos efectivos',h,'Base de los porcentajes'],['Aprobación',kPct(quality[0][1],h),quality[0][1]+' aprobados'],['Bajas antes de 180 días',early,kPct(early,h)+' de los ingresos'],['A evaluar',quality[4][1],'Sin resultado registrado']])
  const reasons=new Map()
  for(const r of hires.filter(x=>x.result==='No aprobado'||x.result==='Renuncia / abandono'))reasons.set(r.reason||'Sin motivo',(reasons.get(r.reason||'Sin motivo')||0)+1)
  body+='<div class="kPair">'+panel('Período de prueba',bars(quality,h),'Calculado al '+kFmt(today))+panel('Motivos de salida o no aprobación',table(['Motivo','Casos'],[...reasons].sort((a,b)=>b[1]-a[1])))+'</div>'
  body+=panel('Evaluaciones pendientes de resolver',table(['Ficha','Puesto','Sucursal','Ingreso'],hires.filter(r=>r.result==='A evaluar').map(r=>[r.line,r.title,r.site,kFmt(r.hire)])),'Según el criterio de 180 días del informe y las bajas registradas en el Excel.')
 }else body=panel('Detalle de búsquedas',table(['Ficha','Puesto','Sucursal','Estado','Inicio','Cierre','Ingreso','Días de cobertura','Prueba','Baja'],rows.slice().sort((a,b)=>b.start.localeCompare(a.start)).map(r=>[r.line,r.title,r.site,r.status,kFmt(r.start),kFmt(r.end),kFmt(r.hire),r.cover,r.result,kFmt(r.exit)])),n+' registros · Buscá el número de ficha en Búsquedas para editarlo.')
 view.innerHTML='<div class="kDash">'+top+(!live?'<div class="kFilters">'+selector+'</div>':'')+body+(!live?'<details class="kMethod"><summary>Cómo se calculan los indicadores</summary><p>Una fila con puesto equivale a una búsqueda. El año corresponde a su inicio. Las cubiertas incluyen ingresos efectivos y coberturas internas. Los promedios toman solo ingresos efectivos con fechas ordenadas. Cobertura mide desde el inicio hasta el cierre y el tiempo hasta el ingreso termina en la fecha de alta. Los tramos usan el cierre y se expresan sobre todos los ingresos efectivos.</p><p>La calidad sigue el criterio de Power BI. Las bajas por renuncia o abandono se separan de las demás bajas. Sin baja, antes de los 180 días el resultado queda pendiente. Después se usa la evaluación manual o se señala para evaluar. La base se actualiza al guardar cada ficha. No se incluyen los antecedentes pendientes de revisión. Los períodos sin carga no representan meses sin vacantes.</p></details>':'')+'</div>'
 view.querySelectorAll('[data-ktab]').forEach(b=>b.onclick=()=>{kTab=+b.dataset.ktab;indicators()})
 view.querySelectorAll('[data-kfilter]').forEach(el=>el.onchange=()=>{kFilter[el.dataset.kfilter]=el.value;if(el.dataset.kfilter==='year')delete kFilter.month;if(el.dataset.kfilter==='group')delete kFilter.site;indicators()})
 if($('#kClear'))$('#kClear').onclick=()=>{kFilter={};indicators()}
}
// Una ficha por lugar. El catálogo conserva la estructura de puestos.
const cases=()=>S.sgcv.rows
const caseStates=['Abierta','En pausa','Cerrada','Ingreso','Cubierta internamente','Cancelada']
const openCase=r=>r.status==='Abierta'
const planned=r=>openCase(r)&&!!r.key&&r.start>calendarDay
const current=r=>openCase(r)&&!planned(r)
const caseState=r=>planned(r)?'Programada':r.status
const doneCase=r=>['Ingreso','Cubierta internamente'].includes(r.status)
const caseFor=id=>cases().find(r=>String(r.line)===String(id))
const openFor=k=>cases().filter(r=>r.key===k&&current(r))
const casePick=(label,id,items,v)=>'<label>'+esc(label)+'<select name="'+id+'">'+opts(items.map(t=>[t,t]),v)+'</select></label>'
let caseType=''
const typesVac=['Nuevo recurso','Reemplazo','Sin clasificar']
const vacType=r=>r.vacType||'Sin clasificar'
function typeBadge(r){
 const t=vacType(r)
 return '<span class="vacType v'+typesVac.indexOf(t)+'">'+esc(t)+'</span>'
}
function typeSummary(rows){
 return typesVac.map(t=>{
  const n=rows.filter(x=>vacType(x)===t).length
  return n?'<span class="vacType v'+typesVac.indexOf(t)+'">'+(rows.length>1?n+' · ':'')+t+'</span>':''
 }).join('')
}
let caseFilter='',caseQuery='',caseSite='',caseYear=''
function refreshJobs(s){
 const rows=s.sgcv.rows
 for(const [k,j] of Object.entries(s.jobs)){
  const group=rows.filter(r=>r.key===k)
  if(!group.length&&!S.sgcv.rows.some(r=>r.key===k))continue
  const act=group.filter(openCase)
  j.filled=group.filter(doneCase).length
  j.count=act.length+j.filled
  j.diff=false
  j.note=[...new Set((act.length?act:group.slice(-1)).flatMap(r=>[r.motive,r.notes]).filter(Boolean))].join(' · ')
 }
}
function casesPage(){
 const all=cases(),today=kToday()
 const sites=[...new Set(all.map(r=>r.site))].sort()
 const years=[...new Set(all.map(r=>r.start.slice(0,4)).filter(Boolean))].sort().reverse()
 const pills=[['','Todas'],['Abierta','Abiertas'],['Programada','Programadas'],['En pausa','En pausa'],['Cerrada','Cerradas'],['Ingreso','Ingresos'],['Cubierta internamente','Internas'],['Cancelada','Canceladas'],['Revisar','Revisar']]
 const fit=r=>(!caseFilter||caseState(r)===caseFilter)&&(!caseType||vacType(r)===caseType)
 const button=(v,t)=>'<button data-case-filter="'+v+'" class="'+(v===caseFilter?'sel':'')+'">'+t+' <b>'+all.filter(r=>!v||caseState(r)===v).length+'</b></button>'
 view.innerHTML='<div class="caseBook"><div class="caseIntro"><div><b>Registro de búsquedas</b><p>Una ficha por vacante. Los cambios actualizan el panel y los indicadores.</p></div><div class="row">'+btn('retro','Cargar anterior')+btn('newCase','＋ Nueva búsqueda','','cta')+'</div></div><div class="casePills">'+pills.map(([v,t])=>button(v,t)).join('')+'</div><div class="caseTools"><input type="search" id="caseQuery" placeholder="Puesto, persona, motivo o número…" value="'+esc(caseQuery)+'"><select id="caseSite">'+opts([['','Todas las sucursales'],...sites.map(x=>[x,x])],caseSite)+'</select><select id="caseType" aria-label="Tipo de vacante">'+opts([['','Todos los tipos'],...typesVac.map(t=>[t,t])],caseType)+'</select><select id="caseYear">'+opts([['','Todos los años'],...years.map(y=>[y,y]),['none','Sin fecha']],caseYear)+'</select>'+btn('clearCases','Limpiar')+'</div><div id="caseRows"></div></div>'
 function draw(){
  const rank=r=>({Abierta:0,Programada:0.5,'En pausa':1,Revisar:2,Cerrada:3}[caseState(r)]??4)
  const rows=all.filter(r=>fit(r)&&(!caseSite||caseSite===r.site)&&(!caseYear||(r.start.slice(0,4)||'none')===caseYear)&&norm([r.line,r.title,r.site,r.chosen,r.interviews,r.notes,r.motive,r.replaces,vacType(r)].join(' ')).includes(norm(caseQuery))).sort((a,b)=>rank(a)-rank(b)||b.start.localeCompare(a.start)||b.line-a.line)
  $('#caseRows').innerHTML='<p class="muted">'+rows.length+' registros · Las búsquedas sin fecha quedan fuera de los promedios.</p><div class="box">'+(rows.map(r=>{
   const days=planned(r)?null:kDays(r.start,openCase(r)?today:r.end)
   return '<div class="caseItem"><div><b>'+esc(r.title)+'</b><small>'+esc(r.site)+' · N.º '+r.line+(r.key?'':' · Anterior')+'</small>'+typeBadge(r)+'</div><div>'+tag(caseState(r),current(r)?'':r.review?'warm':'gray')+'<small>'+esc(r.replaces?'Reemplaza a '+r.replaces:r.chosen||r.motive||r.notes||'')+'</small></div><div>'+esc(kFmt(r.start))+'<small>'+(r.start?'Inicio':'Falta inicio')+'</small></div><div>'+(days!==null?days+' días':'—')+'<small>'+(planned(r)?'Por iniciar':openCase(r)?'En curso':'Hasta cierre')+'</small></div>'+btn('editCase','Ver ficha',r.line)+'</div>'
  }).join('')||empty('Sin búsquedas','Probá con otros filtros.'))+'</div>'
 }
 view.querySelectorAll('[data-case-filter]').forEach(b=>b.onclick=()=>{caseFilter=b.dataset.caseFilter;casesPage()})
 $('#caseQuery').oninput=e=>{caseQuery=e.target.value;draw()}
 $('#caseSite').onchange=e=>{caseSite=e.target.value;draw()}
 $('#caseType').onchange=e=>{caseType=e.target.value;draw()}
 $('#caseYear').onchange=e=>{caseYear=e.target.value;draw()}
 draw()
}
function resetCases(){caseType=caseFilter=caseQuery=caseSite=caseYear=''}
function jobCases(k){
 if(!k)return editCase()
 const j=S.jobs[k],rs=cases().filter(r=>r.key===k).sort((a,b)=>Number(openCase(b))-Number(openCase(a))||b.line-a.line)
 modal(label(j),'<div class="bar">'+btn('newCase','＋ Nueva búsqueda',k,'cta')+btn('catalog','Editar puesto',k)+btn('team','Equipo',k)+btn('profile','Descriptivo',k)+'</div>'+(rs.map(r=>'<div class="box pad between"><div>'+tag(caseState(r))+typeBadge(r)+' '+esc(r.chosen||r.motive||r.notes||'')+'<small> N.º '+r.line+' · '+(r.start?kFmt(r.start):'Sin fecha de inicio')+'</small></div>'+btn('editCase','Ver ficha',r.line)+'</div>').join('')||'<p>Este puesto no tiene búsquedas operativas registradas.</p>'))
}
function editCase(id='',preset='',retro=false,tracking=null){
 const prev=caseFor(id),key=prev?.key||preset,j=S.jobs[key]
 const historical=retro||!!prev&&!prev.key
 const r=prev||{site:j?.site||'',title:j?.title||'',start:retro?'':kToday(),status:retro?'Ingreso':'Abierta'}
 const statuses=historical?caseStates.slice(2):caseStates
 const sites=[...new Set([...jobs().map(([,v])=>v.site),...cases().map(x=>x.site)])].sort()
 const reasons=['','Aprobado','Pendiente de evaluación','Revisar evaluación','Renuncia voluntaria','No supero desempeno','No supero asistencia/puntualidad','No se adapto al puesto','Desvinculacion por conducta','Abandono de trabajo','Finalizo eventual/temporada','Otro']
 const datalist=(id,arr)=>'<datalist id="'+id+'">'+arr.map(x=>'<option value="'+esc(x)+'"></option>').join('')+'</datalist>'
 const field=(t,n,df='',type='text',extra='')=>input(t,n,r[n]??df,type,extra)
 const date=(t,n)=>field(t,n,'','date')
 const locked=tracking||prev?.link
 const state=tracking?'Ingreso':r.review?'':r.status
 const head=prev?'Búsqueda N.º '+r.line:retro?'Cargar búsqueda anterior':'Nueva búsqueda'
 const meta=historical?'<div class="hint">Antecedente para los indicadores. No abre cupos en el panel.</div>':''
 const intro=r.review?'<div class="hint">Registro anterior con datos inconsistentes. Estado original: '+esc(r.oldStatus)+'. Verificá el ingreso y la baja antes de corregirlo. No cuenta como vacante activa.</div>':meta
 const choices=locked?['Ingreso']:r.review?['',...statuses]:statuses
 const stateBox=casePick('Estado','status',choices,state)
 const quantity=!prev&&!retro?input('Lugares a cubrir','qty',1,'number','min="1" max="100" required'):''
 const title=field('Puesto','title','','text','list="titlesCase" required '+(locked?'readonly':''))+'<datalist id="titlesCase"></datalist>'
 const site=field('Sucursal o área','site','','text','list="sitesCase" required '+(locked?'readonly':''))+datalist('sitesCase',sites)
 const kind='<fieldset class="vacChoice"><legend>Tipo de vacante</legend><div>'+typesVac.slice(0,2).map((t,i)=>'<label><input type="radio" name="vacType" value="'+t+'" '+(r.vacType===t?'checked ':'')+(!prev&&!retro?'required':'')+'><span><b>'+t+'</b><small>'+(i?'Cubre un lugar existente':'Amplía la dotación')+'</small></span></label>').join('')+'</div><div id="whoReplaced" hidden>'+field('¿A quién reemplaza?','replaces','','text','list="replacementList" placeholder="Nombre y apellido, si ya lo sabés" autocomplete="off"')+'<datalist id="replacementList"></datalist><small>Elegí de la nómina o escribí un nombre. La nómina no se modifica.</small></div></fieldset>'
 const data='<div class="two">'+site+title+'</div><div class="two">'+field('Inicio de búsqueda','start','','date',historical?'required max="'+kToday()+'"':'required')+stateBox+'</div><small id="startInfo"></small>'+kind+quantity+area('Motivo de la búsqueda','motive',r.motive,2)+area('Candidatos entrevistados','interviews',r.interviews,2)+'<div class="two">'+date('Finalización de búsqueda','end')+input('Candidato elegido','chosen',tracking?.name??r.chosen??'','text',locked?'readonly':'')+'</div>'+area('Observaciones y turno','notes',r.notes,2)
 const orgFields=historical?'':'<div id="hireOrg" class="two">'+casePick('Turno en el organigrama','orgShift',['',...pastryShifts,'Turno noche'],hiringShift(r))+'<label>Responsable en el organigrama<select name="orgBoss">'+opts([['','Automático según el puesto'],...(S.staff||[]).filter(canManage).sort((a,b)=>a.name.localeCompare(b.name,'es')).map(x=>[staffKey(x),mapName(x)+' · '+mapArea(x)])],r.orgBoss||'')+'</select></label></div>'
 const extra='<div id="caseTrial"><h3>Ingreso y período de prueba</h3>'+orgFields+'<div class="two">'+input('Fecha de ingreso','hire',tracking?.date?.slice(0,10)||r.hire||'','date')+casePick('¿Superó el período de prueba?','trial',['','Pendiente','Evaluar','Sí','No','No aplica'],{'si':'Sí','no':'No','pendiente':'Pendiente','evaluar':'Evaluar','no aplica':'No aplica'}[r.trial]||'')+'</div><div class="two">'+field('Motivo del resultado o baja','reason','','text','list="trialReasons"')+datalist('trialReasons',reasons)+date('Fecha de baja','exit')+'</div></div><div class="hint" id="caseHint"></div>'
 modal(head,intro+data+extra,async d=>{
  const qty=Number(d.qty||1);delete d.qty
  for(const k in d)d[k]=d[k].trim()
  if(!norm(d.site)||!norm(d.title)||!statuses.includes(d.status))throw Error('Completá sucursal, puesto y estado.')
  if(d.start>kToday()&&(historical||!['Abierta','Cancelada','En pausa'].includes(d.status)))throw Error('Para programar una búsqueda elegí Abierta. Solo podés cubrirla o cerrarla una vez iniciada.')
  if(!prev&&!retro&&!d.vacType)throw Error('Elegí el tipo de vacante.')
  if(d.vacType!=='Reemplazo')d.replaces=''
  if(d.replaces&&qty>1)throw Error('Para indicar a quién se reemplaza, cargá un lugar por ficha.')
  if(d.status!=='Abierta'&&qty>1)throw Error('Registrá cada resultado por separado.')
  if(['Abierta','En pausa'].includes(d.status)&&d.end)throw Error('Una búsqueda activa no puede tener fecha de cierre.')
  if(['Ingreso','Cerrada'].includes(d.status)&&!d.end)throw Error('Falta la fecha de cierre.')
  if(d.end&&d.end<d.start)throw Error('El cierre no puede ser anterior al inicio.')
  if(d.status==='Ingreso'&&(!d.chosen||!d.hire||d.hire<d.end))throw Error('Indicá el candidato elegido y un ingreso igual o posterior al cierre.')
  if(d.status==='Cancelada'&&d.chosen)throw Error('Revisá el candidato elegido antes de cancelar.')
  if(d.status!=='Ingreso'&&d.status!=='Cubierta internamente'&&(d.hire||d.exit))throw Error('Revisá y quitá las fechas de ingreso y baja antes de cambiar el estado.')
  if(d.status!=='Ingreso'&&d.status!=='Cubierta internamente'){d.trial='No aplica';d.reason=''}
  if(d.hire&&d.hire<(d.end||d.start))throw Error('Revisá la fecha de ingreso.')
  if(d.exit&&(!d.hire||d.exit<d.hire||!d.reason))throw Error('La baja requiere un ingreso previo y un motivo.')
  d.trial=norm(d.trial)
  if(d.trial==='si'&&!d.reason)d.reason='Aprobado'
  if(d.trial==='no'&&!d.reason)throw Error('Indicá el motivo de la no aprobación.')
  if(['renuncia voluntaria','abandono de trabajo'].includes(norm(d.reason))&&!d.exit)throw Error('Falta la fecha de baja.')
  let target=historical?'':key&&norm(label(j))===norm(label(d))?key:jobs().find(([,x])=>norm(label(x))===norm(label(d)))?.[0]||norm(d.site+' '+d.title)
  if(target&&S.jobs[target]){d.title=S.jobs[target].title;d.site=S.jobs[target].site}
  if(d.status==='Ingreso'&&d.trial==='no'&&norm(d.reason)==='aprobado')throw Error('Revisá el motivo del período de prueba.')
  if(!prev&&cases().some(x=>norm(label(x))===norm(label(d))&&x.start===d.start&&x.status===d.status&&norm(x.chosen||'')===norm(d.chosen))&&!confirm('Ya hay una ficha similar con la misma fecha. ¿Crear otra búsqueda?'))return
  await save(s=>{
   const a=s.sgcv.rows
   if(target&&!s.jobs[target])s.jobs[target]={site:d.site,title:d.title,count:0,filled:0,note:''}
   const first=Math.max(0,...a.map(x=>x.line))+1
   for(let n=0;n<qty;n++){
    const record={...prev,...d,key:target,line:prev?.line||first+n,origin:prev?.origin||(retro?'anterior':'app'),review:false}
    if(tracking){record.link=tracking.id;s.links[tracking.id]={...tracking.value,caseLine:record.line,included:true,date:d.hire+'T00:00'}}
    if(record.link&&s.links[record.link])s.links[record.link].date=d.hire+'T00:00'
    if(prev)a[a.findIndex(x=>x.line===prev.line)]=record
    else a.push(record)
   }
   refreshJobs(s)
   if(!prev)resetCases()
  },'Búsquedas e indicadores actualizados')
 },prev?'Guardar cambios':'Guardar búsqueda')
 const f=dlg.querySelector('form'),el=n=>f.elements.namedItem(n)
 function showType(){
  const replace=el('vacType').value==='Reemplazo'
  $('#whoReplaced').hidden=!replace
  el('replaces').disabled=!replace
  if(replace){
   const site=norm(el('site').value)
   const names=(S.staff||[]).slice().sort((a,b)=>Number(norm(b.site)===site)-Number(norm(a.site)===site)||a.name.localeCompare(b.name,'es'))
   $('#replacementList').innerHTML=names.map(a=>'<option value="'+esc(a.name)+'">'+esc(a.site+' · '+personTitle(a))+'</option>').join('')
  }
 }
 f.querySelectorAll('[name=vacType]').forEach(rb=>rb.onchange=showType)
 showType()
 function titles(){
  showType()
  $('#titlesCase').innerHTML=[...new Set(jobs().filter(([,x])=>norm(x.site)===norm(el('site').value)).map(([,x])=>x.title))].sort().map(v=>'<option value="'+esc(v)+'"></option>').join('')
 }
 function update(){
  const v=el('status').value
  const future=el('start').value>kToday()
  $('#startInfo').textContent=historical||v!=='Abierta'?'':future?'Programada para el '+kFmt(el('start').value)+'. Podés revisar CV hoy. Se activa automáticamente ese día.':'Con una fecha futura, la búsqueda queda programada y ya podés revisar CV.'
  el('start').required=!(prev&&!prev.start&&['Abierta','En pausa'].includes(v))
  if($('#hireOrg')){$('#hireOrg').hidden=v!=='Ingreso';for(const x of $('#hireOrg').querySelectorAll('select'))x.disabled=v!=='Ingreso'}
  $('#caseTrial').hidden=!['Ingreso','Cubierta internamente'].includes(v)&&!el('hire').value&&!el('exit').value&&!r.review
  if(el('qty')){el('qty').disabled=v!=='Abierta';if(v!=='Abierta')el('qty').value=1}
  $('#caseHint').textContent=historical?'Solo modifica los indicadores y el registro de búsquedas.':v==='Abierta'?'Cada lugar se guarda como una ficha independiente.':v==='En pausa'?'En pausa queda fuera de las búsquedas activas.':'El lugar sale de las vacantes por cubrir. La nómina se administra por separado.'
 }
 el('trial').onchange=()=>{
  if(el('trial').value==='Sí'&&!el('exit').value)el('reason').value='Aprobado'
  if(el('trial').value==='No'&&norm(el('reason').value)==='aprobado')el('reason').value=''
 }
 if(el('orgShift')){let manual=!!r.orgShift;el('orgShift').onchange=()=>manual=true;el('notes').oninput=()=>{if(!manual)el('orgShift').value=hiringShift({notes:el('notes').value})}}
 el('start').oninput=update;el('site').oninput=titles;el('status').onchange=update;titles();update()
 dlg.scrollTop=0
}

