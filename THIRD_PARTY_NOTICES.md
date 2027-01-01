# Reference 1.4.1 for Windows x64

Reference original code is licensed under MIT (LICENSE-Reference.txt in the ZIP).
Each dependency retains its own terms. Keep all notices with redistributed copies.

## Desktop runtime

- Electron 39.8.10 (MIT), Chromium, Node.js and bundled components including ffmpeg.dll. See LICENSE and LICENSES.chromium.html next to Reference.exe. [Electron source and build instructions](https://github.com/electron/electron/tree/v39.8.10).
- See resources/app/node_modules for licenses of Sharp, @img, Lucide, Three.js, PDF.js, Chokidar, readdirp, detect-libc and semver. See the project lockfiles for versions.
- Sharp 0.34.5 uses replaceable libvips 8.17.3 DLLs. Component versions and terms are in @img/sharp-win32-x64/versions.json and README.md and the sharp-libvips notices under licenses. You may replace compatible libraries and reverse engineer for debugging changes to LGPL components. See COPYING.LGPLv3 and COPYING.GPLv3 under licenses.

## Standalone FFmpeg program

The official ZIP invokes FFmpeg 8.1.4 as a separate process for thumbnails and the frame cache.
The executable in @ffmpeg-installer/win32-x64 is built from source with x264 and libwebp (GPL version 3 or later for the combined executable). See licenses for copyright, patent and license texts. This build has no network protocols. Codec support differs from npm development builds. Some formats such as EXR may need an external viewer.

[Get the corresponding sources, build instructions and checksums](https://github.com/n22n2/Reference/releases/tag/v1.4.1) in Reference-1.4.1-media-sources.zip and SHA256SUMS.txt. The archive includes FFmpeg, x264, libwebp, sharp-libvips and build-win64-mxe recipes. The original source URLs and additional component source links are in [MEDIA.md](https://github.com/n22n2/Reference/blob/v1.4.1/build/MEDIA.md).

For local development, npm run build instead uses @ffmpeg-installer/win32-x64 4.1.0. Its executable is not part of the official ZIP.
