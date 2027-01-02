'use strict'
// Neighbouring pictures are decoded independently. The original transport and its seek cache stay untouched.
function studyTools(v,stage){
 const video=$('video',stage),media=video||$('img',stage)
 if(!media)return
 const bar=$('.bar',light)
 const tools=document.createElement('div')
 tools.className='studyTools row'
 const button=(id,iconName,key,title=key)=>`<button data-tool="${id}" title="${esc(tr(title))}">${icon(iconName)}<span>${esc(tr(key))}</span></button>`
 tools.innerHTML=(video?button('marks','flag','关键帧')+button('onion','layers','洋葱皮')+button('sequence','film','拆帧'):'')+
  button('alpha','contrast','通道')+button('float','picture-in-picture-2','悬浮窗')
 bar.insertBefore(tools,$('[data-c=pv-fav]',bar))
 const strip=document.createElement('div')
 strip.id='studyStrip';strip.hidden=true
 bar.after(strip)
 const filterNode=document.createElement('div')
 filterNode.innerHTML='<svg width="0" height="0" style="position:absolute;pointer-events:none;width:0;height:0"><defs><filter id="alphaChannel" color-interpolation-filters="sRGB" x="0" y="0" width="100%" height="100%"><feColorMatrix type="matrix" values="0 0 0 1 0  0 0 0 1 0  0 0 0 1 0  0 0 0 0 1"/></filter></defs></svg>'
 stage.append(filterNode)
 const get=id=>$('[data-tool='+id+']',tools)
 let panel='',ghosts=[],channel=0,delay,spacing=1,opacity=.32
 const dispose=v.dispose
 const points=()=>v.player?.times()||[]
 const fps=v.a.fps||30
 function frameTime(i){
  const ts=points()
  return ts.length?ts[i]+((ts[i+1]??video.duration)-ts[i])*.4:(i+.4)/fps
 }
 function hideGhosts(){for(const el of ghosts)el.hidden=true}
 function updateGhosts(){
  if(!ghosts.length||v.player?.dragging()||video.seeking||!video.paused||video.readyState<2)return
  const ts=points(),i=ts.length?frameAt(ts,video.currentTime):Math.floor(video.currentTime*fps)
  ghosts.forEach((el,k)=>{
   const n=i+(k?spacing:-spacing)
   if(n<0||n>=(ts.length||Math.round(video.duration*fps))){el.hidden=true;return}
   const target=frameTime(n)
   el.onseeked=()=>{if(video.paused&&!video.seeking)el.hidden=false}
   if(Math.abs(el.currentTime-target)<.0001&&el.readyState>=2)el.hidden=false
   else el.currentTime=target
  })
 }
 const schedule=()=>{hideGhosts();clearTimeout(delay);delay=setTimeout(updateGhosts,50)}
 function clean(){
  clearTimeout(delay)
  for(const el of ghosts){el.onseeked=el.onloadedmetadata=null;el.remove();el.removeAttribute('src');el.load()}
  ghosts=[]
 }
 if(video){
  video.addEventListener('play',hideGhosts)
  video.addEventListener('seeking',hideGhosts)
  video.addEventListener('seeked',schedule)
  video.addEventListener('pause',schedule)
  $('#timeline').addEventListener('pointerdown',hideGhosts)
 }
 v.dispose=()=>{
  clean()
  video?.removeEventListener('play',hideGhosts);video?.removeEventListener('seeking',hideGhosts)
  video?.removeEventListener('seeked',schedule);video?.removeEventListener('pause',schedule)
  dispose?.()
 }
 function marks(){
  if(panel!=='marks')return
  const a=byId.get(v.a.id)
  const preset=['起手','爆发','消散']
  strip.innerHTML=button('custom','bookmark-plus','标注','标注当前帧')+preset.map((name,i)=>button('preset'+i,'plus',name)).join('')+
   '<div class="markrail">'+a.marks.map((m,i)=>({...m,i})).filter(m=>Number.isFinite(m.at)).sort((a,b)=>a.at-b.at).map(m=>
    `<button data-jump="${m.i}" title="${esc(m.text)}"><time>${stamp(m.at)}</time>${esc(m.text)}</button>`).join('')+'</div>'
  icons(strip)
  strip.onclick=async e=>{
   const b=e.target.closest('button');if(!b)return
   const action=b.dataset.tool
   v.player.flushStep()
   video.pause()
   if(action==='custom')return previewAction('timeMark')
   if(b.dataset.jump!=null){v.player.seek(a.marks[+b.dataset.jump].at,true);return}
   const text=tr(preset[+action.at(-1)])
   const at=video.currentTime
   if(a.marks.some(m=>m.text===text&&Math.abs(m.at-at)<.001))return
   await patch([{id:a.id,marks:[...a.marks,{at,text}]}])
   if(viewer===v){v.player.ticks();marks()}
  }
 }
 v.refreshMarks=marks
 function openPanel(which){
  clean();strip.onclick=null;strip.innerHTML=''
  panel=panel===which?'':which;strip.hidden=!panel
  for(const name of ['onion','marks'])get(name)?.classList.toggle('active',panel===name)
  if(panel==='marks')marks()
  if(panel!=='onion')return
  setChannel(0);video.pause()
  strip.innerHTML=`<span>${tr('前后帧间隔')}</span><select id="distance">${[1,2,3,5,8,12].map(n=>`<option value="${n}" ${spacing===n?'selected':''}>± ${n} f</option>`).join('')}</select>
   <span>${tr('不透明度')}</span><input id="opacity" type="range" min="5" max="70" value="${opacity*100}"><output></output>
   <small>${tr('暂停或逐帧时显示叠影')}</small>`
  ghosts=[-1,1].map(()=>{
   const el=document.createElement('video')
   el.hidden=true;el.className='ghost';el.muted=true;el.preload='auto';el.onloadedmetadata=schedule
   video.parentElement.append(el);el.src=video.src
   return el
  })
  $('#distance').onchange=e=>{spacing=+e.target.value;schedule();e.target.blur()}
  const change=()=>{
   opacity=+$('#opacity').value/100
   for(const g of ghosts)g.style.opacity=opacity
   $('output',strip).textContent=Math.round(opacity*100)+'%'
  }
  $('#opacity').oninput=change;$('#opacity').onchange=e=>e.target.blur();change()
 }
 function setChannel(n){
  channel=n
  stage.classList.toggle('checker',n===1)
  media.style.filter=n===2?'url(#alphaChannel)':''
  stage.classList.toggle('mask',n===2)
  const alpha=get('alpha')
  alpha.classList.toggle('active',!!n)
  alpha.title=$('span',alpha).textContent=tr(['通道','透明网格','Alpha 通道'][n])
 }
 tools.onclick=e=>{
  const b=e.target.closest('button');if(!b)return
  v.player?.flushStep()
  b.blur()
  switch(b.dataset.tool){
   case 'float':video?.pause();return run('float',{id:v.a.id,time:video?.currentTime})
   case 'alpha':if(panel==='onion')openPanel(panel);setChannel((channel+1)%3);break
   case 'sequence':return exportFrames(v,video)
   default:openPanel(b.dataset.tool)
  }
 }
}
async function exportFrames(v,video){
 if(!video.videoWidth||!Number.isFinite(video.duration))return toast(tr('请等待画面加载'))
 video.pause()
 const points=v.player.times(),fps=v.a.fps||30
 const count=points.length||Math.max(1,Math.round(video.duration*fps))
 const index=t=>points.length?frameAt(points,t):Math.floor(t*fps)
 const field=(label,key,val)=>`<label>${tr(label)}</label><input type="number" name="${key}" min="1" max="${count}" required value="${val}">`
 const form=await modal(tr('导出 PNG 序列'),`<p>${count} f　·　${fps.toFixed(2)} fps　·　${displayDimensions(v.a)}</p>`+
  field('起始帧','first',index(v.start||0)+1)+field('结束帧','last',v.end==null?count:Math.min(count,index(v.end)+1))+field('每隔几帧取一张','every',1)+
  '<p class="muted">'+tr('按当前旋转方向导出至新文件夹，原片不变。')+(points.length?'':tr('时间戳未就绪，按平均帧率估算。'))+'</p>',tr('选择导出位置'))
 if(!form||viewer!==v)return
 const first=+form.first-1,last=+form.last-1,every=+form.every
 if(first>last)return toast(tr('起始帧不能超过结束帧'))
 const total=Math.floor((last-first)/every)+1
 const a=v.a,angle=videoAngle(a),pos=video.currentTime
 if(!await run('sequenceStart',{id:a.id}))return
 let stopped=false,written=0,error
 try{
  dlg.innerHTML=`<h2>${tr('导出 PNG 序列')}</h2><p id="pngStatus"></p><progress value="0" max="${total}"></progress><div class="actions"><button>${tr('取消')}</button></div>`
  dlg.showModal()
  dlg.oncancel=e=>{e.preventDefault();stopped=true}
  $('button',dlg).onclick=()=>{stopped=true}
  const canvas=document.createElement('canvas')
  canvas.width=angle%180?video.videoHeight:video.videoWidth
  canvas.height=angle%180?video.videoWidth:video.videoHeight
  const ctx=canvas.getContext('2d')
  ctx.translate(canvas.width/2,canvas.height/2);ctx.rotate(angle*Math.PI/180)
  for(let i=first;i<=last&&!stopped;i+=every){
   $('#pngStatus').textContent=(written+1)+' / '+total
   const at=points.length?points[i]+((points[i+1]??video.duration)-points[i])*.4:(i+.4)/fps
   video.currentTime=Math.min(at,video.duration-.0001)
   if(!await v.player.waitFrame())throw Error(tr('请等待画面加载'))
   if(stopped)break
   ctx.clearRect(-video.videoWidth/2,-video.videoHeight/2,video.videoWidth,video.videoHeight)
   ctx.drawImage(video,-video.videoWidth/2,-video.videoHeight/2)
   const blob=await new Promise(ok=>canvas.toBlob(ok,'image/png'))
   if(!blob)throw Error('PNG')
   written=await run('sequenceWrite',new Uint8Array(await blob.arrayBuffer()))
   $('progress',dlg).value=written
  }
 }catch(e){error=e}
 finally{
  dlg.oncancel=null;dlg.close()
  v.player.seek(pos,true)
  await run('sequenceEnd')
  toast((error?error.message+' · ':'')+tr('已导出 {0} 张',written))
 }
}
