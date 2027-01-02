'use strict'
const {tr}=I18n
function applyLanguage(code){
 I18n.set(code)
 document.documentElement.lang=code
 document.title='Arcluva · '+(code==='zh-CN'?'弧光':tr('设计参考'))
 for(const el of $$('[data-i18n]'))el.textContent=tr(el.dataset.i18n)
 for(const prop of ['title','placeholder']){
  const attr='data-i18n-'+prop
  for(const el of $$('['+attr+']'))el.setAttribute(prop,tr(el.getAttribute(attr)))
 }
 for(const el of $$('button[data-i18n-title]'))el.setAttribute('aria-label',el.title)
 $('#size').setAttribute('aria-label',tr('缩略图'))
 search.setAttribute('aria-label',search.placeholder)
 $('[data-c=language]').title=tr('语言')+' · '+I18n.languages[code]
 updateLabels()
}
async function changeLanguage(code){
 if(code!==I18n.code){
  await run('language',code)
  applyLanguage(code)
  $('#toast').hidden=true
  $('#drop').textContent=importHint()
 }
 render()
}
const $=(s,el=document)=>el.querySelector(s),$$=(s,el=document)=>[...el.querySelectorAll(s)]
const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
const icon=(s,cls='')=>'<i class="'+cls+'" data-lucide="'+s+'"></i>'
// The bundled Lucide release scans the whole document on createIcons().
// Materialize only new placeholders, including in controls that change during playback.
const iconTemplates=new Map()
function icons(root=document){
 for(const node of root.querySelectorAll('i[data-lucide]')){
  const name=node.dataset.lucide
  if(!iconTemplates.has(name)){
   const key=name.replace(/(^|-)([a-z0-9])/g,(_,dash,c)=>c.toUpperCase())
   if(!Object.hasOwn(lucide.icons,key))continue
   const svg=lucide.createElement(lucide.icons[key])
   svg.setAttribute('aria-hidden','true')
   svg.classList.add('lucide','lucide-'+name)
   iconTemplates.set(name,svg)
  }
  const svg=iconTemplates.get(name).cloneNode(true)
  svg.classList.add(...node.classList)
  node.replaceWith(svg)
 }
}
const btn=(c,i,t='',cls='',title='',arg='')=>'<button class="'+cls+'" data-c="'+c+'" data-v="'+esc(arg)+'" title="'+esc(title||t)+'">'+(i?icon(i):'')+esc(t)+'</button>'
const uid=()=>crypto.randomUUID(),run=api.run,unique=x=>[...new Set(x.filter(Boolean))]
const bytes=n=>n>1073741824?(n/1073741824).toFixed(2)+' GB':n>1048576?(n/1048576).toFixed(1)+' MB':n>1024?Math.round(n/1024)+' KB':n+' B'
const time=n=>Math.floor(n/60)+':'+String(Math.floor(n%60)).padStart(2,'0')
const glyph={image:'image',video:'film',audio:'audio-lines',font:'type',model:'box',pdf:'file-text',text:'file-text',bookmark:'globe',file:'file'}
let typeNames,orders,navs
function updateLabels(){
 typeNames={image:tr('图片'),video:tr('视频'),audio:tr('音频'),font:tr('字体'),model:tr('3D 模型'),pdf:'PDF',text:tr('文本'),bookmark:tr('网页书签'),file:tr('其他文件')}
 orders={added:tr('导入时间'),modified:tr('修改时间'),name:tr('文件名称'),size:tr('文件大小'),rating:tr('星级评分'),w:tr('宽度'),duration:tr('时长'),ext:tr('文件格式'),shuffle:tr('随机播放顺序')}
 navs={all:['layout-grid',tr('全部素材')],video:['clapperboard',tr('视频')],image:['image',tr('照片')],recent:['clock-3',tr('最近导入')],fav:['heart',tr('我的收藏')],loose:['inbox',tr('未分类')],untag:['tag',tr('未标签')],tags:['tags',tr('标签管理')],trash:['trash-2',tr('回收站')],week:['calendar-days',tr('最近 7 天')],stars:['star',tr('五星素材')]}
}
let book,state,items=[],live=[],byId=new Map(),shown=[],tags={},page='all',sel=new Set(),anchor='',past=[],ahead=[],filter={},order=localStorage.order||'added',asc=localStorage.asc==='1',mode=localStorage.mode||'grid',inspector=localStorage.details==='1',toastTimer,collapsed=new Set(),dragging=[],undo=[],similar=''
let shownIndex=new Map(),shownBytes=0,searchText=new WeakMap(),folderNames=new Map()
const dlg=$('dialog'),view=$('#view'),scrollBox=$('#scroll'),menu=$('#menu'),search=$('#search'),info=$('#info'),light=$('#light')
const current=()=>byId.get([...sel].at(-1)),chosen=()=>[...sel].map(id=>byId.get(id)).filter(Boolean),folder=()=>state.folders.find(x=>x.id===page),parent=()=>folder()?.id||''
const src=(a,thumb=false)=>'shelf://'+(thumb?'thumb':'file')+'/'+a.id
function toast(msg){clearTimeout(toastTimer);$('#toast').textContent=msg;$('#toast').hidden=false;toastTimer=setTimeout(()=>$('#toast').hidden=true,3600)}
window.addEventListener('unhandledrejection',e=>{console.error(e.reason);toast(String(e.reason?.message||e.reason).split('Error: ').at(-1))})
function modal(title,html,ok=tr('确定'),init){
 if(dlg.open){dlg.close();dlg.onclose?.()}
 dlg.innerHTML='<form><h2>'+esc(title)+'</h2>'+html+'<div class="actions">'+(ok?'<button type="button" id="dismiss">'+esc(tr('取消'))+'</button>':'')+'<button class="primary" type="submit">'+esc(ok||tr('知道了'))+'</button></div></form>'
 stopHover();dlg.showModal();icons(dlg)
 init?.(dlg)
 $('input:not([type=checkbox],[type=color],[type=radio])',dlg)?.select()
 return new Promise(resolve=>{
  dlg.onclose=()=>{if(!dlg.open)resolve(null)}
  if($('#dismiss'))$('#dismiss').onclick=()=>dlg.close()
  $('form',dlg).onsubmit=e=>{e.preventDefault();let data=Object.fromEntries(new FormData(e.target));dlg.close();resolve(data)}
 })
}
const ask=async (title,value='',hint='')=>(await modal(title,'<input name="value" maxlength="180" required value="'+esc(value)+'"><p class="muted">'+esc(hint)+'</p>'))?.value.trim()
const confirmBox=(title,msg,yes=tr('确认'))=>modal(title,'<p>'+esc(msg)+'</p>',yes)
const opts=(data,pick)=>Object.entries(data).map(([v,t])=>'<option value="'+esc(v)+'" '+(v==pick?'selected':'')+'>'+esc(t)+'</option>').join('')
function popup(e,entries){
 let r=e.currentTarget?.getBoundingClientRect?.()||e.target.closest('button')?.getBoundingClientRect()
 menu.innerHTML=entries.filter(Boolean).map(x=>x==='-'?'<hr>':btn(x[0],x[1],'',x[4]||'',x[2],x[3]).replace('</button>','<span>'+esc(x[2])+'</span></button>')).join('')
 icons(menu);menu.hidden=false
 let x=e.type==='contextmenu'?e.clientX:r?.left||e.clientX,y=e.type==='contextmenu'?e.clientY:(r?.bottom||e.clientY)+4
 menu.style.left=Math.max(5,Math.min(innerWidth-menu.offsetWidth-8,x))+'px'
 menu.style.top=Math.max(5,Math.min(innerHeight-menu.offsetHeight-8,y))+'px'
}
const lineup=new Set()
function setData(d){if(book?.root!==d.root)lineup.clear();book=d;items=d.items;state=d.state;byId=new Map(items.map(a=>[a.id,a]))}
async function reload(reset=false){setData(await run('snapshot'));if(reset){page='all';sel.clear();past=[];ahead=[];undo=[];resetFilter()}render()}
async function patch(changes,record=true){
 if(!changes.length)return
 let reverse=changes.map(c=>Object.fromEntries(Object.keys(c).map(k=>[k,byId.get(c.id)?.[k]??(k==='rotation'?0:false)])))
 let results=await run('edit',changes)
 if(record){undo.push(reverse);if(undo.length>40)undo.shift()}
 for(let a of results)Object.assign(byId.get(a.id),a)
 render()
}
const update=(fn,ids=[...sel])=>patch(ids.map(id=>({id,...fn(byId.get(id))})))
// Keep source dimensions unchanged. Rotation is a per-item library preference.
function videoAngle(a){return a?.kind==='video'&&[90,180,270].includes(a.rotation)?a.rotation:0}
function displaySize(a){return videoAngle(a)%180?[a.h,a.w]:[a.w,a.h]}
function displayDimensions(a){return displaySize(a).join(' × ')}
let rotationWrites=Promise.resolve()
function rotateVideos(ids,delta){
 const library=book.root
 const save=async()=>{
  if(book.root!==library)return
  const changes=ids.map(id=>byId.get(id)).filter(a=>a?.kind==='video').map(a=>({
   id:a.id,rotation:delta===0?0:(videoAngle(a)+delta+360)%360
  }))
  if(!changes.length)return
  await patch(changes)
  const shownChange=changes.find(x=>x.id===viewer?.a?.id)
  if(shownChange&&viewer?.player)viewer.player.setRotation(shownChange.rotation)
 }
 rotationWrites=rotationWrites.then(save,save)
 return rotationWrites
}
async function saveState(){await run('settings',state);render()}
function descendants(id){let ids=new Set([id]);for(let v of ids)for(let f of state.folders)if(f.parent===v)ids.add(f.id);return ids}
function pathName(f){let names=[f.name],n=f;while(n.parent&&names.length<50){n=state.folders.find(e=>e.id===n.parent);if(!n)break;names.unshift(n.name)}return names.join(' / ')}
const rgb=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16))
function distance(a,b){let x=rgb(a),y=rgb(b);return Math.hypot(...x.map((n,i)=>n-y[i]))}
const termsFor=f=>f.q?.trim().toLowerCase().split(/\s+/)
function matches(a,f,terms=termsFor(f)){
 if(f.q){
  let txt=searchText.get(a)
  if(txt===undefined){
   txt=[a.name,a.ext,a.note,a.url,...a.tags,...a.marks.map(m=>m.text),...a.folders.map(id=>folderNames.get(id))].join(' ').toLowerCase()
   searchText.set(a,txt)
  }
  for(const t of terms)if(!txt.includes(t))return false
 }
 if(f.kind&&f.kind!==a.kind||f.ext&&a.ext!==f.ext||f.tag&&!a.tags.includes(f.tag)||f.folder&&!a.folders.includes(f.folder)||f.rating&&a.rating<+f.rating||f.days&&a.added<Date.now()-+f.days*86400000)return false
 const [w,h]=displaySize(a)
 if(+f.w&&!(w>=+f.w)||+f.h&&!(h>=+f.h)||+f.min&&a.size<+f.min*1048576||+f.max&&a.size>+f.max*1048576||+f.sec&&!(a.duration>=+f.sec))return false
 if(f.shape&&(!w||f.shape!==(w===h?'square':w>h?'wide':'tall')))return false
 if(f.color&&!a.colors.some(h=>distance(h,f.color)<=+f.tolerance))return false
 return (!f.fav||a.fav)&&(!f.alpha||a.alpha)
}
function inPage(k){
 if(k==='video'||k==='image')return live.filter(a=>a.kind===k)
 if(k==='trash')return items.filter(a=>a.trash)
 if(k==='all'||k==='tags')return live
 if(k==='recent')return [...live].sort((a,b)=>b.added-a.added).slice(0,100)
 if(k==='fav')return live.filter(a=>a.fav)
 if(k==='loose')return live.filter(a=>!a.folders.length)
 if(k==='untag')return live.filter(a=>!a.tags.length)
 if(k==='week')return live.filter(a=>matches(a,{days:7}))
 if(k==='stars')return live.filter(a=>a.rating===5)
 if(k.startsWith('tag:'))return live.filter(a=>a.tags.includes(k.slice(4)))
 let smart=state.smart.find(s=>s.id===k)
 if(smart){const terms=termsFor(smart.rules);return live.filter(a=>matches(a,smart.rules,terms))}
 let ids=descendants(k);return live.filter(a=>a.folders.some(f=>ids.has(f)))
}
function resetFilter(){clearTimeout(searchTimer);search.value='';filter={};similar=''}
function go(k,track=true,keep=false){
 if(page!==k&&track){past.push(page);ahead=[]}
 page=k;sel.clear();anchor='';if(!keep)resetFilter();scrollBox.scrollTop=0;render()
}
function nameFor(k){return navs[k]?.[1]||[...state.smart,...state.folders].find(f=>f.id===k)?.name||(k.startsWith('tag:')?k.slice(4):tr('素材'))}
function nav(){
 const basename=book.root.split(/[\\/]/).at(-1)
 const libraryName=['拾集素材库','Reference 素材库'].includes(basename)?tr('素材库'):basename
 $('#lib').innerHTML='<span class="ellipsis">'+esc(libraryName)+'</span>'+icon('chevrons-up-down')
 $('#lib').title=libraryName+' · '+book.root
 let row=(k,i,name,n,depth=0,extra='')=>'<button class="navrow '+(page===k?'active':'')+'" style="padding-left:'+(11+depth*15)+'px" data-c="go" data-v="'+esc(k)+'" title="'+esc(name)+'">'+extra+icon(i)+'<span>'+esc(name)+'</span><small>'+n+'</small></button>'
 let preset=k=>row(k,navs[k][0],navs[k][1],k==='tags'?Object.keys(tags).length:inPage(k).length)
 let section=(title,c)=>'<div class="section">'+title+btn(c,'plus','','',c==='folder'?tr('新建文件夹'):tr('新建智能文件夹'))+'</div>'
 // An item filed in both a parent and a child is counted once in the parent.
 const children=new Map(),parents=new Map(),counts=new Map()
 for(const f of state.folders){
  const key=f.parent||''
  if(!children.has(key))children.set(key,[])
  children.get(key).push(f);parents.set(f.id,key)
 }
 for(const a of live){
  if(!a.folders.length)continue
  const visited=new Set()
  for(const id of a.folders){
   for(let k=id;k&&!visited.has(k);k=parents.get(k)){
    visited.add(k);counts.set(k,(counts.get(k)||0)+1)
   }
  }
 }
 const tree=(par='',depth=0)=>(children.get(par)||[]).map(f=>{
  const kids=children.has(f.id)
  return row(f.id,collapsed.has(f.id)?'folder-closed':'folder',f.name,counts.get(f.id)||0,depth,kids?'<b data-fold="'+f.id+'">'+(collapsed.has(f.id)?'›':'⌄')+'</b>':'')+(collapsed.has(f.id)?'':tree(f.id,depth+1))
 }).join('')
 $('#nav').innerHTML=['all','video','image','fav'].map(preset).join('')+section(tr('文件夹'),'folder')+tree()+
  (state.smart.length?section(tr('智能文件夹'),'smart')+state.smart.map(f=>row(f.id,'wand-sparkles',f.name,inPage(f.id).length)).join(''):'')
 $('#utility').innerHTML=preset('tags')+preset('trash')+btn('organize','ellipsis',tr('更多分类'),'navrow')
}
function render(searchOnly=false){
 stopHover()
 const position=searchOnly?null:visiblePosition()
 if(!searchOnly){
  searchText=new WeakMap()
  folderNames=new Map(state.folders.map(f=>[f.id,f.name]))
  live=items.filter(a=>!a.trash);tags=Object.create(null)
  for(let a of live)for(let t of a.tags)tags[t]=(tags[t]||0)+1
  nav()
 }
 $('#prev').disabled=!past.length;$('#next').disabled=!ahead.length
 $('h2').textContent=nameFor(page)
 let f={...filter,q:search.value.trim()}
 if(searchOnly&&!f.q)searchText=new WeakMap()
 const terms=termsFor(f)
 const source=page==='tags'?[]:inPage(page)
 let list=f.q||Object.keys(filter).length?source.filter(a=>matches(a,f,terms)):source.slice()
 if(similar&&byId.get(similar)){
  let base=byId.get(similar),sig=atob(base.sig)
  let sim=a=>{let b=atob(a.sig),n=0;for(let i=0;i<b.length;i++)n+=Math.abs(b.charCodeAt(i)-sig.charCodeAt(i));return n/64+distance(base.colors[0]||'#000000',a.colors[0]||'#000000')*.3}
  list=list.filter(a=>a.sig&&a.id!==base.id).map(a=>[sim(a),a]).sort((x,y)=>x[0]-y[0]).map(x=>x[1])
 }else if(order==='shuffle'){for(let i=list.length-1;i>0;i--){let j=Math.floor(Math.random()*(i+1));[list[i],list[j]]=[list[j],list[i]]}}
 else{
  const collator=['name','ext'].includes(order)?new Intl.Collator(I18n.code,{numeric:true}):null
  list.sort((a,b)=>(asc?1:-1)*(collator?collator.compare(a[order],b[order]):order==='w'?(displaySize(a)[0]||0)-(displaySize(b)[0]||0):(a[order]||0)-(b[order]||0)))
 }
 shown=list
 shownIndex=new Map();shownBytes=0
 for(let i=0;i<shown.length;i++){shownIndex.set(shown[i].id,i);shownBytes+=shown[i].size}
 sel=new Set([...sel].filter(id=>shownIndex.has(id)))
 let keys=Object.entries(filter).filter(([k,v])=>v&&k!=='tolerance')
 let labels={kind:tr('类型'),tag:tr('标签'),folder:tr('文件夹'),ext:tr('格式'),rating:tr('最低星级'),w:tr('最小宽度'),h:tr('最小高度'),days:tr('最近天数'),shape:tr('方向'),min:tr('最小 MB'),max:tr('最大 MB'),alpha:tr('透明通道'),fav:tr('收藏'),sec:tr('最短秒数'),color:tr('颜色')}
 let values={...typeNames,wide:tr('横向'),tall:tr('竖向'),square:tr('方形'),on:tr('是'),...Object.fromEntries(state.folders.map(f=>[f.id,f.name]))}
 $('#conditions').hidden=!(keys.length||similar||page==='trash'&&shown.length||page==='tags'&&Object.keys(tags).length)
 $('#conditions').innerHTML=keys.map(([k,v])=>btn('removeFilter','x',labels[k]+' · '+(k==='tag'?v:values[v]||v),'chip',tr('移除'),k)).join('')+(similar?btn('clear','x',tr('相似素材'),'chip'):'')+(keys.length?btn('smart','folder-plus',tr('保存为智能文件夹'))+btn('clear','',tr('清除')):'')+(page==='trash'&&shown.length?btn('empty','trash-2',tr('清空回收站'),'danger'):'')+(page==='tags'&&Object.keys(tags).length?btn('group','folder-plus',tr('标签分组')):'')
 $('[data-c=sort]').title=tr('排序')+' · '+orders[order];$('[data-c=layout]').innerHTML=icon(({grid:'layout-grid',masonry:'columns-3',list:'list'})[mode]);$('#searchBox kbd').hidden=!!search.value;$('#searchBox button').hidden=!search.value
 for(let k of ['filter','inspect'])$('[data-c="'+k+'"]').classList.toggle('active',k===mode||k==='filter'&&keys.length>0||k==='inspect'&&inspector)
 cardLayout=null
 view.className=mode+(localStorage.fit==='cover'?' cover':'');view.replaceChildren();view.style.height=''
 if(page==='tags'){
  const needle=search.value.toLowerCase()
  let names=Object.keys(tags).filter(t=>t.toLowerCase().includes(needle)).sort((a,b)=>tags[b]-tags[a])
  const matching=new Set(names)
  $('#total').textContent=names.length
  view.className='';let assigned=new Set()
  for(let g of [...state.groups,{name:tr('其他标签'),tags:names}]){
   let gs=g.tags.filter(t=>matching.has(t)&&!assigned.has(t));gs.forEach(t=>assigned.add(t))
   if(gs.length||g.id)view.insertAdjacentHTML('beforeend','<div class="row"><h3>'+esc(g.name)+'</h3>'+(g.id?btn('group','pencil','','',tr('编辑分组'),g.id)+btn('ungroup','x','','',tr('取消分组'),g.id):'')+'</div><div class="row wrap">'+gs.map(t=>'<button class="tagbox" data-c="go" data-v="tag:'+esc(t)+'">'+icon('tag')+esc(t)+'<small>'+tags[t]+'</small></button>').join('')+'</div>')
  }
  if(!names.length)empty(tr('还没有匹配的标签'),tr('选中素材，在右侧属性栏添加标签。'),btn('all','layout-grid',tr('查看全部素材'),'primary'))
 }else{
  $('#total').textContent=shown.length.toLocaleString(I18n.code)
  if(shown.length)view.classList.add('virtual')
  else if(search.value||keys.length||similar)empty(tr('未找到匹配的素材'),tr('试试其他关键词，或调整筛选条件。'),btn('clear','rotate-ccw',tr('清除条件'),'primary'))
  else if(['all','video','image'].includes(page)||folder())empty(tr('添加设计参考'),tr('将视频、照片或文件夹拖到这里'),btn('files','plus',tr('导入素材'),'primary')+btn('dir','folder-open',tr('文件夹')))
  else empty(tr('{0}中暂无素材',nameFor(page)),page==='trash'?tr('移入回收站的素材可以在这里恢复。'):tr('符合条件的素材会自动显示在这里。'),btn('all','layout-grid',tr('全部素材')))
 }
 paintLineup();selection();icons()
 if(view.classList.contains('virtual'))layoutCards(position)
}
function empty(title,text,buttons,other=''){view.className='empty';view.innerHTML='<div class="welcome"><img alt="" src="empty.svg"><h1>'+esc(title)+'</h1><p>'+text+'</p><div class="actions">'+buttons+'</div><div class="row">'+other+'</div></div>'}
function picture(a,big=false){
 const [w,h]=displaySize(a)
 let ratio=mode==='masonry'&&!big&&w&&h?'style="aspect-ratio:'+Math.max(.35,Math.min(3,w/h))+'"':''
 let content=a.thumb?'<img loading="lazy" decoding="async" draggable="false" src="'+src(a,true)+'">':icon(glyph[a.kind])
 if(a.kind==='video')content='<div class="video-plane" data-angle="'+videoAngle(a)+'">'+content+'</div>'
 const link=a.linked?'<span class="sourceLink'+(a.missing?' missing':'')+'" title="'+esc(tr(a.missing?'引用原件已移动或更改，请重新导入':'引用原件'))+'">'+icon(a.missing?'link-2-off':'link-2')+'</span>':''
 const queue=!big&&!a.trash&&!a.missing&&a.kind==='video'?btn('queue','columns-2','','toCompare'+(lineup.has(a.id)?' queued':''),tr(lineup.has(a.id)?'移出对比栏':'加入对比栏'),a.id):''
 return '<div class="pic '+a.kind+'" '+ratio+'>'+content+queue+link+'<em>'+esc(a.duration?time(a.duration):a.ext.toUpperCase())+'</em>'+(a.fav?icon('heart','fav'):'')+'</div>'
}
// Keep a viewport of extra cards on each side. Numeric positions also let us
// jump to arbitrary results without loading any intervening thumbnails.
let cardLayout=null,cardFrame=0,dragSource=null
function visiblePosition(){
 if(!cardLayout||(!scrollBox.scrollTop&&!sel.size))return null
 const y=scrollBox.scrollTop,end=y+scrollBox.clientHeight
 let first=null
 for(const node of view.children){
  const id=node.dataset.id,i=shownIndex.get(id),top=cardLayout.top[i]
  if(top>=end||top+cardLayout.height[i]<=y)continue
  const pos={id,offset:top-y}
  if(sel.has(id))return pos
  first??=pos
 }
 return y?first:null
}
function layoutCards(position){
 const width=scrollBox.clientWidth,size=+$('#size').value,n=shown.length
 // Match #view padding, card padding and the single-line caption in appearance.css.
 const available=Math.max(1,width-36),gap=mode==='masonry'?14:10
 const cols=mode==='list'?1:Math.max(1,Math.floor((available+gap)/(size+gap)))
 const cardWidth=(available-(cols-1)*gap)/cols
 const top=new Float64Array(n),height=new Float32Array(n),column=new Uint16Array(n)
 const bottoms=new Float64Array(cols).fill(4)
 let row=4,bottom=4
 for(let i=0;i<n;i++){
  const a=shown[i]
  let col=i%cols
  if(mode==='masonry'){
   // Always place into the shortest column so top[] stays sorted.
   for(let j=0;j<cols;j++)if(bottoms[j]<bottoms[col])col=j
   const [w,h]=displaySize(a)
   top[i]=bottoms[col]
   height[i]=(cardWidth-8)/(w&&h?Math.max(.35,Math.min(3,w/h)):1.25)+38
   bottoms[col]=top[i]+height[i]+10
  }else{
   if(!col&&i)row=bottom+(mode==='grid'?12:0)
   top[i]=row
   height[i]=mode==='list'?69:(cardWidth-8)*(a.kind==='video'?9:10)/16+38
  }
  bottom=Math.max(bottom,top[i]+height[i]);column[i]=col
 }
 cardLayout={width,size,cols,cardWidth,gap,top,height,column}
 view.style.height=Math.ceil(bottom+16)+'px'
 const i=position&&shownIndex.get(position.id)
 if(i!=null)scrollBox.scrollTop=top[i]-Math.min(scrollBox.clientHeight-1,Math.max(position.offset,1-height[i]))
 paintCards(true)
}
function paintCards(reflow=false){
 if(!cardLayout)return
 const {top,height,column,cardWidth,gap}=cardLayout
 const y=scrollBox.scrollTop,h=scrollBox.clientHeight,start=y-h,end=y+2*h
 // No card can be taller than a portrait thumbnail at the minimum aspect ratio.
 const earliest=start-(mode==='list'?69:cardWidth/.35+38)
 let lo=0,hi=shown.length
 while(lo<hi){const mid=(lo+hi)>>>1;if(top[mid]<earliest)lo=mid+1;else hi=mid}
 const existing=new Map()
 for(const node of [...view.children]){
  const i=shownIndex.get(node.dataset.id)
  if(top[i]>end||top[i]+height[i]<start){
   if(dragging.length&&node===dragSource)continue
   if(hoverClip&&node.contains(hoverClip))stopHover()
   node.remove()
  }else existing.set(i,node)
 }
 const template=document.createElement('template')
 let next=view.firstElementChild
 for(let i=lo;i<shown.length&&top[i]<=end;i++){
  if(top[i]+height[i]<start)continue
  let node=existing.get(i)
  if(!node){
   const a=shown[i]
   template.innerHTML='<div draggable="true" class="card '+(sel.has(a.id)?'selected':'')+'" data-id="'+a.id+'" title="'+esc(a.name)+'">'+picture(a)+'<div class="caption">'+(a.fps?'<small class="fps">'+(Math.round(a.fps*100)/100)+' fps</small>':'')+esc(a.name)+'</div><div class="meta">'+(a.w?displayDimensions(a)+'　':'')+bytes(a.size)+'<span class="rating">'+'★'.repeat(a.rating)+'</span></div></div>'
   node=template.content.firstElementChild
   icons(node)
   while(next&&shownIndex.get(next.dataset.id)<i)next=next.nextElementSibling
   view.insertBefore(node,next)
  }else if(!reflow)continue
  node.style.cssText='top:'+top[i]+'px;left:'+(18+column[i]*(cardWidth+gap))+'px;width:'+cardWidth+'px'
 }
}
function requestCards(){
 if(!cardLayout||cardFrame)return
 cardFrame=requestAnimationFrame(()=>{
  cardFrame=0
  if(!cardLayout)return
  if(cardLayout.width!==scrollBox.clientWidth||cardLayout.size!==+$('#size').value)layoutCards(visiblePosition())
  else paintCards()
 })
}
scrollBox.onscroll=requestCards
new ResizeObserver(requestCards).observe(scrollBox)
function paintLineup(){
 const tray=$('#lineup')
 for(const id of lineup)if(!byId.has(id)||byId.get(id).trash)lineup.delete(id)
 tray.hidden=!lineup.size
 tray.innerHTML='<strong>'+esc(tr('对比栏'))+'　'+lineup.size+' / 4</strong>'+
  [...lineup].map(id=>{
   const a=byId.get(id)
   return '<button data-c="queue" data-v="'+id+'" title="'+esc(a.name)+'"><img src="'+src(a,true)+'"><span class="ellipsis">'+esc(a.name)+'</span>'+icon('x')+'</button>'
  }).join('')+'<div class="grow"></div>'+btn('emptyQueue','eraser','','',tr('清空对比栏'))+btn('compare','columns-2',tr('同步对比'),'primary')
 if(!tray.hidden)icons(tray)
 for(const node of $$('.toCompare',view)){
  const active=lineup.has(node.dataset.v)
  node.classList.toggle('queued',active)
  node.title=tr(active?'移出对比栏':'加入对比栏')
 }
}
function selection(){
 $$('.card',view).forEach(el=>el.classList.toggle('selected',sel.has(el.dataset.id)))
 let list=chosen(),a=current(),multi=list.length>1
 $('[data-c=compare]').classList.toggle('ready',list.filter(a=>a.kind==='video').length>=2)
 $('#status').textContent=(list.length?tr('已选 {0} 项',list.length)+'　·　'+bytes(list.reduce((s,a)=>s+a.size,0)):page==='tags'?tr('{0} 个标签',Object.keys(tags).length):tr('{0} 项',shown.length)+'　·　'+bytes(shownBytes))
 info.hidden=!a||!inspector

 if(info.hidden)return
 const chips=(arr,key)=>'<div class="row wrap">'+arr.map(t=>btn(key,'x',key==='untag'?t:state.folders.find(f=>f.id===t)?.name||tr('文件夹'),'chip',tr('移除'),t)).join('')+'</div>'
 const prop=(s,t)=>'<div class="prop"><span>'+s+'</span>'+esc(t)+'</div>'
 info.innerHTML=(multi?'<h3>'+tr('已选 {0} 项',sel.size)+'</h3>'+btn('rename','pencil',tr('批量重命名')):'<div data-c="preview">'+picture(a,true)+'</div><input id="rename" value="'+esc(a.name)+'" title="'+esc(tr('名称'))+'">')+
 '<div class="row" style="margin:13px 0">'+[1,2,3,4,5].map(n=>btn('rate','star','','star '+(a.rating>=n?'lit':''),tr('{0} 星',n),n)).join('')+'<div class="grow"></div>'+btn('fav','heart','',a.fav?'heart':'',tr('收藏'))+btn('context','ellipsis','','',tr('更多'))+'</div>'+
 (a.trash?btn('restore','rotate-ccw',tr('恢复'),'primary')+btn('purge','trash-2',tr('永久删除'),'danger'):'<div class="row">'+btn('export','download',tr('导出'))+btn('assign','folder-plus',tr('归类'))+btn('delete','trash-2','','',tr('回收站'))+'</div>')+
 '<hr><label>'+esc(tr('标签'))+'</label>'+chips(unique(list.flatMap(x=>x.tags)),'untag')+'<input style="margin-top:7px" id="newTag" placeholder="'+esc(tr('输入标签，回车添加'))+'" list="tagList"><datalist id="tagList">'+opts(Object.fromEntries(Object.keys(tags).map(t=>[t,t])))+'</datalist><label>'+esc(tr('文件夹'))+'</label>'+chips(unique(list.flatMap(x=>x.folders)),'unfile')+btn('assign','plus',tr('添加到文件夹'),'muted')+
 (multi?'<p class="muted">'+esc(tr('标签与文件夹的操作将应用到全部选中项。'))+'</p>'+btn('batchNote','notebook-pen',tr('批量添加备注')):
 '<label>'+esc(tr('备注'))+'</label><textarea id="note" placeholder="'+esc(tr('记录想法、镜头或制作细节…'))+'">'+esc(a.note)+'</textarea><label>'+esc(tr('来源网址'))+'</label><div class="row"><input id="url" placeholder="https://" value="'+esc(a.url)+'">'+(a.url?btn('web','arrow-up-right','','',tr('访问网址')):'')+'</div>'+
 (a.colors.length?'<label>'+esc(tr('主色调 · 点击复制，右键筛选'))+'</label><div class="row">'+a.colors.map(c=>'<button data-c="color" data-v="'+c+'" title="'+c+'" class="swatch" style="background:'+c+'"></button>').join('')+'</div>':'')+
 (a.sig?btn('similar','scan-search',tr('查找相似素材')):'')+
 (a.marks.length?'<label>'+esc(tr('标注'))+'</label>'+a.marks.map((m,j)=>'<div class="row">'+btn('mark','map-pin',m.text.slice(0,14),'',m.text,j)+btn('delmark','x','','',tr('删除'),j)+'</div>').join(''):'')+
 '<hr>'+prop(tr('文件格式'),a.ext.toUpperCase())+(a.w?prop(tr('尺寸'),displayDimensions(a))+(videoAngle(a)?prop(tr('查看方向'),videoAngle(a)+'°'):''):'')+prop(tr('文件大小'),bytes(a.size))+(a.duration?prop(tr('时长'),time(a.duration)):'')+(a.fps?prop(tr('帧率'),a.fps+' fps'):'')+prop(tr('导入时间'),new Date(a.added).toLocaleString(I18n.code))+btn('show','folder-open',tr('在资源管理器中显示')))
 icons(info)
}

