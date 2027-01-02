'use strict'
const assert=require('node:assert/strict')
const fs=require('node:fs'),os=require('node:os'),p=require('node:path')
const {execFileSync}=require('node:child_process')
const {randomUUID}=require('node:crypto')
const {setTimeout:delay}=require('node:timers/promises')
const scrub=require('../src/scrub')
const ff=p.resolve(__dirname,'../src/node_modules/@ffmpeg-installer/win32-x64/ffmpeg.exe')
const MiB=1024*1024
async function run(){
 const root=fs.mkdtempSync(p.join(os.tmpdir(),'arcluva-cache-'))
 const dir=p.join(root,'预览'),input=p.join(root,'source.mp4')
 fs.mkdirSync(dir)
 const lib={root,all:new Map(),path(a,thumb){
  if(thumb)return p.join(dir,a.id+'.webp')
  if(a.missing)throw Error('unavailable')
  return a.source||input
 }}
 function clip(){
  const id=randomUUID(),a={id,kind:'video',hash:id,w:640,h:360}
  lib.all.set(id,a);return a
 }
 const file=a=>lib.path(a,true)+'.sj3'
 const active=async a=>{
  for(let i=0;i<300;i++){
   const state=scrub.state(a.id)
   if(state.done)return state
   await delay(30)
  }
  throw Error('cache job timed out')
 }
 const sameSize=async n=>assert.equal((await scrub.usage(lib)).files,n)
 try{
  const list=Array.from({length:4},clip),first=list[0]
  const missing=clip();missing.missing=true
  execFileSync(ff,['-loglevel','error','-f','lavfi','-i','testsrc2=size=640x360:rate=24:duration=4','-pix_fmt','yuv420p','-c:v','libx264','-preset','veryfast',input],{windowsHide:true})
  const source=fs.readFileSync(input)
  assert.equal((await scrub.usage(lib)).budgetMiB,1024)
  for(const n of [-1,50,100.2,9000])assert.throws(()=>scrub.configure(lib,n),RangeError)
  await scrub.configure(lib,128)
  scrub.select(lib,[missing,first],true)
  assert.equal(scrub.state(missing.id).done,true)
  assert.equal((await active(first)).pts.length,96)
  const reference=await scrub.read(first.id,20)
  assert(reference?.length)
  const decode=raw=>execFileSync(ff,['-loglevel','error',...(raw?['-f','h264','-i','pipe:0']:['-i',input,'-vf','select=eq(n\\,20)']),'-frames:v','1','-f','rawvideo','-pix_fmt','yuv420p','pipe:1'],{windowsHide:true,input:raw})
  const yuv=decode()
  assert.equal(yuv.length,640*360*1.5)
  assert(decode(reference).equals(yuv))
  assert.equal(await scrub.read(first.id,-1),undefined)
  assert.equal(await scrub.read(first.id,96),undefined)
  scrub.select(lib,list,true)
  const counts=await Promise.all(list.map(active))
  assert(counts.every(s=>s.pts.length===96&&s.times.length===96))
  const cached=await scrub.usage(lib)
  assert.equal(cached.activeFiles,4)
  assert(cached.bytes>0&&cached.bytes<=128*MiB)
  assert.deepEqual(await scrub.clear(lib),cached)
  scrub.stop(first.id)
  assert.equal((await scrub.clear(lib)).files,3)
  scrub.start(lib,first)
  await active(first)
  assert(decode(await scrub.read(first.id,20)).equals(yuv))
  scrub.stop()
  const warm=fs.readFileSync(file(first))
  fs.utimesSync(file(first),new Date(0),new Date(0))
  scrub.start(lib,first)
  assert.equal((await active(first)).pts.length,96)
  assert(fs.statSync(file(first)).mtimeMs>0)
  assert(decode(await scrub.read(first.id,20)).equals(yuv))
  assert.deepEqual(fs.readFileSync(file(first)),warm)
  // Lowering the limit keeps an in-use file readable until the last viewer closes.
  const pinned=await scrub.configure(lib,0)
  assert.equal(pinned.activeFiles,1)
  assert.equal(pinned.files,1)
  assert(decode(await scrub.read(first.id,20)).equals(yuv))
  scrub.stop()
  await sameSize(0)
  await scrub.configure(lib,128)
  // Invalid or foreign files in the preview folder must never be overwritten or removed.
  const blocked=clip(),foreign=clip()
  lib.all.delete(foreign.id)
  const untouched=[file(blocked),file(foreign),lib.path(first,true),p.join(dir,'other.part'),p.join(dir,'manual.webp.sj3')]
  for(const entry of untouched)fs.writeFileSync(entry,entry===file(blocked)?'unknown':warm)
  scrub.start(lib,blocked)
  assert.equal((await active(blocked)).available,false)
  scrub.stop()
  assert.equal((await scrub.clear(lib)).files,0)
  for(const entry of untouched)assert.deepEqual(fs.readFileSync(entry),entry===file(blocked)?Buffer.from('unknown'):warm)
  // Older cache data is evicted first, even on a library with no warm jobs.
  const older=clip(),newer=clip()
  for(const a of [older,newer]){
   const h=fs.openSync(file(a),'wx')
   try{fs.writeSync(h,warm,0,warm.length,65*MiB)}finally{fs.closeSync(h)}
  }
  fs.utimesSync(file(older),new Date(0),new Date(0))
  const limited=await scrub.configure(lib,128)
  assert(limited.bytes<=128*MiB&&limited.files===1)
  assert(!fs.existsSync(file(older))&&fs.existsSync(file(newer)))
  await scrub.clear(lib)
  // With disk acceleration disabled, keep the presentation index for exact frame stepping.
  await scrub.configure(lib,0)
  scrub.start(lib,first)
  const off=await active(first)
  assert(!off.available&&off.times.length===96)
  await sameSize(0)
  scrub.stop()
  await scrub.configure(lib,128)
  // Entropy makes the lossless stream larger than the initial estimate.
  const dense=p.join(root,'dense.mp4')
  execFileSync(ff,['-loglevel','error','-f','lavfi','-i','testsrc2=size=640x360:rate=24:duration=7,noise=alls=35:allf=t','-pix_fmt','yuv420p','-c:v','libx264','-preset','ultrafast','-crf','14',dense],{windowsHide:true})
  const high=Array.from({length:4},()=>Object.assign(clip(),{source:dense}))
  scrub.select(lib,high,true)
  const reduced=await Promise.all(high.map(active))
  assert(reduced.every(s=>s.times.length===168&&s.pts.length>0&&s.pts.length<s.times.length))
  const size=await scrub.usage(lib)
  assert.equal(size.activeFiles,4)
  assert(size.bytes<=128*MiB)
  // A sparse track can use spare bytes for a dense neighbourhood. The extra
  // packets must represent the original frame, not the nearest coarse sample.
  await scrub.configure(lib,512)
  const id=high[0].id,frame=79
  assert(!reduced[0].pts.includes(reduced[0].times[frame]))
  scrub.focus(id,frame)
  let packet
  for(let n=0;n<200&&!packet;n++){
   await delay(20)
   packet=await scrub.read(id,frame,true)
  }
  assert(packet?.length,'dense frame unavailable')
  const original=execFileSync(ff,['-loglevel','error','-i',dense,'-vf','select=eq(n\\,79)','-frames:v','1','-f','rawvideo','-pix_fmt','yuv420p','pipe:1'],{windowsHide:true})
  assert(decode(packet).equals(original),'dense frame pixels must match')
  assert((await scrub.usage(lib)).bytes<=512*MiB)
  scrub.stop()
  await scrub.clear(lib)
  assert(!fs.readdirSync(dir).some(x=>x.startsWith('arcluva-')))
  await scrub.configure(lib,128)
  scrub.select(lib,high,true)
  const writing=()=>fs.readdirSync(dir).some(x=>x.startsWith('arcluva-'))
  for(let n=0;n<500&&!writing();n++)await delay(5)
  assert(writing())
  scrub.stop()
  for(let n=0;n<100&&writing();n++)await delay(40)
  assert(!writing())
  await scrub.clear(lib)
  assert.deepEqual(fs.readFileSync(input),source)
  console.log('PASS scrub cache: simultaneous clips, lossless reads, cleanup, budget, references, cancellation, disabled mode')
 }finally{
  scrub.stop()
  await fs.promises.rm(root,{recursive:true,force:true,maxRetries:10,retryDelay:100})
 }
}
run().catch(e=>{console.error(e);process.exitCode=1})
