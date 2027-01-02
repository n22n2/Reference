# Arcluva

**A local photo and video library for designers on Windows.** Compare motion frame by frame, arrange references on a board and save the frames you need.

**English** · [简体中文](translations/README.zh-CN.md) · [Русский](translations/README.ru.md) · [한국어](translations/README.ko.md) · [日本語](translations/README.ja.md)

[![Arcluva · Watch the film · 00:39](docs/media/film.jpg)](https://n22n2.github.io/Reference/?lang=en#film)

[▶ Watch the film](https://n22n2.github.io/Reference/?lang=en#film) · 00:39 · [Download MP4](https://n22n2.github.io/Reference/media/reference.mp4?v=4e5352ec)

[![Download Arcluva 1.5.1 for Windows x64](docs/media/download.svg)](https://github.com/n22n2/Reference/releases/download/v1.5.1/Reference-1.5.1-windows-x64.zip)

[v1.5.1](https://github.com/n22n2/Reference/releases/tag/v1.5.1) · [Website](https://n22n2.github.io/Reference/?lang=en) · [All releases](https://github.com/n22n2/Reference/releases) · [SHA-256](https://github.com/n22n2/Reference/releases/download/v1.5.1/SHA256SUMS.txt) · [Changelog](CHANGELOG.md) · [MIT](LICENSE)

## Get started

[Download for Windows 10/11 x64](https://github.com/n22n2/Reference/releases/download/v1.5.1/Reference-1.5.1-windows-x64.zip) · Extract the entire ZIP into a new folder and open **Arcluva.exe**. No Node.js required. The build is unsigned. Verify SHA-256 before use. If antivirus software raises an alert, stop and investigate.

**Upgrading from Reference?** Arcluva is the new name. The GitHub repository and ZIP retain the Reference name. Close the old app and back up your library first. Arcluva reuses your previous profile and library when available. Keep external originals backed up separately. Older versions cannot use linked media.

To verify the ZIP, open PowerShell in your download folder and compare the result with the matching line in [SHA256SUMS.txt](https://github.com/n22n2/Reference/releases/download/v1.5.1/SHA256SUMS.txt).

```powershell
Get-FileHash -Algorithm SHA256 -LiteralPath .\Reference-1.5.1-windows-x64.zip
```

**Language** — Click the globe at the bottom left and choose English, Simplified Chinese, Russian, Korean, or Japanese. You can also use **Settings → Language → Save**. Arcluva remembers your choice. Switching languages leaves folder names, tags, and notes untouched. The optional extension follows your browser language.

**1.5.1** · Hold ← or → to step through a clip or a synchronized comparison. Arcluva prepares nearby frames at source resolution when cache space is available. Stopping or reversing direction no longer leaves the preview waiting for every earlier seek.

### What’s new in 1.5

| Task | How to do it |
| --- | --- |
| Compare timing | Select 2–4 clips and press **C**. Scrub together, adjust offsets one frame at a time or drag the wipe between two clips. |
| Build a reference board | Select photos and videos, then press **B**. Arrange and resize tiles or pin a reference above your other windows. |
| Break down movement | Press **K** in video preview to mark a pose. Overlay adjacent frames with **Onion skin**, inspect alpha or export a PNG sequence. |
| Save space | Press **Ctrl + ,** and open **Storage and cache**. Copies remain the default. Link manually imported photos and videos to their originals or adjust the 1 GiB frame cache per library. |
| Find a reference | Press **Ctrl + K** to search. Large grids and filmstrips load nearby thumbnails as you scroll. Choose one of four finishes from the palette. |

### Library and playback

- Drop a folder into the library to import its contents and preserve its structure. One file can belong to several folders without taking up extra space.
- Scrub the timeline or use **← / →** to step through frames. Hold **Shift** while dragging for finer control. Press **I** and **O** to set a loop, or **S** to save a frame as a PNG.
- Press **R** to rotate a video clockwise or **Shift + R** to rotate it counterclockwise. Thumbnails, previews, and new frame captures follow the rotation. The original file stays unchanged.
- Zoom, mirror, sample colors, and annotate images. Filter by color, tag, rating, or resolution.
- Save web references with the optional Chrome or Edge extension. Folder monitoring is off by default.

### Inside Arcluva

![Library with motion studies, environments and lighting references](docs/media/library.webp)

![Scrubbing back and forth in the video preview](docs/media/scrub.gif)

[Play the timeline demo](https://n22n2.github.io/Reference/media/demo.mp4) · [Light theme](docs/media/light.webp)

The 39-second film (Chinese titles, optional English subtitles on the site) shows frame stepping, synchronized comparison and one-click board arrangement. It uses a demo library and animates the transition between board layouts. The motion studies, music and sound effects were created with Jimeng.

### Run from source

You need Windows 10 or 11 (x64), Node.js 24, and npm. Download and extract the source code, then open PowerShell in the folder containing this README.

```powershell
npm ci
npm run setup
npm start
```

The first installation needs an internet connection to download Electron and other dependencies. The setup script installs runtime dependencies in `src` and generates the app icons from the included SVG.

### Test and build

```powershell
npm test
npm run build
```

Tests run in temporary folders with synthetic media. They exercise imports, link recovery, cache limits, large libraries, language switching, drag and drop, rotation, frame seeking, synchronized playback and board controls.

Open `Arcluva.exe` in `发布版/Arcluva/`. Keep all the files in that folder together. The official ZIP uses [a separate FFmpeg build](build/MEDIA.md). See [third-party notices](THIRD_PARTY_NOTICES.md).

### Data and privacy

Arcluva works without an account. Files, metadata and caches stay on your computer. Importing from a URL contacts that site. Linking keeps the file in place and saves its path in your local profile. Deleting a link in Arcluva leaves the external file intact. After moving a file, link the identical original again. Watched folders, migrations and other file types still use copies. See the [user guide](使用说明.md#english) for backup and relinking instructions.

Keep your library and exports outside the project folder. Before reporting an issue, remove usernames, filenames, source URLs, and local paths from logs and screenshots.

### License

The original code is available under the [MIT License](LICENSE). Electron, Sharp, FFmpeg, Lucide, Three.js, PDF.js, Chokidar, and other dependencies have their own licenses. If you redistribute a build, follow each component’s license and source distribution requirements, particularly those of the GPLv3 build of FFmpeg.
