const {tr}=require('./i18n')
const fs=require('node:fs'), f=fs.promises, p=require('node:path'), crypto=require('node:crypto')
const {DatabaseSync}=require('node:sqlite'), {execFile}=require('node:child_process')
let imageEngine
function sharp(...args){
 if(!imageEngine){
  imageEngine=require('sharp')
  imageEngine.cache({memory:16,files:0,items:32})
 }
 return imageEngine(...args)
}
const ff=p.join(__dirname,'node_modules/@ffmpeg-installer/win32-x64/ffmpeg.exe')
const uuid=()=>crypto.randomUUID()
const types={image:'jpg jpeg jpe png gif svg webp avif tif tiff bmp ico heic heif jfif apng tga dds exr hdr psd psb raw dng cr2 nef arw jp2',video:'mp4 webm mov m4v mkv avi mpeg mpg flv wmv ts 3gp ogv mxf',audio:'mp3 ogg wav m4a aac flac opus wma aiff mid',font:'ttf otf woff woff2 ttc',pdf:'pdf',model:'glb stl obj',text:'txt md csv json log srt vtt css xml',bookmark:'url'}
function kind(ext){return Object.keys(types).find(k=>types[k].split(' ').includes(ext))||'file'}
const uniq=x=>[...new Set(x.filter(Boolean))]
const clean=s=>String(s).replace(/[<>:"/\\|?*\x00-\x1f]/g,'_').trim().slice(0,130).replace(/[. ]+$/,'').replace(/^(con|prn|aux|nul|com\d|lpt\d)(\.|$)/i,'_$1$2')||tr('未命名')
const inside=(parent,child)=>{let r=p.relative(parent,child);return r!=='..'&&!r.startsWith('..'+p.sep)&&!p.isAbsolute(r)}
function hash(file){return new Promise((ok,no)=>{let h=crypto.createHash('sha256');fs.createReadStream(file).on('error',no).on('data',x=>h.update(x)).on('end',()=>ok(h.digest('hex')))})}
function run(args){return new Promise(resolve=>execFile(ff,['-nostdin','-hide_banner','-protocol_whitelist','file,pipe',...args],{windowsHide:true,timeout:22000,maxBuffer:1024*1024},(e,out,err)=>resolve(err||'')))}
async function info(a,src,thumb,systemThumb){
 let out,meta
 if(['audio','video'].includes(a.kind)){
  let args=a.kind==='audio'?['-filter_complex','aformat=channel_layouts=mono,showwavespic=s=640x230:colors=9587ff','-frames:v','1']:['-vf','scale=640:640:force_original_aspect_ratio=decrease','-frames:v','1']
  let log=await run(['-i',src,...args,'-y',thumb])
  let d=log.match(/Duration: (\d+):(\d+):([\d.]+)/),dim=log.match(/Video: [^\n]*?\b(\d{2,6})x(\d{2,6})\b/),fps=log.match(/([\d.]+) fps/)
  if(d)a.duration=+d[1]*3600 + +d[2]*60 + +d[3]
  if(dim&&a.kind==='video'){a.w=+dim[1];a.h=+dim[2];a.fps=Number(fps?.[1])||30}
  if(fs.existsSync(thumb))out=await f.readFile(thumb)
 }
 if(a.kind==='image'){
  try{
   let img=sharp(src,{failOn:'none'})
   meta=await img.metadata()
   a.w=meta.autoOrient?.width||meta.width;a.h=meta.autoOrient?.height||meta.height
   a.alpha=meta.hasAlpha
   out=await img.rotate().resize(720,720,{fit:'inside',withoutEnlargement:true}).webp({quality:84}).toBuffer()
  }catch{
   let log=await run(['-i',src,'-vf','scale=720:720:force_original_aspect_ratio=decrease','-frames:v','1','-y',thumb])
   let d=log.match(/Video: [^\n]*?\b(\d{1,6})x(\d{1,6})\b/)
   if(d){a.w=+d[1];a.h=+d[2]}
   if(fs.existsSync(thumb))out=await f.readFile(thumb)
  }
 }
 if(!out&&['image','video','file','pdf'].includes(a.kind)&&systemThumb)out=await systemThumb(src).catch(()=>null)
 if(!out)return
 if(!fs.existsSync(thumb))await f.writeFile(thumb,out)
 a.thumb=true
 if(!['image','video'].includes(a.kind))return
 let pixels=await sharp(out).resize(48,48,{fit:'fill'}).ensureAlpha().raw().toBuffer()
 let buckets={}
 for(let i=0;i<pixels.length;i+=4){
  if(pixels[i+3]<50)continue
  let key=[pixels[i]>>5,pixels[i+1]>>5,pixels[i+2]>>5].join('/')
  let b=buckets[key]??=[0,0,0,0];for(let j=0;j<3;j++)b[j]+=pixels[i+j];b[3]++
 }
 let cols=[]
 for(let b of Object.values(buckets).sort((x,y)=>y[3]-x[3])){
  let c=b.slice(0,3).map(x=>Math.round(x/b[3]))
  if(cols.every(k=>Math.hypot(...k.map((x,i)=>x-c[i]))>48))cols.push(c)
  if(cols.length===7)break
 }
 a.colors=cols.map(c=>'#'+Buffer.from(c).toString('hex'))
 a.sig=(await sharp(out).resize(8,8,{fit:'fill'}).flatten().greyscale().raw().toBuffer()).toString('base64')
}
const missingSource=()=>Error(tr('引用原件已移动或更改，请重新导入'))
const fingerprint=s=>s.isFile()?[s.dev,s.ino,s.size,s.mtimeNs,s.ctimeNs].join(':'):null
// A library can be shared or downloaded. Only the local app profile knows which
// external files were explicitly imported on this machine. Never use a pathname
// from the library's JSON as authority to open an external file.
class Library{
 constructor(dir,systemThumb,profile){
  this.root=p.resolve(dir);this.systemThumb=systemThumb
  for(let n of ['原件','预览'])fs.mkdirSync(p.join(dir,n),{recursive:true})
  this.db=new DatabaseSync(p.join(dir,'拾集.sqlite'))
  this.db.exec('PRAGMA journal_mode=WAL; CREATE TABLE IF NOT EXISTS files(id TEXT PRIMARY KEY, hash TEXT UNIQUE, json TEXT); CREATE TABLE IF NOT EXISTS settings(id TEXT PRIMARY KEY,json TEXT)')
  this.all=new Map()
  let hasLinks=false
  for(const row of this.db.prepare('SELECT json FROM files ORDER BY rowid DESC').iterate()){
   const a=JSON.parse(row.json)
   if(a.linked){a.missing=true;hasLinks=true}
   this.all.set(a.id,a)
  }
  this.state=JSON.parse(this.db.prepare('SELECT json FROM settings WHERE id=?').get('state')?.json||'{"folders":[],"smart":[],"watch":"","groups":[]}')
  this.linkFile=profile&&p.resolve(profile,'linked-sources.sqlite')
  this.canonicalRoot=fs.realpathSync.native(this.root)
  this.grants=new Map()
  if(hasLinks&&this.linkFile&&fs.existsSync(this.linkFile)){
   const rows=this.linkStore().prepare('SELECT id,hash,ext,file,stamp FROM sources WHERE root=?').iterate(this.canonicalRoot)
   for(const row of rows)if(this.all.get(row.id)?.linked)this.grants.set(row.id,row)
  }
 }
 linkStore(){
  if(!this.linkFile)throw Error(tr('无效的文件记录'))
  if(!this.registry){
   fs.mkdirSync(p.dirname(this.linkFile),{recursive:true})
   this.registry=new DatabaseSync(this.linkFile)
   this.registry.exec('CREATE TABLE IF NOT EXISTS sources(root TEXT, id TEXT, hash TEXT, ext TEXT, file TEXT, stamp TEXT, PRIMARY KEY(root,id))')
  }
  return this.registry
 }
 approve(a,file,stamp){
  const {id,hash,ext}=a
  this.linkStore().prepare('INSERT OR REPLACE INTO sources VALUES(?,?,?,?,?,?)').run(this.canonicalRoot,id,hash,ext,file,stamp)
  this.grants.set(id,{hash,ext,file,stamp})
 }
 forget(id){
  if(!this.grants.has(id))return
  this.registry.prepare('DELETE FROM sources WHERE root=? AND id=?').run(this.canonicalRoot,id)
  this.grants.delete(id)
 }
 grant(a){
  const g=this.grants.get(a.id)
  if(g&&g.hash===a.hash&&g.ext===a.ext&&kind(a.ext)===a.kind)return g
 }
 async refreshLinks(){
  if(!this.grants.size)return
  const ids=this.grants.keys()
  // Bound filesystem concurrency without blocking the UI on slower volumes.
  const check=async()=>{
   for(const id of ids){
    const a=this.all.get(id)
    if(!a?.linked)continue
    const g=this.grant(a)
    const stamp=g&&await f.lstat(g.file,{bigint:true}).then(fingerprint,()=>null)
    const current=this.all.get(id)
    if(current?.linked&&this.grant(current)===g)current.missing=!stamp||stamp!==g.stamp
   }
  }
  await Promise.all(Array.from({length:Math.min(6,this.grants.size)},check))
 }
 close(){this.registry?.close();this.db.close()}
 path(a,thumb=false){
  if(!a||!/^[a-f0-9-]{36}$/.test(a.id)||!/^[\w-]{0,24}$/.test(a.ext))throw Error(tr('无效的文件记录'))
  if(a.linked&&!thumb){
   const g=this.grant(a)
   let stamp
   try{if(g)stamp=fingerprint(fs.lstatSync(g.file,{bigint:true}))}catch{}
   a.missing=!stamp||stamp!==g.stamp
   if(a.missing)throw missingSource()
   return g.file
  }
  return p.join(this.root,thumb?'预览':'原件',a.id+(thumb?'.webp':a.ext?'.'+a.ext:''))
 }
 save(a){
  const stored='missing' in a?{...a,missing:undefined}:a
  this.db.prepare('INSERT INTO files VALUES(?,?,?) ON CONFLICT(id) DO UPDATE SET json=excluded.json').run(a.id,a.hash,JSON.stringify(stored));this.all.set(a.id,a)
 }
 settings(state=this.state){this.db.prepare('INSERT OR REPLACE INTO settings VALUES(?,?)').run('state',JSON.stringify(state));this.state=state}
 snapshot(){return {root:this.root,state:this.state,items:[...this.all.values()]}}
 edit(patches){
  const updates=[]
  this.db.exec('BEGIN')
  try{
   for(const {id,...patch} of patches){
    let a=this.all.get(id);if(!a)continue
    let b={...a,modified:Date.now()}
    for(const key of ['name','tags','folders','rating','fav','note','url','marks','trash','rotation','flip','cover'])if(key in patch)b[key]=patch[key]
    if(!b.name.trim())b.name=a.name
    b.tags=uniq(b.tags);b.folders=uniq(b.folders)
    this.save(b);updates.push([a,b])
   }
   this.db.exec('COMMIT')
  }catch(e){this.db.exec('ROLLBACK');for(let [a] of updates.reverse())this.all.set(a.id,a);throw e}
  return updates.map(x=>x[1])
 }
 async purge(ids){
  for(let id of ids){let a=this.all.get(id);if(!a?.trash)continue
   if(!a.linked)await f.rm(this.path(a),{force:true})
   await f.rm(this.path(a,true),{force:true}).catch(()=>{})
   this.forget(id)
   this.db.prepare('DELETE FROM files WHERE id=?').run(id);this.all.delete(id)
  }
 }
 folder(name,parent=''){
  let list=this.state.folders,old=list.find(x=>x.parent===parent&&x.name===name)
  if(old)return old.id
  let id=uuid();list.push({id,name,parent});this.settings();return id
 }
 async add(file,meta={},buf,{link=false}={}){
  let ext=p.extname(file).slice(1).toLowerCase(),name=p.parse(file).name
  let a={id:uuid(),name,ext,kind:kind(ext),added:Date.now(),modified:Date.now(),tags:[],folders:[],rating:0,fav:false,trash:false,note:'',marks:[],url:'',colors:[],...meta}
  delete a.linked;delete a.missing
  const linked=link===true&&!buf&&['image','video'].includes(kind(ext))
  let target=this.path(a),owned=false,stamp,approved=false
  try{
   if(linked){
    if(!this.linkFile||!(await f.lstat(file)).isFile())throw Error(tr('无效的文件记录'))
    target=await f.realpath(file)
    if(inside(this.canonicalRoot,target)||p.extname(target).slice(1).toLowerCase()!==ext)throw Error(tr('无效的文件记录'))
    const stat=await f.lstat(target,{bigint:true})
    stamp=fingerprint(stat)
    if(!stamp)throw missingSource()
    a.linked=true;a.missing=false;a.size=Number(stat.size)
   }else{
    if(buf)await f.writeFile(target,buf,{flag:'wx'})
    else await f.copyFile(file,target,fs.constants.COPYFILE_EXCL)
    owned=true
    a.size=(await f.stat(target)).size
   }
   a.hash=await hash(target)
   let existing=this.db.prepare('SELECT id FROM files WHERE hash=?').get(a.hash)
   if(existing){
    let prev=this.all.get(existing.id)
    // Keep an owned copy if it already exists. Identical files can repair a
    // disconnected link, or be explicitly copied into the library by reimport.
    if(prev.linked&&prev.ext===ext&&prev.hash===a.hash&&prev.kind===a.kind){
     if(linked){
      if(fingerprint(await f.lstat(target,{bigint:true}))!==stamp)throw missingSource()
      this.approve(prev,target,stamp);prev.missing=false
     }else{
      const copy={...prev,linked:false,missing:false},dest=this.path(copy)
      // Reuse the private copy we just hashed, never hard-link an external original.
      try{await f.link(target,dest)}catch(e){
       if(e.code==='EEXIST')throw e
       await f.copyFile(target,dest,fs.constants.COPYFILE_EXCL)
      }
      try{this.save(copy)}catch(e){await f.unlink(dest).catch(()=>{});throw e}
      this.forget(prev.id)
     }
    }
    if(owned){await f.unlink(target);owned=false}
    this.edit([{id:prev.id,folders:uniq(prev.folders.concat(a.folders)),tags:uniq(prev.tags.concat(a.tags)),trash:false}])
    return {id:prev.id,duplicate:true}
   }
   if(a.kind==='bookmark'&&!a.url)a.url=(await f.readFile(target,'utf8')).match(/^URL=(https?:\/\/.+)$/mi)?.[1]||''
   await info(a,target,this.path(a,true),this.systemThumb).catch(()=>{})
   if(linked){
    if(fingerprint(await f.lstat(target,{bigint:true}))!==stamp)throw missingSource()
    this.approve(a,target,stamp);approved=true
   }
   this.save(a)
   return {id:a.id}
  }catch(e){
   if(owned)await f.rm(target,{force:true}).catch(()=>{})
   if(approved)this.forget(a.id)
   if(a.thumb)await f.rm(this.path(a,true),{force:true}).catch(()=>{})
   throw e
  }
 }
 async ingest(paths,parent,notify,stopped,{link=false}={}){
  let jobs=[],errors=[],ids=[],duplicates=0
  const walk=async(file,dest)=>{
   if(stopped()||inside(this.root,file))return
   try{
    let stat=await f.lstat(file)
    if(stat.isSymbolicLink())return
    if(stat.isFile()){jobs.push([file,{folders:dest?[dest]:[]},link]);return}
    if(!stat.isDirectory()||fs.existsSync(p.join(file,'拾集.sqlite')))return
    if(file.toLowerCase().endsWith('.library')&&fs.existsSync(p.join(file,'metadata.json'))){
     let data=JSON.parse(await f.readFile(p.join(file,'metadata.json'),'utf8')),map=new Map()
     const tree=(folders,par)=>{for(let node of folders||[]){let id=this.folder(node.name,par);map.set(node.id,id);tree(node.children,id)}}
     tree(data.folders,dest)
     for(let entry of await f.readdir(p.join(file,'images'),{withFileTypes:true})){
      if(!entry.isDirectory()||!entry.name.endsWith('.info'))continue
      let sub=p.join(file,'images',entry.name)
      try{
       let m=JSON.parse(await f.readFile(p.join(sub,'metadata.json'),'utf8'))
       let found=(await f.readdir(sub,{withFileTypes:true})).find(x=>x.isFile()&&x.name!=='metadata.json'&&!x.name.includes('_thumbnail.')&&p.extname(x.name).toLowerCase()==='.'+m.ext.toLowerCase())
       if(!found)throw Error(tr('未找到原件'))
       jobs.push([p.join(sub,found.name),{name:m.name||p.parse(found.name).name,folders:uniq([dest,...(m.folders||[]).map(x=>map.get(x))]),tags:m.tags||[],rating:m.star||0,note:m.annotation||'',url:m.url||'',added:m.btime||Date.now(),trash:!!m.isDeleted}])
      }catch(e){errors.push(entry.name+' '+e.message)}
     }
     return
    }
    let id=this.folder(p.basename(file),dest)
    for(let ent of await f.readdir(file,{withFileTypes:true})){
     if(!ent.name.startsWith('.')&&!/^(desktop\.ini|thumbs\.db|.*\.(tmp|part|crdownload))$/i.test(ent.name))await walk(p.join(file,ent.name),id)
    }
   }catch(e){errors.push(file+' '+e.message)}
  }
  for(let file of paths)await walk(file,parent||'')
  let n=0
  for(let [file,meta,reference] of jobs){
   if(stopped())break
   notify({name:p.basename(file),n:n++,total:jobs.length})
   try{let r=await this.add(file,meta,undefined,{link:reference});ids.push(r.id);if(r.duplicate)duplicates++}catch(e){errors.push(p.basename(file)+' '+e.message)}
  }
  return {ids,duplicates,errors,stopped:stopped()}
 }
 async export(ids,dir,{format,width,quality}={}){
  if(inside(this.root,dir))throw Error(tr('请选择素材库之外的导出位置'))
  let count=0,errors=[]
  for(let id of ids){
   let a=this.all.get(id);if(!a)continue
   try{
    let convert=format&&a.kind==='image',ext=convert?format:a.ext,stem=clean(a.name),suffix=ext?'.'+ext:''
    let target=p.join(dir,stem+suffix),n=1
    while(fs.existsSync(target))target=p.join(dir,stem+' ('+(++n)+')'+suffix)
    if(convert){
     let img=sharp(this.path(a)).autoOrient()
     if(width>0)img=img.resize({width:+width,withoutEnlargement:true})
     if(format==='jpg')img=img.flatten({background:'#fff'})
     let bytes=await img.toFormat(format,{quality:+quality||90}).toBuffer()
     await f.writeFile(target,bytes,{flag:'wx'})
    }else await f.copyFile(this.path(a),target,fs.constants.COPYFILE_EXCL)
    count++
   }catch(e){errors.push(a.name+' '+e.message)}
  }
  return {count,errors}
 }
}
module.exports={Library,inside,clean}
