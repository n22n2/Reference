const strings = {
  en: [
    "Study motion.\nKeep the frame.",
    "A local library for your design references. Collect images and clips, compare frames and save the moments that matter.",
    "Download for Windows", "Free & open source · ZIP · 135 MiB", "Reference product film · 30 seconds",
    "One clip, several projects.", "Drop in a folder to keep its structure. File a clip under several projects with a single stored copy. Find it again by tag, color or rating.",
    "Dark", "Light", "Inside the video player", "Step one frame", "Set loop points", "Rotate the view 90°", "Save a PNG",
    "Start with a folder of your own.",
    "Extract the entire ZIP into a new folder and open Reference.exe. Your library stays on this PC. No account required. This build is unsigned. Check the SHA-256 before opening it and stop if your antivirus alerts you.",
    "User guide", "Releases", "Reference library with twelve example images and clips"
  ],
  zh: [
    "逐帧看动作，\n留住灵感。",
    "专为设计师打造的本地图片和视频参考库。把分镜、照片和短片放在一起，拖动时间轴细看动作，随时保存关键画面。",
    "下载 Windows 版", "免费开源 · ZIP · 135 MiB", "Reference 产品宣传片 · 30 秒",
    "一份素材，多个项目。", "拖入文件夹，保留原有目录结构。同一段视频可归到多个项目，只存一份副本。按标签、颜色或评分快速找回。",
    "深色", "浅色", "视频预览快捷键", "逐帧前进或后退", "设置循环起点和终点", "顺时针旋转视图 90°", "保存当前帧为 PNG",
    "从一个素材文件夹开始",
    "完整解压 ZIP 到新文件夹，打开 Reference.exe 即可。无需账号，素材库保存在本机。此版本未签名，建议先核对 SHA-256。若安全软件报警，请停止运行并核查。",
    "使用说明", "所有版本", "Reference 素材库中的 12 份图片和视频示例"
  ],
  ru: [
    "Изучайте движение\nкадр за кадром.",
    "Локальная библиотека референсов для дизайнеров. Собирайте изображения и видео, сравнивайте кадры и сохраняйте нужные моменты.",
    "Скачать для Windows", "Бесплатно · Открытый код · ZIP · 135 МиБ", "Знакомство с Reference · 30 секунд",
    "Один клип для разных проектов", "Перетащите папку с сохранением структуры. Один клип можно добавить в несколько проектов без дублирования. Ищите по тегам, цвету или оценке.",
    "Тёмная", "Светлая", "Клавиши видеоплеера", "Шаг на один кадр", "Начало и конец цикла", "Поворот на 90°", "Сохранить кадр в PNG",
    "Как начать",
    "Распакуйте ZIP целиком в новую папку и запустите Reference.exe. Библиотека хранится на компьютере. Регистрация не нужна. Сборка без цифровой подписи. Проверьте SHA-256 перед запуском. При предупреждении антивируса остановитесь и проверьте файл.",
    "Руководство", "Все версии", "Библиотека Reference с 12 примерами изображений и видео"
  ],
  ko: [
    "움직임을 살펴보고\n한 프레임을 담으세요.",
    "디자이너를 위한 로컬 자료 라이브러리입니다. 이미지와 동영상을 모아 프레임을 비교하고 원하는 순간을 저장하세요.",
    "Windows용 다운로드", "무료 오픈 소스 · ZIP · 135 MiB", "Reference 소개 영상 · 30초",
    "여러 프로젝트에서 같은 영상 사용하기", "폴더를 끌어다 놓으면 구조를 유지합니다. 같은 영상을 여러 프로젝트로 분류해도 사본은 하나만 저장합니다. 태그, 색상, 별점으로 다시 찾으세요.",
    "어둡게", "밝게", "동영상 단축키", "한 프레임씩 이동", "반복 구간 지정", "화면을 90° 회전", "현재 프레임을 PNG로 저장",
    "시작하기",
    "ZIP 전체를 새 폴더에 풀고 Reference.exe를 실행하세요. 계정 없이 이 PC에 라이브러리를 보관할 수 있습니다. 서명되지 않은 버전입니다. 실행 전에 SHA-256을 확인하고 백신 경고가 발생하면 실행을 중지하세요.",
    "사용 설명서", "전체 버전", "이미지와 동영상 예시 12개가 있는 Reference 라이브러리"
  ],
  ja: [
    "動きを読み解く。\n一瞬を切り取る。",
    "デザイナーのためのローカル資料ライブラリ。画像と動画をまとめて、フレームを見比べ、欲しい瞬間を保存できます。",
    "Windows 版をダウンロード", "無料・オープンソース · ZIP · 135 MiB", "Reference 紹介動画 · 30 秒",
    "ひとつの動画を複数のプロジェクトに。", "フォルダーをドロップすると階層を保ったまま読み込めます。動画を複数のプロジェクトに分類しても、保存するコピーはひとつ。タグ、色、評価から探せます。",
    "ダーク", "ライト", "動画のショートカット", "1 フレームずつ移動", "ループ区間を指定", "表示を 90° 回転", "現在のフレームを PNG で保存",
    "使い始めるには",
    "ZIP 全体を新しいフォルダーに展開し、Reference.exe を開きます。アカウントは不要で、ライブラリはこの PC に保存されます。未署名のため、実行前に SHA-256 を確認してください。ウイルス対策ソフトの警告が出たら実行を中止してください。",
    "使い方", "すべてのバージョン", "画像と動画のサンプル 12 点が並ぶ Reference ライブラリ"
  ]
}

const menu = document.querySelector('#lang')
const preview = document.querySelector('#preview')
function showLanguage(code) {
  if (!Object.hasOwn(strings,code)) code = 'en'
  menu.value = code
  document.documentElement.lang = code === 'zh' ? 'zh-CN' : code
  const labels = strings[code]
  document.querySelectorAll('[data-i]').forEach(el => el.textContent = labels[el.dataset.i])
  preview.alt = labels[18]
  for (const track of document.querySelector('#film').textTracks) {
    track.mode = track.language === code ? 'showing' : 'disabled'
  }
  document.title = 'Reference · ' + labels[0].replace('\n',' ')
  const anchor = menu.selectedOptions[0].textContent.toLowerCase()
  document.querySelector('#guide').hash = anchor
}
let saved
try { saved = localStorage.getItem('reference-language') } catch {}
showLanguage(new URLSearchParams(location.search).get('lang') || saved || navigator.language.split('-')[0])
menu.onchange = () => {
  showLanguage(menu.value)
  try { localStorage.setItem('reference-language',menu.value) } catch {}
  const url = new URL(location.href)
  url.searchParams.set('lang',menu.value)
  history.replaceState(null,'',url)
}
const buttons = document.querySelectorAll('.switch button')
buttons.forEach((button,i) => {
  button.onclick = () => {
    buttons.forEach(b => b.setAttribute('aria-pressed',String(b === button)))
    preview.src = i ? 'media/light.webp' : 'media/library.webp'
  }
})
