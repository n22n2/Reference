'use strict'
const clamp=(n,min,max)=>Math.min(max,Math.max(min,n))
function stamp(t){
 const ms=Math.round(Math.max(0,t||0)*1000)
 return time(ms/1000)+'.'+String(ms%1000).padStart(3,'0')
}
function frameAt(points,t){
 let low=0,high=points.length
 while(low<high){
  let mid=(low+high)>>>1
  if(points[mid]<=t+.00005)low=mid+1
  else high=mid
 }
 return Math.max(0,low-1)
}
// Shared by the single viewer and comparison. Each lane owns one in-flight frame.
async function readScrubFrame(lane,id,index,pts,valid){
 const {signal}=lane.controller??=new AbortController()
 const response=await fetch('shelf://scrub/'+id+'?frame='+index,{signal})
 const bytes=response.ok?new Uint8Array(await response.arrayBuffer()):null
 if(!valid()||!bytes?.length)return null
 if(!lane.decoder){
  lane.decoder=new VideoDecoder({
   output:image=>{lane.image?.close();lane.image=image},
   error:()=>{lane.failed=true}
  })
  // Each lossless Annex B packet starts with AUD, SPS, PPS and an independent IDR.
  const codec='avc1.'+[...bytes.subarray(11,14)].map(n=>n.toString(16).padStart(2,'0')).join('')
  lane.decoder.configure({codec,optimizeForLatency:true,hardwareAcceleration:'prefer-software'})
 }
 const decoder=lane.decoder
 decoder.decode(new EncodedVideoChunk({type:'key',timestamp:Math.round(pts[index]*1e6),data:bytes,transfer:[bytes.buffer]}))
 await decoder.flush()
 return lane.image
}
function closeScrubLane(lane){
 lane.controller?.abort()
 if(lane.decoder&&lane.decoder.state!=='closed')lane.decoder.close()
 lane.image?.close();lane.image=null
}
function drawScrubFrame(overlay,ctx,image,index){
 if(overlay.width!==image.displayWidth||overlay.height!==image.displayHeight){
  overlay.width=image.displayWidth;overlay.height=image.displayHeight
 }
 ctx.drawImage(image,0,0)
 overlay.dataset.frame=index;overlay.hidden=false
}
function videoPlayer(v,stage,controls,mark,fallback){
 const {a}=v,id=a.id,video=document.createElement('video'),overlay=document.createElement('canvas')
 const ctx=overlay.getContext('2d',{alpha:false})
 video.crossOrigin='anonymous';video.preload='auto';video.loop=true;video.playsInline=true
 video.volume=clamp(Number(localStorage.volume??.8),0,1);video.muted=localStorage.muted==='1'
 overlay.hidden=true;overlay.id='scrubCanvas'
 const plane=document.createElement('div')
 plane.className='video-plane'
 plane.append(video,overlay)
 stage.append(plane)
 controls.classList.add('transport')
 controls.innerHTML='<div id="timeline" role="slider" tabindex="0" aria-label="'+esc(tr('视频进度，左右方向键逐帧，按住 Shift 精细拖动'))+'" aria-valuemin="0"><div class="track"><div class="played"></div><div class="region" hidden></div><div class="ticks"></div><div class="knob"></div></div><div class="bubble" hidden></div></div>'+
 '<div class="transportRow">'+pbtn('pause','play','',tr('播放 / 暂停　空格'))+
 pbtn('back','step-back','',tr('上一帧　←'))+pbtn('forward','step-forward','',tr('下一帧　→'))+
 '<div class="timing"><span id="clock"></span><span class="totalTime"></span><span id="frameNo"></span></div><div class="grow"></div><small class="cacheHint"></small>'+
 '<div class="volume">'+pbtn('mute','volume-2','',tr('静音　M'))+'<input id="volume" type="range" min="0" max="1" step=".01" aria-label="'+esc(tr('音量'))+'"></div>'+
 '<select id="speed" title="'+esc(tr('播放速度'))+'">'+[.1,.25,.5,.75,1,1.5,2,3].map(x=>'<option '+(x===1?'selected':'')+' value="'+x+'">'+x+'×</option>').join('')+'</select>'+
 pbtn('range','repeat','',tr('区间循环　I / O'))+pbtn('timeMark','bookmark-plus','',tr('标注当前帧'))+
 pbtn('turn','rotate-cw',tr('旋转'),tr('顺时针 90°　R / 逆时针　Shift + R'))+
 pbtn('frame','camera',tr('截帧'),tr('按当前方向截帧入库　S'))+pbtn('focus','maximize','',tr('专注模式　双击画面'))+'</div>'
 function setRotation(angle){
  plane.dataset.angle=angle
  const button=$('[data-c=pv-turn]',controls)
  button.classList.toggle('active',angle!==0)
  button.title=tr('当前 {0}°　顺时针 R / 逆时针 Shift + R',angle)
 }
 setRotation(videoAngle(a))
 const line=$('#timeline'),knob=$('.knob'),bubble=$('.bubble'),clock=$('#clock'),elapsed=$('.played'),count=$('#frameNo'),region=$('.region'),hint=$('.cacheHint')
 let duration=a.duration||0,cleaned=false,drag=null,target=0
 let points=[],pts=[],seekTimer=0,pollTimer=0,clockRAF=0,dragRAF=0,paintRAF=0,seekSerial=0
 let nativePending=null,pausedAt=null,hideTimer=0,blurTimer=0,checkFrame=false
 const rate=a.fps||30
 const lastTime=()=>points.length?Math.min(duration-.0001,points.at(-1)+.4/rate):Math.max(0,duration-.5/rate)
 function syncClock(t){
  const fraction=clamp(t/(duration||1),0,1)
  const pc=(fraction*100).toFixed(4)+'%'
  elapsed.style.width=pc;knob.style.left=pc
  clock.textContent=stamp(t)
  let i=points.length?frameAt(points,t):Math.floor(t*rate+.0001)
  count.textContent=points.length?tr('第 {0} 帧',i+1):''
  line.setAttribute('aria-valuenow',t.toFixed(3))
  line.setAttribute('aria-valuetext',stamp(t))
 }
 function setIcon(c,i){
  let b=$('[data-c=pv-'+c+']',controls)
  if(!b)return
  b.innerHTML=icon(i);icons(b)
 }
 function loopUI(){
  region.hidden=v.start==null
  $('[data-c=pv-range]').classList.toggle('active',!region.hidden)
  if(!region.hidden){
   region.style.left=v.start/duration*100+'%'
   region.style.width=((v.end??duration)-v.start)/duration*100+'%'
  }
 }
 function ticks(){
  v.a=byId.get(id)||v.a
  $('.ticks',line).innerHTML=v.a.marks.filter(m=>Number.isFinite(m.at)).map(m=>'<i style="left:'+clamp(m.at/duration*100,0,100)+'%" title="'+esc(m.text)+'"></i>').join('')
 }
 function tick(){
  if(cleaned||video.paused||drag)return
  if(v.end!=null&&video.currentTime>=v.end&&!video.seeking)video.currentTime=v.start||0
  syncClock(video.currentTime)
  clockRAF=requestAnimationFrame(tick)
 }
 async function poll(){
  try{
   const r=await run('scrubState',{id,known:pts.length,hasTimes:!!points.length})
   if(cleaned)return
   if(r.times&&Math.abs(r.times.at(-1)-duration)<Math.max(1,2/rate))points=r.times
   if(r.pts)pts.push(...r.pts)
   if(r.done&&!r.available)pts=[]
   if(!drag)syncClock(video.currentTime)
   if(r.done){hint.textContent='';return}
   hint.textContent=tr('原尺寸缓存')+' '+Math.min(99,Math.round(100*(pts.at(-1)||0)/(duration||1)))+'%'
   pollTimer=setTimeout(poll,135)
  }catch{hint.textContent=''}
 }
 run('scrubStart',{id}).then(poll).catch(()=>{})
 // Multiple independent decoders keep long 4K frame decodes from stalling pointer events.
 const lanes=[]
 let queued=null,sequence=0,displayed=0,blocked=false,lastDraw=-1,revision=0
 function reveal(){
  revision++;queued=null;overlay.hidden=true;lastDraw=-1
 }
 function fork(){
  const lane={busy:false,decoder:null,image:null}
  lanes.push(lane)
  return lane
 }
 function paint(index){
  if(blocked||cleaned)return
  const request={index,token:revision,seq:++sequence}
  queued=request
  pump()
 }
 function pump(){
  if(!queued||cleaned||blocked)return
  const lane=lanes.find(x=>!x.busy)||(lanes.length<3?fork():null)
  if(!lane)return
  const request=queued
  queued=null
  if(request.index===lastDraw&&!overlay.hidden){displayed=request.seq;return}
  decode(lane,request)
 }
 async function decode(lane,{index,token,seq}){
  lane.busy=true
  try{
   const valid=()=>!cleaned&&revision===token&&seq>displayed
   const image=await readScrubFrame(lane,id,index,pts,valid)
   if(!valid())return
   if(!image){
    if(!drag||!video.seeking)video.currentTime=target
    return
   }
   if(image.displayWidth!==video.videoWidth||image.displayHeight!==video.videoHeight)throw Error(tr('原始尺寸不匹配'))
   drawScrubFrame(overlay,ctx,image,index)
   displayed=seq;lastDraw=index
  }catch{
   if(!cleaned){
    blocked=true;reveal()
    if(drag)video.currentTime=target
   }
  }finally{
   lane.image?.close();lane.image=null;lane.busy=false;pump()
  }
 }

 function insideFrame(i){
  return points[i]+((points[i+1]??duration)-points[i])*.4
 }
 function completed(){
  if(cleaned)return
  if(drag&&nativePending!=null){
   let t=nativePending;nativePending=null
   if(Math.abs(video.currentTime-t)>.001){video.currentTime=t;return}
  }
  if(video.seeking)return
  if(checkFrame&&video.paused&&!drag&&points.length&&video.readyState>=2){
   checkFrame=false
   // Some decoders round timestamps on frame boundaries. Match the image, not only the clock.
   try{
    const frame=new VideoFrame(video),actual=frame.timestamp/1e6
    frame.close()
    const i=frameAt(points,target)
    if(Math.abs(actual-points[i])>.001&&Math.abs(video.currentTime-target)<.001){
     const centered=insideFrame(i)
     if(Math.abs(centered-target)>.0001){
      target=pausedAt=centered
      video.currentTime=target
      return
     }
    }
   }catch{}
  }
  if(!drag){pausedAt=video.currentTime;syncClock(video.currentTime)}
  if(!drag||Math.abs(video.currentTime-target)<.001){
   const serial=seekSerial
   cancelAnimationFrame(paintRAF)
   paintRAF=requestAnimationFrame(()=>{if(!cleaned&&!video.seeking&&serial===seekSerial)reveal()})
  }
 }
 function seek(t,final){
  if(!duration||video.readyState<1)return
  clearTimeout(seekTimer);seekSerial++;checkFrame=final
  target=clamp(t,0,lastTime());pausedAt=target
  syncClock(target)
  let i=frameAt(pts,target)
  const exact=points.length?points[frameAt(points,target)]:target
  if(i+1<pts.length&&pts[i+1]-exact<exact-pts[i])i++
  const covered=!blocked&&pts.length&&video.videoWidth&&Math.abs(pts[i]-exact)<Math.max(.05,(pts[i+1]-pts[i])||0,(pts[i]-pts[i-1])||0)
  // A single frame step must never briefly display a neighbouring cached sample.
  if(covered&&(!final||Math.abs(pts[i]-exact)<.0001))paint(i)
  else{revision++;queued=null}
  if(final){
   nativePending=null
   video.currentTime=target
   if(!video.seeking)completed()
  }else if(!covered){
   if(video.seeking)nativePending=target
   else video.currentTime=target
  }else{
   nativePending=null
   // A brief stop lands between samples on the exact source frame.
   seekTimer=setTimeout(()=>{if(!cleaned&&drag){video.currentTime=target;if(!video.seeking)completed()}},70)
  }
 }
 function step(n){
  video.pause()
  let t=pausedAt!=null&&video.seeking?pausedAt:video.currentTime
  if(points.length){
   const i=clamp(frameAt(points,t)+n,0,points.length-1)
   t=insideFrame(i)
  }else t+=n/rate
  seek(t,true)
 }
 function pointerTime(e){
  const box=line.getBoundingClientRect()
  if(drag&&e.shiftKey!==drag.fine){
   drag.fine=e.shiftKey;drag.t=drag.last;drag.x=e.clientX
  }
  const at=drag?drag.t+(e.clientX-drag.x)*duration/(box.width*(drag.fine?10:1)):(e.clientX-box.left)*duration/box.width
  return clamp(at,0,lastTime())
 }
 function tooltip(t){
  bubble.textContent=stamp(t)
  bubble.style.left=clamp(line.clientWidth*t/(duration||1),42,line.clientWidth-42)+'px'
  bubble.hidden=false
 }
 function schedule(e){
  let t=pointerTime(e);tooltip(t)
  if(!drag)return
  drag.last=t
  if(!dragRAF)dragRAF=requestAnimationFrame(()=>{dragRAF=0;if(drag)seek(drag.last,false)})
 }
 line.onpointerdown=e=>{
  if(e.button!==0||!duration||video.readyState<1)return
  e.preventDefault();video.pause();line.setPointerCapture(e.pointerId)
  const t=e.shiftKey?video.currentTime:pointerTime(e)
  drag={x:e.clientX,t,last:t,fine:e.shiftKey};line.classList.add('scrubbing')
  schedule(e)
 }
 line.onpointermove=schedule
 line.onpointerleave=()=>{if(!drag)bubble.hidden=true}
 function finish(e){
  if(!drag)return
  const t=e.type==='pointerup'?pointerTime(e):drag.last
  drag=null;cancelAnimationFrame(dragRAF);dragRAF=0
  line.classList.remove('scrubbing');bubble.hidden=true
  seek(t,true)
 }
 line.onpointerup=line.onpointercancel=line.onlostpointercapture=finish
 line.onwheel=e=>{e.preventDefault();step(e.deltaY<0?1:-1)}
 function sound(){
  const muted=video.muted||video.volume===0
  $('#volume').value=muted?0:video.volume
  setIcon('mute',muted?'volume-x':'volume-2')
  localStorage.volume=video.volume;localStorage.muted=video.muted?'1':'0'
 }
 $('#volume').oninput=e=>{video.volume=+e.target.value;video.muted=false;sound()}
 $('#speed').onchange=e=>{video.playbackRate=+e.target.value;e.target.blur()}
 video.onseeked=completed
 video.onplay=()=>{
  pausedAt=null
  if(!video.seeking)reveal()
  setIcon('pause','pause');cancelAnimationFrame(clockRAF);tick()
 }
 video.onpause=()=>{setIcon('pause','play');if(!drag)syncClock(video.currentTime)}
 video.onloadedmetadata=()=>{
  duration=Number.isFinite(video.duration)?video.duration:duration
  line.setAttribute('aria-valuemax',duration)
  $('.totalTime',controls).textContent='/ '+stamp(duration)
  syncClock(0);ticks();sound()
  if(mark){seek(mark.at,true);toast(mark.text)}
  else video.play().catch(()=>{})
 }
 video.onerror=()=>{v.dispose();v.player=null;stage.onclick=stage.ondblclick=null;fallback()}
 video.src=src(a)
 stage.onclick=e=>{if(e.detail===1||e.detail===2)toggle()}
 stage.ondblclick=()=>focus()
 function toggle(){
  if(drag)return
  if(video.paused)video.play().catch(()=>{})
  else video.pause()
 }
 function wake(){
  light.classList.remove('still');clearTimeout(hideTimer)
  if(light.classList.contains('focus'))hideTimer=setTimeout(()=>{
   if(!drag&&!controls.matches(':hover')&&!dlg.open)light.classList.add('still')
  },1700)
 }
 function focus(){
  light.classList.toggle('focus')
  setIcon('focus',light.classList.contains('focus')?'minimize':'maximize')
  wake()
 }
 light.onpointermove=wake
 function loop(c){
  if(c==='a'){v.start=video.currentTime;v.end=null;toast(tr('循环起点 {0}　按 O 设置终点',stamp(v.start)))}
  if(c==='b'){
   if(video.currentTime<=(v.start||0))return toast(tr('终点应在起点之后'))
   v.start??=0;v.end=video.currentTime;seek(v.start,true);video.play().catch(()=>{})
  }
  if(c==='reset'){v.start=v.end=null;toast(tr('已清除循环区间'))}
  loopUI()
 }
 v.player={step,seek,times:()=>points,toggle,ticks,focus,loop,setRotation,mute:()=>{video.muted=!video.muted;if(!video.volume){video.volume=.8;video.muted=false}sound()},
  dragging:()=>!!drag,
  waitFrame:async()=>{
   video.pause()
   if(video.seeking||video.readyState<2)await new Promise(resolve=>{
    const done=()=>{clearTimeout(blurTimer);video.removeEventListener('seeked',done);resolve()}
    video.addEventListener('seeked',done);blurTimer=setTimeout(done,1800)
   })
   return !cleaned&&!video.seeking&&video.readyState>=2
  }}
 v.dispose=()=>{
  if(cleaned)return
  run('scrubStop',{id}).catch(()=>{})
  for(const lane of lanes)closeScrubLane(lane)
  queued=null;pts=[];points=[];overlay.width=overlay.height=0
  cleaned=true;revision++;clearTimeout(pollTimer);clearTimeout(seekTimer);clearTimeout(hideTimer)
  cancelAnimationFrame(clockRAF);cancelAnimationFrame(dragRAF);cancelAnimationFrame(paintRAF)
  light.onpointermove=null;light.classList.remove('focus','still')
  video.onpause=video.onplay=video.onseeked=video.onerror=video.onloadedmetadata=null
  video.pause();video.removeAttribute('src');video.load()
 }
}
