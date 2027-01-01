'use strict'
const {tr}=I18n
function applyLanguage(code){
 I18n.set(code)
 document.documentElement.lang=code
 document.title='Reference · '+tr('设计参考')
 for(const el of $$('[data-i18n]'))el.textContent=tr(el.dataset.i18n)
 for(const prop of ['title','placeholder']){
  const attr='data-i18n-'+prop
  for(const el of $$('['+attr+']'))el.setAttribute(prop,tr(el.getAttribute(attr)))
 }
 $('[data-c=language]').title=tr('语言')+' · '+I18n.languages[code]
 updateLabels()
}
async function changeLanguage(code){
 if(code!==I18n.code){
  await run('language',code)
  applyLanguage(code)
  $('#toast').hidden=true
  $('#drop').textContent=tr('松开鼠标，复制到素材库')
 }
 render()
}
const $=(s,el=document)=>el.querySelector(s),$$=(s,el=document)=>[...el.querySelectorAll(s)]
const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
const icon=(s,cls='')=>'<i class="'+cls+'" data-lucide="'+s+'"></i>',icons=()=>lucide.createIcons()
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
let book,state,items=[],live=[],byId=new Map(),shown=[],tags={},page='all',sel=new Set(),anchor='',past=[],ahead=[],filter={},order=localStorage.order||'added',asc=localStorage.asc==='1',mode=localStorage.mode||'grid',inspector=localStorage.details==='1',toastTimer,collapsed=new Set(),dragging=[],undo=[],similar='',cut=0
const dlg=$('dialog'),view=$('#view'),scrollBox=$('#scroll'),menu=$('#menu'),search=$('#search'),info=$('#info'),light=$('#light')
const current=()=>byId.get([...sel].at(-1)),chosen=()=>[...sel].map(id=>byId.get(id)).filter(Boolean),folder=()=>state.folders.find(x=>x.id===page),parent=()=>folder()?.id||''
const src=(a,thumb=false)=>'shelf://'+(thumb?'thumb':'file')+'/'+a.id
function toast(msg){clearTimeout(toastTimer);$('#toast').textContent=msg;$('#toast').hidden=false;toastTimer=setTimeout(()=>$('#toast').hidden=true,3600)}
window.addEventListener('unhandledrejection',e=>{console.error(e.reason);toast(String(e.reason?.message||e.reason).split('Error: ').at(-1))})
function modal(title,html,ok=tr('确定'),init){
 if(dlg.open)dlg.close()
 dlg.innerHTML='<form><h2>'+esc(title)+'</h2>'+html+'<div class="actions">'+(ok?'<button type="button" id="dismiss">'+esc(tr('取消'))+'</button>':'')+'<button class="primary" type="submit">'+esc(ok||tr('知道了'))+'</button></div></form>'
 dlg.showModal();icons()
 init?.(dlg)
 $('input:not([type=checkbox],[type=color])',dlg)?.select()
 return new Promise(resolve=>{
  dlg.onclose=()=>resolve(null)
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
 icons();menu.hidden=false
 let x=e.type==='contextmenu'?e.clientX:r?.left||e.clientX,y=e.type==='contextmenu'?e.clientY:(r?.bottom||e.clientY)+4
 menu.style.left=Math.max(5,Math.min(innerWidth-menu.offsetWidth-8,x))+'px'
 menu.style.top=Math.max(5,Math.min(innerHeight-menu.offsetHeight-8,y))+'px'
}
function setData(d){book=d;items=d.items;state=d.state;byId=new Map(items.map(a=>[a.id,a]))}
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
function matches(a,f){
 if(f.q){let txt=[a.name,a.ext,a.note,a.url,...a.tags,...a.marks.map(m=>m.text),...a.folders.map(id=>state.folders.find(s=>s.id===id)?.name)].join(' ').toLowerCase()
 if(!f.q.toLowerCase().trim().split(/\s+/).every(t=>txt.includes(t)))return false}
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
 let smart=state.smart.find(s=>s.id===k);if(smart)return live.filter(a=>matches(a,smart.rules))
 let ids=descendants(k);return live.filter(a=>a.folders.some(f=>ids.has(f)))
}
function resetFilter(){search.value='';filter={};similar=''}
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
 const tree=(par='',depth=0)=>state.folders.filter(f=>f.parent===par).map(f=>{
  let kids=state.folders.some(x=>x.parent===f.id)
  return row(f.id,collapsed.has(f.id)?'folder-closed':'folder',f.name,inPage(f.id).length,depth,kids?'<b data-fold="'+f.id+'">'+(collapsed.has(f.id)?'›':'⌄')+'</b>':'')+(collapsed.has(f.id)?'':tree(f.id,depth+1))
 }).join('')
 $('#nav').innerHTML=['all','video','image','fav'].map(preset).join('')+section(tr('文件夹'),'folder')+tree()+
  (state.smart.length?section(tr('智能文件夹'),'smart')+state.smart.map(f=>row(f.id,'wand-sparkles',f.name,inPage(f.id).length)).join(''):'')
 $('#utility').innerHTML=preset('tags')+preset('trash')+btn('organize','ellipsis',tr('更多分类'),'navrow')
}
function render(){
 live=items.filter(a=>!a.trash);tags=Object.create(null)
 for(let a of live)for(let t of a.tags)tags[t]=(tags[t]||0)+1
 nav();$('#prev').disabled=!past.length;$('#next').disabled=!ahead.length
 $('h2').textContent=nameFor(page)
 let f={...filter,q:search.value.trim()}
 let list=inPage(page).filter(a=>matches(a,f))
 if(similar&&byId.get(similar)){
  let base=byId.get(similar),sig=atob(base.sig)
  let sim=a=>{let b=atob(a.sig),n=0;for(let i=0;i<b.length;i++)n+=Math.abs(b.charCodeAt(i)-sig.charCodeAt(i));return n/64+distance(base.colors[0]||'#000000',a.colors[0]||'#000000')*.3}
  list=list.filter(a=>a.sig&&a.id!==base.id).map(a=>[sim(a),a]).sort((x,y)=>x[0]-y[0]).map(x=>x[1])
 }else if(order==='shuffle'){for(let i=list.length-1;i>0;i--){let j=Math.floor(Math.random()*(i+1));[list[i],list[j]]=[list[j],list[i]]}}
 else list.sort((a,b)=>(asc?1:-1)*(['name','ext'].includes(order)?a[order].localeCompare(b[order],I18n.code,{numeric:true}):order==='w'?(displaySize(a)[0]||0)-(displaySize(b)[0]||0):(a[order]||0)-(b[order]||0)))
 shown=list
 let ids=new Set(shown.map(x=>x.id));sel=new Set([...sel].filter(id=>ids.has(id)))
 let keys=Object.entries(filter).filter(([k,v])=>v&&k!=='tolerance')
 let labels={kind:tr('类型'),tag:tr('标签'),folder:tr('文件夹'),ext:tr('格式'),rating:tr('最低星级'),w:tr('最小宽度'),h:tr('最小高度'),days:tr('最近天数'),shape:tr('方向'),min:tr('最小 MB'),max:tr('最大 MB'),alpha:tr('透明通道'),fav:tr('收藏'),sec:tr('最短秒数'),color:tr('颜色')}
 let values={...typeNames,wide:tr('横向'),tall:tr('竖向'),square:tr('方形'),on:tr('是'),...Object.fromEntries(state.folders.map(f=>[f.id,f.name]))}
 $('#conditions').hidden=!(keys.length||similar||page==='trash'&&shown.length||page==='tags'&&Object.keys(tags).length)
 $('#conditions').innerHTML=keys.map(([k,v])=>btn('removeFilter','x',labels[k]+' · '+(k==='tag'?v:values[v]||v),'chip',tr('移除'),k)).join('')+(similar?btn('clear','x',tr('相似素材'),'chip'):'')+(keys.length?btn('smart','folder-plus',tr('保存为智能文件夹'))+btn('clear','',tr('清除')):'')+(page==='trash'&&shown.length?btn('empty','trash-2',tr('清空回收站'),'danger'):'')+(page==='tags'&&Object.keys(tags).length?btn('group','folder-plus',tr('标签分组')):'')
 $('[data-c=sort]').title=tr('排序')+' · '+orders[order];$('[data-c=layout]').innerHTML=icon(({grid:'layout-grid',masonry:'columns-3',list:'list'})[mode]);$('#searchBox kbd').hidden=!!search.value;$('#searchBox button').hidden=!search.value
 for(let k of ['filter','inspect'])$('[data-c="'+k+'"]').classList.toggle('active',k===mode||k==='filter'&&keys.length>0||k==='inspect'&&inspector)
 view.className=mode+(localStorage.fit==='cover'?' cover':'');view.innerHTML='';cut=0
 if(page==='tags'){
  let names=Object.keys(tags).filter(t=>t.toLowerCase().includes(search.value.toLowerCase())).sort((a,b)=>tags[b]-tags[a])
  $('#total').textContent=names.length
  view.className='';let assigned=new Set()
  for(let g of [...state.groups,{name:tr('其他标签'),tags:names}]){
   let gs=g.tags.filter(t=>names.includes(t)&&!assigned.has(t));gs.forEach(t=>assigned.add(t))
   if(gs.length||g.id)view.insertAdjacentHTML('beforeend','<div class="row"><h3>'+esc(g.name)+'</h3>'+(g.id?btn('group','pencil','','',tr('编辑分组'),g.id)+btn('ungroup','x','','',tr('取消分组'),g.id):'')+'</div><div class="row wrap">'+gs.map(t=>'<button class="tagbox" data-c="go" data-v="tag:'+esc(t)+'">'+icon('tag')+esc(t)+'<small>'+tags[t]+'</small></button>').join('')+'</div>')
  }
  if(!names.length)empty(tr('还没有匹配的标签'),tr('选中素材，在右侧属性栏添加标签。'),btn('all','layout-grid',tr('查看全部素材'),'primary'))
 }else{
  $('#total').textContent=shown.length.toLocaleString(I18n.code)
  if(shown.length)more()
  else if(search.value||keys.length||similar)empty(tr('未找到匹配的素材'),tr('试试其他关键词，或调整筛选条件。'),btn('clear','rotate-ccw',tr('清除条件'),'primary'))
  else if(['all','video','image'].includes(page)||folder())empty(tr('添加设计参考'),tr('将视频、照片或文件夹拖到这里'),btn('files','plus',tr('导入素材'),'primary')+btn('dir','folder-open',tr('文件夹')))
  else empty(tr('{0}中暂无素材',nameFor(page)),page==='trash'?tr('移入回收站的素材可以在这里恢复。'):tr('符合条件的素材会自动显示在这里。'),btn('all','layout-grid',tr('全部素材')))
 }
 selection();icons()
}
function empty(title,text,buttons,other=''){view.className='empty';view.innerHTML='<div class="welcome"><img src="empty.svg"><h1>'+esc(title)+'</h1><p>'+text+'</p><div class="actions">'+buttons+'</div><div class="row">'+other+'</div></div>'}
function picture(a,big=false){
 const [w,h]=displaySize(a)
 let ratio=mode==='masonry'&&!big&&w&&h?'style="aspect-ratio:'+Math.max(.35,Math.min(3,w/h))+'"':''
 let content=a.thumb?'<img loading="lazy" draggable="false" src="'+src(a,true)+'">':icon(glyph[a.kind])
 if(a.kind==='video')content='<div class="video-plane" data-angle="'+videoAngle(a)+'">'+content+'</div>'
 return '<div class="pic '+a.kind+'" '+ratio+'>'+content+'<em>'+esc(a.duration?time(a.duration):a.ext.toUpperCase())+'</em>'+(a.fav?icon('heart','fav'):'')+'</div>'
}
function more(){
 if(page==='tags')return
 let chunk=shown.slice(cut,cut+120);cut+=chunk.length
 view.insertAdjacentHTML('beforeend',chunk.map(a=>'<div draggable="true" class="card '+(sel.has(a.id)?'selected':'')+'" data-id="'+a.id+'" title="'+esc(a.name)+'">'+picture(a)+'<div class="caption">'+esc(a.name)+'</div><div class="meta">'+(a.w?displayDimensions(a)+'　':'')+bytes(a.size)+'<span class="rating">'+'★'.repeat(a.rating)+'</span></div></div>').join(''))
 icons()
}
scrollBox.onscroll=()=>{if(cut<shown.length&&scrollBox.scrollTop+scrollBox.clientHeight>scrollBox.scrollHeight-600)more()}
function selection(){
 $$('.card',view).forEach(el=>el.classList.toggle('selected',sel.has(el.dataset.id)))
 let list=chosen(),a=current(),multi=list.length>1
 $('#status').textContent=(list.length?tr('已选 {0} 项',list.length)+'　·　'+bytes(list.reduce((s,a)=>s+a.size,0)):page==='tags'?tr('{0} 个标签',Object.keys(tags).length):tr('{0} 项',shown.length)+'　·　'+bytes(shown.reduce((s,a)=>s+a.size,0)))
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
 icons()
}

function pick(id,e={}){
 if(e.shiftKey&&anchor&&shown.some(a=>a.id===anchor)){
  let i=shown.findIndex(a=>a.id===anchor),j=shown.findIndex(a=>a.id===id)
  sel=new Set(shown.slice(Math.min(i,j),Math.max(i,j)+1).map(a=>a.id))
 }else{
  if(!e.ctrlKey)sel.clear()
  if(sel.has(id))sel.delete(id);else sel.add(id)
  anchor=id
 }
 selection()
}
function focusId(id){
 if(!id)return
 let i=shown.findIndex(a=>a.id===id);if(i<0||page==='tags')return
 while(cut<=i)more()
 pick(id);$('[data-id="'+id+'"]',view)?.scrollIntoView({block:'nearest'})
}
async function ingest(x){
 const dest=x.parent??parent()
 $('#progress').hidden=false;$('#progress span').textContent=tr('准备导入…')
 try{
  let r=await run('import',{...x,parent:dest})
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
async function settings(){
 let x=await modal(tr('偏好设置'),'<label for="language">'+tr('语言')+'</label><select id="language" name="language">'+opts(I18n.languages,I18n.code)+'</select><label>'+esc(tr('外观'))+'</label><select name="theme">'+opts({light:tr('浅色'),dark:tr('深色'),auto:tr('跟随系统')},localStorage.theme||'light')+'</select><label>'+esc(tr('缩略图'))+'</label><select name="fit">'+opts({contain:tr('完整显示'),cover:tr('填充裁切')},localStorage.fit)+'</select><hr><label>'+esc(tr('自动收集新文件'))+'</label><p>'+esc(state.watch||tr('未开启。开启后将复制指定目录中新添加的文件。'))+'</p><div class="row wrap">'+btn('watch','folder',tr('选择目录'))+(state.watch?btn('unwatch','x',tr('关闭监控')):'')+'</div><label>'+esc(tr('浏览器采集'))+'</label><p>'+esc(tr('在 Chrome 或 Edge 的扩展管理页开启开发者模式，加载下方目录中的扩展。启用采集后，Reference 会监控下载目录下的「Reference 采集」。'))+'</p><div class="row wrap">'+btn('extension','puzzle',tr('打开扩展目录'))+btn('extwatch','download',tr('启用采集'))+'</div><hr><p class="muted">Reference 1.4.1　·　'+tr('数据保存在本机')+'<br>'+esc(book.root)+'</p>',tr('保存'))
 if(x){localStorage.theme=x.theme;localStorage.fit=x.fit;theme();await changeLanguage(x.language)}
}
function theme(){document.documentElement.classList.toggle('dark',localStorage.theme==='dark'||localStorage.theme==='auto'&&matchMedia('(prefers-color-scheme:dark)').matches)}
function context(e){
 let a=current()
 if(!a)return
 popup(e,a.trash?[['restore','rotate-ccw',tr('恢复')],['purge','trash-2',tr('永久删除'),'','danger']]:[
 ['preview','expand',tr('预览　Space')],['inspect','panel-right',tr('素材信息　Tab')],chosen().every(x=>x.kind==='video')&&['rotateSelection','rotate-cw',sel.size>1?tr('批量顺时针旋转 90°'):tr('顺时针旋转 90°')],['file','external-link',tr('使用系统程序打开')],['show','folder-open',tr('显示原件')],['copyPath','copy',tr('复制原件路径')],a.kind==='image'&&['copy','image',tr('复制图片')],a.sig&&['similar','scan-search',tr('查找相似素材')],'-',
 ['fav','heart',a.fav?tr('取消收藏'):tr('加入收藏')],['rename','pencil',sel.size>1?tr('批量重命名'):tr('重命名')],['tag','tag',tr('添加标签')],['assign','folder-plus',tr('添加到文件夹')],folder()&&['unfile','folder-minus',tr('移出当前文件夹'),page],['export','download',tr('导出 / 转换格式')],'-',['delete','trash-2',tr('移入回收站'),'','danger']])
}
const split=s=>unique(s.split(/[,，\n、]/).map(x=>x.trim()))
async function command(c,v,e){
 let a=current(),id=a?.id,ids=[...sel]
 if(c.startsWith('pv-'))return previewAction(c.slice(3),v,e)
 switch(c){
  case 'language':return popup(e,Object.entries(I18n.languages).map(([code,label])=>['setLanguage',code===I18n.code?'check':'globe',label,code]))
  case 'setLanguage':return changeLanguage(v)
  case 'rotateSelection':return rotateVideos(ids,90)
  case 'go':return go(v)
  case 'all':return go('all')
  case 'prev':if(past.length){ahead.push(page);go(past.pop(),false)}return
  case 'next':if(ahead.length){past.push(page);go(ahead.pop(),false)}return
  case 'min':case 'max':case 'close':case 'pin':{let r=await run('window',c);if(c==='pin')$('[data-c=pin]').classList.toggle('active',!!r);return}
  case 'sidebar':$('#rail').hidden=!$('#rail').hidden;return
  case 'inspect':if(!sel.size&&shown.length&&page!=='tags'){focusId(shown[0].id);if(inspector)return}inspector=!inspector;localStorage.details=inspector?'1':'0';render();return
  case 'grid':case 'masonry':case 'list':localStorage.mode=mode=c;render();return
  case 'bigger':case 'smaller':$('#size').value=+$('#size').value+(c==='bigger'?20:-20);return $('#size').oninput()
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
  case 'copyPath':await run('copy',{text:chosen().map(a=>book.root+'\\原件\\'+a.id+(a.ext?'.'+a.ext:'')).join('\n')});return toast(tr('已复制文件路径'))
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
view.ondblclick=e=>{let el=e.target.closest('[data-id]');if(el)preview(el.dataset.id)}
let hoverTimer
view.onmouseover=e=>{
 let el=e.target.closest('.card')
 if(!el||el.contains(e.relatedTarget))return
 let a=byId.get(el.dataset.id),pic=$('.pic',el)
 if(a.kind==='video')hoverTimer=setTimeout(()=>{
  if(!el.matches(':hover')||!light.hidden)return
  let v=document.createElement('video');v.muted=true;v.loop=true;v.src=src(a);$('.video-plane',pic).append(v);v.play().catch(()=>v.remove())
  el.onmousemove=ev=>{if(ev.shiftKey&&v.duration)v.currentTime=Math.min(1,Math.max(0,(ev.clientX-pic.getBoundingClientRect().left)/pic.clientWidth))*v.duration}
 },360)
 if(a.ext==='gif'&&$('img',pic))$('img',pic).src=src(a)
}
view.onmouseout=e=>{
 let el=e.target.closest('.card');if(!el||el.contains(e.relatedTarget))return
 clearTimeout(hoverTimer);$('video',el)?.remove();el.onmousemove=null
 let a=byId.get(el.dataset.id);if(a?.ext==='gif'&&$('img',el))$('img',el).src=src(a,true)
}
view.ondragstart=e=>{
 let card=e.target.closest('[data-id]');if(!card)return
 let id=card.dataset.id;if(!sel.has(id))pick(id)
 dragging=[...sel]
 if(e.altKey){e.preventDefault();api.drag(dragging);dragging=[];return}
 e.dataTransfer.setData('application/x-shiji',dragging.join(','));e.dataTransfer.effectAllowed='copy'
}
function clearDrop(){dragging=[];$('#drop').hidden=true;$$('.hover').forEach(t=>t.classList.remove('hover'))}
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
  const label=dest?tr('松开鼠标，导入「{0}」',dest.name):tr('松开鼠标，复制到素材库')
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
search.oninput=()=>{clearTimeout(searchTimer);searchTimer=setTimeout(()=>{scrollBox.scrollTop=0;render()},130)}
document.addEventListener('keydown',async e=>{
 if(dlg.open||e.isComposing)return
 let k=/^Key[A-Z]$/.test(e.code)?e.code.slice(3).toLowerCase():e.key.toLowerCase(),ctrl=e.ctrlKey
 if(k==='escape'&&!menu.hidden){menu.hidden=true;return}
 if(!light.hidden)return previewKeys(e)
 if(e.target.closest('input,textarea,select,[contenteditable]')){
  if(k==='escape'){if(e.target===search)command('clear');e.target.blur()}return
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
  let cols=mode==='list'?1:Math.max(1,$$('.card',view).filter(el=>el.offsetTop===$('.card',view).offsetTop).length)
  let i=shown.findIndex(a=>a.id===current()?.id)
  focusId(shown[Math.max(0,Math.min(shown.length-1,i<0?0:i+({arrowleft:-1,arrowright:1,arrowdown:cols,arrowup:-cols}[k])))]?.id);return
 }
 if(!sel.size)return
 if(/^[0-5]$/.test(k))return update(()=>({rating:+k}))
 let c=({' ':'preview',enter:'preview',delete:page==='trash'?'purge':'delete',f:'fav',t:'tag',f2:'rename'})[k]
 if(c){e.preventDefault();command(c)}
})
$('#size').value=localStorage.size||264
$('#size').oninput=()=>{document.documentElement.style.setProperty('--size',$('#size').value+'px');localStorage.size=$('#size').value}
$('#size').oninput();theme();applyLanguage(api.language);icons();reload()
