'use strict'
// Apply before first paint. Only the local profile stores these preferences.
const Appearance=(()=>{
 const finishes={blue:'深海蓝',gray:'石墨灰',metal:'液态金属',glass:'磨砂玻璃'}
 const modes={dark:'深色',light:'浅色',auto:'跟随系统'}
 const system=matchMedia('(prefers-color-scheme: dark)')
 const root=document.documentElement
 const saved=()=>({
  finish:Object.hasOwn(finishes,localStorage.finish)?localStorage.finish:'blue',
  theme:Object.hasOwn(modes,localStorage.theme)?localStorage.theme:'dark'
 })
 function apply({finish,theme}){
  root.dataset.finish=finish
  root.dataset.mode=theme
  root.classList.toggle('dark',theme==='dark'||theme==='auto'&&system.matches)
 }
 function commit({finish,theme}){
  localStorage.finish=finish;localStorage.theme=theme
  apply({finish,theme})
 }
 system.addEventListener('change',()=>{if(root.dataset.mode==='auto')apply({finish:root.dataset.finish,theme:'auto'})})
 window.addEventListener('storage',e=>{
  if(e.key==='theme'||e.key==='finish')apply(saved())
 })
 apply(saved())
 function fields(tr){
  const values=saved()
  const group=(name,items,label)=>'<div class="choices '+name+'" role="radiogroup" aria-label="'+tr(label)+'">'+
   Object.entries(items).map(([id,key])=>'<label><input type="radio" name="'+name+'" value="'+id+'" '+(values[name]===id?'checked':'')+'>'+
    (name==='finish'?'<span class="sample '+id+'"><b></b></span>':'')+'<span>'+tr(key)+'</span></label>').join('')+'</div>'
  return '<div class="looks">'+group('finish',finishes,'外观')+group('theme',modes,'明暗模式')+'</div>'
 }
 function bind(box,instant){
  const group=box.querySelector('.looks')
  group.onchange=()=>{
   const pick=name=>group.querySelector('[name="'+name+'"]:checked').value
   const value={finish:pick('finish'),theme:pick('theme')}
   if(instant)commit(value)
   else apply(value)
  }
 }
 return {fields,bind,commit,restore:()=>apply(saved())}
})()
