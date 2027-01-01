# Reference

[English](#english) · [简体中文](#简体中文)

## English

Reference is a local media library for designers on Windows. Keep clips, storyboards, and images together, study motion frame by frame, and organize references by project and tag.

### Features

- Drop a folder into the library to import its contents and preserve its structure. One file can belong to several folders without taking up extra space.
- Scrub the timeline or use **← / →** to step through frames. Hold **Shift** while dragging for finer control. Press **I** and **O** to set a loop, or **S** to save a frame as a PNG.
- Press **R** to rotate a video clockwise or **Shift + R** to rotate it counterclockwise. Thumbnails, previews, and new frame captures follow the rotation. The original file stays unchanged.
- Zoom, mirror, sample colors, and annotate images. Filter by color, tag, rating, or resolution.
- Save web references with the optional Chrome or Edge extension. Folder monitoring is off by default.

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

Tests run in temporary folders using the app icon, a generated video, and silent audio. They cover imports, duplicate detection, folders, rotation, drag and drop, and frame seeking. They do not read your personal library.

Open `Reference.exe` in `发布版/Reference/`. Keep all the files in that folder together. This repository distributes source code. The build script bundles third-party components locally.

### Data and privacy

No account is required. Reference stores copies of your files, folders, tags, and preview cache on your computer. Importing from a URL connects to that site. See the [English user guide](使用说明.md#english) for backups, shortcuts, and video cache limits.

Keep your library and exports outside the project folder. Before reporting an issue, remove usernames, filenames, source URLs, and local paths from logs and screenshots.

### License

The original code is available under the [MIT License](LICENSE). Electron, Sharp, FFmpeg, Lucide, Three.js, PDF.js, Chokidar, and other dependencies have their own licenses. If you redistribute a build, follow each component’s license and source distribution requirements, particularly those of the GPLv3 build of FFmpeg.

---

## 简体中文

轻量的 Windows 本地设计参考库。把短片、分镜和图片放在一起，逐帧看动作，按项目和标签整理参考。

### 主要功能

- 拖入文件夹批量导入，保留目录结构。重复素材可以归到多个分类。
- 拖动时间轴查看画面，用左右方向键逐帧移动。按 **Shift** 拖动微调，**I / O** 设置循环，**S** 保存当前帧。
- 按 **R** 旋转视频，**Shift + R** 反向旋转。缩略图、预览和新截帧跟随旋转，原件保持不变。
- 图片缩放、镜像、取色和标注，支持按颜色、标签、星级和分辨率筛选。
- 可选的 Chrome / Edge 扩展可收集网页素材。默认不启用目录监控。

### 从源码运行

需要 Windows 10 / 11 x64、Node.js 24 和 npm。下载并解压源码，在包含本文件的目录运行以下命令。

```powershell
npm ci
npm run setup
npm start
```

首次安装需要联网下载 Electron 和其他依赖。setup 会安装 src 下的运行依赖，并从项目内的 SVG 生成程序图标。

### 测试和打包

```powershell
npm test
npm run build
```

测试使用临时目录、程序图标和 FFmpeg 生成的测试视频及静音音频，覆盖导入、去重、分类、旋转、拖拽与逐帧定位。测试不会读取个人素材库。

构建结果位于 `发布版/Reference/`。运行 `Reference.exe` 时请保留旁边的所有文件。此仓库仅提供源码，执行构建命令会在本地打包第三方运行库。

### 数据与隐私

无需账号。默认在本机保存原件副本、分类、标签和预览缓存。使用网址导入时会连接指定来源。首次使用前请阅读 [使用说明](使用说明.md)，了解备份、快捷键和视频缓存限制。

请将素材库和导出目录放在项目之外。提交问题时请先移除日志与截图中的用户名、文件名、来源网址和本机路径。

### 许可

项目原创代码的许可见 [LICENSE](LICENSE)。Electron、Sharp、FFmpeg、Lucide、Three.js、PDF.js 和 Chokidar 等第三方组件使用各自的许可证。重新分发打包后的程序时，需另行遵守这些组件的许可及源码提供要求，尤其是 GPLv3 的 FFmpeg 构建。
