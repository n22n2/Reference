const fs=require('node:fs'),sharp=require('../src/node_modules/sharp')
async function generate(){
 const sizes=[16,20,24,32,40,48,64,96,128,256]
 const image=await sharp('src/brand.svg',{density:144}).resize(1024).png().toBuffer()
 fs.writeFileSync('src/icon.png',image)
 const header=Buffer.alloc(6+16*sizes.length)
 header.writeUInt16LE(1,2)
 header.writeUInt16LE(sizes.length,4)
 const images=[]
 let offset=header.length
 for(const [index,size] of sizes.entries()){
  const png=await sharp(image).resize(size).png().toBuffer()
  const entry=6+16*index
  header[entry]=header[entry+1]=size===256?0:size
  header.writeUInt16LE(1,entry+4)
  header.writeUInt16LE(32,entry+6)
  header.writeUInt32LE(png.length,entry+8)
  header.writeUInt32LE(offset,entry+12)
  images.push(png)
  offset+=png.length
 }
 fs.writeFileSync('src/icon.ico',Buffer.concat([header,...images]))
}
generate().catch(error=>{console.error(error);process.exitCode=1})
