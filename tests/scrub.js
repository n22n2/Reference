const assert=require('node:assert/strict'),fs=require('fs'),path=require('path')
module.exports=async function testScrub(win,lib,call){
 const exec=s=>win.webContents.executeJavaScript(s)
 const delay=n=>new Promise(r=>setTimeout(r,n))
 const log=s=>fs.appendFileSync(path.join(process.env.SHIJI_TEST,'seek.log'),JSON.stringify(s)+'\n')
 const capture=async name=>{await win.webContents.capturePage();await delay(180);fs.writeFileSync(path.join(process.env.SHIJI_TEST,name+'.png'),(await win.webContents.capturePage()).toPNG())}
 const id=[...lib.all.values()].find(a=>a.kind==='video').id
  await exec("go('video');focusId('"+id+"');preview('"+id+"')")
  const before=Date.now()
  let r
  do{await delay(80);r=await call('scrubState',{id,known:0})}while(!r.done&&Date.now()-before<20000)
  log({frames:r.pts.length,timestamps:r.times?.length,ms:Date.now()-before})
  assert(r.pts.length>60)
  for(let i=0;i<150;i++){
   if(await exec("$('#stage video')?.readyState>=2 && Number.isFinite($('#stage video').duration)"))break
   await delay(60)
  }
  assert(await exec("$('#stage video')?.readyState>=2"),'Video failed to load before timeline test')
  await exec("previewAction('turn')")
  const box=await exec("(()=>{let b=$('#timeline').getBoundingClientRect();return [b.x,b.y+b.height/2,b.width,$('#stage video').duration]})()")
  const x=t=>Math.round(box[0]+t*box[2]),y=Math.round(box[1])
  const mouse=(type,t)=>win.webContents.sendInputEvent({type,x:x(t),y,button:'left',modifiers:type==='mouseMove'?['leftButtonDown']:[],clickCount:1})
  await exec("$('#stage video').pause();window.draws=[];window.moves=0;window.ticks=0;$('#timeline').addEventListener('pointermove',()=>moves++);requestAnimationFrame(function count(){ticks++;if(ticks<300)requestAnimationFrame(count)});window.observer=new MutationObserver(()=>draws.push([performance.now(),Number($('#scrubCanvas').dataset.frame)]));observer.observe($('#scrubCanvas'),{attributes:true,attributeFilter:['data-frame']});void 0")
  mouse('mouseDown',.1)
  await delay(90)
  const started=Date.now()
  for(let i=0;i<84;i++){
   mouse('mouseMove',i<42?.1+.8*i/42:.9-.6*(i-42)/42)
   await delay(15)
  }
  const end=Date.now(),metrics=await exec("({moves,ticks,source:[$('#stage video').videoWidth,$('#stage video').videoHeight],cache:[$('#scrubCanvas').width,$('#scrubCanvas').height],drawing:!$('#scrubCanvas').hidden,count:draws.length,frames:new Set(draws.map(d=>d[1])).size,dragging:viewer.player.dragging(),idx:draws.at(-1)?.[1],time:$('#clock').textContent})")
  log({...metrics,elapsed:end-started})
  {
   const alignment=await exec("(()=>{let v=$('#stage video'),c=$('#scrubCanvas'),s=$('#stage').getBoundingClientRect(),b=c.getBoundingClientRect();return {angle:c.parentElement.dataset.angle,transform:getComputedStyle(c).transform===getComputedStyle(v).transform,inside:Math.abs(b.width-s.width)<1&&Math.abs(b.height-s.height)<1}})()")
   assert.deepEqual(alignment,{angle:'90',transform:true,inside:true})
   log(alignment)
  }
  await capture('drag')
  mouse('mouseUp',.3)
  await delay(75);for(let j=0;j<60&&await exec("$('#stage video').seeking||!$('#scrubCanvas').hidden");j++)await delay(40)
  const status=()=>exec("({t:$('#stage video').currentTime,paused:$('#stage video').paused,seeking:$('#stage video').seeking,hidden:$('#scrubCanvas').hidden,frame:$('#frameNo').textContent})")
  const got=await status()
  log(got)
  assert.deepEqual(metrics.source,metrics.cache);assert(metrics.dragging&&metrics.frames>28,'scrub did not draw enough frames')
  assert(got.paused&&got.hidden&&!got.seeking)
  const requested=(x(.3)-box[0])/box[2]*box[3]
  let ix=r.times.findLastIndex(t=>t<=requested+.00005)
  const readFrame=()=>exec("(()=>{let f=new VideoFrame($('#stage video'));let t=f.timestamp/1e6;f.close();return t})()")
  assert(Math.abs(await readFrame()-r.times[ix])<.001,'release frame mismatch')
  for(let dir of [1,1,-1,-1,-1,1]){
   await exec("window.displayed=null;$('#stage video').requestVideoFrameCallback((_,meta)=>window.displayed=meta.mediaTime);void 0")
   await exec("document.body.dispatchEvent(new KeyboardEvent('keydown',{key:'Arrow"+(dir===1?'Right':'Left')+"',code:'Arrow"+(dir===1?'Right':'Left')+"',bubbles:true}))")
   for(let j=0;j<35;j++){await delay(40);if(!(await status()).seeking)break}
   const result=await status();ix+=dir
   const displayed=await readFrame()
   log({actual:result.t,expected:r.times[ix],displayed,callback:await exec('window.displayed'),frame:result.frame})
   assert(result.t>=r.times[ix]&&result.t<r.times[ix+1]&&!result.seeking)
   assert(displayed!==null&&Math.abs(displayed-r.times[ix])<.001,'wrong decoded frame')
  }
  // An immediate reversal must advance from the logical target, even if a
  // previous native seek has not returned. Capture must wait for that target.
  assert(await exec("(async()=>{for(let i=0;i<14;i++)viewer.player.step(1);for(let i=0;i<9;i++)viewer.player.step(-1);return viewer.player.waitFrame()})()"))
  ix+=5
  assert(Math.abs(await readFrame()-r.times[ix])<.001,'rapid direction change missed target')
  await exec("window.oldTime=$('#stage video').currentTime")
  const fine=(type,t)=>win.webContents.sendInputEvent({type,x:x(t),y,button:'left',modifiers:['shift',...(type==='mouseMove'?['leftButtonDown']:[])],clickCount:1})
  fine('mouseDown',.4);await delay(50);fine('mouseMove',.6);await delay(50);fine('mouseUp',.6);await delay(100);for(let j=0;j<60&&(await status()).seeking;j++)await delay(40)
  const fineTime=await status()
  const fineRequest=await exec('oldTime')+(x(.6)-x(.4))/box[2]*box[3]/10
  assert(Math.abs(await readFrame()-r.times[r.times.findLastIndex(t=>t<=fineRequest+.00005)])<.001,'fine position mismatch')
  log({fine:fineTime.t})
  await exec("observer.disconnect();previewAction('focus')")
  await delay(150)
  await capture('focus')
  await exec("closePreview()")
}
