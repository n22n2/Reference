const fs=require('node:fs'), p=require('node:path'),rcedit=require('rcedit')
const electron=require('electron'),runtime=p.dirname(electron)
const version=require('../package.json').version
const {productName}=require('../src/package.json')
const preview=process.argv[2]==='--preview'
const release=preview||process.argv[2]==='--release'
const dest=p.join(preview?'../本地测试版':release?'dist':'发布版',productName),root=dest+'/resources/app'
function copy(a,b,filter){fs.cpSync(a,b,{recursive:true,filter})}
async function pack(){
 if(version!==require('../src/package.json').version)throw Error('App version mismatch')
 if(release){
  if(fs.existsSync(dest))throw Error('Output directory already exists: '+dest)
  require('./media').install(dest,root)
 }
 fs.mkdirSync(root,{recursive:true})
 copy(runtime,dest,s=>!s.endsWith('default_app.asar')&&(!s.endsWith('.pak')||!s.includes('locales')||/(zh-CN|zh-TW|en-US|ja|ko|ru)\.pak$/i.test(s))&&!s.endsWith('electron.exe'))
 let exe=p.join(dest,productName+'.exe')
 copy(electron,exe)
 await rcedit(p.resolve(exe),{icon:p.resolve('src/icon.ico'),'version-string':{CompanyName:productName,FileDescription:productName+' · 弧光',ProductName:productName,OriginalFilename:p.basename(exe),InternalName:productName,LegalCopyright:'Reference contributors · MIT'},'product-version':version,'file-version':version})
 for(let name of ['i18n.js','app.js','brand.svg','wordmark.svg','empty.svg','icon.png','icon.ico','index.html','library.js','main.js','package.json','preload.js','preview.js','scrub.js','style.css','motion.css','appearance.js','appearance.css','workspace.js','study.js','floating.js','floating.html','video.js','extension/manifest.json','extension/worker.js'])copy('src/'+name,root+'/'+name)
 for(const code of ['zh_CN','en','ru','ko','ja']){
  const file='extension/_locales/'+code+'/messages.json'
  copy('src/'+file,root+'/'+file)
 }
 for(let name of ['sharp','@img','detect-libc','chokidar','semver','readdirp','@ffmpeg-installer','lucide/dist/umd/lucide.min.js','lucide/LICENSE','pdfjs-dist/build/pdf.min.mjs','pdfjs-dist/build/pdf.worker.min.mjs','pdfjs-dist/LICENSE','three/LICENSE','three/build/three.module.js','three/build/three.core.js','three/examples/jsm/controls/OrbitControls.js','three/examples/jsm/loaders/GLTFLoader.js','three/examples/jsm/loaders/OBJLoader.js','three/examples/jsm/loaders/STLLoader.js','three/examples/jsm/utils/BufferGeometryUtils.js']){
 if(release&&name==='@ffmpeg-installer')continue
 let src='src/node_modules/'+name
 if(!fs.existsSync(src))throw Error('缺少 '+src)
 copy(src,root+'/node_modules/'+name,s=>!['sharp/src','sharp/install'].includes(p.relative('src/node_modules',s).split(p.sep).join('/')))
 }
 copy('LICENSE',dest+'/LICENSE-Reference.txt')
 copy(preview?'../本地测试版/测试说明.txt':'使用说明.md',dest+(preview?'/测试说明.txt':'/使用说明.md'))
 if(preview)fs.writeFileSync(dest+'/resources/preview.flag','local')
 console.log(p.resolve(exe))
}
pack().catch(e=>{console.error(e);process.exitCode=1})