function pick(id,e={}){
 if(e.shiftKey&&shownIndex.has(anchor)&&shownIndex.has(id)){
  let i=shownIndex.get(anchor),j=shownIndex.get(id)
  sel=new Set(shown.slice(Math.min(i,j),Math.max(i,j)+1).map(a=>a.id))
 }else{
  if(!e.ctrlKey)sel.clear()
  if(sel.has(id))sel.delete(id);else sel.add(id)
  anchor=id
 }
 selection()
}
function focusId(id){
 const i=shownIndex.get(id)
 if(i===undefined||!cardLayout)return
 pick(id)
 if(cardLayout.width!==scrollBox.clientWidth)layoutCards(visiblePosition())
 const top=cardLayout.top[i],height=cardLayout.height[i],viewport=scrollBox.clientHeight
 if(top<scrollBox.scrollTop||height>=viewport)scrollBox.scrollTop=Math.floor(top)
 else if(top+height>scrollBox.scrollTop+viewport)scrollBox.scrollTop=Math.ceil(top+height-viewport)
 paintCards()
}
async function ingest(x){
 const dest=x.parent??parent()
 $('#progress').hidden=false;$('#progress span').textContent=tr('准备导入…')
 try{
  let r=await run('import',{...x,parent:dest,link:localStorage.importMode==='link'})
  if(!r)return
  await reload();go(dest||'all')
  if(r.ids.length)focusId(r.ids.at(-1))
  if(x.missing)r.errors.push(tr('{0} 个文件未提供本地路径，请先保存到本机再导入。',x.missing))
  if(!r.ids.length&&!r.errors.length&&!r.stopped)return toast(tr('未找到可导入的文件，请确认文件夹非空且不在素材库内部'))
  let msg=(r.stopped?tr('已停止，'):'')+tr('新增 {0} 项，合并重复 {1} 项',r.ids.length-r.duplicates,r.duplicates)
  if(r.errors.length)await confirmBox(msg+tr('，失败 {0} 项',r.errors.length),r.errors.slice(0,8).join('\n'),tr('关闭'))
  else toast(msg)
 }finally{$('#progress').hidden=true}
}
async function added(r){
 if(!r)return
 let dest=parent()||'all';await reload();go(dest);focusId(r.id);toast(r.duplicate?tr('库中已有相同内容'):tr('已保存到素材库'))
}
api.on('progress',s=>{$('#progress span').textContent=(s.n+1)+' / '+s.total+'　'+s.name;$('#progress progress').value=(s.n+1)/s.total})
api.on('refresh',m=>{toast(m);reload()})
async function link(url=''){
 let x=await modal(tr('添加网址'),'<label>'+esc(tr('网址或图片直链'))+'</label><input type="url" required name="url" value="'+esc(url)+'" placeholder="https://"><label>'+esc(tr('标题'))+'</label><input name="name" placeholder="'+esc(tr('默认使用网站域名'))+'"><label class="check"><input type="checkbox" name="image">'+esc(tr('下载图片原件'))+'</label>',tr('保存'))
 if(x)await added(await run('link',{...x,parent:parent()}))
}
function filterDialog(rules,smart=false,old){
 const f=rules
 let select=(label,k,data)=>'<div><label>'+label+'</label><select name="'+k+'">'+opts({'':tr('不限'),...data},f[k])+'</select></div>'
 let num=(label,k)=>'<div><label>'+label+'</label><input type="number" min="0" step="any" placeholder="'+esc(tr('不限'))+'" name="'+k+'" value="'+esc(f[k])+'"></div>'
 let check=(name,k)=>'<label class="check"><input type="checkbox" name="'+k+'" '+(f[k]?'checked':'')+'>'+name+'</label>'
 let form=(smart?'<input name="name" required placeholder="'+esc(tr('智能文件夹名称'))+'" value="'+esc(old?.name)+'"><label>'+esc(tr('关键词'))+'</label><input name="q" placeholder="'+esc(tr('可留空'))+'" value="'+esc(f.q)+'">':'')+
 '<div class="pair">'+select(tr('素材类型'),'kind',typeNames)+select(tr('文件格式'),'ext',Object.fromEntries(unique(live.map(a=>a.ext)).sort().map(t=>[t,t.toUpperCase()])))+select(tr('标签'),'tag',Object.fromEntries(Object.keys(tags).map(t=>[t,t])))+select(tr('文件夹'),'folder',Object.fromEntries(state.folders.map(f=>[f.id,pathName(f)])))+select(tr('最低星级'),'rating',{1:tr('一星'),2:tr('二星'),3:tr('三星'),4:tr('四星'),5:tr('五星')})+select(tr('画面方向'),'shape',{wide:tr('横向'),tall:tr('竖向'),square:tr('正方形')})+num(tr('最小宽度 · px'),'w')+num(tr('最小高度 · px'),'h')+num(tr('最小体积 · MB'),'min')+num(tr('最大体积 · MB'),'max')+num(tr('最近导入 · 天'),'days')+num(tr('最短时长 · 秒'),'sec')+'</div><div class="row wrap">'+check(tr('仅收藏'),'fav')+check(tr('含透明通道'),'alpha')+check(tr('主色调'),'useColor')+'<input name="color" type="color" value="'+esc(f.color||'#6854e8')+'"></div><div class="row">'+esc(tr('颜色容差'))+' <input type="range" min="10" max="190" name="tolerance" value="'+(f.tolerance||85)+'"></div>'
 return modal(smart?tr('智能文件夹'):tr('组合筛选'),form,smart?tr('保存'):tr('应用筛选'),d=>{
  let use=$('[name=useColor]',d);use.checked=!!f.color;$('[name=color]',d).oninput=()=>use.checked=true
 }).then(async x=>{
  if(!x)return
  if(!x.useColor)delete x.color
  delete x.useColor
  let name=x.name;delete x.name
  if(smart){
   let id=old?.id||uid(),entry={id,name,rules:x}
   if(old)Object.assign(old,entry);else state.smart.push(entry)
   await saveState();go(id)
  }else{if(page==='tags')go('all');filter=x;render()}
 })
}
const quickLooks=$('#quickLooks')
quickLooks.addEventListener('beforetoggle',e=>{
 if(e.newState!=='open')return
 stopHover()
 quickLooks.innerHTML='<h2>'+esc(tr('外观'))+'</h2>'+Appearance.fields(tr)
 Appearance.bind(quickLooks,true)
})
const importHint=()=>tr(localStorage.importMode==='link'?'松开鼠标，引用照片和视频':'松开鼠标，复制到素材库')
function storageFields(){
 const options={0:tr('关闭帧缓存'),128:'128 MiB',256:'256 MiB',512:'512 MiB',1024:'1 GiB',2048:'2 GiB',4096:'4 GiB',8192:'8 GiB'}
 const budget=book.cacheMiB??1024
 options[budget]??=budget+' MiB'
 return '<details id="storage"><summary>'+esc(tr('存储与缓存'))+'</summary>'+
  '<label>'+esc(tr('照片和视频导入方式'))+'<select name="importMode">'+opts({copy:tr('复制到素材库'),link:tr('引用原件')},localStorage.importMode)+'</select></label>'+
  '<p>'+esc(tr('引用不复制原件，移动或修改后需重新导入。自动收集和其他格式仍会复制。'))+'</p>'+
  '<label>'+esc(tr('每个库的原尺寸帧缓存上限'))+'<select name="budgetMiB">'+opts(options,budget)+'</select></label>'+
  '<p>'+esc(tr('上限越小，拖动时可用的缓存帧越少。清理仅移除闲置帧缓存，原件和缩略图不受影响。'))+'</p>'+
  '<div class="row wrap"><span id="usage" role="status"></span><button id="clearCache" type="button" disabled>'+esc(tr('清理闲置缓存'))+'</button></div></details>'
}
function bindStorage(box){
 const panel=$('#storage',box),status=$('#usage',panel),clear=$('#clearCache',panel)
 let pending=false,used=0
 async function update(action){
  if(pending)return
  pending=clear.disabled=true
  status.textContent='…'
  try{
   const result=await run(action)
   status.textContent=(action==='cacheClear'?tr('已释放 {0}',bytes(Math.max(0,used-result.bytes)))+' · ':'')+tr('当前库已用 {0}',bytes(result.bytes))
   used=result.bytes
   clear.disabled=result.files<=result.activeFiles
  }catch(e){status.textContent=e.message}
  finally{pending=false}
 }
 panel.ontoggle=()=>{if(panel.open)update('cacheUsage')}
 clear.onclick=()=>update('cacheClear')
}
async function settings(){
 const content='<h3>'+tr('外观')+'</h3>'+Appearance.fields(tr)+
  '<div class="pair"><label>'+tr('语言')+'<select id="language" name="language">'+opts(I18n.languages,I18n.code)+'</select></label>'+
  '<label>'+tr('缩略图')+'<select name="fit">'+opts({contain:tr('完整显示'),cover:tr('填充裁切')},localStorage.fit)+'</select></label></div>'+
  storageFields()+'<details><summary>'+esc(tr('自动收集新文件'))+'</summary><p>'+esc(state.watch||tr('未开启。开启后将复制指定目录中新添加的文件。'))+'</p><div class="row wrap">'+btn('watch','folder',tr('选择目录'))+(state.watch?btn('unwatch','x',tr('关闭监控')):'')+'</div></details><details><summary>'+esc(tr('浏览器采集'))+'</summary><p>'+esc(tr('在 Chrome 或 Edge 的扩展管理页开启开发者模式，加载下方目录中的扩展。启用采集后，Arcluva 会监控下载目录下的「Reference 采集」。'))+'</p><div class="row wrap">'+btn('extension','puzzle',tr('打开扩展目录'))+btn('extwatch','download',tr('启用采集'))+'</div></details><p class="muted about">Arcluva 1.5.0　·　'+tr('数据保存在本机')+'<br>'+esc(book.root)+'</p>'
 const x=await modal(tr('偏好设置'),content,tr('保存'),box=>{Appearance.bind(box,false);bindStorage(box)})
 if(!x){Appearance.restore();return}
 if(+x.budgetMiB!==book.cacheMiB){
  try{book.cacheMiB=(await run('cacheSet',{budgetMiB:+x.budgetMiB})).budgetMiB}
  catch(e){Appearance.restore();throw e}
 }
 localStorage.importMode=x.importMode
 $('#drop').textContent=importHint()
 Appearance.commit(x)
 localStorage.fit=x.fit
 if(x.language!==I18n.code)await changeLanguage(x.language)
 else view.classList.toggle('cover',x.fit==='cover')
}
function context(e){
 let a=current()
 if(!a)return
 popup(e,a.trash?[['restore','rotate-ccw',tr('恢复')],['purge','trash-2',tr('永久删除'),'','danger']]:[
 ['preview','expand',tr('预览　Space')],a.kind==='video'&&['compare','columns-2',tr('同步对比')],['video','image'].includes(a.kind)&&['board','panels-top-left',tr('参考画板')],['video','image'].includes(a.kind)&&['float','picture-in-picture-2',tr('悬浮窗')],['inspect','panel-right',tr('素材信息　Tab')],chosen().every(x=>x.kind==='video')&&['rotateSelection','rotate-cw',sel.size>1?tr('批量顺时针旋转 90°'):tr('顺时针旋转 90°')],['file','external-link',tr('使用系统程序打开')],['show','folder-open',tr('显示原件')],['copyPath','copy',tr('复制原件路径')],a.kind==='image'&&['copy','image',tr('复制图片')],a.sig&&['similar','scan-search',tr('查找相似素材')],'-',
 ['fav','heart',a.fav?tr('取消收藏'):tr('加入收藏')],['rename','pencil',sel.size>1?tr('批量重命名'):tr('重命名')],['tag','tag',tr('添加标签')],['assign','folder-plus',tr('添加到文件夹')],folder()&&['unfile','folder-minus',tr('移出当前文件夹'),page],['export','download',tr('导出 / 转换格式')],'-',['delete','trash-2',tr('移入回收站'),'','danger']])
}
const split=s=>unique(s.split(/[,，\n、]/).map(x=>x.trim()))
async function command(c,v,e){
 let a=current(),id=a?.id,ids=[...sel]
 if(c.startsWith('pv-'))return previewAction(c.slice(3),v,e)
 switch(c){
  case 'queue':
   if(lineup.has(v))lineup.delete(v)
   else if(lineup.size>=4)return toast(tr('最多同时对比 4 段视频'))
   else lineup.add(v)
   return paintLineup()
  case 'emptyQueue':lineup.clear();return paintLineup()
  case 'compare':case 'board':return workspace(c)
  case 'float':return run('float',{id})
  case 'language':return popup(e,Object.entries(I18n.languages).map(([code,label])=>['setLanguage',code===I18n.code?'check':'globe',label,code]))
  case 'setLanguage':return changeLanguage(v)
  case 'rotateSelection':return rotateVideos(ids,90)
  case 'go':return go(v)
  case 'all':return go('all')
  case 'prev':if(past.length){ahead.push(page);go(past.pop(),false)}return
  case 'next':if(ahead.length){past.push(page);go(ahead.pop(),false)}return
  case 'min':case 'max':case 'close':case 'pin':{let r=await run('window',c);if(c==='pin')$('[data-c=pin]').classList.toggle('active',!!r);return}
  case 'sidebar':$('#rail').hidden=!$('#rail').hidden;return
  case 'inspect':
   if(!sel.size&&shown.length&&page!=='tags'){focusId(shown[0].id);if(inspector)return}
   inspector=!inspector;localStorage.details=inspector?'1':'0'
   $('[data-c=inspect]').classList.toggle('active',inspector)
   selection();return
  case 'grid':case 'masonry':case 'list':localStorage.mode=mode=c;render();return
  case 'bigger':case 'smaller':$('#size').value=+$('#size').value+(c==='bigger'?20:-20);return $('#size').oninput()
  case 'clearSearch':clearTimeout(searchTimer);search.value='';search.focus();scrollBox.scrollTop=0;render(true);return
  case 'clear':resetFilter();render();return
  case 'layout':return popup(e,[['grid','layout-grid',tr('网格')],['masonry','columns-3',tr('瀑布流')],['list','list',tr('列表')]].map(x=>[...x,'',mode===x[0]?'active':'']))
  case 'organize':return popup(e,[...['recent','week','stars','loose','untag'].map(k=>['go',navs[k][0],navs[k][1],k]),'-',['smart','folder-plus',tr('新建智能文件夹')]])
  case 'sort':return popup(e,[...Object.entries(orders).map(([k,t])=>['order',order===k?'check':'minus',t,k]),'-',['asc',asc?'check':'arrow-up',tr('升序')],['desc',!asc?'check':'arrow-down',tr('降序')]])
  case 'order':localStorage.order=order=v;render();return
  case 'asc':case 'desc':asc=c==='asc';localStorage.asc=asc?'1':'0';render();return
  case 'filter':return filterDialog(filter)
  case 'removeFilter':delete filter[v];render();return
  case 'smart':{let old=state.smart.find(x=>x.id===v);return filterDialog(old?.rules||{...filter,q:search.value},true,old)}
  case 'library':return popup(e,[...book.history.map(dir=>['switch',dir===book.root?'check':'library',dir,dir]),'-',['newlib','folder-plus',tr('新建素材库')],['switch','folder-open',tr('打开已有库')],['root','hard-drive',tr('打开库目录')],['dir','import',tr('导入 .library 素材库')]])
  case 'switch':case 'newlib':{
   if(v===book.root)return
   let name=c==='newlib'?await ask(tr('新建素材库'),tr('新素材库'),tr('下一步选择保存位置。')):''
   if(c==='newlib'&&!name)return
   if(await run('switch',{dir:v,name}))await reload(true)
   return
  }
  case 'root':case 'extension':return run('root',{extension:c==='extension'})
  case 'settings':return settings()
  case 'watch':case 'unwatch':case 'extwatch':{
   if(await run('watch',{off:c==='unwatch',extension:c==='extwatch'})){dlg.close();await reload();toast(c==='unwatch'?tr('监控已关闭'):tr('监控已开启'))}
   return
  }
  case 'help':return modal(tr('快捷键与使用说明'),[
    [tr('偏好设置'),'Ctrl + ,'],[tr('同步对比'),'C'],[tr('参考画板'),'B'],[tr('标注当前帧'),'K'],
    [tr('导入文件 / 导入目录'),'Ctrl O / Ctrl Shift O'],[tr('粘贴截图或链接'),'Ctrl V'],[tr('搜索 / 全选'),'Ctrl K / Ctrl A'],[tr('预览 / 关闭'),'Space / Esc'],[tr('切换素材'),'Alt + ← / →'],[tr('暂停 / 逐帧查看'),tr('Space / ← 或 →')],[tr('精细拖动时间轴'),tr('Shift + 拖动')],[tr('截帧 / 素材信息'),'S / Tab'],[tr('视频右转 / 左转'),'R / Shift + R'],[tr('标记循环起点 / 终点'),'I / O'],[tr('星级 / 收藏'),'0–5 / F'],[tr('重命名 / 标签'),'F2 / T'],[tr('移至回收站 / 撤销编辑'),'Del / Ctrl Z'],[tr('导出 / 复制图片'),'Ctrl E / Ctrl C'],[tr('向外拖出原件'),tr('按住 Alt 拖动')]
   ].map(([k,t])=>'<div class="prop">'+k+'<kbd>'+t+'</kbd></div>').join('')+'<p>'+esc(tr('按住 Ctrl 或 Shift 多选。右键素材、文件夹或标签可查看更多操作。原件以内部编号存放，导出可还原素材名称。'))+'</p>',null)
  case 'collect':return popup(e,[['files','file-plus',tr('导入文件')],['dir','folder-open',tr('导入文件夹')],['paste','clipboard',tr('粘贴图片或链接')],['capture','scan',tr('区域截图')],['link','link',tr('网址 / 在线图片')],['settings','puzzle',tr('自动收集与浏览器扩展')]])
  case 'files':case 'dir':return ingest({dir:c==='dir'})
  case 'cancel':return run('cancel')
  case 'capture':return screenshot()
  case 'paste':{let r=await run('clipboard',{parent:parent()});if(r.id)return added(r);if(/^https?:\/\//i.test(r.text))return link(r.text);return toast(tr('请先复制图片或网址'))}
  case 'link':return link()
  case 'preview':if(a)return preview(id)
   return
  case 'context':return context(e)
  case 'web':return run('web',{url:a.url})
  case 'file':case 'show':return run('file',{id,show:c==='show'})
  case 'copyPath':await run('copyPath',{ids});return toast(tr('已复制文件路径'))
  case 'copy':await run('copy',{id});return toast(tr('已复制图片'))
  case 'export':{
   let x=await modal(tr('导出 {0} 项',ids.length),'<label>'+esc(tr('图片格式'))+'</label><select name="format">'+opts({'':tr('保留原件'),jpg:'JPEG',png:'PNG',webp:'WebP',avif:'AVIF'})+'</select><label>'+esc(tr('转换后最大宽度（像素）'))+'</label><input type="number" name="width" min="1" max="32000" placeholder="'+esc(tr('保持原尺寸'))+'"><label>'+esc(tr('转换质量'))+'</label><input type="range" min="10" max="100" name="quality" value="90"><p>'+esc(tr('非图片按原格式导出，同名文件自动编号。'))+'</p>',tr('选择导出位置'))
   if(!x)return
   let r=await run('export',{...x,ids});if(r)r.errors.length?await confirmBox(tr('已导出 {0} 项',r.count),r.errors.slice(0,5).join('\n'),tr('关闭')):toast(tr('已导出 {0} 项',r.count))
   return
  }
  case 'fav':return update(()=>({fav:!a.fav}))
  case 'rate':return update(()=>({rating:a.rating===+v&&sel.size===1?0:+v}))
  case 'tag':{let s=await ask(tr('添加标签'),'',tr('多个标签用逗号分隔'));if(s)return addTags(s);return}
  case 'untag':return update(a=>({tags:a.tags.filter(t=>t!==v)}))
  case 'batchNote':{let text=await ask(tr('追加备注'));if(text)return update(a=>({note:[a.note,text].filter(Boolean).join('\n')}));return}
  case 'unfile':return update(a=>({folders:a.folders.filter(t=>t!==v)}))
  case 'assign':{
   let x=await modal(tr('添加到文件夹'),state.folders.map(f=>'<label class="check"><input type="checkbox" name="'+f.id+'">'+esc(pathName(f))+'</label>').join('')+'<label>'+esc(tr('或新建文件夹'))+'</label><input name="new" placeholder="'+esc(tr('输入新文件夹名称'))+'">',tr('添加'))
   if(!x)return
   let folders=Object.keys(x).filter(k=>k!=='new')
   if(x.new.trim()){let id=uid();state.folders.push({id,parent:'',name:x.new.trim()});folders.push(id);await saveState()}
   return update(a=>({folders:unique([...a.folders,...folders])}),ids)
  }
  case 'folder':{let name=await ask(v?tr('新建子文件夹'):tr('新建文件夹'));if(!name)return;let id=uid();state.folders.push({name,id,parent:v||''});collapsed.delete(v);await saveState();go(id);return}
  case 'renameFolder':{let f=state.folders.find(f=>f.id===v),name=await ask(tr('重命名文件夹'),f.name);if(name){f.name=name;await saveState()}return}
  case 'removeFolder':{
   if(!await confirmBox(tr('删除「{0}」？',nameFor(v)),tr('同时移除子文件夹。素材仍保留在库中。'),tr('删除')))return
   let keys=descendants(v)
   state.folders=state.folders.filter(f=>!keys.has(f.id));state.smart=state.smart.filter(f=>!keys.has(f.id))
   await patch(items.filter(a=>a.folders.some(k=>keys.has(k))).map(a=>({id:a.id,folders:a.folders.filter(k=>!keys.has(k))})),false)
   await saveState();undo=[];go('all');return
  }
  case 'renameTag':case 'deleteTag':{
   let t=c==='renameTag'?await ask(tr('重命名标签'),v):await confirmBox(tr('移除标签「{0}」？',v),tr('将从所有素材移除此标签。'),tr('移除'))?'':null
   if(t==null||t===v||!t&&c==='renameTag')return
   let rename=arr=>unique(arr.map(x=>x===v?t:x))
   for(let g of state.groups)g.tags=rename(g.tags)
   for(let s of state.smart)if(s.rules.tag===v&&t)s.rules.tag=t
   await patch(items.filter(a=>a.tags.includes(v)).map(a=>({id:a.id,tags:rename(a.tags)})),false);await saveState();go('tags');return
  }
  case 'group':{
   let g=state.groups.find(g=>g.id===v),x=await modal(tr('标签分组'),'<input name="name" placeholder="'+esc(tr('分组名称'))+'" required value="'+esc(g?.name)+'">'+Object.keys(tags).map((t,i)=>'<label class="check"><input name="t'+i+'" type="checkbox" value="'+esc(t)+'" '+(g?.tags.includes(t)?'checked':'')+'>'+esc(t)+'</label>').join(''))
   if(x){let {name,...set}=x;state.groups=state.groups.filter(s=>s.id!==v);state.groups.unshift({id:v||uid(),name,tags:Object.values(set)});await saveState()}return
  }
  case 'ungroup':state.groups=state.groups.filter(g=>g.id!==v);return saveState()
  case 'rename':{
   if(sel.size===1){let name=await ask(tr('重命名'),a.name);if(name)return update(()=>({name}));return}
   let x=await modal(tr('批量重命名'),'<label>'+esc(tr('名称模板'))+'</label><input name="tpl" value="'+esc(tr('素材_{n}'))+'" required><label>'+esc(tr('起始编号'))+'</label><input name="start" type="number" min="0" required value="1"><p>'+esc(tr('{n} 表示三位序号，{name} 表示原名称，{ext} 表示格式。'))+'</p>',tr('重命名'))
   if(x)return patch(ids.map((id,i)=>({id,name:x.tpl.replaceAll('{n}',String(i+ +x.start).padStart(3,'0')).replaceAll('{ext}',byId.get(id).ext).replaceAll('{name}',byId.get(id).name)})))
   return
  }
  case 'delete':case 'restore':await update(()=>({trash:c==='delete'}));return toast(c==='delete'?tr('已移到回收站 · Ctrl Z 撤销'):tr('已恢复'))
  case 'empty':case 'purge':{
   if(c==='empty')ids=items.filter(a=>a.trash).map(a=>a.id)
   if(await confirmBox(tr('永久删除 {0} 项？',ids.length),tr('此操作无法撤销。只会删除库内副本。'),tr('永久删除'))){await run('purge',ids);undo=[];await reload()}return
  }
  case 'color':await run('copy',{text:v});return toast(tr('已复制 {0}',v))
  case 'colorSearch':go('all');filter={color:v,tolerance:85};render();return
  case 'similar':go('all');similar=id;render();return
  case 'mark':return preview(id,a.marks[+v])
  case 'delmark':return update(a=>({marks:a.marks.filter((_,i)=>i!==+v)}))
 }
}
function addTags(text){return update(a=>({tags:unique(a.tags.concat(split(text)))}))}

document.addEventListener('pointerdown',e=>{if(!menu.contains(e.target))menu.hidden=true})
document.addEventListener('click',e=>{
 let b=e.target.closest('[data-c]'),f=e.target.dataset.fold
 if(f){collapsed.has(f)?collapsed.delete(f):collapsed.add(f);nav();icons();return}
 if(b){let {c,v}=b.dataset;if(menu.contains(b))menu.hidden=true;if(dlg.contains(b))e.preventDefault();command(c,v||'',e);return}
 let el=e.target.closest('[data-id]')
 if(el)pick(el.dataset.id,e)
 else if(scrollBox.contains(e.target)){sel.clear();selection()}
})
document.addEventListener('contextmenu',e=>{
 if(dlg.open||!light.hidden||e.target.closest('input,textarea'))return
 e.preventDefault()
 let el=e.target.closest('[data-id]'),b=e.target.closest('[data-c]'),v=b?.dataset.v
 if(el){if(!sel.has(el.dataset.id))pick(el.dataset.id);return context(e)}
 if(b?.dataset.c==='color')return command('colorSearch',v)
 if(v?.startsWith('tag:'))return popup(e,[['renameTag','pencil',tr('重命名标签'),v.slice(4)],['deleteTag','trash',tr('移除标签'),v.slice(4),'danger']])
 if(state.folders.some(f=>f.id===v))return popup(e,[['folder','folder-plus',tr('新建子文件夹'),v],['renameFolder','pencil',tr('重命名'),v],['removeFolder','trash-2',tr('删除文件夹'),v,'danger']])
 if(state.smart.some(f=>f.id===v))return popup(e,[['smart','pencil',tr('编辑规则'),v],['removeFolder','trash-2',tr('删除智能文件夹'),v,'danger']])
 if(scrollBox.contains(e.target))command('collect','',e)
})
view.ondblclick=e=>{if(e.target.closest('button'))return;let el=e.target.closest('[data-id]');if(el)preview(el.dataset.id)}
let hoverTimer,hoverClip
function stopHover(){
 clearTimeout(hoverTimer)
 if(!hoverClip)return
 const video=hoverClip
 hoverClip=null
 const card=video.closest('.card')
 if(card)card.onmousemove=null
 video.onseeked=null;video.pause();video.removeAttribute('src');video.load();video.remove()
}
window.addEventListener('blur',stopHover)
view.onmouseover=e=>{
 const el=e.target.closest('.card')
 if(!el||el.contains(e.relatedTarget))return
 stopHover()
 const a=byId.get(el.dataset.id),pic=$('.pic',el)
 if(a.kind==='video'&&!a.missing)hoverTimer=setTimeout(()=>{
  if(!el.isConnected||!el.matches(':hover')||!light.hidden||dlg.open||quickLooks.matches(':popover-open')||document.hidden||dragging.length)return
  const video=hoverClip=document.createElement('video')
  video.muted=true;video.loop=true;video.src=src(a)
  $('.video-plane',pic).append(video)
  video.play().catch(()=>{if(video===hoverClip)stopHover()})
  let latest=null
  function seek(){
   if(video.seeking||latest==null)return
   video.currentTime=latest;latest=null
  }
  video.onseeked=seek
  el.onmousemove=ev=>{
   if(!ev.shiftKey||!Number.isFinite(video.duration))return
   const rect=pic.getBoundingClientRect()
   latest=Math.min(1,Math.max(0,(ev.clientX-rect.left)/rect.width))*video.duration
   seek()
  }
 },300)
 if(a.ext==='gif'&&$('img',pic))$('img',pic).src=src(a)
}
view.onmouseout=e=>{
 const el=e.target.closest('.card');if(!el||el.contains(e.relatedTarget))return
 stopHover()
 const a=byId.get(el.dataset.id);if(a?.ext==='gif'&&$('img',el))$('img',el).src=src(a,true)
}
view.ondragstart=e=>{
 stopHover()
 let card=e.target.closest('[data-id]');if(!card)return
 let id=card.dataset.id;if(!sel.has(id))pick(id)
 dragging=[...sel]
 if(e.altKey){e.preventDefault();api.drag(dragging);dragging=[];return}
 dragSource=card
 e.dataTransfer.setData('application/x-shiji',dragging.join(','));e.dataTransfer.effectAllowed='copy'
}
function clearDrop(){dragging=[];dragSource=null;requestCards();$('#drop').hidden=true;$$('.hover').forEach(t=>t.classList.remove('hover'))}
document.ondragend=clearDrop
api.onFiles(({paths,missing,folder:target,url})=>{
 clearDrop()
 if(dlg.open||!light.hidden)return
 if(paths.length){
  const dest=state.folders.some(f=>f.id===target)?target:target==='all'?'':parent()
  ingest({paths,parent:dest,missing}).catch(e=>toast(e.message))
 }else if(/^https?:\/\//i.test(url))link(url)
 else toast(tr('未取得文件路径，请从资源管理器拖入本地文件，或按 Ctrl+O 导入'))
})
document.ondragover=e=>{
 e.preventDefault()
 if(e.dataTransfer.types.includes('Files')){
  dragging=[]
  e.dataTransfer.dropEffect='copy'
 }
 if(dragging.length){let b=e.target.closest('.navrow');$$('.hover').forEach(t=>t.classList.remove('hover'));b?.classList.add('hover')}
 else if(!dlg.open&&light.hidden){
  const target=e.target.closest('.navrow')?.dataset.v
  const dest=state.folders.find(f=>f.id===target)||(target==='all'?null:folder())
  const label=dest?tr('松开鼠标，导入「{0}」',dest.name):importHint()
  const overlay=$('#drop')
  if(overlay.textContent!==label)overlay.textContent=label
  overlay.hidden=false
 }
}
document.ondragleave=e=>{if(!e.relatedTarget)$('#drop').hidden=true}
document.ondrop=async e=>{
 e.preventDefault();$('#drop').hidden=true
 if(dlg.open||!light.hidden)return
 let v=e.target.closest('.navrow')?.dataset.v
 if(dragging.length){
  let ids=dragging;clearDrop()
  const space=e.target.closest('#spaces button')?.dataset.c
  if(space==='compare'||space==='board')return workspace(space)
  if(v==='fav')return update(()=>({fav:true}),ids)
  if(v==='trash')return update(()=>({trash:true}),ids)
  if(state.folders.some(f=>f.id===v))return update(a=>({folders:unique(a.folders.concat(v))}),ids)
  return
 }
 let url=e.dataTransfer.getData('text/uri-list')||e.dataTransfer.getData('text/plain')
 if(/^https?:\/\//i.test(url))return link(url)
}
info.onchange=e=>{
 let k={rename:'name',url:'url',note:'note'}[e.target.id]
 if(k)update(()=>({[k]:e.target.value}))
}
info.onkeydown=e=>{
 if(e.isComposing)return
 if(e.key==='Enter'&&e.target.id==='newTag'&&e.target.value.trim()){e.preventDefault();addTags(e.target.value).then(()=>$('#newTag')?.focus())}
 else if(e.key==='Enter'&&e.target.tagName==='INPUT')e.target.blur()
}
let searchTimer
function searchChanged(e){
 clearTimeout(searchTimer)
 $('#searchBox kbd').hidden=!!search.value
 $('#searchBox button').hidden=!search.value
 if(e?.isComposing)return
 searchTimer=setTimeout(()=>{scrollBox.scrollTop=0;render(true)},100)
}
search.oninput=search.oncompositionend=searchChanged
search.oncompositionstart=()=>clearTimeout(searchTimer)
document.addEventListener('keydown',async e=>{
 if(dlg.open||e.isComposing||quickLooks.matches(':popover-open'))return
 let k=/^Key[A-Z]$/.test(e.code)?e.code.slice(3).toLowerCase():e.key.toLowerCase(),ctrl=e.ctrlKey
 if(ctrl&&e.code==='Comma'&&light.hidden){e.preventDefault();menu.hidden=true;return settings()}
 if(k==='escape'&&!menu.hidden){menu.hidden=true;return}
 if(!light.hidden)return previewKeys(e)
 if(!e.ctrlKey&&!e.altKey&&!e.target.closest('input,textarea,[contenteditable]')&&['KeyB','KeyC'].includes(e.code)){e.preventDefault();return workspace(e.code==='KeyC'?'compare':'board')}
 if(e.target.closest('input,textarea,select,[contenteditable]')){
  if(k==='escape'){if(e.target===search&&search.value)command('clearSearch');e.target.blur()}return
 }
 if(ctrl){
  if(k==='k'||k==='f'){e.preventDefault();search.focus();search.select();return}
  if(k==='a'&&page!=='tags'){e.preventDefault();sel=new Set(shown.map(a=>a.id));selection();return}
  if(k==='o')return command(e.shiftKey?'dir':'files')
  if(k==='v')return command('paste')
  if(k==='z'&&undo.length){await patch(undo.pop(),false);return toast(tr('已撤销'))}
  if(k==='e'&&sel.size)return command('export')
  if(k==='c'&&sel.size)return command(current().kind==='image'?'copy':'copyPath')
  return
 }
 if(k==='tab'&&!e.shiftKey&&sel.size){e.preventDefault();return command('inspect')}
 if(k==='escape'){if(sel.size){sel.clear();selection()}else command('clear');return}
 if(page==='tags'||!shown.length)return
 if(k.startsWith('arrow')){
  e.preventDefault()
  let cols=1
  if(mode==='grid'&&(k==='arrowup'||k==='arrowdown'))cols=cardLayout.cols
  let i=shownIndex.get(current()?.id)??-1
  if(mode==='masonry'&&i>=0){
   const {column,top,height,cols}=cardLayout
   if(k==='arrowup'||k==='arrowdown'){
    const step=k==='arrowup'?-1:1
    for(let j=i+step;j>=0&&j<shown.length;j+=step)if(column[j]===column[i])return focusId(shown[j].id)
    return
   }
   const col=column[i]+(k==='arrowleft'?-1:1)
   if(col>=0&&col<cols){
    const y=top[i]+height[i]/2
    let j=i
    while(j>0&&(column[j]!==col||top[j]>y))j--
    let nearest=-1,distance=Infinity
    for(;j<shown.length;j++)if(column[j]===col){
     const gap=Math.max(top[j]-y,y-top[j]-height[j],0)
     if(gap<distance){distance=gap;nearest=j}
     if(top[j]>=y||gap===0)break
    }
    if(nearest>=0)return focusId(shown[nearest].id)
   }
  }
  focusId(shown[Math.max(0,Math.min(shown.length-1,i<0?0:i+({arrowleft:-1,arrowright:1,arrowdown:cols,arrowup:-cols}[k])))]?.id);return
 }
 if(!sel.size)return
 if(/^[0-5]$/.test(k))return update(()=>({rating:+k}))
 let c=({' ':'preview',enter:'preview',delete:page==='trash'?'purge':'delete',f:'fav',t:'tag',f2:'rename'})[k]
 if(c){e.preventDefault();command(c)}
})
$('#size').value=localStorage.size||264
$('#size').oninput=()=>{document.documentElement.style.setProperty('--size',$('#size').value+'px');localStorage.size=$('#size').value;requestCards()}
$('#size').oninput();applyLanguage(api.language);icons();reload()
