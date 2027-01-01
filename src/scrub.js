// Random-access, lossless, original-size intra frames for scrubbing.
// The per-clip limit affects temporal density only. Other pixel formats use the original player.
const fs=require('node:fs'),f=fs.promises,path=require('node:path')
const {spawn}=require('node:child_process')
const ffmpeg=path.join(__dirname,'node_modules/@ffmpeg-installer/win32-x64/ffmpeg.exe')
const MiB=1024*1024,LIMIT=640*MiB,BUDGET=2048*MiB,MAX_FRAME=28*MiB
const filename=(lib,a)=>lib.path(a,true)+'.sj3'
let active
function stop(){
 const j=active
 active=null
 if(j)for(const child of j.children)child.kill()
}
function start(lib,a){
 if(!a||a.kind!=='video'||a.trash)return
 const file=filename(lib,a)
 if(active?.file===file)return
 stop()
 const j=active={file,id:a.id,times:[],pts:[],offsets:[0],children:new Set(),done:false}
 prepare(j,lib.path(a),a).catch(()=>{}).finally(()=>{j.done=true})
}
function state(id,known=0,hasTimes=false){
 const j=active
 if(!j||id!==j.id)return {done:true}
 return {done:j.done,available:!!j.pts.length,pts:j.pts.slice(known),times:hasTimes||!j.times.length?null:j.times}
}
async function read(id,i){
 const j=active
 if(j?.id!==id||!Number.isInteger(i)||i<0||i>=j.pts.length)return
 const start=j.offsets[i],size=j.offsets[i+1]-start
 if(!(size>0&&size<=MAX_FRAME))return
 let handle
 try{
  handle=await f.open(j.current,'r')
  const data=Buffer.allocUnsafeSlow(size)
  let done=0
  while(done<size){
   const {bytesRead}=await handle.read(data,done,size-done,start+done)
   if(!bytesRead)return
   done+=bytesRead
  }
  if(j===active)return data
 }catch{}finally{await handle?.close().catch(()=>{})}
}
function purge(lib,ids){
 for(const id of ids){
  const a=lib.all.get(id)
  if(!a?.trash||a.kind!=='video')continue
  if(active?.id===id)stop()
  for(const ext of ['.sj2','.sj3'])f.unlink(lib.path(a,true)+ext).catch(()=>{})
 }
}
async function trim(file){
 const dir=path.dirname(file),entries=[]
 let total=0
 for(const x of await f.readdir(dir,{withFileTypes:true})){
  if(!x.isFile()||!/^[0-9a-f-]{36}\.webp\.sj[23]$/.test(x.name))continue
  let name=path.join(dir,x.name)
  try{let s=await f.stat(name);entries.push({name,ts:s.mtimeMs,size:s.size});total+=s.size}catch{}
 }
 for(let e of entries.sort((a,b)=>a.ts-b.ts)){
  if(total<=BUDGET)break
  if(e.name===file||e.name===active?.file)continue
  try{await f.unlink(e.name);total-=e.size}catch{}
 }
}
function processVideo(j,source,args,onLine){
 return new Promise(resolve=>{
  if(j!==active)return resolve(false)
  const child=spawn(ffmpeg,['-nostdin','-hide_banner','-loglevel','error','-protocol_whitelist','file,pipe','-threads','8','-i',source,'-map','0:v:0','-an','-sn','-dn',...args],{cwd:path.dirname(j.file),windowsHide:true,stdio:['ignore','pipe','ignore']})
  j.children.add(child)
  const timeout=setTimeout(()=>child.kill(),180000)
  child.on('error',()=>resolve(false))
  let pending=''
  child.stdout.on('data',chunk=>{
   if(j!==active)return
   let lines=(pending+chunk.toString()).split('\n');pending=lines.pop()
   for(const line of lines)if(onLine(line)===false){child.kill();break}
  })
  child.on('close',code=>{clearTimeout(timeout);j.children.delete(child);resolve(code===0&&active===j)})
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
 const handle=await f.open(j.file,'r')
 try{
  const {size}=await handle.stat()
  if(size<16||size>LIMIT+8*MiB)return false
  let tail=Buffer.alloc(8)
  await handle.read(tail,0,8,size-8)
  const len=tail.readUInt32LE(0)
  if(tail.toString('ascii',4)!=='SJ03'||len>8*MiB||len>size-8)return false
  const buf=Buffer.alloc(len)
  await handle.read(buf,0,len,size-len-8)
  const {hash,times,pts,offsets}=JSON.parse(buf.toString())
  if(hash!==a.hash||!Array.isArray(times)||!Array.isArray(pts)||!Array.isArray(offsets)||!pts.length||
   offsets.length!==pts.length+1||offsets[0]!==0||offsets.at(-1)!==size-len-8||
   offsets.some((n,i)=>!Number.isSafeInteger(n)||(i&&n<=offsets[i-1]))||
   [times,pts].some(arr=>arr.some((t,i)=>!Number.isFinite(t)||(i&&t<=arr[i-1]))))return false
  Object.assign(j,{times,pts,offsets,current:j.file})
  f.utimes(j.file,new Date(),new Date()).catch(()=>{})
  return true
 }finally{await handle.close()}
}
async function build(j,source,a){
 const {file,times}=j
 if(!times.length||!a.w||!a.h||a.w*a.h>4096*2304||times.length>40000)return
 const disk=await f.statfs(path.dirname(file))
 if(disk.bavail*disk.bsize<LIMIT+1024*MiB)return
 // More samples for short clips. Preserve 8-bit 4:2:0 samples exactly or skip the accelerator.
 const density=a.w*a.h>3000000 ? .43 : times.length>1100 ? .48 : .31
 const stride=Math.max(1,Math.ceil(times.length*a.w*a.h*density/LIMIT))
 const name='shiji-'+require('node:crypto').randomUUID()+'.part'
 const tmp=path.join(path.dirname(file),name)
 const vf='select=not(mod(n\\,'+stride+'))'
 const args=['-vf',vf,'-vsync','0','-c:v','libx264','-threads','9','-pix_fmt','+yuv420p','-preset','ultrafast','-qp','0','-g','1','-x264-params','aud=1:sliced-threads=1:slices=12','-f','tee','[f=h264]'+name+'|[f=framecrc]pipe:1']
 let size=0,tb=0,partial=false,invalid=false
 j.current=tmp
 try{
  const ok=await processVideo(j,source,args,line=>{
   const base=line.match(/^#tb 0: (\d+)\/(\d+)/)
   if(base)tb=+base[1]/+base[2]
   if(!line.startsWith('0,'))return
   const fields=line.split(','),bytes=Number(fields[4]),stamp=Number(fields[2])*tb
   const expected=times[j.pts.length*stride]
   if(!tb||!Number.isFinite(expected)||Math.abs(stamp-expected)>Math.max(.055,tb*2)||!Number.isSafeInteger(bytes)||bytes<=0||bytes>MAX_FRAME){
    invalid=true;return false
   }
   if(size+bytes>LIMIT){partial=true;return false}
   if(partial||invalid)return false
   size+=bytes
   j.pts.push(expected);j.offsets.push(size)
  })
  if(!ok||invalid||partial||!size||j.pts.length!==Math.ceil(times.length/stride)||(await f.stat(tmp)).size!==size)return
  const index=Buffer.from(JSON.stringify({hash:a.hash,times,pts:j.pts,offsets:j.offsets}))
  const tail=Buffer.alloc(8);tail.writeUInt32LE(index.length);tail.write('SJ03',4)
  await f.appendFile(tmp,Buffer.concat([index,tail]))
  if(active!==j)return
  await f.rename(tmp,file)
  j.current=file
  trim(file).catch(()=>{})
 }finally{
  if(j.current===tmp){
   j.pts=[];j.offsets=[0];j.current=null
   await f.unlink(tmp).catch(()=>{})
  }
 }
}
async function prepare(j,source,a){
 if(await restore(j,a).catch(()=>false))return
 await indexTimes(j,source)
 if(active===j)await build(j,source,a)
}
module.exports={start,state,read,stop,purge}
