const fs=require('node:fs'),p=require('node:path'),os=require('node:os')
const {execFileSync}=require('node:child_process')
const ff=p.resolve('src/node_modules/@ffmpeg-installer/win32-x64/ffmpeg.exe')
for(const suite of ['drop','rotation','scrub']){
 const dir=fs.mkdtempSync(p.join(os.tmpdir(),'reference-test-'))
 const inputs=p.join(dir,'inputs')
 fs.mkdirSync(inputs)
 const output=name=>p.join(inputs,name)
 const generate=(source,...args)=>execFileSync(ff,['-loglevel','error','-f','lavfi','-i',source,...args],{windowsHide:true})
 generate('testsrc2=size=640x360:rate=24:duration=5','-c:v','libx264','-pix_fmt','yuv420p',output('样片.mp4'))
 if(suite==='drop'){
  fs.copyFileSync('src/icon.png',output('图标.png'))
  fs.copyFileSync('src/empty.svg',output('风景.svg'))
  fs.writeFileSync(output('说明.txt'),'Reference')
  // Only the extension is used for this drag-and-drop test.
  fs.writeFileSync(output('测试.pdf'),'%PDF-1.4\n%%EOF')
  generate('anullsrc=r=44100:cl=stereo','-t','1',output('静音.wav'))
 }
 try{
  execFileSync(require('electron'),['src'],{env:{...process.env,SHIJI_TEST:dir,REFERENCE_SUITE:suite},stdio:'inherit',timeout:90000,windowsHide:true})
  if(!fs.existsSync(p.join(dir,'ok')))throw Error('No test result')
  console.log('PASS',suite)
 }catch(e){
  console.error('Test output:',dir)
  if(fs.existsSync(p.join(dir,'failed.txt')))console.error(fs.readFileSync(p.join(dir,'failed.txt'),'utf8'))
  throw e
 }
}
