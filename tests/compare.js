const assert=require('node:assert/strict')
module.exports=async(win,lib,call)=>{
 const js=s=>win.webContents.executeJavaScript(s)
 const wait=ms=>new Promise(r=>setTimeout(r,ms))
 async function until(expr,ms=12000){
  const end=Date.now()+ms
  while(Date.now()<end){if(await js(expr))return;await wait(50)}
  throw Error('timeout '+expr)
 }
 const p=require('path')
 const root=process.env.SHIJI_TEST
 for(let i=0;i<4;i++)await lib.add(p.join(root,'inputs',i+'.mp4'),{name:'Clip '+i})
 await js("reload()")
 await js("go('video');sel=new Set(shown.map(x=>x.id));workspace('compare')")
 const ready="$$('#desk video').every(e=>e.readyState>=2&&!e.seeking)"
 await until("$$('#desk video').length===4&&"+ready)
 for(const {id} of lib.all.values()){
  for(let j=0;j<120;j++){
   const state=await call('scrubState',{id})
   if(state.done&&state.available)break
   await wait(80)
  }
  assert((await call('scrubState',{id})).available)
 }
 await wait(200)
 await js("$('#syncTime').addEventListener('input',()=>moves++);void 0")
 const drag=async()=>{
  const box=await js("(()=>{const b=$('#syncTime').getBoundingClientRect();return [b.x+8,b.y+b.height/2,b.width-16]})()")
  const mouse=(type,t)=>win.webContents.sendInputEvent({type,x:Math.round(box[0]+t*box[2]),y:Math.round(box[1]),button:'left',modifiers:type==='mouseMove'?['leftButtonDown']:[],clickCount:1})
  await js(`window.moves=0;window.rows=$$('#desk video').map(v=>{
   const row={native:0,frames:new Set(),draws:0}
   v.addEventListener('seeked',()=>{row.native++;row.frames.add(Math.floor(v.currentTime*24))})
   const c=v.parentElement.querySelector('canvas')
   if(c)new MutationObserver(()=>{if(!c.hidden){row.draws++;row.frames.add(Number(c.dataset.frame))}}).observe(c,{attributes:true,attributeFilter:['data-frame']})
   return row
  });void 0`)
  mouse('mouseDown',.04)
  await wait(60)
  const start=Date.now()
  for(let i=0;i<98;i++){
   mouse('mouseMove',i<49?.04+.91*i/49:.95-.65*(i-49)/48)
   await wait(15)
  }
  const result=await js("({moves,at:+$('#syncTime').value,rows:rows.map(r=>[r.native,r.draws,r.frames.size])})")
  console.log('drag',JSON.stringify(result),'elapsed',Date.now()-start)
  mouse('mouseUp',.3)
  return result
 }
 const result=await drag()

 const landed=async()=>{
  await wait(150)
  await until(ready+"&&$$('#desk canvas').every(c=>c.hidden)")
  return js("$$('#desk video').map(v=>{const f=new VideoFrame(v);const i=Math.round(f.timestamp*24/1e6);f.close();return i})")
 }
 const at=Math.floor(result.at*24+.001)
 assert.deepEqual(await landed(),[at,at,at,at])
 assert(result.rows.every(([,draws,count])=>draws>=12&&count>=12))
 assert(await js("$$('#desk canvas').every(c=>{let v=c.parentElement.querySelector('video');return c.width===v.videoWidth&&c.height===v.videoHeight})"))
 await js("$$('[data-w=later]')[1].click()")
 assert.deepEqual(await landed(),[at,at+1,at,at])
 await js("document.body.dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowRight',code:'ArrowRight',bubbles:true}))")
 assert.deepEqual(await landed(),[at+1,at+2,at+1,at+1])
 await js("window.snapshots=[];new MutationObserver(()=>snapshots.push($$('#desk canvas').map(c=>Number(c.dataset.frame)))).observe($('#desk canvas'),{attributes:true,attributeFilter:['data-frame']});void 0")
 for(let i=0;i<24;i++){
  await js("document.body.dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowRight',code:'ArrowRight',repeat:true,bubbles:true}))")
  await wait(26)
 }
 assert.deepEqual(await landed(),[at+25,at+26,at+25,at+25])
 const snapshots=await js("snapshots")
 console.log('repeat draws',snapshots.length,'target',at+25)
 assert(snapshots.length>=10)
 assert(snapshots.every(([a,b,c,d])=>b===a+1&&a===c&&c===d))
 await js("for(let i=0;i<11;i++)$('[data-w=prev]').click()")
 assert.deepEqual(await landed(),[at+14,at+15,at+14,at+14])
 await js("$$('[data-w=remove]').slice(2).forEach(b=>b.click());$('[data-w=wipe]').click()")
 assert(await js("!!$('#divider')"))
 const wipe=await drag()
 assert(wipe.rows.every(([,draws])=>draws>=12))
 const n=await landed()
 assert.equal(n[1],n[0]+1)
 await js("$('[data-w=play]').click()")
 await wait(330)
 assert(await js("$$('#desk video').every(e=>!e.paused)&&$$('#desk canvas').every(c=>c.hidden)"))
 await js("closePreview()")
 await wait(80)
 for(const a of lib.all.values())assert.equal((await call('scrubState',{id:a.id})).available,undefined)
 console.log('PASS compare timeline, release, offset, held keys, wipe, playback and cleanup')

}
