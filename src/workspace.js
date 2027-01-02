'use strict'
// Keep a single outstanding native seek per video. Restarting a long GOP seek on
// every input prevents the player from ever presenting a frame during a drag.
function compareTrack(t,alive){
 const m=t.video,canvas=document.createElement('canvas'),lane={}
 canvas.hidden=true;canvas.className='compareFrame'
 m.parentElement.append(canvas)
 const ctx=canvas.getContext('2d',{alpha:false})
 let pts=[],pollTimer=0,disposed=false,revision=0,ready=false,lastPrime=-Infinity
 let nativeTarget=null,issued=null,drawn=-1,hideId=0
 const valid=()=>!disposed&&alive()
 async function poll(){
  try{
   const r=await run('scrubState',{id:t.a.id,known:pts.length,hasTimes:!!t.times.length})
   if(!valid())return
   if(r.times?.length&&Math.abs(r.times.at(-1)-(m.duration||t.a.duration))<Math.max(1,2/(t.a.fps||30)))t.times=r.times
   if(r.pts?.length)pts.push(...r.pts)
   if(r.done&&!r.available)pts=[]
   ready=!!r.done&&!!pts.length&&pts.length<t.times.length
   if(!r.done)pollTimer=setTimeout(poll,135)
  }catch{} // Native seeking remains available without a cache.
 }
 function reset(){
  revision++;nativeTarget=issued=null
  cancelAnimationFrame(hideId);canvas.hidden=true;drawn=-1
 }
 function nativeSeek(at){
  nativeTarget=at
  if(m.seeking||m.readyState<1)return
  issued=at
  if(Math.abs(m.currentTime-at)>.00005)m.currentTime=at
  if(!m.seeking)onSeeked()
 }
 function onSeeked(){
  if(!valid()||nativeTarget==null||m.seeking)return
  if(issued!==nativeTarget){
   canvas.hidden=true;drawn=-1
   nativeSeek(nativeTarget)
   return
  }
  // Let the matching native frame reach the compositor before hiding the canvas.
  cancelAnimationFrame(hideId)
  hideId=requestAnimationFrame(()=>{
   if(valid()&&nativeTarget!=null&&!m.seeking&&issued===nativeTarget)reset()
  })
 }
 m.addEventListener('seeked',onSeeked)
 function sourceTime(at){
  const ts=t.times
  if(!ts.length)return at
  const i=frameAt(ts,at)
  // Seek inside a presentation interval, including VFR and non-zero offsets.
  return ts[i]+Math.max(0,(ts[i+1]??m.duration)-ts[i])*.35
 }
 function prime(at,direction=0){
  if(!ready||direction&&performance.now()-lastPrime<140)return
  lastPrime=performance.now()
  run('scrubFocus',{id:t.a.id,frame:frameAt(t.times,at),direction}).catch(()=>{})
 }
 function settle(at,final=false){
  revision++
  if(final)prime(at)
  nativeSeek(sourceTime(at))
 }
 async function sample(at,allowNearby,direction){
  if(!valid()||m.readyState<1)return
  const exact=t.times.length?t.times[frameAt(t.times,at)]:at
  let index=frameAt(pts,exact)
  if(allowNearby&&index+1<pts.length&&pts[index+1]-exact<exact-pts[index])index++
  // Only continuous dragging can use sparse, full-resolution samples.
  const tolerance=allowNearby ? .065 : .0001
  const patch=ready&&!allowNearby&&Math.abs(pts[index]-exact)>tolerance
  if(patch){prime(at,direction);index=frameAt(t.times,at)}
  if(lane.failed||!ctx||!m.videoWidth||!pts.length||(!patch&&Math.abs(pts[index]-exact)>tolerance)){
   settle(at);return
  }
  const key=patch?-index-2:index
  if(key===drawn){cancelAnimationFrame(hideId);nativeTarget=null;return}
  const token=revision,relevant=()=>valid()&&token===revision
  try{
   const frame=await readScrubFrame(lane,t.a.id,index,patch?t.times:pts,relevant,patch)
   if(!relevant())return
   if(!frame){settle(at);return}
   if(frame.displayWidth!==m.videoWidth||frame.displayHeight!==m.videoHeight)throw Error('Frame dimensions')
   return ()=>{
    if(!relevant())return
    cancelAnimationFrame(hideId);nativeTarget=null
    drawScrubFrame(canvas,ctx,frame,index);drawn=key
   }
  }catch{
   if(relevant()){lane.failed=true;settle(at)}
  }
 }
 function releaseFrame(){
  lane.image?.close();lane.image=null
 }
 function dispose(){
  disposed=true;clearTimeout(pollTimer);reset()
  m.removeEventListener('seeked',onSeeked)
  closeScrubLane(lane)
  canvas.width=canvas.height=0
 }
 return {poll,sample,settle,releaseFrame,reset,dispose}
}
// A board stores only library IDs, geometry and camera. Removing a tile never edits the library.
function workspace(mode){
 const board=mode==='board'
 const valid=a=>a&&!a.trash&&(board||!a.missing)&&(a.kind==='video'||board&&a.kind==='image')
 const pool=unique([...shown,...live].filter(valid).map(a=>a.id)).map(id=>byId.get(id))
 if(!pool.length)return toast(tr(board?'请先导入图片或视频':'请先导入视频'))
 const picked=!board&&lineup.size?[...lineup].map(id=>byId.get(id)).filter(valid):chosen().filter(valid)
 if(!board&&picked.length>4)return toast(tr('最多同时对比 4 段视频'))
 closePreview()
 stopHover()
 const storeKey='ref-board:'+book.root
 let saved
 if(board)try{saved=JSON.parse(localStorage.getItem(storeKey))}catch{}
 const camera=saved?.camera||{x:0,y:0,z:1}
 const tiles=new Map()
 const b=(cmd,ico,label='',tip=label)=>`<button data-w="${cmd}" title="${esc(tr(tip))}">${icon(ico)}${label?'<span>'+esc(tr(label))+'</span>':''}</button>`
 const v=viewer={workspace:true,dispose,keys}
 let settleTimer=0,moveRAF=0,dragging=false,decoding=false,pending=false,coarse=false,direction=0
 light.hidden=false;light.classList.add('workspace')
 light.innerHTML=`<div class="bar">
 ${b('exit','arrow-left','素材库')}<span class="rule"></span>
 <strong>${tr(board?'参考画板':'同步对比')}</strong><small id="deckCount"></small><div class="grow"></div>
 ${board?b('minus','minus','','缩小')+'<output id="zoomRead"></output>'+b('plus','plus','','放大')+b('fit','scan','适应')+b('layout','layout-grid','排列'):b('wipe','split-square-horizontal','叠图划分')+b('reset','rotate-ccw','重置偏移')}
 ${b('shelf','gallery-horizontal-end','素材')}${b('exit','x','','关闭 Esc')}</div>
 <div id="desk" class="${mode}"><div id="world"></div><div id="deskEmpty"></div></div>
 <div class="playline">
 ${b('play','play','','播放 / 暂停　空格')}
 ${board?'<small>'+tr('拖动画面平移，滚轮缩放，拖动右下角调整大小')+'</small><div class="grow"></div>'+b('clear','eraser','清空画板'):b('prev','step-back','','上一帧　←')+b('next','step-forward','','下一帧　→')+'<output id="now"></output><input id="syncTime" type="range" min="0" max="1" step="any" value="0"><output id="limit"></output><select id="tempo">'+[.25,.5,1,1.5,2].map(n=>'<option '+(n===1?'selected':'')+' value="'+n+'">'+n+'×</option>').join('')+'</select>'}
 </div><div id="tray"><input id="findClip" placeholder="${esc(tr('搜索参考素材'))}"><div id="reel"></div></div>`
 const desk=$('#desk'),world=$('#world'),reel=$('#reel'),range=$('#syncTime'),control=cmd=>$('[data-w='+cmd+']',light)
 const all=()=>[...tiles.values()],movies=()=>all().filter(t=>t.video)
 let depth=0,playing=false,loopId=0,seconds=0,limit=0,wipe=false,split=50,drag=null
 const width=()=>desk.clientWidth,height=()=>desk.clientHeight
 function save(){
  if(board)localStorage.setItem(storeKey,JSON.stringify({camera,tiles:all().map(t=>({id:t.a.id,...t.pos}))}))
 }
 function dispose(){
  save();stop();cancelScrub()
  reelObserver.disconnect();reel.onscroll=null;clips=[]
  if(!board)run('compareCache',[]).catch(()=>{})
  for(const t of all())release(t)
  tiles.clear()
  light.onclick=light.onpointerup=light.onpointermove=light.onpointercancel=null
 }
 function release(t){
  t.track?.dispose()
  if(t.video){t.video.onplay=t.video.onpause=t.video.onloadedmetadata=t.video.onerror=null;t.video.pause();t.video.removeAttribute('src');t.video.load()}
  else $('img',t.box)?.removeAttribute('src')
  t.box.remove()
 }
 // Match the 113px button and 9px gap in motion.css. Keep scroll width
 // independent of the number of live thumbnails, including after a search.
 const strip=document.createElement('div'),pitch=122
 strip.className='clipStrip'
 reel.append(strip)
 let clips=[],first=-1,last=-1
 function paintStrip(){
  if(viewer!==v||!reel.clientWidth)return
  const lo=Math.max(0,Math.floor(reel.scrollLeft/pitch)-5)
  const hi=Math.min(clips.length,Math.ceil((reel.scrollLeft+reel.clientWidth)/pitch)+5)
  if(first===lo&&last===hi)return
  first=lo;last=hi
  const visible=new Map()
  for(const node of [...strip.children]){
   const i=+node.dataset.index
   if(i<lo||i>=hi)node.remove()
   else visible.set(i,node)
  }
  let next=strip.firstChild
  for(let i=lo;i<hi;i++){
   const a=clips[i]
   if(visible.has(i)){next=visible.get(i).nextSibling;continue}
   const item=document.createElement('button')
   item.dataset.index=i;item.dataset.add=a.id;item.title=a.name
   item.classList.toggle('on',tiles.has(a.id))
   item.style.left=i*pitch+'px'
   item.innerHTML='<img draggable="false" src="'+src(a,true)+'"><span>'+esc(a.name)+'</span>'
   strip.insertBefore(item,next)
  }
 }
 function shelf(){
  const query=$('#findClip').value.trim().toLowerCase()
  clips=query?pool.filter(a=>[a.name,...a.tags].join(' ').toLowerCase().includes(query)):pool
  first=last=-1;strip.replaceChildren();reel.scrollLeft=0
  strip.style.width=Math.max(0,clips.length*pitch-9)+'px'
  paintStrip()
 }
 const reelObserver=new ResizeObserver(paintStrip)
 reelObserver.observe(reel)
 reel.onscroll=paintStrip
 $('#findClip').oninput=shelf
 reel.onwheel=e=>{if(Math.abs(e.deltaY)>Math.abs(e.deltaX)){e.preventDefault();reel.scrollLeft+=e.deltaY}}
 function add(a,pos){
  if(tiles.has(a.id))return
  if(!board&&tiles.size>=4)return toast(tr('最多同时对比 4 段视频'))
  if(!board)stop()
  const box=document.createElement('article'),isVideo=a.kind==='video'
  box.dataset.tile=a.id
  box.innerHTML=`<div class="tileTools"><span class="ellipsis">${esc(a.name)}</span>
   ${board?(isVideo?b('single','play','','播放 / 暂停　空格'):''):b('earlier','minus','','偏移一帧')+'<output>0 f</output>'+b('later','plus','','偏移一帧')}
   ${b('float','picture-in-picture-2','','悬浮窗')+b('remove','x','','移除')}</div>
   <div class="media video-plane" data-angle="${videoAngle(a)}"></div>${board?'<div class="resize"></div>':''}`
  const el=document.createElement(isVideo?'video':'img')
  el.draggable=false
  $('.media',box).append(el);world.append(box)
  const [w,h]=displaySize(a),ratio=w&&h?w/h:16/9
  const t={a,box,video:isVideo?el:null,offset:0,times:[],ratio,pos:pos||{x:(width()/2-camera.x)/camera.z-170+(tiles.size%6)*21,y:(height()/2-camera.y)/camera.z-110+(tiles.size%6)*17,w:340}}
  tiles.set(a.id,t)
  if(isVideo){
   if(board)el.preload='metadata'
   else el.crossOrigin='anonymous'
   el.muted=true;el.loop=board;el.playsInline=true
   el.onloadedmetadata=()=>{if(!board)sync(seconds,false);else if(playing)el.play().catch(()=>{})}
   if(board)el.onplay=el.onpause=()=>{if(viewer===v)updatePlay()}
   else t.track=compareTrack(t,()=>viewer===v&&tiles.get(a.id)===t)
  }
  el.onerror=()=>{if(viewer===v&&tiles.get(a.id)===t){box.classList.add('bad');$('.media',box).textContent=tr('无法预览');stop()}}
  el.src=src(a)
  if(board){t.box.style.zIndex=++depth;place(t)}
 }
 function remove(t){
  if(!board)stop()
  tiles.delete(t.a.id);release(t);refresh()
 }
 function place(t){
  Object.assign(t.box.style,{left:t.pos.x+'px',top:t.pos.y+'px',width:t.pos.w+'px',height:34+t.pos.w/t.ratio+'px'})
 }
 function transformBoard(){
  world.style.transform=`translate(${camera.x}px,${camera.y}px) scale(${camera.z})`
  desk.style.backgroundPosition=`${camera.x}px ${camera.y}px`
  desk.style.backgroundSize=24*camera.z+'px '+24*camera.z+'px'
  $('#zoomRead').textContent=Math.round(camera.z*100)+'%'
 }
 function zoom(k,x=width()/2,y=height()/2){
  const z=clamp(camera.z*k,.05,5)
  camera.x=x-(x-camera.x)*z/camera.z;camera.y=y-(y-camera.y)*z/camera.z;camera.z=z
  transformBoard();save()
 }
 function fit(){
  if(!tiles.size)return
  const list=all(),left=Math.min(...list.map(t=>t.pos.x)),top=Math.min(...list.map(t=>t.pos.y))
  const w=Math.max(...list.map(t=>t.pos.x+t.pos.w))-left,h=Math.max(...list.map(t=>t.pos.y+t.pos.w/t.ratio+34))-top
  camera.z=clamp(Math.min((width()-72)/w,(height()-64)/h),.05,2.5)
  camera.x=(width()-w*camera.z)/2-left*camera.z;camera.y=(height()-h*camera.z)/2-top*camera.z
  transformBoard();save()
 }
 function arrange(){
  const cols=Math.ceil(Math.sqrt(tiles.size))
  const ys=Array(cols).fill(0)
  for(const t of all()){
   const col=ys.indexOf(Math.min(...ys))
   t.pos={x:col*432,y:ys[col],w:412}
   ys[col]+=54+412/t.ratio;place(t)
  }
  fit()
 }
 if(board){
  desk.onwheel=e=>{e.preventDefault();zoom(Math.exp(-e.deltaY*.0012),e.clientX,e.clientY-desk.getBoundingClientRect().top)}
  desk.onpointerdown=e=>{
   if(e.target.closest('button')||e.button>1)return
   const t=e.button===1?null:tiles.get(e.target.closest('article')?.dataset.tile)
   const pos=t?t.pos:camera
   if(t){t.box.style.zIndex=++depth;tiles.delete(t.a.id);tiles.set(t.a.id,t)}
   drag={x:e.clientX,y:e.clientY,t,pos,initial:{...pos},resize:e.target.classList.contains('resize')}
   desk.setPointerCapture(e.pointerId)
  }
  desk.onpointermove=e=>{
   if(!drag)return
   const {t,pos,initial,resize}=drag,scale=t?camera.z:1
   if(resize)pos.w=clamp(initial.w+(e.clientX-drag.x)/scale,200,5000)
   else{pos.x=initial.x+(e.clientX-drag.x)/scale;pos.y=initial.y+(e.clientY-drag.y)/scale}
   t?place(t):transformBoard()
  }
  desk.onlostpointercapture=()=>{drag=null;save()}
 }
 function refresh(){
  const n=tiles.size
  $('#deckCount').textContent=board?String(n):n+' / 4'
  const empty=$('#deskEmpty')
  empty.hidden=n>0
  empty.textContent=tr('点击下方缩略图添加素材')
  world.dataset.count=n
  if(!board){
   if(n!==2)wipe=false
   control('wipe').disabled=n!==2
   cancelScrub()
   const list=movies()
   run('compareCache',list.map(t=>t.a.id)).then(()=>{
    if(viewer!==v)return
    for(const t of list)if(!t.polling&&tiles.get(t.a.id)===t){t.polling=true;t.track.poll()}
   }).catch(()=>{})
   applyWipe();sync(seconds,false)
  }else transformBoard()
  for(const el of $$('[data-add]',reel))el.classList.toggle('on',tiles.has(el.dataset.add))
  updatePlay();save();icons()
 }
 function applyWipe(){
  desk.classList.toggle('wipe',wipe)
  control('wipe').classList.toggle('active',wipe)
  $('#divider')?.remove()
  if(!wipe)return
  const bar=document.createElement('input')
  bar.type='range';bar.id='divider';bar.min=0;bar.max=100;bar.value=split
  bar.oninput=()=>{split=+bar.value;world.style.setProperty('--split',split+'%')}
  bar.oninput();desk.append(bar)
 }
 function updatePlay(){
  const on=board?movies().some(t=>!t.video.paused):playing
  for(const t of movies())if(board)$('[data-w=single]',t.box).innerHTML=icon(t.video.paused?'play':'pause')
  control('play').innerHTML=icon(on?'pause':'play')
  control('play').disabled=!movies().length
  icons(light)
 }
 function stop(){
  if(!board&&!playing)return
  playing=false;cancelAnimationFrame(loopId)
  for(const t of movies())t.video.pause()
  updatePlay()
 }
 const shift=t=>t.offset/(t.a.fps||30)
 function displays(){
  range.max=limit||1;range.value=seconds
  $('#now').textContent=stamp(seconds);$('#limit').textContent=stamp(limit)
 }
 function cancelScrub(){
  clearTimeout(settleTimer);settleTimer=0;cancelAnimationFrame(moveRAF);moveRAF=0;dragging=false;pending=false
 }
 function position(t){
  return clamp(seconds+shift(t),0,Math.max(0,(t.video.duration||t.a.duration||0)-.0001))
 }
 function sync(target,preview=true){
  const list=movies()
  limit=list.length?Math.max(0,Math.min(...list.map(t=>(t.video.duration||t.a.duration||0)-shift(t)))):0
  seconds=clamp(target,0,limit)
  displays()
  for(const t of list){
   const label=(t.offset>0?'+':'')+t.offset+' f',out=$('output',t.box)
   if(out.textContent!==label)out.textContent=label
   if(preview)t.track.settle(position(t),true)
   else{
    t.track.reset()
    if(t.video.readyState&&Math.abs(t.video.currentTime-position(t))>.0001)t.video.currentTime=position(t)
   }
  }
 }
 // One batch in flight, one replaceable target. Paint all cached tiles together
 // in the same JS task, so a faster decoder cannot get ahead of its neighbours.
 async function paintGroup(){
  moveRAF=0
  if(!pending||viewer!==v||playing)return
  pending=false;decoding=true
  const list=movies()
  try{
   const paints=await Promise.all(list.map(t=>t.track.sample(position(t),coarse,direction)))
   for(const paint of paints)paint?.()
  }finally{
   for(const t of list)t.track.releaseFrame()
   decoding=false
   if(pending&&viewer===v&&!playing)paintGroup()
  }
 }
 function scrubTo(at,continuous=false){
  stop()
  direction=Math.sign(at-seconds)
  seconds=clamp(at,0,limit)
  displays()
  pending=true;coarse=continuous
  if(!decoding&&!moveRAF)moveRAF=requestAnimationFrame(paintGroup)
  clearTimeout(settleTimer)
  settleTimer=setTimeout(settle,85)
 }
 function settle(){
  cancelScrub()
  if(viewer===v&&!playing)sync(seconds)
 }
 function step(n){
  const t=movies()[0];if(!t)return
  const pts=t.times
  if(!pts.length)return scrubTo(seconds+n/(t.a.fps||30))
  const i=clamp(frameAt(pts,seconds+shift(t))+n,0,pts.length-1)
  scrubTo(pts[i]+((pts[i+1]??t.video.duration)-pts[i])*.35-shift(t))
 }
 function toggle(){
  if(board){
   const pause=movies().some(t=>!t.video.paused)
   playing=!pause
   for(const t of movies())pause?t.video.pause():t.video.play().catch(()=>{})
   return
  }
  if(playing){stop();sync(seconds);return}
  if(!movies().length||!limit||movies().some(t=>!t.video.readyState))return toast(tr('请等待画面加载'))
  cancelScrub()
  sync(seconds>=limit-.001?0:seconds,false)
  playing=true
  let last=performance.now()
  const play=t=>{t.video.playbackRate=+$('#tempo').value;t.video.play().catch(()=>{if(viewer===v&&playing)stop()})}
  function tick(now){
   if(!playing)return
   const rate=+$('#tempo').value
   seconds+=(now-last)*rate/1000;last=now
   if(seconds>=limit)sync(0,false)
   for(const t of movies()){
    const m=t.video,at=seconds+shift(t)
    if(at<0){m.pause();continue}
    if(Math.abs(m.currentTime-at)>.065&&!m.seeking)m.currentTime=at
    if(m.paused)play(t)
    else if(m.playbackRate!==rate)m.playbackRate=rate
   }
   displays();loopId=requestAnimationFrame(tick)
  }
  updatePlay();loopId=requestAnimationFrame(tick)
 }
 if(range){
  range.onpointerdown=()=>{dragging=true}
  range.oninput=()=>scrubTo(+range.value,true)
  range.onchange=range.onpointercancel=range.onlostpointercapture=()=>{
   if(dragging||moveRAF||settleTimer)settle()
  }
 }
 function keys(e){
  if(e.key==='Escape')return closePreview()
  if(e.target.closest('#findClip,select'))return
  if(e.code==='Space'){e.preventDefault();toggle()}
  if(!board&&['ArrowLeft','ArrowRight'].includes(e.code)){e.preventDefault();step(e.code==='ArrowLeft'?-1:1)}
  if(board&&e.code==='Digit0')fit()
 }
 light.onclick=async e=>{
  const button=e.target.closest('button');if(!button)return
  button.blur()
  const a=byId.get(button.dataset.add)
  if(a){
   if(tiles.has(a.id))return remove(tiles.get(a.id))
   add(a);refresh();return
  }
  const t=tiles.get(button.closest('article')?.dataset.tile)
  switch(button.dataset.w){
   case 'exit':return closePreview()
   case 'shelf':$('#tray').hidden=!$('#tray').hidden;return
   case 'single':if(t.video.paused)await t.video.play();else t.video.pause();return
   case 'play':return toggle()
   case 'remove':return remove(t)
   case 'float':stop();return run('float',{id:t.a.id,time:board?t.video?.currentTime:position(t)})
   case 'earlier':case 'later':
    stop();t.offset=clamp(t.offset+(button.dataset.w==='earlier'?-1:1),-999,Math.min(999,Math.max(0,Math.floor(t.video.duration*(t.a.fps||30))-1)||0));return sync(seconds)
   case 'prev':case 'next':return step(button.dataset.w==='prev'?-1:1)
   case 'reset':stop();movies().forEach(t=>t.offset=0);return sync(seconds)
   case 'wipe':wipe=!wipe;return applyWipe()
   case 'fit':return fit()
   case 'layout':return arrange()
   case 'plus':case 'minus':return zoom(button.dataset.w==='plus'?1.2:1/1.2)
   case 'clear':
    if(await confirmBox(tr('清空画板'),tr('仅移除画板上的引用，素材库不变。'))){
     stop();for(const tile of all())release(tile)
     tiles.clear();refresh()
    }return
  }
 }
 if(board&&saved)for(const {id,x,y,w} of saved.tiles){
  const a=byId.get(id)
  if(valid(a))add(a,{x,y,w})
 }
 for(const a of picked)add(a)
 if(!board&&!lineup.size&&tiles.size<2)for(const a of pool){add(a);if(tiles.size===2)break}
 if(board&&!saved&&!tiles.size)pool.slice(0,4).forEach(a=>add(a))
 if(board&&!saved)arrange()
 shelf();refresh()
}
