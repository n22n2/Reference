const assert=require('node:assert/strict'),fs=require('node:fs'),p=require('node:path')
module.exports=async function languages(win,lib,snap){
 const dir=process.env.SHIJI_TEST
 const js=s=>win.webContents.executeJavaScript(s)
 const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms))
 const until=async expr=>{
  for(let i=0;i<60;i++){if(await js(expr))return;await wait(50)}
  throw Error('Timeout: '+expr)
 }
 const translations=require(p.join(require('electron').app.getAppPath(),'i18n'))
 const expected={en:'All items',ru:'Все материалы',ko:'전체 자료','zh-CN':'全部素材',ja:'すべての素材'}
 const language=()=>js('document.documentElement.lang')
 if(process.env.REFERENCE_RESTART){
  assert.equal(await language(),'ja')
  assert.deepEqual(await js('[document.documentElement.dataset.finish,localStorage.theme]'),['glass','light'])
  assert.equal(await js("$('#tools h2').textContent"),expected.ja)
  assert.equal(lib.all.size,1)
  assert.equal(lib.state.folders[0].name,'照片')
  return
 }
 assert.throws(()=>translations.set('invalid'),RangeError)
 assert.equal(await language(),'zh-CN')
 const folder=lib.folder('照片')
 const item=await lib.add(p.join(dir,'inputs','样片.mp4'),{folders:[folder],tags:['收藏'],note:'设置'})
 const before=JSON.stringify(lib.snapshot())
 await js("reload().then(()=>{inspector=true;focusId(shown[0].id)})")
 win.setSize(950,630)
 await wait(300)
 for(const [code,label] of Object.entries(expected)){
  await js("$('[data-c=language]').click()")
  assert.equal(await js("$$('[data-c=setLanguage]').length"),5)
  await js("$('#menu [data-v=\""+code+"\"]').click()")
  await until("I18n.code==='"+code+"'")
  assert.equal(await language(),code)
  assert.equal(translations.code,code)
  assert.equal(await js("document.title"),'Arcluva · '+(code==='zh-CN'?'弧光':translations.tr('设计参考')))
  assert.equal(await js("$('#brand strong').textContent"),'Arcluva')
  assert.equal(await js("$('#brand img').naturalWidth>0 && $('#brand').scrollWidth<=$('#brand').clientWidth+1"),true,code)
  assert.equal(await js("$('#nav .navrow[data-v=all]').title"),label)
  assert.equal(await js("$('#info #rename').title"),translations.tr('名称'))
  assert.equal(await js("$('#tools h2').textContent"),label)
  assert.equal(await js("$('#search').placeholder"),translations.tr('搜索参考素材'))
  assert.equal(await js("$('#info #note').value"),'设置')
  assert.equal(await js("$('#info [data-c=untag]').textContent"),'收藏')
  assert.equal(await js("$('#nav [data-v=\""+folder+"\"] span').textContent"),'照片')
  assert.equal(await js("current().id"),item.id)
  assert.deepEqual(await js("$$('header,#info,.railfoot,#tools,#nav,#utility').filter(el=>el.scrollWidth>el.clientWidth+1).map(el=>el.id||el.tagName)"),[],code)
  if(code==='ru'||code==='ja')await snap(code+'-grid')
  for(const action of ['settings','filter','help','export','link']){
   await js("void(window.dialogResult=command('"+action+"'))")
   await until('dlg.open')
   assert.equal(await js("dlg.scrollWidth<=dlg.clientWidth+1"),true,code+action)
   if(action==='settings'){
    assert.equal(await js("$('#language').value"),code)
    assert.equal(await js("$('#language').options.length"),5)
    if(code==='ja')await snap(code+'-settings')
    for(const finish of ['blue','gray','metal','glass']){
     await js("dlg.querySelector('[value="+finish+"]').click()")
     assert.equal(await js("document.documentElement.dataset.finish"),finish)
     assert(await js("$$('dialog .choices,dialog .choices label').every(el=>el.scrollWidth<=el.clientWidth+1)"),code+finish)
    }
   }
   await js('dlg.close();window.dialogResult')
   if(action==='settings')assert.equal(await js('document.documentElement.dataset.finish'),'blue')
  }
  await js("preview(current().id)")
  await until("$('#stage video')?.readyState>=2")
  await js("$('#stage video').pause()")
  assert.equal(await js("$('[data-c=pv-turn]').textContent"),translations.tr('旋转'))
  assert.equal(await js("$('#timeline').getAttribute('aria-label')"),translations.tr('视频进度，左右方向键逐帧，按住 Shift 精细拖动'))
  if(code==='en')await snap(code+'-player')
  assert.equal(await js("$('.transportRow').scrollWidth<=$('.transportRow').clientWidth+1"),true,code+' video controls')
  await js('closePreview()')
 }
 for(const code of ['en','ja']){
  await js("void settings()")
  await js("$('#language').value='"+code+"';$('dialog form').requestSubmit()")
  await until("I18n.code==='"+code+"'")
  assert.equal(JSON.parse(fs.readFileSync(p.join(dir,'language.json'),'utf8')),code)
 }
 await js("$('#appearance').click()")
 await until("$('#quickLooks').matches(':popover-open')")
 await js("$('#quickLooks input[value=glass]').click();$('#quickLooks input[value=light]').click();$('#quickLooks').hidePopover()")
 assert.deepEqual(await js("[localStorage.finish,localStorage.theme,document.documentElement.classList.contains('dark')]"),['glass','light',false])
 await js("filter={kind:'image'};render();search.value='sample';search.oninput();$('[data-c=clearSearch]').click()")
 assert(await js("!search.value&&filter.kind==='image'"))
 assert.equal(JSON.stringify(lib.snapshot()),before)
}
