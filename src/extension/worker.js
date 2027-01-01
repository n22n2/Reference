chrome.runtime.onInstalled.addListener(()=>{
 chrome.contextMenus.removeAll(()=>{
  chrome.contextMenus.create({id:'asset',title:chrome.i18n.getMessage('saveMedia'),contexts:['image','video','audio']})
  chrome.contextMenus.create({id:'bookmark',title:chrome.i18n.getMessage('saveBookmark'),contexts:['page','link']})
 })
})
async function save(url,name){
 try{
  let filename='Reference 采集/'+name.replace(/[\\/:*?"<>|\x00-\x1f]/g,'_').replace(/^\.+/,'_')
  await chrome.downloads.download({url,filename,conflictAction:'uniquify',saveAs:false})
  chrome.action.setBadgeText({text:'✓'})
 }catch{chrome.action.setBadgeText({text:'!'})}
 setTimeout(()=>chrome.action.setBadgeText({text:''}),2500)
}
chrome.contextMenus.onClicked.addListener((info,tab)=>{
 let name=(tab.title||chrome.i18n.getMessage('capture')).slice(0,65)+' '+Date.now()
 if(info.menuItemId==='bookmark'){
  let u=info.linkUrl||tab.url
  if(/^https?:\/\//i.test(u))save('data:text/plain;charset=utf-8,'+encodeURIComponent('[InternetShortcut]\r\nURL='+u+'\r\n'),name+'.url')
 }else if(info.srcUrl&&/^https?:\/\//i.test(info.srcUrl)){
  let ext=new URL(info.srcUrl).pathname.match(/\.(jpe?g|gif|png|webp|bmp|svg|avif|mp4|webm|mov|ogg|mp3|wav|m4a)$/i)?.[1]||({image:'jpg',video:'mp4',audio:'mp3'}[info.mediaType])
  save(info.srcUrl,name+'.'+ext)
 }
})
chrome.action.onClicked.addListener(async tab=>{
 try{await save(await chrome.tabs.captureVisibleTab(tab.windowId,{format:'png'}),chrome.i18n.getMessage('screenshot')+' '+Date.now()+'.png')}
 catch{chrome.action.setBadgeText({text:'!'})}
})
