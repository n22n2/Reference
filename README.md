# Arcluva · 弧光

**A local photo and video library for designers on Windows.** Compare motion frame by frame, arrange references on a board and save the frames you need.

[English](#english) · [简体中文](#简体中文) · [Русский](#русский) · [한국어](#한국어) · [日本語](#日本語)

[![Arcluva II · 48 seconds · 1080p60](docs/media/film.jpg)](https://n22n2.github.io/Reference/#film)

[▶ Arcluva II · 观看第二版宣传片 · Смотреть видео · 영상 보기 · 動画を見る](https://n22n2.github.io/Reference/#film) · [Download MP4](https://n22n2.github.io/Reference/media/reference.mp4)

[![Download Arcluva 1.5.0 for Windows x64](docs/media/download.svg)](https://github.com/n22n2/Reference/releases/download/v1.5.0/Reference-1.5.0-windows-x64.zip)

[v1.5.0](https://github.com/n22n2/Reference/releases/tag/v1.5.0) · [Website](https://n22n2.github.io/Reference/) · [All releases](https://github.com/n22n2/Reference/releases) · [SHA-256](https://github.com/n22n2/Reference/releases/download/v1.5.0/SHA256SUMS.txt) · [Changelog](CHANGELOG.md) · [MIT](LICENSE)

## English

[Download for Windows 10/11 x64](https://github.com/n22n2/Reference/releases/download/v1.5.0/Reference-1.5.0-windows-x64.zip) · Extract the entire ZIP into a new folder and open **Arcluva.exe**. No Node.js required. The build is unsigned. Verify SHA-256 before use. If antivirus software raises an alert, stop and investigate.

**Upgrading from Reference?** Arcluva is the new name. The GitHub repository and ZIP retain the Reference name. Close the old app and back up your library first. Arcluva reuses your previous profile and library when available. Keep external originals backed up separately. Older versions cannot use linked media.

To verify the ZIP, open PowerShell in your download folder and compare the result with the matching line in [SHA256SUMS.txt](https://github.com/n22n2/Reference/releases/download/v1.5.0/SHA256SUMS.txt).

```powershell
Get-FileHash -Algorithm SHA256 -LiteralPath .\Reference-1.5.0-windows-x64.zip
```

**Language** — Click the globe at the bottom left and choose English, 简体中文, Русский, 한국어, or 日本語. You can also use **Settings → Language → Save**. Arcluva remembers your choice. Switching languages leaves folder names, tags, and notes untouched. The optional extension follows your browser language.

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

[Arcluva II](https://n22n2.github.io/Reference/#film) is a 48-second tour of version 1.5 using a demo library. The interface footage was captured in Arcluva. The opening and closing shots use Seedance 2.6 Flash, with an original score generated in Jimeng. [Watch the first Reference film](https://github.com/n22n2/Reference/blob/aeee12aab89d17b551a67f63152a5340d6792fbc/docs/media/reference.mp4) for the earlier interface.

### License

The original code is available under the [MIT License](LICENSE). Electron, Sharp, FFmpeg, Lucide, Three.js, PDF.js, Chokidar, and other dependencies have their own licenses. If you redistribute a build, follow each component’s license and source distribution requirements, particularly those of the GPLv3 build of FFmpeg.

---

## 简体中文

[下载 Windows 10/11 x64 免安装版](https://github.com/n22n2/Reference/releases/download/v1.5.0/Reference-1.5.0-windows-x64.zip) · 完整解压到新文件夹，打开 **Arcluva.exe** 即可，无需安装 Node.js。此版未签名，请先核对 SHA-256。如遇安全软件报警，请停止运行并核查。

**从 Reference 升级**　弧光 Arcluva 是 Reference 的新名称。仓库和压缩包沿用 Reference 命名。升级前请关闭旧版、备份素材库。软件会沿用原配置和可用的素材库。外部原件需单独备份，旧版无法识别引用。

**切换语言**　点击左下角的地球图标，选择简体中文、English、Русский、한국어 或 日本語。也可以打开「设置 → 语言」，选择后保存。软件会记住选择，文件夹名、标签和备注保持原样。可选扩展跟随浏览器语言。

### 1.5 新功能

- 选择 2 到 4 段视频按 **C** 同步对比。拖动共用时间轴、逐帧微调偏移，或在双片对比中拖动分界。
- 选中照片和视频后按 **B** 打开参考画板，移动和缩放卡片。使用悬浮窗把参考置顶。
- 在视频预览按 **K** 标记动作，用洋葱皮叠看前后帧，查看 Alpha 通道，按范围和步长拆成 PNG 序列。
- 按 **Ctrl + ,** 打开「存储与缓存」。默认复制，手动导入照片和视频可选「引用原件」。帧缓存默认每库 1 GiB，可调整或关闭。
- 按 **Ctrl + K** 搜索，网格和底部素材条随滚动加载附近的缩略图。左下角调色盘可切换四种外观。

### 整理与预览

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

测试在独立临时目录使用合成样片，覆盖导入、去重、分类、语言切换、旋转、拖拽、逐帧定位、引用重连、缓存限制、大库浏览、同步对比和画板。

构建结果位于 `发布版/Arcluva/`。运行 `Arcluva.exe` 时请保留旁边的所有文件。官方 ZIP 使用[独立构建的 FFmpeg](build/MEDIA.md)，详见[第三方许可](THIRD_PARTY_NOTICES.md)。

### 数据与隐私

无需账号。副本、分类、标签和预览缓存在本机，使用网址导入时会连接指定来源。引用方式把外部文件路径保存在本机配置中。从库中删除引用会保留外部原件。移动原件后可重新引用相同文件。自动收集、旧库迁移和其他格式仍会复制。详见[备份、快捷键与引用重连说明](使用说明.md#简体中文)。

请将素材库和导出目录放在项目之外。提交问题时请先移除日志与截图中的用户名、文件名、来源网址和本机路径。

### 许可

项目原创代码的许可见 [LICENSE](LICENSE)。Electron、Sharp、FFmpeg、Lucide、Three.js、PDF.js 和 Chokidar 等第三方组件使用各自的许可证。重新分发打包后的程序时，需另行遵守这些组件的许可及源码提供要求，尤其是 GPLv3 的 FFmpeg 构建。

---

## Русский

[Скачать для Windows 10/11 x64](https://github.com/n22n2/Reference/releases/download/v1.5.0/Reference-1.5.0-windows-x64.zip) · Распакуйте весь ZIP в новую папку и запустите **Arcluva.exe**. Node.js не нужен. Сборка без цифровой подписи. Проверьте SHA-256. При предупреждении антивируса остановитесь и проверьте файл.

Arcluva — новое имя Reference, локальной библиотеки изображений и видео для Windows. Имя репозитория и ZIP осталось прежним. Перед обновлением закройте старую версию и сделайте резервную копию библиотеки. Приложение использует прежний профиль и доступную библиотеку. Храните отдельные копии внешних оригиналов. Старые версии не поддерживают ссылки.

**Язык** — нажмите на глобус внизу слева и выберите **Русский** или откройте **Настройки → Язык → Сохранить**. Выбор сохранится после перезапуска. Названия папок, теги и заметки не изменятся.

### Новое в 1.5

- Выберите 2–4 ролика и нажмите **C**. Перематывайте их вместе, сдвигайте по кадру и сравнивайте два видео с помощью шторки.
- **B** открывает доску для фото и видео. Меняйте размер и положение карточек. Закрепите нужный материал поверх окон.
- **K** добавляет заметку в видео. Наложите соседние кадры, проверьте альфа-канал или сохраните серию PNG.
- **Ctrl + , → Хранилище и кэш**. По умолчанию файлы копируются. При ручном импорте фото и видео можно добавить ссылки на оригиналы. Лимит кэша кадров по умолчанию — 1 ГиБ на библиотеку.
- **Ctrl + K** открывает поиск. При прокрутке загружаются ближайшие миниатюры. Палитра позволяет выбрать один из четырёх вариантов оформления.

### Библиотека и просмотр

- Перетащите папку для импорта с сохранением структуры. Один файл можно добавить в несколько папок без дублирования.
- Перемещайтесь по шкале времени. **Shift** позволяет точнее выбрать момент, **← / →** переключают кадры, **I / O** задают границы цикла, **S** сохраняет кадр в PNG.
- **R** поворачивает видео вправо, **Shift + R** — влево. Поворот виден на миниатюрах, при просмотре и на новых снимках. Исходный файл сохраняется без изменений.
- Масштабируйте и отражайте изображения, берите пробы цвета, добавляйте пометки. Фильтруйте по цвету, тегам, оценке и разрешению.
- Дополнительное расширение Chrome или Edge использует язык браузера. Отслеживание папок по умолчанию выключено.

### Запуск из исходного кода

Нужны Windows 10 или 11 x64, Node.js 24 и npm. Распакуйте исходники и откройте PowerShell в папке с README.

```powershell
npm ci
npm run setup
npm start
```

Первая установка требует подключения к интернету. Команда setup устанавливает зависимости в `src` и создаёт значки из SVG.

### Тесты и сборка

```powershell
npm test
npm run build
```

Тесты используют временную библиотеку и синтетические файлы. Они проверяют импорт, дубликаты, папки, языки, перетаскивание, поворот и покадровый просмотр. Запустите `发布版/Arcluva/Arcluva.exe`, сохранив все файлы сборки рядом.

### Данные и лицензия

Регистрация не нужна. Копии файлов, теги и кэш остаются на компьютере. Пути к оригиналам хранятся в локальном профиле. Удаление ссылки сохраняет оригинал. После переноса добавьте ссылку на тот же файл заново. Отслеживаемые папки, перенос библиотек и другие форматы по-прежнему используют копирование. При импорте по ссылке приложение обращается к указанному сайту. Храните библиотеку и экспорт вне папки проекта. Перед публикацией журналов и снимков удалите личные данные, имена файлов, пути и ссылки. См. [руководство](使用说明.md#русский).

Код проекта распространяется по [лицензии MIT](LICENSE). При распространении сборки соблюдайте лицензии сторонних компонентов и требования о предоставлении исходников, в частности GPLv3 для FFmpeg.

---

## 한국어

[Windows 10/11 x64 다운로드](https://github.com/n22n2/Reference/releases/download/v1.5.0/Reference-1.5.0-windows-x64.zip) · 새 폴더에 ZIP 전체를 풀고 **Arcluva.exe**를 실행하세요. Node.js는 필요 없습니다. 서명되지 않은 버전이므로 SHA-256을 확인하고 백신 경고가 뜨면 실행을 중지하세요.

Windows용 사진 및 동영상 라이브러리 Reference가 Arcluva로 이름을 바꿨습니다. 저장소와 ZIP 이름은 그대로입니다. 업데이트하기 전에 이전 앱을 닫고 라이브러리를 백업하세요. 기존 프로필과 연결된 라이브러리를 다시 사용합니다. 외부 원본은 별도로 백업하세요. 이전 버전은 원본 연결을 지원하지 않습니다.

**언어 변경**　왼쪽 아래 지구본을 눌러 **한국어**를 선택하거나 **설정 → 언어 → 저장**을 이용하세요. 다시 실행해도 선택한 언어가 유지됩니다. 폴더 이름, 태그, 메모는 바뀌지 않습니다.

### 1.5의 새 기능

- 동영상 2~4개를 선택하고 **C**로 동기 비교합니다. 공통 타임라인을 탐색하고 한 프레임씩 시점을 맞추거나 두 영상의 경계선을 움직여 보세요.
- **B**로 사진과 동영상을 보드에 배치하고 크기를 조절하세요. 플로팅 창으로 다른 창 위에 자료를 고정할 수 있습니다.
- 동영상 미리 보기에서 **K**로 메모를 남기세요. 어니언 스킨으로 앞뒤 프레임을 겹쳐 보거나 알파 채널을 확인하고 PNG 시퀀스를 추출할 수 있습니다.
- **Ctrl + , → 저장 공간 및 캐시**에서 기본값은 복사입니다. 사진과 동영상을 직접 가져올 때 원본을 연결할 수 있습니다. 프레임 캐시의 기본 한도는 라이브러리당 1 GiB입니다.
- **Ctrl + K**로 검색하세요. 스크롤하면 주변 썸네일만 불러옵니다. 팔레트에서 네 가지 테마를 전환할 수 있습니다.

### 자료 정리와 미리 보기

- 폴더를 끌어다 놓으면 구조를 유지한 채 가져옵니다. 같은 파일을 복제하지 않고 여러 폴더에 분류할 수 있습니다.
- 타임라인을 드래그하고 **Shift**로 미세 조정합니다. **← / →**로 한 프레임씩 이동하고 **I / O**로 구간을 반복하며 **S**로 PNG를 저장합니다.
- **R**로 오른쪽, **Shift + R**로 왼쪽으로 회전합니다. 썸네일, 미리 보기, 새 캡처에만 방향이 적용되고 원본은 유지됩니다.
- 이미지 확대, 좌우 반전, 색상 추출, 주석 추가를 지원합니다. 색상, 태그, 별점, 해상도로 필터링할 수 있습니다.
- 선택 사항인 Chrome 및 Edge 확장 프로그램은 브라우저 언어를 따릅니다. 폴더 감시는 기본적으로 꺼져 있습니다.

### 소스에서 실행

Windows 10 또는 11 x64, Node.js 24, npm이 필요합니다. 압축을 풀고 README가 있는 폴더에서 PowerShell을 열어 실행하세요.

```powershell
npm ci
npm run setup
npm start
```

처음 설치할 때 인터넷 연결이 필요합니다. setup은 `src`의 의존성을 설치하고 SVG로 앱 아이콘을 생성합니다.

### 테스트 및 빌드

```powershell
npm test
npm run build
```

테스트는 임시 라이브러리와 생성한 샘플 파일로 가져오기, 중복 처리, 분류, 언어 전환, 드래그, 회전, 프레임 이동을 확인합니다. 빌드 폴더 내의 모든 파일을 유지한 채 `发布版/Arcluva/Arcluva.exe`를 실행하세요.

### 데이터 및 라이선스

계정이 필요 없습니다. 파일 복사본, 태그, 캐시는 컴퓨터에 저장됩니다. 원본 경로는 로컬 프로필에 저장됩니다. 연결을 삭제해도 외부 원본은 남습니다. 원본을 옮겼다면 같은 파일을 다시 연결하세요. 자동 수집, 기존 라이브러리 이전 및 다른 형식은 계속 복사됩니다. URL로 가져오면 해당 사이트에 연결합니다. 라이브러리와 내보내기 폴더는 프로젝트 밖에 두세요. 로그나 화면을 공유하기 전에 개인정보, 파일명, 로컬 경로, URL을 지우세요. 자세한 내용은 [사용 설명서](使用说明.md#한국어)를 참고하세요.

프로젝트 코드는 [MIT 라이선스](LICENSE)를 따릅니다. 빌드를 재배포할 때는 FFmpeg의 GPLv3를 비롯한 각 구성 요소의 라이선스와 소스 제공 의무를 확인하세요.

---

## 日本語

[Windows 10/11 x64 版をダウンロード](https://github.com/n22n2/Reference/releases/download/v1.5.0/Reference-1.5.0-windows-x64.zip) · 新しいフォルダーに ZIP 全体を展開して **Arcluva.exe** を起動します。Node.js は不要です。未署名のため、SHA-256 を確認してください。ウイルス対策ソフトの警告が出たら実行を中止してください。

Windows 向けの写真・動画ライブラリ Reference は Arcluva に名称を変更しました。リポジトリと ZIP は従来の名前を使用します。更新前に旧版を終了し、ライブラリをバックアップしてください。既存のプロファイルと利用可能なライブラリを引き継ぎます。外部の元ファイルは別途バックアップしてください。旧版は参照に対応していません。

**言語の変更**　左下の地球アイコンから **日本語** を選ぶか、**設定 → 言語 → 保存** を使います。選択は再起動後も保持され、フォルダー名、タグ、メモは変わりません。

### 1.5 の新機能

- 動画を 2～4 本選んで **C** で同期比較します。共通のタイムライン、1 フレーム単位のずれ調整、2 本のワイプ比較を使えます。
- **B** で写真や動画をボードに並べ、サイズを調整します。小窓で他のウィンドウの手前に固定できます。
- 動画プレビューで **K** を押してメモを追加します。オニオンスキンで前後のコマを重ねたり、アルファを確認したり、PNG 連番を書き出したりできます。
- **Ctrl + , → 保存とキャッシュ** の既定値はコピーです。写真や動画を手動で読み込むときは元ファイルの参照も選べます。フレームキャッシュの既定値はライブラリごとに 1 GiB です。
- **Ctrl + K** で検索します。スクロールに合わせて近くのサムネイルを読み込みます。パレットで 4 種類の外観を切り替えます。

### 整理とプレビュー

- フォルダーをドロップして階層を保ったまま読み込みます。ファイルを複製せず複数のフォルダーに分類できます。
- タイムラインをドラッグし、**Shift** で微調整できます。**← / →** でコマ送り、**I / O** でループ区間の指定、**S** で PNG 保存ができます。
- **R** で右回転、**Shift + R** で左回転します。サムネイル、プレビュー、新しいキャプチャに向きを反映し、元の動画は変更しません。
- 画像の拡大縮小、左右反転、色の取得、注釈に対応。色、タグ、評価、解像度で絞り込めます。
- 任意の Chrome / Edge 拡張機能はブラウザーの言語に従います。フォルダー監視は初期状態でオフです。

### ソースから起動

Windows 10 または 11 x64、Node.js 24、npm が必要です。ソースを展開し、README のあるフォルダーで PowerShell を開きます。

```powershell
npm ci
npm run setup
npm start
```

初回のインストールにはインターネット接続が必要です。setup は `src` の依存パッケージをインストールし、SVG からアイコンを生成します。

### テストとビルド

```powershell
npm test
npm run build
```

テストでは一時ライブラリと生成したサンプルを使い、読み込み、重複処理、分類、言語切り替え、ドラッグ、回転、コマ送りを確認します。ビルド先のファイルをすべて残したまま `发布版/Arcluva/Arcluva.exe` を起動してください。

### データとライセンス

アカウントは不要です。ファイルのコピー、タグ、キャッシュは端末に保存されます。元ファイルのパスはローカルプロファイルに保存されます。参照を削除しても元ファイルは残ります。移動後は同じファイルを再度参照してください。自動収集、旧ライブラリからの移行、その他の形式には引き続きコピーを使います。URL から読み込むと指定のサイトに接続します。ライブラリと書き出し先はプロジェクト外に置き、ログや画面を共有する際は個人情報、ファイル名、パス、URL を取り除いてください。詳しくは [使い方](使用说明.md#日本語) をご覧ください。

本プロジェクトのコードは [MIT ライセンス](LICENSE) で公開しています。ビルドを再配布する場合は、FFmpeg の GPLv3 を含む各依存コンポーネントのライセンスとソース提供の条件に従ってください。
