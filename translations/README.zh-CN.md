# Arcluva · 弧光

**弧光是一款面向设计师的 Windows 本地照片和视频素材库。** 逐帧对比动作，把参考素材排到画板上，保存需要的画面。

[English](../README.md) · **简体中文** · [Русский](README.ru.md) · [한국어](README.ko.md) · [日本語](README.ja.md)

[![Arcluva · 观看宣传片 · 00:39](../docs/media/film.jpg)](https://n22n2.github.io/Reference/?lang=zh#film)

[▶ 观看宣传片](https://n22n2.github.io/Reference/?lang=zh#film) · 00:39 · [下载 MP4](https://n22n2.github.io/Reference/media/reference.mp4?v=4e5352ec) · [官网](https://n22n2.github.io/Reference/?lang=zh)

[下载 Windows 10/11 x64 免安装版](https://github.com/n22n2/Reference/releases/download/v1.5.1/Reference-1.5.1-windows-x64.zip) · 完整解压到新文件夹，打开 **Arcluva.exe** 即可，无需安装 Node.js。此版未签名，请先核对 SHA-256。如遇安全软件报警，请停止运行并核查。

**从 Reference 升级**　弧光 Arcluva 是 Reference 的新名称。仓库和压缩包沿用 Reference 命名。升级前请关闭旧版、备份素材库。软件会沿用原配置和可用的素材库。外部原件需单独备份，旧版无法识别引用。

**切换语言**　点击左下角的地球图标，选择简体中文、English、Русский、한국어 或 日本語。也可以打开「设置 → 语言」，选择后保存。软件会记住选择，文件夹名、标签和备注保持原样。可选扩展跟随浏览器语言。

**1.5.1** · 在单片预览或同步对比中按住 ← 或 → 连续逐帧查看。缓存有余量时，Arcluva 会按原尺寸预先解码附近帧，减少长按和快速换向时的卡顿。

## 1.5 新功能

- 选择 2 到 4 段视频按 **C** 同步对比。拖动共用时间轴、逐帧微调偏移，或在双片对比中拖动分界。
- 选中照片和视频后按 **B** 打开参考画板，移动和缩放卡片。使用悬浮窗把参考置顶。
- 在视频预览按 **K** 标记动作，用洋葱皮叠看前后帧，查看 Alpha 通道，按范围和步长拆成 PNG 序列。
- 按 **Ctrl + ,** 打开「存储与缓存」。默认复制，手动导入照片和视频可选「引用原件」。帧缓存默认每库 1 GiB，可调整或关闭。
- 按 **Ctrl + K** 搜索，网格和底部素材条随滚动加载附近的缩略图。左下角调色盘可切换四种外观。

## 整理与预览

- 拖入文件夹批量导入，保留目录结构。重复素材可以归到多个分类。
- 拖动时间轴查看画面，用左右方向键逐帧移动。按 **Shift** 拖动微调，**I / O** 设置循环，**S** 保存当前帧。
- 按 **R** 旋转视频，**Shift + R** 反向旋转。缩略图、预览和新截帧跟随旋转，原件保持不变。
- 图片缩放、镜像、取色和标注，支持按颜色、标签、星级和分辨率筛选。
- 可选的 Chrome / Edge 扩展可收集网页素材。默认不启用目录监控。

## 从源码运行

需要 Windows 10 / 11 x64、Node.js 24 和 npm。下载并解压源码，在项目根目录（包含 `package.json`）打开 PowerShell，运行以下命令。

```powershell
npm ci
npm run setup
npm start
```

首次安装需要联网下载 Electron 和其他依赖。setup 会安装 src 下的运行依赖，并从项目内的 SVG 生成程序图标。

## 测试和打包

```powershell
npm test
npm run build
```

测试在独立临时目录使用合成样片，覆盖导入、去重、分类、语言切换、旋转、拖拽、逐帧定位、引用重连、缓存限制、大库浏览、同步对比和画板。

构建结果位于 `发布版/Arcluva/`。运行 `Arcluva.exe` 时请保留旁边的所有文件。官方 ZIP 使用[独立构建的 FFmpeg](../build/MEDIA.md)，详见[第三方许可](../THIRD_PARTY_NOTICES.md)。

## 数据与隐私

无需账号。副本、分类、标签和预览缓存在本机，使用网址导入时会连接指定来源。引用方式把外部文件路径保存在本机配置中。从库中删除引用会保留外部原件。移动原件后可重新引用相同文件。自动收集、旧库迁移和其他格式仍会复制。详见[备份、快捷键与引用重连说明](../使用说明.md#简体中文)。

请将素材库和导出目录放在项目之外。提交问题时请先移除日志与截图中的用户名、文件名、来源网址和本机路径。

## 许可

项目原创代码的许可见 [LICENSE](../LICENSE)。Electron、Sharp、FFmpeg、Lucide、Three.js、PDF.js 和 Chokidar 等第三方组件使用各自的许可证。重新分发打包后的程序时，需另行遵守这些组件的许可及源码提供要求，尤其是 GPLv3 的 FFmpeg 构建。
