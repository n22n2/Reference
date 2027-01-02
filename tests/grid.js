const assert=require('node:assert/strict')

// The browser receives generated metadata only. No files are added to the library.
module.exports=async(win,lib)=>{
 win.setSize(1230,780)
 const js=code=>win.webContents.executeJavaScript(code)
 const settle=()=>js('new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>requestAnimationFrame(()=>done(true)))))')
 const visible=()=>js(`(()=>{
  const card=$('.card.selected',view),r=scrollBox.getBoundingClientRect(),box=card?.getBoundingClientRect()
  return !!box&&box.top<r.bottom&&box.bottom>r.top
 })()`)
 await js(`(()=>{
  const generated=Array.from({length:20000},(_,i)=>({
   id:'test'+i,kind:i%3?'image':'video',ext:i%3?'jpg':'mp4',name:'Sample '+i,
   size:i+1,added:20000-i,w:i%2?1500:640,h:i%2?480:1920,rotation:i%5?0:90,
   tags:i===123?['Sky']:[],folders:i%7?[]:['sub'],marks:i===123?[{text:'cloud'}]:[],note:i===123?'blue':'',
   colors:[],rating:0,thumb:false,fps:i%3?0:24,duration:i%3?0:5
  }))
  setData({...book,items:generated,state:{...state,folders:[{id:'main',name:'Root'},{id:'sub',name:'Sunset',parent:'main'}]}})
  order='added';asc=false;inspector=false;go('all')
 })()`)
 await settle()
 assert.equal(await js("shown.length"),20000)
 let peak=0
 for(const layout of ['grid','list','masonry']){
  await js("go('all');command('"+layout+"')")
  await settle()
  for(const fraction of [0,.25,.5,.75,1,.5,0]){
   await js('scrollBox.scrollTop=scrollBox.scrollHeight*'+fraction)
   await settle()
   const stats=await js(`(()=>{
    const cards=$$('.card',view),ids=cards.map(c=>c.dataset.id)
    return {count:ids.length,unique:new Set(ids).size,last:ids.includes('test19999'),first:ids.includes('test0'),
     ordered:ids.every((id,i)=>!i||shownIndex.get(ids[i-1])<shownIndex.get(id)),
     error:Math.max(...cards.map(c=>Math.abs(c.getBoundingClientRect().height-cardLayout.height[shownIndex.get(c.dataset.id)])))}
   })()`)
   const message=layout+' '+fraction+' '+JSON.stringify(stats)
   assert(stats.count>0&&stats.count<180&&stats.unique===stats.count&&stats.ordered&&stats.error<1,message)
   if(fraction===1)assert(stats.last,message)
   if(fraction===0)assert(stats.first,message)
   peak=Math.max(peak,stats.count)
  }
  await js("focusId('test15432')")
  assert(await visible(),layout+' jump')
  await js("document.body.dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowDown',bubbles:true}))")
  assert(await js("shownIndex.get(current().id)>15432"))
  assert(await visible(),layout+' arrow')
  await js("pick('test15200',{shiftKey:true})")
  assert(await js('sel.size>230'))
  await js("pick('test15200',{ctrlKey:true})")
  assert.equal(await js("sel.has('test15200')"),false)
 }
 await js("focusId('test18000');command('inspect')")
 await settle()
 assert(await visible(),'inspector')
 await js("$('#size').value=160;$('#size').oninput()")
 await settle()
 assert(await visible(),'thumbnail size')
 win.setSize(950,630)
 await settle()
 assert(await visible(),'window size')
 await js("command('inspect');command('grid')")
 await settle()
 assert(await visible(),'layout change')
 await js("go('main')")
 assert.equal(await js('shown.length'),2858)
 await js("search.value='sunSET sample';render(true)")
 assert.equal(await js('shown.length'),2858)
 await js("state.folders[1].name='Dawn';render()")
 assert.equal(await js('shown.length'),0)
 await js("go('all');search.value='SKY blue cloud';render(true)")
 assert.equal(await js('shown[0].id'),'test123')
 await js("command('clearSearch')")
 assert.equal(await js('shown.length'),20000)
 await js("go('tags');go('all')")
 await settle()
 assert.equal(await js('view.firstElementChild.dataset.id'),'test0')
 await js(`view.firstElementChild.dispatchEvent(new DragEvent('dragstart',{bubbles:true,dataTransfer:new DataTransfer()}))
 scrollBox.scrollTop=scrollBox.scrollHeight`)
 await settle()
 assert(await js("dragSource?.isConnected&&dragging[0]==='test0'"))
 await js("dragSource.dispatchEvent(new DragEvent('dragend',{bubbles:true}))")
 await settle()
 assert(await js("!dragging.length&&!$('[data-id=test0]',view)"))
 await js("lineup.add('test0');scrollBox.scrollTop=0")
 await settle()
 assert(await js("!!$('[data-id=test0] .toCompare.queued',view)"))
 await js("command('emptyQueue')")
 assert(await js("!$('.toCompare.queued',view)"))
 await js("sel.clear();workspace('board')")
 await settle()
 assert(await js("$$('#reel button').length<30&&!!$('#reel [data-add=test0].on')"))
 await js("$('#reel').scrollLeft=$('#reel').scrollWidth")
 await settle()
 assert(await js("$$('#reel button').length<30&&!!$('#reel [data-add=test19999]')"))
 await js("$('#findClip').value='Sample 13843';$('#findClip').oninput()")
 assert.deepEqual(await js("$$('#reel button').map(x=>x.dataset.add)"),['test13843'])
 await js('closePreview()')
 assert.equal(lib.all.size,0)
 console.log('20,000 generated items, peak cards sampled at 1230x780:',peak)
}
