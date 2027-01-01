# Media tools for Reference 1.4.1

The public Windows package ships an independent FFmpeg program. No changes were made to FFmpeg, x264 or libwebp source. The default npm build is for local use and uses a different executable. The Reference MIT license does not replace the licenses of these components.

## Source archive

Download Reference-1.4.1-media-sources.zip from the [release](https://github.com/n22n2/Reference/releases/tag/v1.4.1). Verify SHA256SUMS.txt and the included archive checksums. Extract each input tarball in a clean directory with a short path without spaces. Check the FFmpeg detached signature against the key published by the [FFmpeg project](https://ffmpeg.org/download.html).

- ffmpeg.tar.xz and .asc from https://ffmpeg.org/releases/ffmpeg-8.1.4.tar.xz
- x264.tar.gz from https://codeload.github.com/mirror/x264/tar.gz/31e19f92f00c7003fa115047ce50978bc98c3a0d
- webp.tar.gz from https://storage.googleapis.com/downloads.webmproject.org/releases/webp/libwebp-1.6.0.tar.gz
- sharp.tar.gz from https://github.com/lovell/sharp-libvips/tree/v1.2.4
- mxe.tar.gz from https://github.com/libvips/build-win64-mxe/tree/v8.17.3

Additional image library sources are included under image-libs. The sharp-libvips archive includes version pins, patches and build instructions in build/posix.sh. See its notices and the installed @img/sharp-win32-x64/versions.json.

- https://github.com/libvips/libvips/releases/download/v8.17.3/vips-8.17.3.tar.xz
- https://github.com/frida/proxy-libintl/archive/0.5.tar.gz
- https://download.gnome.org/sources/glib/2.86/glib-2.86.1.tar.xz
- https://github.com/libexif/libexif/releases/download/v0.6.25/libexif-0.6.25.tar.xz
- https://github.com/strukturag/libheif/releases/download/v1.20.2/libheif-1.20.2.tar.gz
- https://cairographics.org/releases/cairo-1.18.4.tar.xz
- https://github.com/fribidi/fribidi/releases/download/v1.0.16/fribidi-1.0.16.tar.xz
- https://download.gnome.org/sources/pango/1.57/pango-1.57.0.tar.xz
- https://download.gnome.org/sources/librsvg/2.61/librsvg-2.61.2.tar.xz

## Windows x64 build

Tools used include Git for Windows sh, CMake, NASM 2.16.03 and w64devkit x64 2.12.1. Put w64devkit/bin and NASM first on PATH. Use PowerShell from the extracted sources. Stop on any error. Configure compiles temporary test executables. During release preparation Defender quarantined a temporary ffconf test.exe. Treat any alert as requiring review and keep protection enabled.

```powershell
$work = (Get-Location).Path
$out = "$work/out".Replace('\','/')
$sh = "$env:ProgramFiles\Git\usr\bin\sh.exe"
$env:SHELL = 'sh.exe'
$env:PKG_CONFIG_PATH = "$work\out\lib\pkgconfig"

cmake -S libwebp-1.6.0 -B webp-build -G 'MinGW Makefiles' "-DCMAKE_INSTALL_PREFIX=$out" -DCMAKE_BUILD_TYPE=Release -DWEBP_BUILD_ANIM_UTILS=OFF -DWEBP_BUILD_CWEBP=OFF -DWEBP_BUILD_DWEBP=OFF -DWEBP_BUILD_GIF2WEBP=OFF -DWEBP_BUILD_IMG2WEBP=OFF -DWEBP_BUILD_VWEBP=OFF -DWEBP_BUILD_WEBPINFO=OFF -DWEBP_BUILD_WEBPMUX=OFF -DWEBP_BUILD_EXTRAS=OFF -DWEBP_USE_THREAD=OFF
cmake --build webp-build -j 14 --target install

Push-Location x264-31e19f92f00c7003fa115047ce50978bc98c3a0d
& $sh -c ('export PATH="/usr/bin:$PATH"; sh ./configure --host=x86_64-w64-mingw32 --enable-static --disable-cli --disable-opencl --bit-depth=8 --prefix='+$out)
make -j12 install
Pop-Location

Push-Location ffmpeg-8.1.4
& $sh -c 'export PATH="/usr/bin:$PATH"; sh ./configure --target-os=mingw32 --arch=x86_64 --cc=gcc --pkg-config=pkg-config --pkg-config-flags=--static --disable-autodetect --disable-network --disable-doc --disable-debug --disable-ffplay --disable-ffprobe --disable-devices --disable-shared --enable-static --enable-gpl --enable-version3 --enable-libx264 --enable-libwebp --disable-encoders --enable-encoder=libx264,libwebp,pcm_s16le,wrapped_avframe,rawvideo --disable-muxers --enable-muxer=framecrc,h264,tee,image2,webp,mp4,mov,wav,null --disable-protocols --enable-protocol=file,pipe --disable-decoders --enable-decoder=h264,hevc,vp8,vp9,av1,mpeg1video,mpeg2video,mpeg4,mjpeg,mjpegb,prores,dnxhd,rawvideo,qtrle,webp,gif,bmp,tiff,exr,psd,targa,hap,wmv1,wmv2,wmv3,vc1,flv,h263,theora,aac,aac_latm,opus,mp3,mp3float,vorbis,flac,alac,ac3,eac3,wmav1,wmav2,pcm_s16le,pcm_u8,pcm_s24le,pcm_s32le,pcm_f32le --disable-filters --enable-filter=scale,select,showwavespic,aformat,aresample,anull,null,format,transpose,hflip,vflip,trim,atrim,setpts,asetpts,buffer,buffersink,abuffer,abuffersink,testsrc2,anullsrc,volume,crop,rotate,split,asplit,fps'
make -j16 ffmpeg.exe
Get-FileHash ffmpeg.exe
Pop-Location
$env:REFERENCE_MEDIA = $work
```

The exact executable can vary with the toolchain. Review the build and its dependencies before updating the digest in build/media.js. Keep w64devkit/COPYING.MinGW-w64-runtime.txt under the build root. From the project root after npm ci and npm run setup, run `node build/package.js --release` into a fresh dist/Reference. Test a copy with tests/ placed under resources/tests and REFERENCE_BINARY pointing to that copy of Reference.exe.

FFmpeg uses file and pipe protocols only. The configured decoder list is a request, subject to available dependencies. For instance EXR requires zlib and is absent in this build.
