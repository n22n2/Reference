// Only include the reviewed standalone tool and its notices in public packages.
const fs = require('node:fs')
const path = require('node:path')
const {createHash} = require('node:crypto')

exports.install = (dest, root) => {
  const work = process.env.REFERENCE_MEDIA
  if (!work) throw Error('Set REFERENCE_MEDIA as described in build/MEDIA.md')
  const ff = path.join(work, 'ffmpeg-8.1.4/ffmpeg.exe')
  const hash = createHash('sha256').update(fs.readFileSync(ff)).digest('hex')
  if (hash !== 'aecfee76f8aaea1ef69efdbc18ae4ad8686b861210ef72837e7326952ae577c5')
    throw Error('Review the media build and update its SHA-256 before packaging')

  const licenses = path.join(dest, 'licenses')
  fs.mkdirSync(licenses, {recursive: true})
  const files = {
    'w64devkit': ['COPYING.MinGW-w64-runtime.txt'],
    'ffmpeg-8.1.4': ['COPYING.GPLv3', 'COPYING.LGPLv3', 'LICENSE.md'],
    'x264-31e19f92f00c7003fa115047ce50978bc98c3a0d': ['COPYING'],
    'libwebp-1.6.0': ['COPYING', 'PATENTS'],
    'sharp-libvips-1.2.4': ['THIRD-PARTY-NOTICES.md']
  }
  for (const [dir, names] of Object.entries(files)) {
    for (const file of names) fs.copyFileSync(path.join(work,dir,file),path.join(licenses,dir+'-'+file))
  }
  fs.copyFileSync('THIRD_PARTY_NOTICES.md',path.join(dest,'THIRD_PARTY_NOTICES.md'))
  const bin = path.join(root,'node_modules/@ffmpeg-installer/win32-x64')
  fs.mkdirSync(bin,{recursive:true})
  fs.copyFileSync(ff,path.join(bin,'ffmpeg.exe'))
}
