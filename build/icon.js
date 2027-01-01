const fs=require('fs'),sharp=require('../src/node_modules/sharp')
;(async()=>{
 let png=await sharp('src/brand.svg',{density:288}).resize(256).png().toBuffer();fs.writeFileSync('src/icon.png',png)
 let h=Buffer.alloc(22);h[2]=1;h[4]=1;h[10]=1;h[12]=32;h.writeUInt32LE(png.length,14);h[18]=22
 fs.writeFileSync('src/icon.ico',Buffer.concat([h,png]))
})()
