const {app}=require('electron'),fs=require('node:fs'),p=require('node:path'),assert=require('node:assert/strict')
module.exports=async(win,call,lib)=>{
 const dir=process.env.SHIJI_TEST,wait=ms=>new Promise(r=>setTimeout(r,ms))
 const snap=async name=>{
  await wait(500)
  fs.writeFileSync(p.join(dir,name+'.png'),(await win.webContents.capturePage()).toPNG())
 }
 await wait(600)
 if(!process.env.REFERENCE_RESTART)assert.equal(win.getTitle(),'Arcluva · 弧光')
 if(!process.env.REFERENCE_RESTART)assert.equal(lib.all.size,0)
 switch(process.env.REFERENCE_SUITE){
  case 'grid':await require('./grid')(win,lib,call,snap);break
  case 'storage':await require('./storage')(win,lib,call,snap);break
  case 'compare':await require('./compare')(win,lib,call);break
  case 'motion':await require('./motion')(win,lib,call,snap);break
  case 'languages': await require('./languages')(win,lib,snap);break
  case 'drop': await require('./drop')(win,lib);break
  case 'rotation': await require('./rotation')(win,lib,call,snap);break
  case 'scrub':
   await lib.add(p.join(dir,'inputs','样片.mp4'))
   await win.webContents.executeJavaScript('reload()')
   win.setSize(960,660)
   await wait(400)
   await require('./scrub')(win,lib,call);break
  default: throw Error('Unknown suite')
 }
 fs.writeFileSync(p.join(dir,process.env.REFERENCE_RESTART?'reopened':'ok'),'ok')
 app.quit()
}
