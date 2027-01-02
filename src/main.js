const {app,BrowserWindow,ipcMain,dialog,shell,clipboard,nativeImage,protocol,net,screen,desktopCapturer,session}=require('electron')
const {Library,inside,clean}=require('./library')
const scrub=require('./scrub')
const fs=require('node:fs'), p=require('node:path'),{pathToFileURL}=require('node:url')
app.setName('Arcluva')
app.setAppUserModelId('com.shiji.assets')
const testing=!!process.env.SHIJI_TEST
// Keep the existing profile and Chromium preferences across the product rename.
const legacyProfile=p.join(app.getPath('appData'),'拾集')
const referenceProfile=p.join(app.getPath('appData'),'Reference')
const localBuild=app.isPackaged&&fs.existsSync(p.join(process.resourcesPath,'preview.flag'))
const previewRoot=p.resolve(process.resourcesPath,'../..')
const profile=testing?process.env.SHIJI_TEST:localBuild?p.join(previewRoot,'测试配置'):fs.existsSync(p.join(legacyProfile,'config.json'))?legacyProfile:fs.existsSync(p.join(referenceProfile,'config.json'))?referenceProfile:app.getPath('userData')
if(localBuild){
 fs.mkdirSync(profile,{recursive:true})
 app.setAppUserModelId('com.reference.motion.preview')
}
app.setPath('userData',profile)
app.setPath('sessionData',profile)
const I18n=require('./i18n'),{tr}=I18n
const localeFile=p.join(profile,'language.json')
try{I18n.set(JSON.parse(fs.readFileSync(localeFile,'utf8')))}catch{}
app.commandLine.appendSwitch('lang',I18n.code)
const conf=p.join(app.getPath('userData'),'config.json')
const budgetFile=p.join(profile,'cache-budget.json')
let cacheMiB=1024
try{
 const n=JSON.parse(fs.readFileSync(budgetFile,'utf8'))
 if(Number.isInteger(n)&&(n===0||n>=128&&n<=8192))cacheMiB=n
}catch{}
let floatWin,sequence
let win,lib,watcher,busy=false,cancel=false,history=[]
if(!app.requestSingleInstanceLock()){app.quit();return}
app.on('second-instance',()=>{win?.show();win?.focus()})
protocol.registerSchemesAsPrivileged([{scheme:'shelf',privileges:{standard:true,secure:true,supportFetchAPI:true,stream:true,corsEnabled:true}}])
function loadLibrary(dir){
 if(localBuild&&!testing&&(!inside(previewRoot,dir)||(fs.existsSync(dir)&&!inside(previewRoot,fs.realpathSync(dir)))))throw Error(tr('测试版仅打开测试目录下的素材库'))
 if(sequence)throw Error(tr('正在处理文件，请稍候'))
 floatWin?.close()
 const fresh=new Library(dir,async src=>(await nativeImage.createThumbnailFromPath(src,{width:600,height:600})).toPNG(),profile)
 watcher?.close()
 scrub.stop();lib?.close();lib=fresh
 scrub.configure(fresh,cacheMiB).catch(e=>send('refresh',e.message))
 history=[dir,...history.filter(x=>x!==dir&&fs.existsSync(x))].slice(0,12)
 fs.writeFileSync(conf,JSON.stringify(history))
 watch()
}
function importFolder(){
 const existing=lib.state.folders.find(f=>f.id===lib.state.importFolder)
 if(existing)return existing.id
 const legacy=lib.state.folders.find(f=>!f.parent&&f.name==='自动收集')
 const id=legacy?.id||lib.folder(tr('自动收集'))
 lib.settings({...lib.state,importFolder:id})
 return id
}
function watch(){
 watcher?.close()
 let dir=lib.state.watch
 if(!dir||!fs.existsSync(dir)||inside(lib.root,dir)||inside(dir,lib.root))return
 let here=lib
 watcher=require('chokidar').watch(dir,{ignoreInitial:true,awaitWriteFinish:true,followSymlinks:false,ignored:/(^|[/\\])\.|(\.crdownload|\.part|\.tmp)$/i}).on('add',async file=>{
  while(busy)await new Promise(r=>setTimeout(r,500))
  if(here!==lib||lib.state.watch!==dir)return
  try{await lock(()=>lib.add(file,{folders:[importFolder()]}));send('refresh',tr('已自动收集 {0}',p.basename(file)))}catch(e){send('refresh',e.message)}
 }).on('error',e=>send('refresh',tr('监控失败 {0}',e.message)))
}
function send(event,x){if(win&&!win.isDestroyed())win.webContents.send(event,x)}
async function lock(fn){
 if(busy)throw Error(tr('正在处理文件，请稍候'))
 busy=true;cancel=false
 try{return await fn()}finally{busy=false}
}
async function choose(folder=true,multi=false){
 let r=await dialog.showOpenDialog(win,{properties:[folder?'openDirectory':'openFile',...(multi?['multiSelections']:[])]})
 return r.filePaths
}
function web(url){
 let u=new URL(url)
 if(!['http:','https:'].includes(u.protocol))throw Error(tr('请输入有效的网页地址'))
 return u.href
}
async function capture(){
 let display=screen.getDisplayNearestPoint(screen.getCursorScreenPoint())
 win.hide()
 try{
  await new Promise(r=>setTimeout(r,350))
  let {size,scaleFactor}=display
  let screens=await desktopCapturer.getSources({types:['screen'],thumbnailSize:{width:Math.round(size.width*scaleFactor),height:Math.round(size.height*scaleFactor)}})
  return (screens.find(x=>x.display_id===String(display.id))||screens[0]).thumbnail.toDataURL()
 }finally{win.show()}
}
async function call(action,x={}){
 let a=lib.all.get(x.id)
 switch(action){
  case 'float':{
   if(!a||!['image','video'].includes(a.kind))return
   floatWin?.close()
   const panel=new BrowserWindow({width:500,height:335,minWidth:240,minHeight:170,show:false,frame:false,backgroundColor:'#101115',icon:p.join(__dirname,'icon.png'),webPreferences:{sandbox:true,contextIsolation:true,nodeIntegration:false,backgroundThrottling:!testing}})
   floatWin=panel
   // On Windows, Chromium's below-taskbar levels can lose WS_EX_TOPMOST.
   // Prefer the floating level and only fall back when it did not stick.
   const checks=new Set()
   function pin(){
    if(panel.isDestroyed()||panel!==floatWin||!panel.isVisible())return
    if(!panel.isAlwaysOnTop()){
     panel.setAlwaysOnTop(true,'floating')
     if(process.platform==='win32'&&!panel.isAlwaysOnTop()){
      panel.setAlwaysOnTop(false)
      panel.setAlwaysOnTop(true,'pop-up-menu')
     }
    }
   }
   panel.on('show',pin)
   panel.on('restore',pin)
   panel.on('closed',()=>{
    for(const handle of checks)clearTimeout(handle)
    if(floatWin===panel)floatWin=null
   })
   panel.webContents.setWindowOpenHandler(()=>({action:'deny'}))
   panel.webContents.on('will-navigate',e=>e.preventDefault())
   await panel.loadFile(p.join(__dirname,'floating.html'),{query:{id:a.id,type:a.kind,angle:String(a.rotation||0),time:String(Number(x.time)||0),fps:String(a.fps||30),lang:I18n.code}})
   if(panel.isDestroyed()||panel!==floatWin)return false
   panel.showInactive()
   pin()
   for(const delay of [100,400,1200])checks.add(setTimeout(pin,delay))
   return true
  }
  case 'sequenceStart':{
   if(sequence||a?.kind!=='video')return
   const root=lib.root
   const [dest]=testing?[process.env.SHIJI_TEST]:await choose()
   if(!dest||lib.root!==root||sequence)return
   if(inside(root,fs.realpathSync(dest)))throw Error(tr('请选择素材库外的文件夹'))
   const dir=await fs.promises.mkdtemp(p.join(dest,clean(a.name).slice(0,65)+' - PNG - '))
   sequence={dir,count:0}
   return true
  }
  case 'sequenceWrite':{
   if(!sequence||!Buffer.isBuffer(x)&&!(x instanceof Uint8Array))throw Error('PNG')
   const file=String(sequence.count+1).padStart(6,'0')+'.png'
   await fs.promises.writeFile(p.join(sequence.dir,file),x,{flag:'wx'})
   return ++sequence.count
  }
  case 'sequenceEnd':{
   const job=sequence;sequence=null
   if(job?.count&&!testing)shell.showItemInFolder(p.join(job.dir,'000001.png'))
   return job?.count
  }
  case 'compareCache':return scrub.select(lib,Array.isArray(x)?x.slice(0,4).map(id=>lib.all.get(id)):[],true)
  case 'cacheUsage':return scrub.usage(lib)
  case 'cacheClear':return lock(()=>scrub.clear(lib))
  case 'cacheSet':return lock(async()=>{
   const result=await scrub.configure(lib,x.budgetMiB)
   fs.writeFileSync(budgetFile,JSON.stringify(result.budgetMiB))
   cacheMiB=result.budgetMiB
   return result
  })
  case 'scrubStop':if(typeof x.id==='string')scrub.stop(x.id);return
  case 'scrubStart':return scrub.start(lib,a)
  case 'scrubFocus':return scrub.focus(x.id,x.frame,x.direction)
  case 'scrubState':return scrub.state(x.id,x.known,x.hasTimes)
  case 'language':{
   if(typeof x!=='string'||!Object.hasOwn(I18n.languages,x))throw Error('Unknown language')
   fs.writeFileSync(localeFile,JSON.stringify(x))
   I18n.set(x)
   return true
  }
  case 'snapshot':{
   const current=lib
   await current.refreshLinks()
   return {...current.snapshot(),cacheMiB,history,extension:p.join(__dirname,'extension'),download:p.join(app.getPath('downloads'),'Reference 采集')}
  }
  case 'edit':return lib.edit(x)
  case 'purge':return lock(async()=>{await scrub.purge(lib,x);return lib.purge(x)})
  case 'settings':lib.settings({...lib.state,folders:x.folders,smart:x.smart,groups:x.groups});return true
  case 'cancel':cancel=true;return
  case 'import':return lock(async()=>{
   let paths=x.paths||await choose(x.dir,true)
   if(!paths.length)return
   return lib.ingest(paths,x.parent,s=>send('progress',s),()=>cancel,{link:x.link===true})
  })
  case 'export':return lock(async()=>{let [dir]=await choose();if(dir)return lib.export(x.ids,dir,x)})
  case 'clipboard':{
   let img=clipboard.readImage()
   if(img.isEmpty())return {text:clipboard.readText()}
   return lock(()=>lib.add(tr('剪贴板')+' '+Date.now()+'.png',{folders:x.parent?[x.parent]:[]},img.toPNG()))
  }
  case 'copyPath':clipboard.writeText(x.ids.map(id=>lib.path(lib.all.get(id))).join('\n'));return
  case 'copy':if(x.text!=null)clipboard.writeText(x.text);else if(a){
   let img=nativeImage.createFromPath(lib.path(a))
   if(img.isEmpty())img=nativeImage.createFromBuffer(await require('sharp')(lib.path(a)).rotate().png().toBuffer())
   clipboard.writeImage(img)
  }return
  case 'capture':return capture()
  case 'frame':return lock(()=>lib.add(clean(x.name)+'.png',{folders:x.folders||[]},Buffer.from(x.data.split(',')[1],'base64')))
  case 'web':return shell.openExternal(web(x.url))
  case 'link':return lock(async()=>{
   let url=web(x.url),title=clean(x.name||new URL(url).hostname),meta={url,folders:x.parent?[x.parent]:[]}
   if(x.image){
    let r=await fetch(url,{signal:AbortSignal.timeout(30000)})
    let ext=r.headers.get('content-type')?.match(/^image\/(png|jpe?g|webp|gif|avif|svg\+xml|bmp)/i)?.[1]
    if(!r.ok||!ext)throw Error(tr('无法下载，请使用图片直链'))
    let chunks=[],n=0
    for await(let part of r.body){n+=part.length;if(n>104857600)throw Error(tr('图片超过 100 MB'));chunks.push(part)}
    return lib.add(title+'.'+ext.split('+')[0],meta,Buffer.concat(chunks))
   }
   return lib.add(title+'.url',meta,Buffer.from('[InternetShortcut]\r\nURL='+url+'\r\n'))
  })
  case 'file':if(a){
   if(a.kind==='bookmark')return shell.openExternal(web(a.url))
   if(x.show)return shell.showItemInFolder(lib.path(a))
   if(!['image','font','audio','video','pdf'].includes(a.kind)){
    let c=await dialog.showMessageBox(win,{type:'warning',message:tr('确认使用系统程序打开 “{0}”？',a.name+'.'+a.ext),detail:tr('请仅打开来源可信的文件。'),buttons:[tr('取消'),tr('打开')],defaultId:0,cancelId:0});if(!c.response)return
   }
   let msg=await shell.openPath(lib.path(a));if(msg)throw Error(msg)
  }return
  case 'root':return shell.openPath(x.extension?p.join(__dirname,'extension'):lib.root)
  case 'watch':{
   let dir=x.off?'':x.extension?p.join(app.getPath('downloads'),'Reference 采集'):(await choose())[0]
   if(dir===undefined)return
   if(dir&&(inside(lib.root,dir)||inside(dir,lib.root)))throw Error(tr('监控目录不能与素材库重叠'))
   if(x.extension)fs.mkdirSync(dir,{recursive:true})
   lib.settings({...lib.state,watch:dir});watch();return true
  }
  case 'switch':return lock(async()=>{
   let dir=history.includes(x.dir)?x.dir:(await choose())[0];if(!dir)return
   if(localBuild&&!testing&&!inside(previewRoot,fs.realpathSync(dir)))throw Error(tr('测试版仅打开测试目录下的素材库'))
   if(x.name)dir=p.join(dir,clean(x.name))
   if(!x.name&&!fs.existsSync(p.join(dir,'拾集.sqlite')))throw Error(tr('未找到 Arcluva 素材库，请选择库根目录'))
   if(x.name&&fs.existsSync(dir))throw Error(tr('此名称已存在，请换个名称'))
   loadLibrary(dir);return true
  })
  case 'window':if(x==='min')win.minimize();if(x==='max')win.isMaximized()?win.unmaximize():win.maximize();if(x==='close')win.close();if(x==='pin')win.setAlwaysOnTop(!win.isAlwaysOnTop());return win&&!win.isDestroyed()&&win.isAlwaysOnTop()
 }
}
app.whenReady().then(async()=>{
 try{history=JSON.parse(fs.readFileSync(conf,'utf8'))}catch{}
 const base=fs.existsSync('E:\\')?'E:\\':app.getPath('pictures')
 const defaultDir=fs.existsSync(p.join(base,'拾集素材库','拾集.sqlite'))?'拾集素材库':'Reference 素材库'
 let initial=testing?p.join(process.env.SHIJI_TEST,'样本库'):process.env.SHIJI_ROOT||p.join(base,defaultDir)
 if(localBuild&&!testing)initial=p.join(previewRoot,'测试素材库')
 if(history[0]&&(!localBuild||testing||inside(previewRoot,history[0]))&&fs.existsSync(p.join(history[0],'拾集.sqlite')))initial=history[0]
 else if(!localBuild&&history.length)dialog.showErrorBox(tr('上次的素材库未连接'),tr('本次将打开默认库。连接硬盘后，可在左上角重新打开原库。'))
 loadLibrary(initial)
 protocol.handle('shelf',async req=>{
  let u=new URL(req.url),a=lib.all.get(u.pathname.slice(1))
  if(!a)return new Response('',{status:404})
  try{
   if(u.hostname==='scrub'){
    const data=await scrub.read(a.id,Number(u.searchParams.get('frame')),u.searchParams.has('exact'))
    if(!data)return new Response(null,{status:u.searchParams.has('exact')?204:404,headers:{'Access-Control-Allow-Origin':'*','Cache-Control':'no-store'}})
    return new Response(data.buffer,{headers:{'Content-Type':'application/octet-stream','Access-Control-Allow-Origin':'*','Cache-Control':'no-store'}})
   }
   if(u.hostname==='file'&&['video','audio'].includes(a.kind)){
    const file=lib.path(a),size=fs.statSync(file).size
    const match=/^bytes=(\d+)-(\d*)$/.exec(req.headers.get('Range')||'')
    const start=match?Number(match[1]):0,end=match?.[2]?Math.min(size-1,+match[2]):size-1
    if(start>end||start>=size)return new Response(null,{status:416,headers:{'Content-Range':'bytes */'+size}})
    const types={m4v:'video/mp4',mov:'video/quicktime',mp3:'audio/mpeg',m4a:'audio/mp4',mkv:'video/x-matroska',ogv:'video/ogg'}
    const headers={'Content-Type':types[a.ext]||a.kind+'/'+a.ext,'Accept-Ranges':'bytes','Access-Control-Allow-Origin':'*','Content-Length':String(end-start+1)}
    if(match)headers['Content-Range']='bytes '+start+'-'+end+'/'+size
    const body=req.method==='HEAD'?null:require('node:stream').Readable.toWeb(fs.createReadStream(file,{start,end,signal:req.signal,highWaterMark:128*1024}),{strategy:{highWaterMark:2}})
    return new Response(body,{status:match?206:200,headers})
   }
   let res=await net.fetch(pathToFileURL(lib.path(a,u.hostname==='thumb')).href,{headers:req.headers})
   return new Response(res.body,{status:res.status,headers:{...Object.fromEntries(res.headers),'Access-Control-Allow-Origin':'*','Content-Security-Policy':"default-src 'none'; style-src 'unsafe-inline'; img-src data:"}})
  }catch{return new Response('',{status:404})}
 })
 session.defaultSession.setPermissionRequestHandler((wc,perm,cb)=>cb(false))
 ipcMain.on('readLanguage',event=>{event.returnValue=I18n.code})
 ipcMain.handle('action',(_,action,data)=>call(action,data))
 ipcMain.on('drag',(event,ids)=>{
  try{
   const files=ids.map(id=>lib.all.get(id)).filter(a=>a&&!['exe','bat','cmd','lnk','com','ps1','vbs','scr','msi','url'].includes(a.ext)).map(a=>lib.path(a))
   if(files.length)event.sender.startDrag({files,file:files[0],icon:nativeImage.createFromPath(p.join(__dirname,'icon.png')).resize({width:48})})
  }catch(e){send('refresh',e.message)}
 })
 win=new BrowserWindow({width:1390,height:888,minWidth:950,minHeight:630,show:false,frame:false,backgroundColor:'#f7f8fb',icon:p.join(__dirname,'icon.png'),webPreferences:{offscreen:testing,preload:p.join(__dirname,'preload.js'),backgroundThrottling:!testing,sandbox:true,contextIsolation:true,nodeIntegration:false,webSecurity:true}})
 win.webContents.setWindowOpenHandler(()=>({action:'deny'}))
 win.webContents.on('will-navigate',ev=>ev.preventDefault())
 win.on('close',e=>{if(busy||sequence){e.preventDefault();send('refresh',tr('文件处理结束后即可退出'))}})
 win.on('closed',()=>{floatWin?.close();app.quit()})
 if(testing)win.webContents.on('console-message',(ev)=>fs.appendFileSync(p.join(process.env.SHIJI_TEST,'console.log'),JSON.stringify(ev.message)+'\n'))
 await win.loadFile(p.join(__dirname,'index.html'))
 if(testing)await require('../tests/ui')(win,call,lib)
 else win.show()
}).catch(e=>{if(testing)fs.writeFileSync(p.join(process.env.SHIJI_TEST,'failed.txt'),e.stack);else dialog.showErrorBox('Arcluva',e.message);app.exit(1)})
app.on('window-all-closed',()=>app.quit())
app.on('will-quit',()=>{scrub.stop();watcher?.close();lib?.close()})
