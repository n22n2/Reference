const fs=require('node:fs'),p=require('node:path'),assert=require('node:assert/strict')
module.exports=async function(win,lib){
 const dir=process.env.SHIJI_TEST,inputs=p.join(dir,'inputs'),wait=ms=>new Promise(r=>setTimeout(r,ms))
 const wc=win.webContents,js=s=>wc.executeJavaScript(s),debug=wc.debugger
 const log=s=>fs.appendFileSync(p.join(dir,'drop.log'),JSON.stringify(s)+'\n')
 const one=lib.folder('升级'),two=lib.folder('其他参考')
 await wait(300)
 await js("reload().then(()=>go('"+one+"'))")
 debug.attach('1.3')
 async function drop(files,selector='#scroll'){
  const {x,y}=await js("(()=>{const r=document.querySelector("+JSON.stringify(selector)+").getBoundingClientRect();return {x:Math.round(r.left+r.width*.52),y:Math.round(r.top+r.height*.6)}})()")
  const data={items:[],files,dragOperationsMask:1}
  for(const type of ['dragEnter','dragOver','drop']){
   await debug.sendCommand('Input.dispatchDragEvent',{type,x,y,data})
   await wait(45)
  }
  for(let k=0;k<120;k++){
   if(await js("$('#progress').hidden"))break
   await wait(80)
  }
  await wait(130)
  const state=await js("({page,shown:shown.length,total:items.length,hint:$('#toast').textContent,overlay:!$('#drop').hidden,dialog:dlg.open,folder:folder()?.name})")
  log(state)
  assert(!state.dialog&&!state.overlay)
  return state
 }
 try{
  const clip=p.join(inputs,'样片.mp4')
  let r=await drop([clip])
  assert.equal(r.shown,1,'MP4 dropped in current folder')
  assert.equal(r.page,one)
  r=await drop([clip],'.card .pic')
  assert.equal(r.shown,1)
  assert.equal(r.total,1)
  assert.match(r.hint,/合并重复 1/)
  r=await drop([clip,p.join(inputs,'图标.png')],'#nav [data-v="'+two+'"]')
  assert.equal(r.page,two)
  assert.equal(r.shown,2)
  assert.equal(r.total,2)
  assert.equal([...lib.all.values()].find(x=>x.kind==='video').folders.length,2)
  const folder=p.join(dir,'新参考 素材')
  fs.mkdirSync(folder)
  fs.copyFileSync(p.join(inputs,'风景.svg'),p.join(folder,'风景 01.svg'))
  r=await drop([folder])
  assert.equal(r.shown,3)
  assert(lib.state.folders.some(f=>f.name==='新参考 素材'&&f.parent===two))
  await js("go('all')")
  r=await drop([p.join(inputs,'说明.txt')])
  assert.equal(r.total,4)
  r=await drop([p.join(inputs,'测试.pdf')],'#nav [data-v="'+one+'"]')
  assert.equal(r.page,one)
  assert.equal(r.shown,2)
  r=await drop([p.join(inputs,'静音.wav')],'#nav [data-v="all"]')
  assert.equal(r.page,'all')
  assert.equal(r.total,6)
  assert.deepEqual([...lib.all.values()].find(a=>a.ext==='wav').folders,[])
  assert.deepEqual(fs.readFileSync(clip),fs.readFileSync(lib.path([...lib.all.values()].find(x=>x.kind==='video'))))
  log('PASS')
 }finally{debug.detach()}
}
