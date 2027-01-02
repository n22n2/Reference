// Random-access, original-size, lossless intra frames for scrubbing.
// A smaller budget reduces temporal density, never image resolution.
const fs=require('node:fs'),f=fs.promises,path=require('node:path')
const {spawn}=require('node:child_process')
const ffmpeg=path.join(__dirname,'node_modules/@ffmpeg-installer/win32-x64/ffmpeg.exe')
const MiB=1024*1024,MAX_CLIP=640*MiB,MAX_FRAME=28*MiB
const policies=new WeakMap(),deferred=new WeakSet(),jobs=new Map(),staging=new Map()
const budget=lib=>policies.get(lib)??1024
const directory=lib=>path.join(lib.root,'预览')
const current=j=>jobs.get(j.id)===j
const uuid='[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}'
const cacheName=new RegExp('^('+uuid+')\\.webp\\.sj([23])$')
const partialName=new RegExp('^arcluva-('+uuid+')-'+uuid+'\\.part$')

// Serialize only reservations, publication and cleanup. Encoding and reads run concurrently.
let maintenance=Promise.resolve()
function schedule(task){
 const result=maintenance.then(task)
 maintenance=result.catch(()=>{})
 return result
}
async function regularDirectory(dir){
 const stat=await f.lstat(dir)
 return stat.isDirectory()&&!stat.isSymbolicLink()
}
async function trailer(handle,size,version='3'){
 if(size<16)return 0
 const tail=Buffer.alloc(8)
 await handle.read(tail,0,8,size-8)
 const len=tail.readUInt32LE(0)
 return tail.toString('ascii',4)==='SJ0'+version&&len>0&&len<=8*MiB&&len<=size-8?len:0
}
async function inspect(file,version){
 const s=await f.lstat(file)
 if(!s.isFile()||s.nlink!==1)return
 if(version){
  const handle=await f.open(file,'r')
  try{if(!await trailer(handle,s.size,version))return}
  finally{await handle.close()}
 }
 return {file,size:s.size,ts:s.mtimeMs}
}
function inUse(file){
 return staging.has(file)||[...jobs.values()].some(j=>j.file===file)
}
async function files(lib){
 const dir=directory(lib),entries=[]
 if(!await regularDirectory(dir))return entries
 for(const entry of await f.readdir(dir,{withFileTypes:true})){
  if(!entry.isFile())continue
  const match=cacheName.exec(entry.name)||partialName.exec(entry.name)
  if(!match||lib.all.get(match[1])?.kind!=='video')continue
  const file=path.join(dir,entry.name)
  const info=await inspect(file,match[2]).catch(()=>null)
  if(!info)continue
  // Do not touch another process's fresh partial file. Ours is pinned until closed.
  if(!match[2]&&!staging.has(file)&&Date.now()-info.ts<86400000)continue
  entries.push({...info,partial:!match[2]})
 }
 return entries
}
function summarize(lib,entries){
 const result={budgetMiB:budget(lib),bytes:0,files:0,activeBytes:0,activeFiles:0}
 for(const e of entries){
  result.bytes+=e.size;result.files++
  if(inUse(e.file)){result.activeBytes+=e.size;result.activeFiles++}
 }
 return result
}
function usage(lib){return schedule(async()=>summarize(lib,await files(lib)))}
function clear(lib){return schedule(async()=>summarize(lib,(await trim(lib,0)).kept))}
function configure(lib,budgetMiB=1024){
 if(!Number.isInteger(budgetMiB)||budgetMiB!==0&&(budgetMiB<128||budgetMiB>8192))throw RangeError('Cache budget')
 policies.set(lib,budgetMiB)
 return schedule(async()=>{
  const {total,kept}=await trim(lib,budget(lib)*MiB)
  if(total>budget(lib)*MiB)deferred.add(lib)
  else deferred.delete(lib)
  return summarize(lib,kept)
 })
}
async function trim(lib,limit){
 const dir=directory(lib),entries=await files(lib)
 // Count the entire reservation, not merely bytes already written by active encoders.
 let total=0
 for(const [file,bytes] of staging)if(path.dirname(file)===dir)total+=bytes
 for(const e of entries)if(!staging.has(e.file))total+=e.size
 const kept=[]
 for(const e of entries.sort((a,b)=>a.ts-b.ts)){
  if(!inUse(e.file)&&(e.partial||total>limit)){
   try{await f.unlink(e.file);total-=e.size;continue}catch{}
  }
  kept.push(e)
 }
 return {total,kept}
}
function cancel(j){
 jobs.delete(j.id)
 discardWindow(j)
 for(const child of j.children)child.kill()
 if(deferred.has(j.lib))schedule(async()=>{
  if(deferred.has(j.lib)&&(await trim(j.lib,budget(j.lib)*MiB)).total<=budget(j.lib)*MiB)deferred.delete(j.lib)
 })
}
function stop(id){
 for(const j of jobs.values())if(id===undefined||id===j.id)cancel(j)
}
function select(lib,clips,compare=false){
 const keep=new Map()
 for(const a of clips.slice(0,4)){
  if(a?.kind!=='video'||a.trash)continue
  try{
   const file=lib.path(a,true)+'.sj3',source=lib.path(a)
   if(source&&path.dirname(file)===directory(lib)&&cacheName.test(path.basename(file)))keep.set(a.id,{a,file,source})
  }catch{} // An offline reference must not prevent other tiles from loading.
 }
 for(const j of jobs.values()){
  const next=keep.get(j.id)
  if(!next||j.lib!==lib||j.file!==next.file||j.source!==next.source)cancel(j)
 }
 for(const [id,{a,file,source}] of keep){
  if(jobs.has(id))continue
  const j={lib,file,source,id,times:[],pts:[],offsets:[0],children:new Set(),done:false,compare}
  jobs.set(id,j)
  prepare(j,source,a).catch(()=>{}).finally(()=>{j.done=true})
 }
}
function start(lib,a){select(lib,[a])}
function state(id,known=0,hasTimes=false){
 const j=jobs.get(id)
 if(!j)return {done:true}
 return {done:j.done,available:!!j.pts.length,pts:j.pts.slice(known),times:hasTimes||!j.times.length?null:j.times}
}
async function read(id,i,exact=false){
 const j=jobs.get(id)
 const source=exact?j?.window:j
 if(!source||!Number.isInteger(i))return
 if(exact)i-=source.first
 if(i<0||i>=source.offsets.length-1)return
 const start=source.offsets[i],size=source.offsets[i+1]-start
 if(!(size>0&&size<=MAX_FRAME))return
 let handle
 try{
  handle=await f.open(source.current,'r')
  const data=Buffer.allocUnsafeSlow(size)
  let done=0
  while(done<size){
   const {bytesRead}=await handle.read(data,done,size-done,start+done)
   if(!bytesRead)return
   done+=bytesRead
  }
  if(current(j)&&(!exact||source===j.window))return data
 }catch{}finally{await handle?.close().catch(()=>{})}
}
function purge(lib,ids){
 const targets=[]
 for(const id of ids){
  const a=lib.all.get(id)
  if(!a?.trash||a.kind!=='video')continue
  if(jobs.get(id)?.lib===lib)stop(id)
  for(const ext of ['.sj2','.sj3']){
   const file=lib.path(a,true)+ext
   if(path.dirname(file)===directory(lib)&&cacheName.test(path.basename(file)))targets.push(file)
  }
 }
 return schedule(async()=>{
  if(!await regularDirectory(directory(lib)))return
  for(const file of targets){
   const entry=await inspect(file,file.at(-1)).catch(()=>null)
   if(entry&&!inUse(file))await f.unlink(file).catch(()=>{})
  }
 }).catch(()=>{})
}
function processVideo(j,source,args,onLine,window=null){
 return new Promise(resolve=>{
  if(!current(j))return resolve(false)
  const input=window?['-ss',window.at.toFixed(6)]:[]
  const child=spawn(ffmpeg,['-nostdin','-hide_banner','-loglevel','error','-protocol_whitelist','file,pipe','-threads',j.compare?'2':'8',...input,'-i',source,'-map','0:v:0','-an','-sn','-dn',...args],{cwd:path.dirname(j.file),windowsHide:true,stdio:['ignore','pipe','ignore']})
  if(window)window.child=child
  j.children.add(child)
  const timeout=setTimeout(()=>child.kill(),180000)
  child.on('error',()=>resolve(false))
  let pending=''
  child.stdout.on('data',chunk=>{
   if(!current(j))return
   let lines=(pending+chunk.toString()).split('\n');pending=lines.pop()
   for(const line of lines)if(onLine(line)===false){child.kill();break}
  })
  child.on('close',code=>{clearTimeout(timeout);j.children.delete(child);resolve(code===0&&current(j))})
 })
}
async function indexTimes(j,source){
 let tb=0,times=[]
 const ok=await processVideo(j,source,['-c:v','copy','-f','framecrc','pipe:1'],line=>{
  const base=line.match(/^#tb 0: (\d+)\/(\d+)/)
  if(base)tb=+base[1]/+base[2]
  if(tb&&line.startsWith('0,')){
   let t=Number(line.split(',',3)[2])*tb
   if(Number.isFinite(t)&&t>=0)times.push(t)
  }
  return times.length<=240000
 })
 if(ok&&times.length&&times.length<=240000){
  times.sort((a,b)=>a-b)
  j.times=times.filter((t,i)=>i===0||t>times[i-1])
 }
}
async function restore(j,a){
 // Windows requires a writable handle to update the last-use timestamp.
 const handle=await f.open(j.file,'r+').catch(()=>f.open(j.file,'r'))
 try{
  const {size}=await handle.stat()
  if(size>MAX_CLIP+8*MiB)return false
  const len=await trailer(handle,size)
  if(!len)return false
  const buf=Buffer.alloc(len)
  await handle.read(buf,0,len,size-len-8)
  const {hash,times,pts,offsets}=JSON.parse(buf.toString())
  if(!times?.length||hash!==a.hash||!Array.isArray(times)||!Array.isArray(pts)||!Array.isArray(offsets)||!pts.length||
   offsets.length!==pts.length+1||offsets[0]!==0||offsets.at(-1)!==size-len-8||
   offsets.some((n,i)=>!Number.isSafeInteger(n)||(i&&n<=offsets[i-1]))||
   [times,pts].some(arr=>arr.some((t,i)=>!Number.isFinite(t)||(i&&t<=arr[i-1]))))return false
  Object.assign(j,{times,pts,offsets,current:j.file})
  await handle.utimes(new Date(),new Date()).catch(()=>{})
  return true
 }finally{await handle.close()}
}
// Give each newly added track a share of the unreserved bytes. Short clips
// reserve only their estimated size, leaving room for existing warm caches.
async function reserve(j,a,tmp){
 const {lib,times,file}=j
 if(!current(j)||!budget(lib)||!await regularDirectory(directory(lib)))return 0
 const raw=times.length*a.w*a.h
 const density=a.w*a.h>3000000 ? .43 : times.length>1100 ? .48 : .31
 const perTrack=Math.floor(budget(lib)*MiB/jobs.size)
 const desired=Math.min(MAX_CLIP,perTrack,Math.max(16*MiB,Math.ceil(raw*density*1.8)))
 if(!current(j))return 0
 const {total:used}=await trim(lib,budget(lib)*MiB-desired)
 const disk=await f.statfs(path.dirname(file))
 const headroom=disk.bavail*disk.bsize-1024*MiB
 const limit=Math.min(desired,budget(lib)*MiB-used,Math.floor(headroom/jobs.size))
 if(!current(j)||!Number.isFinite(limit)||limit<4*MiB)return 0
 staging.set(tmp,limit)
 return limit
}
function intra(j,name){
 return ['-vsync','0','-c:v','libx264','-threads',j.compare?'3':'9','-pix_fmt','+yuv420p','-preset','ultrafast','-qp','0','-g','1','-x264-params','aud=1:sliced-threads=1:slices=12','-f','tee','[f=h264]'+name+'|[f=framecrc]pipe:1']
}
// Keep a dense, temporary patch around the inspection point of a sampled clip.
// It may use spare budget only. Never evict a warm clip to speculate on a step.
function discardWindow(j){
 const w=j.window
 if(!w)return
 j.window=null
 w.child?.kill()
 schedule(async()=>{
  await w.finished
  await f.unlink(w.current).catch(()=>{})
  staging.delete(w.current)
 })
}
function focus(id,i,direction=0){
 const j=jobs.get(id)
 if(!j||j.noPatch||!j.current||!budget(j.lib)||!Number.isInteger(i)||i<0||i>=j.times.length||!j.pts.length||j.pts.length===j.times.length)return
 if(!j.done&&(j.compare||j.pts.length<8||j.pts[1]===j.times[1]))return
 const w=j.window
 if(w&&i>=w.first&&i<w.end)return
 if(j.pendingWindow||Date.now()<(j.retryAt||0)&&(direction||!w))return
 j.retryAt=Date.now()+450
 discardWindow(j)
 j.pendingWindow=true
 schedule(async()=>{
  if(!current(j)||!j.pts.length||!budget(j.lib))return
  const limit=budget(j.lib)*MiB
  const dir=path.dirname(j.file)
  if(!await regularDirectory(dir))return
  const disk=await f.statfs(dir)
  const {total}=await trim(j.lib,limit)
  const cap=Math.min(Math.floor(256*MiB/jobs.size),limit-total,Math.floor((disk.bavail*disk.bsize-1024*MiB)/jobs.size))
  const avg=j.offsets.at(-1)/j.pts.length
  const count=Math.min(120,Math.floor(cap/(avg*1.12)))
  if(!Number.isFinite(count)||count<8||!current(j)||j.window)return
  const before=direction>0 ? .18 : direction<0 ? .82 : .5
  const first=Math.max(0,Math.min(j.times.length-count,i-Math.floor(count*before)))
  const name='arcluva-'+id+'-'+require('node:crypto').randomUUID()+'.part'
  const at=Math.max(0,j.times[first]-.0001)
  const patch=j.window={current:path.join(dir,name),first,at,offsets:[0],end:Math.min(first+count,j.times.length)}
  staging.set(patch.current,cap)
  let tb=0
  patch.finished=processVideo(j,j.source,['-frames:v',String(patch.end-first),...intra(j,name)],line=>{
   if(j.window!==patch)return false
   const base=line.match(/^#tb 0: (\d+)\/(\d+)/)
   if(base)tb=+base[1]/+base[2]
   if(!line.startsWith('0,'))return
   const fields=line.split(','),size=+fields[4],time=+fields[2]*tb+at
   const index=first+patch.offsets.length-1
   const end=patch.offsets.at(-1)+size
   if(!tb||!Number.isFinite(time)||index>=patch.end||Math.abs(time-j.times[index])>.0015||
      !Number.isSafeInteger(size)||size<=0||size>MAX_FRAME||end>cap)return false
   patch.offsets.push(end)
  },patch).then(()=>{
   patch.child=null
   patch.end=patch.first+patch.offsets.length-1
   if(patch.end===first&&j.window===patch){j.noPatch=true;discardWindow(j)}
  })
 }).catch(()=>{}).finally(()=>{j.pendingWindow=false})
}
async function build(j,source,a){
 const {file,times}=j
 if(!budget(j.lib)||!times.length||!a.w||!a.h||a.w*a.h>4096*2304||times.length>40000)return
 const name='arcluva-'+j.id+'-'+require('node:crypto').randomUUID()+'.part'
 const tmp=path.join(path.dirname(file),name)
 const limit=await schedule(()=>reserve(j,a,tmp))
 if(!limit)return
 try{
  const capacity=limit-(4096+times.length*64)
  const density=a.w*a.h>3000000 ? .43 : times.length>1100 ? .48 : .31
  let stride=Math.max(1,Math.ceil(times.length*a.w*a.h*density/capacity))
  j.current=tmp
  // Probe the first few packets of a dense source before publishing a timeline.
  // Restart at most once, without changing timestamps already sent to the renderer.
  for(let pass=0;pass<2&&current(j);pass++){
   let size=0,tb=0,invalid=false,retry=0
   const vf='select=not(mod(n\\,'+stride+'))'
   const args=['-vf',vf,...intra(j,name)]
   const pts=[],offsets=[0],expectedCount=Math.ceil(times.length/stride)
   const ok=await processVideo(j,source,args,line=>{
    if(retry||invalid)return false
    const base=line.match(/^#tb 0: (\d+)\/(\d+)/)
    if(base)tb=+base[1]/+base[2]
    if(!line.startsWith('0,'))return
    const fields=line.split(','),bytes=Number(fields[4]),stamp=Number(fields[2])*tb
    const expected=times[pts.length*stride]
    if(!tb||!Number.isFinite(expected)||!Number.isFinite(stamp)||Math.abs(stamp-expected)>Math.max(.055,tb*2)||!Number.isSafeInteger(bytes)||bytes<=0||bytes>MAX_FRAME){
     invalid=true;return false
    }
    size+=bytes
    pts.push(expected);offsets.push(size)
    if(!pass&&pts.length<=8&&(pts.length===8||size>capacity)){
     const predicted=size*expectedCount/pts.length
     if(predicted>capacity){
      retry=Math.ceil(stride*predicted*1.2/capacity)
      return false
     }
    }
    if(size>capacity){invalid=true;return false}
    if(pass||pts.length>=8)Object.assign(j,{pts,offsets})
   })
   if(retry&&current(j)){
    await f.unlink(tmp)
    stride=retry
    continue
   }
   if(!ok||invalid||!size||pts.length!==expectedCount||(await f.stat(tmp)).size!==size)return
   const index=Buffer.from(JSON.stringify({hash:a.hash,times,pts,offsets}))
   if(size+index.length+8>limit)return
   const tail=Buffer.alloc(8);tail.writeUInt32LE(index.length);tail.write('SJ03',4)
   await f.appendFile(tmp,Buffer.concat([index,tail]))
   await schedule(async()=>{
    if(!current(j))return
    try{await f.lstat(file);return}catch(e){if(e.code!=='ENOENT')return}
    if(!current(j))return
    await f.rename(tmp,file)
    staging.delete(tmp)
    Object.assign(j,{current:file,pts,offsets})
   })
   return
  }
 }finally{
  if(j.current===tmp){
   j.pts=[];j.offsets=[0];j.current=null
   await f.unlink(tmp).catch(()=>{})
  }
  staging.delete(tmp)
 }
}
async function prepare(j,source,a){
 const restored=await schedule(async()=>{
  if(!current(j)||!budget(j.lib)||!await regularDirectory(directory(j.lib)))return false
  try{
   const s=await f.lstat(j.file)
   if(!s.isFile()||s.nlink!==1)return null
   const snapshot={file:j.file}
   const valid=await restore(snapshot,a).catch(()=>false)
   if(valid)j.times=snapshot.times
   if(valid&&s.size<=Math.floor(budget(j.lib)*MiB/jobs.size)){
    Object.assign(j,snapshot);return true
   }
   // Preserve a file we cannot identify as ours, even if it occupies the cache path.
   if(!valid&&!await inspect(j.file,'3'))return null
   if(!current(j))return false
   await f.unlink(j.file)
   j.pts=[];j.offsets=[0];j.current=null
  }catch(e){if(e.code!=='ENOENT')return null}
  return false
 })
 if(!current(j)||restored)return
 if(!j.times.length)await indexTimes(j,source)
 if(current(j)&&restored!==null)await build(j,source,a)
}
module.exports={configure,usage,clear,select,start,state,read,focus,stop,purge}
