'use strict'
const assert=require('node:assert/strict'),fs=require('node:fs'),p=require('node:path')
const wait=n=>new Promise(r=>setTimeout(r,n))
module.exports=async(win,lib,call,snap)=>{
 const dir=process.env.SHIJI_TEST,js=s=>win.webContents.executeJavaScript(s)
 const input=p.join(dir,'inputs','样片.mp4')
 const until=async s=>{
  for(let i=0;i<160;i++){if(await js(s))return;await wait(65)}
  throw Error(s)
 }
 if(process.env.REFERENCE_RESTART){
  assert.equal(await js('localStorage.importMode'),'link')
  assert.equal(await js('book.cacheMiB'),256)
  assert.equal(await js('live.filter(a=>a.linked&&!a.missing).length'),1)
  return
 }
 win.setSize(950,630)
 const open=async()=>{
  await js("void settings();$('#storage').open=true;$('#storage').scrollIntoView({block:'center'})")
  await until("$('#usage').textContent.length>1")
 }
 for(const code of ['en','ru','ko','ja','zh-CN']){
  await js("changeLanguage('"+code+"')")
  await open()
  assert.equal(await js("dlg.scrollWidth<=dlg.clientWidth+1&&$('#storage').scrollWidth<=$('#storage').clientWidth+1"),true,code)
  assert.equal(await js("$('[name=importMode]').value"),'copy')
  assert.equal(await js("$('[name=budgetMiB]').value"),'1024')
  if(code!=='zh-CN'){
   assert.equal(await js("/[一-龥]/.test($('#storage summary').textContent) && I18n.code!=='ja'"),false)
   await js("$('[name=importMode]').value='link';$('#dismiss').click()")
   await wait(40)
  }
 }
 await js("$('[name=importMode]').value='link';$('[name=budgetMiB]').value=256;$('form',dlg).requestSubmit()")
 await until("book.cacheMiB===256&&localStorage.importMode==='link'")
 await js("ingest({paths:["+JSON.stringify(input)+"]})")
 const a=[...lib.all.values()][0]
 assert(a.linked)
 assert.equal(fs.readdirSync(p.join(lib.root,'原件')).length,0)
 assert(await js("!!$('.sourceLink svg')"))
 await js("preview(current().id)")
 await until("$('#stage video')?.readyState>=2")
 for(let i=0;i<180;i++){if((await call('scrubState',{id:a.id})).done)break;await wait(80)}
 assert.equal((await call('cacheUsage')).activeFiles,1)
 await js('closePreview()')
 await open()
 assert.equal(await js("$('#clearCache').disabled"),false)
 await js("$('#clearCache').click()")
 await until("$('#usage').textContent.includes('已释放')")
 assert.equal((await call('cacheUsage')).files,0)
 assert(fs.existsSync(input)&&fs.existsSync(lib.path(a,true)))
 await js("$('#storage').scrollIntoView({block:'center'})")
 await snap('storage')
 await js("$('#dismiss').click()")
 await wait(80)
 fs.renameSync(input,input+'.mp4')
 await js('reload()')
 assert(await js("!!$('.sourceLink.missing')"))
 await js("ingest({paths:["+JSON.stringify(input+'.mp4')+"]})")
 assert.equal(lib.all.size,1)
 assert.equal(await js("current().missing"),false)
 const txt=p.join(dir,'inputs','large.txt')
 fs.writeFileSync(txt,'x'.repeat(2**21))
 const text=await lib.add(txt)
 await js("reload().then(()=>preview('"+text.id+"'))")
 assert.equal(await js("$('#stage pre')?.textContent.length"),2**20)
 await js('closePreview()')
 const pdfFile=p.join(dir,'inputs','two.pdf')
 const objects=['<< /Type /Catalog /Pages 2 0 R >>','<< /Type /Pages /Kids [3 0 R 4 0 R] /Count 2 >>',
  ...[80,100].map(w=>'<< /Type /Page /Parent 2 0 R /Resources << >> /MediaBox [0 0 '+w+' 90] >>')]
 let pdf='%PDF-1.4\n',xref='xref\n0 5\n0000000000 65535 f \n'
 objects.forEach((body,i)=>{xref+=String(pdf.length).padStart(10,'0')+' 00000 n \n';pdf+=(i+1)+' 0 obj\n'+body+'\nendobj\n'})
 fs.writeFileSync(pdfFile,pdf+xref+'trailer\n<< /Root 1 0 R /Size 5 >>\nstartxref\n'+pdf.length+'\n%%EOF')
 const doc=await lib.add(pdfFile)
 await js("reload().then(()=>preview('"+doc.id+"'))")
 assert.equal(await js("$('#stage canvas')?.width"),240)
 await js("Promise.all([viewer.draw(2),viewer.draw(1),viewer.draw(2)])")
 assert.equal(await js("$('#stage canvas')?.width"),300)
 await js("closePreview()")
 const modelFile=p.join(dir,'inputs','tri.obj')
 fs.writeFileSync(modelFile,'v 0 0 0\nv 1 0 0\nv 0 1 0\nf 1 2 3\n')
 const model=await lib.add(modelFile)
 if(await js("Boolean(document.createElement('canvas').getContext('webgl2'))")){
  await js("reload().then(()=>preview('"+model.id+"'))")
  assert(await js("$('#stage canvas')?.width>100"))
  await js("window.dispatchEvent(new Event('resize'));closePreview()")
  console.log('PASS WebGL model preview, resize and close')
 }
 console.log('PASS PDF switching and close')
 console.log('PASS storage modes, locale layouts, linked playback, release, clearing, relinking and bounded text')
}
