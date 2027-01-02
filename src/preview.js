let viewer,slideTimer
const pbtn=(c,i,t='',title='')=>btn('pv-'+c,i,t,'',title)
function closePreview(){
 clearInterval(slideTimer);slideTimer=null
 viewer?.dispose?.();viewer=null
 light.classList.remove('workspace');light.hidden=true;light.innerHTML='';menu.hidden=true
}
function transform(){
 let v=viewer,img=$('#stage img')
 if(!img)return
 img.style.transform='translate('+v.x+'px,'+v.y+'px) rotate('+v.rot+'deg) scale('+(v.flip?-v.zoom:v.zoom)+','+v.zoom+')'
 if($('#zoom'))$('#zoom').textContent=Math.round(v.zoom*100)+'%'
 showMarkers()
}
function showMarkers(){
 let img=$('#stage img'),v=viewer,stage=$('#stage')
 if(!img||!v?.a)return
 $$('.marker',stage).forEach(el=>el.remove())
 let b=img.getBoundingClientRect(),r=stage.getBoundingClientRect()
 if(v.rot%360||v.flip)return
 v.a.marks.forEach((m,i)=>{let pin=document.createElement('button');pin.className='marker';pin.textContent=i+1;pin.title=m.text;pin.style.left=(b.left-r.left+b.width*m.x)+'px';pin.style.top=(b.top-r.top+b.height*m.y)+'px';pin.onclick=()=>modal(tr('标注 {0}',i+1),'<p>'+esc(m.text)+'</p>',null);stage.append(pin)})
}
function flagMedia(){
 let el=$('#stage video,#stage audio')
 if(!el)return
 $('#clock').textContent=time(el.currentTime)+' / '+time(el.duration||0)+(viewer.start!=null?'　A '+viewer.start.toFixed(2):'')+(viewer.end!=null?'　B '+viewer.end.toFixed(2):'')
 if(viewer.end!=null&&el.currentTime>=viewer.end&&!el.paused)el.currentTime=viewer.start||0
}
async function preview(id,mark){
 let a=byId.get(id);if(!a)return
 if(a.missing)return toast(tr('引用原件已移动或更改，请重新导入'))
 viewer?.dispose?.()
 let v=viewer={a,x:0,y:0,zoom:1,rot:0,flip:false,pn:1}
 light.hidden=false
 stopHover()
 light.innerHTML='<div class="bar">'+pbtn('left','chevron-left','',tr('上一项'))+pbtn('right','chevron-right','',tr('下一项'))+'<small>'+(shown.indexOf(a)+1)+' / '+shown.length+'</small><div class="grow"></div><strong class="ellipsis">'+esc(a.name)+'</strong><small>'+esc(a.ext.toUpperCase())+'</small><div class="grow"></div>'+pbtn('fav','heart','',tr('收藏'))+pbtn('more','ellipsis','',tr('更多'))+pbtn('close','x','',tr('关闭 Esc'))+'</div><div id="stage"></div><div class="bar" id="controls"></div>'
 let stage=$('#stage'),controls=$('#controls')
 function fallback(){if(viewer!==v)return;stage.innerHTML='<div style="text-align:center">'+icon(glyph[a.kind])+'<p>'+esc(a.kind==='bookmark'?a.url:tr('该文件可使用系统关联程序查看'))+'</p>'+pbtn('open','external-link',tr('打开'))+'</div>';controls.innerHTML='';icons()}
 $('[data-c=pv-fav]').classList.toggle('heart',!!a.fav)
 try{
 if(a.kind==='image'){
  controls.innerHTML=pbtn('out','zoom-out')+'<span id="zoom">100%</span>'+pbtn('in','zoom-in')+pbtn('fit','maximize',tr('适应'))+pbtn('actual','scan',tr('原尺寸'))+pbtn('rotate','rotate-cw','',tr('旋转'))+pbtn('flip','flip-horizontal-2','',tr('镜像'))+pbtn('bg','contrast','',tr('切换底色'))+pbtn('mark','map-pin',tr('标注'))+pbtn('eyedrop','pipette',tr('取色'))+pbtn('copy','copy','',tr('复制图片'))
  let img=new Image()
  v.dispose=()=>{img.onload=img.onerror=null;img.removeAttribute('src')}
  img.draggable=false
  img.onload=()=>{if(viewer===v)transform()}
  img.onerror=()=>{if(img.src!==src(a,true)&&a.thumb){img.src=src(a,true);toast(tr('当前格式使用缩略图预览'))}else fallback()}
  img.crossOrigin='anonymous';img.src=src(a);stage.append(img)
  stage.onwheel=e=>{e.preventDefault();v.zoom=Math.max(.05,Math.min(32,v.zoom*Math.exp(-e.deltaY*.0018)));transform()}
  img.ondblclick=()=>previewAction(v.zoom===1?'actual':'fit')
  img.onpointerdown=async e=>{
   if(v.mark){
    let b=img.getBoundingClientRect(),x=(e.clientX-b.left)/b.width,y=(e.clientY-b.top)/b.height
    let text=await ask(tr('添加图片标注'))
    if(text){await patch([{id,marks:[...a.marks,{x,y,text}]}]);showMarkers()}
    v.mark=false;img.style.cursor='grab';$('[data-c=pv-mark]').classList.remove('active');return
   }
   img.setPointerCapture(e.pointerId);let x=e.clientX-v.x,y=e.clientY-v.y
   img.onpointermove=ev=>{v.x=ev.clientX-x;v.y=ev.clientY-y;transform()}
   img.onpointerup=()=>img.onpointermove=null
  }
  if(mark)toast(mark.text)
 }else if(a.kind==='video'){
  videoPlayer(v,stage,controls,mark,fallback)
 }else if(a.kind==='audio'){
  let el=document.createElement(a.kind)
  el.crossOrigin='anonymous';el.controls=true;el.loop=true;el.autoplay=true;el.src=src(a);el.onerror=fallback;stage.append(el)
  controls.innerHTML='<small id="clock"></small>'+pbtn('pause','pause','',tr('播放 / 暂停'))+'<select id="speed">'+opts({'0.1':'0.1×','0.25':'0.25×','0.5':'0.5×','0.75':'0.75×','1':'1×','1.5':'1.5×','2':'2×','3':'3×'},1)+'</select>'+pbtn('a','',tr('设 A'))+pbtn('b','',tr('设 B'))+pbtn('reset','repeat',tr('清除区间'))+pbtn('timeMark','bookmark-plus',tr('标注'))
  $('#speed').onchange=e=>el.playbackRate=+e.target.value
  el.ontimeupdate=flagMedia;el.onplay=el.onpause=()=>{if(viewer!==v)return;let b=document.querySelector('[data-c=pv-pause]');if(b){b.innerHTML=icon(el.paused?'play':'pause');icons()}}
  el.onloadedmetadata=()=>{if(mark){el.currentTime=mark.at;el.pause();toast(mark.text)}flagMedia()}
  let t=setInterval(()=>{if(viewer===v)flagMedia()},45)
  v.dispose=()=>{clearInterval(t);el.pause();el.removeAttribute('src');el.load()}
 }else if(a.kind==='font'){
  let font=new FontFace('preview_'+a.id.replaceAll('-',''),'url("'+src(a)+'")')
  await font.load();if(viewer!==v)return
  document.fonts.add(font);v.dispose=()=>document.fonts.delete(font)
  stage.innerHTML='<div class="font" contenteditable="plaintext-only">'+esc(tr('大漠孤烟直，长河落日圆。'))+'<br>Design is in the details.<br>ABCDEFGHIJKLMNOPQRSTUVWXYZ<br>abcdefghijklmnopqrstuvwxyz<br>0123456789 &amp; ? ! @ %</div>'
  $('.font',stage).style.fontFamily=font.family
  controls.innerHTML=esc(tr('点击文字试写'))+' <input type="range" min="14" max="180" value="52">'
  $('input',controls).oninput=e=>$('.font',stage).style.fontSize=e.target.value+'px'
 }else if(a.kind==='text'){
  const controller=new AbortController()
  v.dispose=()=>controller.abort()
  const r=await fetch(src(a),{signal:controller.signal}),reader=r.body.getReader()
  const decoder=new TextDecoder(),chunks=[]
  let left=2**20
  try{
   while(left>0){
    const {done,value}=await reader.read()
    if(done)break
    chunks.push(decoder.decode(value.subarray(0,left),{stream:true}))
    left-=value.length
   }
  }finally{await reader.cancel().catch(()=>{})}
  if(viewer!==v)return
  let pre=document.createElement('pre');pre.textContent=chunks.join('')+decoder.decode();stage.append(pre)
  controls.textContent=a.size>2**20?tr('仅显示前 1 MB'):bytes(a.size)
 }else if(a.kind==='pdf'){
  let pdfjs=await import('./node_modules/pdfjs-dist/build/pdf.min.mjs')
  pdfjs.GlobalWorkerOptions.workerSrc='./node_modules/pdfjs-dist/build/pdf.worker.min.mjs'
  if(viewer!==v)return
  const controller=new AbortController()
  let task,rendering,canvas,serial=0
  function release(){
   rendering?.cancel();rendering=null
   if(canvas)canvas.width=canvas.height=0
  }
  v.dispose=()=>{serial++;controller.abort();release();task?.destroy().catch(()=>{})}
  const data=await (await fetch(src(a),{signal:controller.signal})).arrayBuffer()
  if(viewer!==v)return
  task=pdfjs.getDocument({data,isEvalSupported:false,useSystemFonts:true})
  const pdf=await task.promise
  if(viewer!==v)return
  v.draw=async n=>{
   const turn=++serial
   release()
   v.pn=Math.max(1,Math.min(n,pdf.numPages))
   try{
    const page=await pdf.getPage(v.pn)
    if(turn!==serial)return
    const base=page.getViewport({scale:1}),viewport=page.getViewport({scale:Math.min(3,2400/Math.max(base.width,base.height))})
    canvas=document.createElement('canvas');canvas.width=viewport.width;canvas.height=viewport.height;stage.replaceChildren(canvas)
    controls.innerHTML=pbtn('pdfPrev','chevron-left')+v.pn+' / '+pdf.numPages+pbtn('pdfNext','chevron-right');icons()
    rendering=page.render({canvasContext:canvas.getContext('2d'),viewport})
    await rendering.promise
    page.cleanup()
   }catch(e){if(turn===serial)throw e}
  };await v.draw(1)
 }else if(a.kind==='model'){
  const T=await import('three'),{OrbitControls}=await import('./node_modules/three/examples/jsm/controls/OrbitControls.js')
  if(viewer!==v)return
  const controller=new AbortController()
  v.dispose=()=>controller.abort()
  let object,data=await (await fetch(src(a),{signal:controller.signal})).arrayBuffer()
  if(viewer!==v)return
  if(a.ext==='obj'){
   const {OBJLoader}=await import('./node_modules/three/examples/jsm/loaders/OBJLoader.js')
   object=new OBJLoader().parse(new TextDecoder().decode(data))
  }else if(a.ext==='stl'){
   const {STLLoader}=await import('./node_modules/three/examples/jsm/loaders/STLLoader.js')
   object=new T.Mesh(new STLLoader().parse(data),new T.MeshStandardMaterial({color:0xa0a9d4}))
  }else{
   const {GLTFLoader}=await import('./node_modules/three/examples/jsm/loaders/GLTFLoader.js')
   let manager=new T.LoadingManager();manager.setURLModifier(s=>/^(blob|data):/.test(s)?s:'')
   object=(await new GLTFLoader(manager).parseAsync(data,'')).scene
  }
  data=null
  function freeObject(){
   const textures=new Set()
   object.traverse(x=>{
    x.geometry?.dispose()
    for(const m of [x.material].flat()){
     if(!m)continue
     for(const t of Object.values(m))if(t?.isTexture)textures.add(t)
     m.dispose()
    }
    x.skeleton?.dispose()
   })
   for(const t of textures){t.dispose();t.image?.close?.()}
  }
  if(viewer!==v){freeObject();return}
  v.dispose=freeObject
  let scene=new T.Scene(),camera=new T.PerspectiveCamera(45,1,.01,200),renderer=new T.WebGLRenderer({alpha:true,antialias:true})
  let box=new T.Box3().setFromObject(object),scale=3/(box.getSize(new T.Vector3()).length()||1),group=new T.Group()
  object.position.sub(box.getCenter(new T.Vector3()));group.add(object);group.scale.setScalar(scale)
  scene.add(group,new T.HemisphereLight(0xffffff,0xa3a8e2,2.1))
  let sun=new T.DirectionalLight(0xffffff,2);sun.position.set(3,5,4);scene.add(sun)
  camera.position.set(1.8,1.4,4);stage.append(renderer.domElement)
  let orbit=new OrbitControls(camera,renderer.domElement)
  const draw=()=>renderer.render(scene,camera)
  function resize(){camera.aspect=stage.clientWidth/stage.clientHeight;camera.updateProjectionMatrix();renderer.setSize(stage.clientWidth,stage.clientHeight);draw()}
  orbit.addEventListener('change',draw)
  resize();window.addEventListener('resize',resize)
  v.dispose=()=>{window.removeEventListener('resize',resize);orbit.removeEventListener('change',draw);orbit.dispose();freeObject();renderer.dispose();renderer.forceContextLoss()}
  controls.textContent=tr('左键旋转　·　右键平移　·　滚轮缩放')
 }else fallback()
 if(viewer===v&&['video','image'].includes(a.kind))studyTools(v,stage)
 }catch(e){if(viewer===v){console.warn(e.message);v.dispose?.();v.dispose=null;fallback()}}
 icons()
}
async function previewAction(c,value,e){
 let v=viewer;if(!v)return
 if(['timeMark','a','b','frame'].includes(c))v.player?.flushStep()
 let a=byId.get(v.a?.id)||v.a,el=$('#stage video,#stage audio'),img=$('#stage img')
 switch(c){
  case 'close':return closePreview()
  case 'more':return popup(e,[v.player&&['pv-turnLeft','rotate-ccw',tr('逆时针旋转 90°')],v.player&&['pv-turnReset','undo-2',tr('恢复原始方向')],['pv-slide',slideTimer?'pause':'presentation',slideTimer?tr('停止幻灯片'):tr('幻灯片放映')],['pv-open','external-link',tr('使用系统程序打开')]])
  case 'turn':case 'turnLeft':case 'turnReset':
   return rotateVideos([a.id],c==='turnReset'?0:c==='turnLeft'||e?.shiftKey?-90:90)
  case 'range':return popup(e,[['pv-a','log-in',tr('设置起点　I')],['pv-b','log-out',tr('设置终点　O')],['pv-reset','rotate-ccw',tr('清除循环区间')]])
  case 'focus':return v.player?.focus()
  case 'mute':return v.player?.mute()
  case 'left':case 'right':{
   if(!shown.length)return closePreview()
   let id=shown[(shown.indexOf(a)+(c==='left'?-1:1)+shown.length)%shown.length].id
   focusId(id);return preview(id)
  }
  case 'open':return run('file',{id:a.id})
  case 'slide':if(slideTimer){clearInterval(slideTimer);slideTimer=null}else slideTimer=setInterval(()=>{if(!dlg.open)previewAction('right')},4000)
   toast(slideTimer?tr('每 4 秒切换素材'):tr('已停止放映'));return
  case 'fav':await patch([{id:a.id,fav:!a.fav}]);$('[data-c=pv-fav]').classList.toggle('heart',a.fav);return
  case 'pause':if(v.player)return v.player.toggle();return el?(el.paused?el.play():el.pause()):closePreview()
  case 'back':case 'forward':return v.player?.step(c==='back'?-1:1)
  case 'a':if(v.player)return v.player.loop(c);if(el){v.start=el.currentTime;v.end=null;flagMedia()}return
  case 'b':if(v.player)return v.player.loop(c);if(el&&el.currentTime>(v.start||0)){v.end=el.currentTime;el.currentTime=v.start||0;el.play()}return
  case 'reset':if(v.player)return v.player.loop(c);v.start=v.end=null;return
  case 'timeMark':{el.pause();let at=el.currentTime,text=await ask(tr('标注时间点 {0}',time(at)));if(text)await patch([{id:a.id,marks:[...a.marks,{at,text}]}]);v.player?.ticks();v.refreshMarks?.();return}
  case 'frame':{
   await rotationWrites
   if(viewer!==v)return
   if(!el?.videoWidth||!await v.player.waitFrame())return toast(tr('请等待画面加载'))
   const angle=videoAngle(byId.get(a.id)),w=el.videoWidth,h=el.videoHeight
   const canvas=document.createElement('canvas')
   canvas.width=angle%180?h:w;canvas.height=angle%180?w:h
   const ctx=canvas.getContext('2d')
   ctx.translate(canvas.width/2,canvas.height/2)
   ctx.rotate(angle*Math.PI/180)
   ctx.drawImage(el,-w/2,-h/2,w,h)
   let r=await run('frame',{data:canvas.toDataURL(),name:a.name+' '+el.currentTime.toFixed(3)+'s',folders:a.folders})
   await reload();if(viewer===v)v.a=byId.get(a.id);toast(r.duplicate?tr('该帧已存在'):tr('截帧已入库'));return
  }
  case 'in':v.zoom*=1.25;break
  case 'out':v.zoom/=1.25;break
  case 'actual':v.zoom=img.naturalWidth/(img.clientWidth*devicePixelRatio);v.x=v.y=0;break
  case 'fit':v.zoom=1;v.x=v.y=v.rot=0;v.flip=false;break
  case 'rotate':v.rot+=90;break
  case 'flip':v.flip=!v.flip;break
  case 'bg':$('#stage').classList.toggle('checker');return
  case 'mark':v.rot=0;v.flip=false;v.mark=!v.mark;img.style.cursor=v.mark?'crosshair':'grab';$('[data-c=pv-mark]').classList.toggle('active',v.mark);if(v.mark)toast(tr('点击图片上的位置添加标注'));break
  case 'eyedrop':try{let {sRGBHex}=await new EyeDropper().open();await run('copy',{text:sRGBHex});toast(tr('已复制 {0}',sRGBHex))}catch(e){if(e.name!=='AbortError')toast(tr('当前环境不支持系统取色'))}return
  case 'copy':await run('copy',{id:a.id});return toast(tr('已复制图片'))
  case 'pdfPrev':return v.draw(v.pn-1)
  case 'pdfNext':return v.draw(v.pn+1)
 }
 transform()
}
function previewKeys(e){
 if(viewer?.workspace)return viewer.keys(e)
 if(e.key==='Escape')return light.classList.contains('focus')?viewer.player.focus():closePreview()
 if(e.target.closest('[contenteditable],select,input:not(#volume)'))return
 if(viewer?.player&&!e.altKey&&!e.ctrlKey){
  if(e.code==='KeyR'){e.preventDefault();if(!e.repeat)previewAction(e.shiftKey?'turnLeft':'turn');return}
  const key=({ArrowLeft:'back',ArrowRight:'forward',KeyM:'mute',KeyS:'frame',KeyK:'timeMark',KeyI:'a',KeyO:'b',Comma:'back',Period:'forward',KeyF:'fav',Space:'pause'})[e.code]
  if(key){e.preventDefault();if(!viewer.player.dragging()&&(!e.repeat||['back','forward'].includes(key)))previewAction(key);return}
 }
 let act=({arrowleft:'left',arrowright:'right',' ':'pause',',':'back','.':'forward',i:'a',o:'b',f:'fav'})[/^Key[A-Z]$/.test(e.code)?e.code.slice(3).toLowerCase():e.key.toLowerCase()]
 if(act&&viewer?.a){e.preventDefault();previewAction(act)}
}
async function screenshot(){
 let data=await run('capture'),img=new Image();img.src=data;await img.decode()
 light.hidden=false;viewer={}
 light.innerHTML='<div class="bar">'+esc(tr('拖动选择截图区域　·　Esc 取消'))+' '+pbtn('close','x','',tr('关闭'))+'</div><div id="stage"></div>'
 icons();let stage=$('#stage');stage.append(img);img.draggable=false;img.style.cursor='crosshair'
 let box=document.createElement('div');box.style.cssText='position:absolute;border:2px solid var(--ac);background:color-mix(in srgb,var(--ac) 18%,transparent);pointer-events:none'
 img.onpointerdown=e=>{
  let r=img.getBoundingClientRect(),base=stage.getBoundingClientRect(),sx=e.clientX,sy=e.clientY,x,y,w,h
  img.setPointerCapture(e.pointerId);stage.append(box)
  img.onpointermove=ev=>{
   let ex=Math.min(r.right,Math.max(r.left,ev.clientX)),ey=Math.min(r.bottom,Math.max(r.top,ev.clientY))
   x=Math.min(sx,ex);y=Math.min(sy,ey);w=Math.abs(ex-sx);h=Math.abs(ey-sy)
   Object.assign(box.style,{left:x-base.left+'px',top:y-base.top+'px',width:w+'px',height:h+'px'})
  }
  img.onpointerup=async()=>{
   img.onpointermove=null;if(!w||!h)return
   let canvas=document.createElement('canvas'),k=img.naturalWidth/r.width
   canvas.width=Math.round(w*k);canvas.height=Math.round(h*k)
   canvas.getContext('2d').drawImage(img,(x-r.left)*k,(y-r.top)*k,w*k,h*k,0,0,canvas.width,canvas.height)
   closePreview();await added(await run('frame',{name:tr('截图')+' '+Date.now(),folders:parent()?[parent()]:[],data:canvas.toDataURL()}))
  }
 }
}
