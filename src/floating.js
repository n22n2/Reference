'use strict'
const params=new URLSearchParams(location.search)
I18n.set(params.get('lang'))
const by=id=>document.getElementById(id)
const plane=document.querySelector('.media')
plane.dataset.angle=params.get('angle')
by('exit').onclick=()=>window.close()
by('exit').title=I18n.tr('关闭')
const movie=params.get('type')==='video'
const el=document.createElement(movie?'video':'img')
plane.append(el);el.draggable=false
el.onerror=()=>plane.textContent=I18n.tr('无法预览')
if(movie){
 el.muted=true;el.loop=true
 const range=by('seek')
 const toggle=()=>el.paused?el.play():el.pause()
 const step=n=>{el.pause();el.currentTime+=n/Number(params.get('fps'))}
 el.onloadedmetadata=()=>{range.max=el.duration;el.currentTime=Number(params.get('time'))}
 el.ontimeupdate=()=>range.value=el.currentTime
 el.onplay=()=>by('toggle').textContent='Ⅱ'
 el.onpause=()=>by('toggle').textContent='▶'
 by('toggle').onclick=el.onclick=toggle
 by('plus').onclick=()=>step(1);by('minus').onclick=()=>step(-1)
 range.oninput=()=>{el.pause();el.currentTime=+range.value}
 document.onkeydown=e=>{
  if(e.code==='Space'){e.preventDefault();toggle()}
  if(e.code.startsWith('Arrow')){e.preventDefault();step(e.code==='ArrowLeft'?-1:1)}
 }
}else by('minirow').hidden=true
el.src='shelf://file/'+params.get('id')
