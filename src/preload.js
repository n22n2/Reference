const {contextBridge,ipcRenderer,webUtils}=require('electron')
// Read the OS-backed File objects in the drop event's own isolated world.
// A FileList passed through contextBridge can arrive without its indexed entries.
let onFiles
window.addEventListener('drop',event=>{
 const transfer=event.dataTransfer
 if(!transfer||!onFiles||!transfer.types.includes('Files'))return
 event.preventDefault()
 event.stopImmediatePropagation()
 const files=Array.from(transfer.files)
 if(!files.length){
  for(const item of transfer.items){
   const file=item.kind==='file'&&item.getAsFile()
   if(file)files.push(file)
  }
 }
 const paths=[]
 for(const file of files){
  try{
   const path=webUtils.getPathForFile(file)
   if(path)paths.push(path)
  }catch{}
 }
 const url=transfer.getData('text/uri-list')||transfer.getData('text/plain')
 onFiles({paths,missing:files.length-paths.length,folder:event.target.closest?.('.navrow')?.dataset.v||'',url:paths.length?'':url})
},true)
contextBridge.exposeInMainWorld('api',{
 language:ipcRenderer.sendSync('readLanguage'),
 run:(action,data)=>ipcRenderer.invoke('action',action,data),
 onFiles:fn=>{onFiles=fn},
 drag:ids=>ipcRenderer.send('drag',ids),
 on:(event,fn)=>{if(['refresh','progress'].includes(event))ipcRenderer.on(event,(_,data)=>fn(data))}
})
