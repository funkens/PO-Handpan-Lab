import { unlock, strike, tick, sequence } from './audio.js'
import './lake.js'

const $ = id => document.getElementById(id)
const notes = ['G3', 'D4', 'E♭4', 'F4', 'G4', 'A4', 'B♭4', 'C5', 'D5']
const degrees = ['1', '5', '♭6', '♭7', '1', '2', '♭3', '4', '5']
const midi = [55, 62, 63, 65, 67, 69, 70, 72, 74]
const places = ['中央', '6:00', '7:30', '9:00', '10:30', '12:00', '1:30', '3:00', '4:30']
const illustration = [0, 1, 3, 5, 7, 8, 6, 4, 2]
const lessons = [
  ['單音輕敲', '放鬆右手，輕碰一下就彈開。', '0000', '右右右右'],
  ['左右交替', '同一個音，兩手輪流敲出一樣的音量。', '0000', '右左右左'],
  ['留一拍空白', '遇到「休」就抬手，聽聲音慢慢散開。', '00-0', '左右-右'],
  ['兩音對話', '先低後高，最後一拍留給尾音。', '010-', '左右左-'],
  ['湖面漣漪', '四拍一行，試著把兩行連起來。', '134-431-', '左右左-右左右-'],
  ['月光小調', '讓旋律輕輕上行，再回到低音。', '14687532' + '13465310', '左右左右右左右左' + '左右左右左右左右']
].map(([title, hint, score, hands]) => ({
  title, hint, beats: [...score].map((id, i) => id === '-' ? null : { id: Number(id), hand: hands[i] })
}))

const storageKey = 'po-handpan-lab.positions.v1'
function readMap() {
  try {
    const data = JSON.parse(localStorage.getItem(storageKey))
    if (data?.verified === true && typeof data.direction === 'string' && data.direction.trim()
        && Array.isArray(data.ids) && data.ids.length === 9 && notes.every((_, i) => data.ids.includes(i))) return data
  } catch { /* 無法讀取時只用示意圖 */ }
  return null
}

let mapping = readMap()
let lesson = lessons[0]
let cursor = 0
let active = false
let cancel = null
let generation = 0
const pads = new Map()

function renderPan() {
  for (const pad of pads.values()) pad.remove()
  pads.clear()
  const layout = mapping?.ids ?? illustration
  layout.forEach((id, pos) => {
    const pad = document.createElement('button')
    const angle = (pos - 1) * Math.PI / 4
    const r = pos ? 35.4 : 0
    pad.style.left = (50 - r * Math.sin(angle)) + '%'
    pad.style.top = (50 + r * Math.cos(angle)) + '%'
    pad.className = pos ? 'pad' : 'pad center'
    pad.dataset.note = notes[id]
    pad.setAttribute('aria-label', [mapping ? places[pos] : '示意', notes[id], degrees[id] + ' 級，試聽'].join('，'))
    pad.innerHTML = '<strong>' + notes[id] + '</strong><small>' + degrees[id] + '</small>'
    pad.onclick = async () => {
      pad.classList.remove('tapped')
      void pad.offsetWidth
      pad.classList.add('tapped')
      try {
        const ctx = await unlock()
        strike(ctx.output, ctx.currentTime, midi[id])
        $('error').textContent = ''
      } catch { soundError() }
    }
    pads.set(id, pad)
    $('pan').append(pad)
  })
  $('status').querySelector('span').textContent = mapping
    ? '已校對 · 6 點朝自己（' + mapping.direction + '）'
    : '音位示意 · 尚未校對'
}

function renderBeats(index) {
  const from = index < 0 ? 0 : index - index % 4
  const row = lesson.beats.slice(from, from + 4)
  $('beats').replaceChildren(...row.map((beat, i) => {
    const cell = document.createElement('div')
    cell.innerHTML = beat ? '<strong>' + notes[beat.id] + '</strong>' + beat.hand + '手' : '<strong>休</strong>抬手'
    if (i + from === index) cell.setAttribute('aria-current', 'step')
    return cell
  }))
  for (const pad of pads.values()) pad.classList.remove('lit')
  const beat = lesson.beats[index]
  if (mapping && beat) {
    const pad = pads.get(beat.id)
    void pad.offsetWidth
    pad.classList.add('lit')
  }
}

function buttonState() {
  $('start').querySelector('use').setAttribute('href', active ? '#pause' : '#play')
  $('start').querySelector('span').textContent = active ? '暫停' : cursor ? '繼續練習' : '開始練習'
}

function stop(reset = false) {
  generation++
  cancel?.()
  cancel = null
  active = false
  if (reset) {
    cursor = 0
    renderBeats(-1)
  }
  buttonState()
}

function soundError() {
  $('error').textContent = '無法啟動音訊，請用 Safari 開啟後再點一次。'
}

async function start() {
  const token = ++generation
  active = true
  buttonState()
  $('error').textContent = ''
  try {
    const ctx = await unlock()
    if (token !== generation) return
    cancel = sequence(ctx, () => 60 / Number($('bpm').value), (bus, at) => {
      const beat = lesson.beats[cursor % lesson.beats.length]
      if ($('click').checked) tick(bus, at, cursor % 4 === 0)
      if ($('demo').checked && beat) strike(bus, at, midi[beat.id])
    }, () => {
      renderBeats(cursor % lesson.beats.length)
      cursor++
    })
  } catch {
    if (token === generation) {
      stop()
      soundError()
    }
  }
}

function choose(i) {
  lesson = lessons[i]
  stop(true)
  $('title').textContent = lesson.title
  $('hint').textContent = lesson.hint
  $('number').textContent = '0' + (i + 1) + ' / 06'
  Array.from($('list').children).forEach((row, n) => row.setAttribute('aria-pressed', n === i))
}

lessons.forEach(({ title, beats }, i) => {
  const option = document.createElement('button')
  option.innerHTML = '<b>0' + (i + 1) + '</b>' + title + '<small>' + beats.length + ' 拍</small>'
  option.onclick = () => { choose(i); $('lessons').close() }
  $('list').append(option)
})
$('start').onclick = () => active ? stop() : start()
$('replay').onclick = () => { stop(true); start() }
document.addEventListener('visibilitychange', () => { if (document.hidden) stop() })
window.addEventListener('pagehide', () => stop())

function tempo(delta = 0) {
  const slider = $('bpm')
  slider.value = Number(slider.value) + delta
  document.querySelector('output').value = slider.value
  slider.style.setProperty('--progress', (slider.value - 50) * 2 + '%')
}
$('slower').onclick = () => tempo(-5)
$('faster').onclick = () => tempo(5)
$('bpm').oninput = () => tempo()

for (const dialog of document.querySelectorAll('dialog')) {
  dialog.prepend($('dismiss').content.cloneNode(true))
  dialog.querySelector('.dismiss').onclick = () => dialog.close()
}
function openPanel(id) {
  stop()
  $(id).showModal()
  $(id).scrollTop = 0
}
$('learn').onclick = () => openPanel('guide')
$('choose').onclick = () => openPanel('lessons')
// 教學只記住上次看的步驟。影片由使用者點選後在 YouTube 開啟。
const videoSources = {
  'AS TEMAN': 'https://www.youtube.com/watch?v=hcdRDxY5_z8&t=',
  '瀧月堂': 'https://www.youtube.com/watch?v=O7NsS5D08dw&t='
}
const course = [
  {
    name: '落點', title: '先找一個會響的地方',
    film: ['AS TEMAN', 541, '看食指落在哪裡'],
    steps: ['把手碟放穩，肩膀放鬆。挑一個手伸得到的外圈音區，先不管音名。', '在小凹點旁的平面，用食指靠近指尖的指腹輕點就離開。稍微移一點，再敲一次。'],
    goal: '哪個位置的聲音留得比較久？記住那一點。',
    next: '找到落點了，練回彈', lesson: 0
  },
  {
    name: '回彈', title: '碰一下，手就離開',
    film: ['瀧月堂', 76, '看手指怎麼快速離開'],
    steps: ['手腕放鬆，其他手指懸空。想像碰到一滴水，指腹一碰就彈開。', '同一點敲兩次，中間等聲音散開。第二次試著更快離開，不必更用力。'],
    goal: '手已經離開，聲音還在嗎？很小聲也算。',
    next: '聽到尾音了，練單音', lesson: 0
  },
  {
    name: '單音', title: '把同一個音敲穩',
    film: ['AS TEMAN', 496, '看放鬆和抬手的差別'],
    steps: ['回到剛才的落點。右手敲一下，心裡數「二、三、四」，再敲下一下。', '慢慢做三輪。每次從相近的高度落下，聽聽三次的尾音。'],
    goal: '能重複敲出尾音，就試試下面的單音練習。跟不上時，先隔一拍再敲。',
    next: '單音穩了，換手試試', lesson: 0
  },
  {
    name: '換手', title: '讓兩手輪流說話',
    film: ['AS TEMAN', 466, '看兩手放在同一音區'],
    steps: ['找兩手都碰得到的音區。先右手兩下，再左手兩下，讓每一下都響完。', '慢慢數「右、左、右、左」。如果左手比較小聲，試著把右手放輕。'],
    goal: '四下聽起來差不多大聲，再換第二個音。',
    next: '試試兩個音的小旋律', lesson: 1
  },
  {
    name: '旋律', title: '用兩個音，敲一句話',
    film: ['AS TEMAN', 616, '看雙手怎麼移到別的音區'],
    steps: ['挑一個低音、一個高音。先分開試敲，再慢慢敲「低、高、低、休」。', '休的那一拍，兩手都離開，聽最後一個音。再試著把這四拍接起來。'],
    goal: '熟悉後，在「切換練習」裡接著玩「湖面漣漪」和「月光小調」。',
    next: '練習「兩音對話」 · 50 BPM', lesson: 3
  }
]
const advice = [
  '先讓另一隻手離開碟面。換到好伸手的外圈音區，在凹點旁換兩個落點，各輕敲一下。也可以換中指試試。',
  '保留同一個落點，縮短碰到碟面的時間。讓指腹先碰到，指甲和手掌都別碰到。停一下，聽有沒有小小的尾音。',
  '先用同一隻手，固定落點和起手高度，每一下都等聲音散開。找到舒服的力道後再練換手。'
]
const courseKey = 'po-handpan-lab.guide.v1'
let step = 0
try {
  const last = Number(localStorage.getItem(courseKey))
  if (Number.isInteger(last) && course[last]) step = last
} catch { /* 無法儲存時，仍可在本頁切換 */ }

function showAdvice(index) {
  $('advice').textContent = advice[index]
  Array.from($('symptoms').children).forEach((item, i) => item.setAttribute('aria-pressed', i === index))
}
Array.from($('symptoms').children).forEach((item, i) => item.onclick = () => showAdvice(i))

function renderFilm([author, seconds, focus]) {
  const time = Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0')
  if (navigator.onLine) {
    $('film').href = videoSources[author] + seconds + 's'
    $('filmNote').textContent = '連網看約 20 秒就暫停，回來試敲。只看手勢，別照影片編號找音。'
  } else {
    $('film').removeAttribute('href')
    $('filmNote').textContent = '目前離線，連網後可看影片。先照下方步驟試試。'
  }
  $('watch').textContent = focus
  $('source').textContent = author + ' · YouTube ' + time + ' 起'
}
for (const event of ['offline','online']) window.addEventListener(event, () => renderFilm(course[step].film))

function renderStep() {
  const unit = course[step]
  renderFilm(unit.film)
  $('stepTitle').textContent = unit.title
  Array.from($('course').children).forEach((item, i) => item.setAttribute('aria-pressed', i === step))
  $('landing').hidden = step !== 0
  $('bounce').hidden = step !== 1
  $('listen').hidden = step > 1
  $('listenError').textContent = ''
  $('instructions').replaceChildren(...unit.steps.map(text => {
    const li = document.createElement('li')
    li.textContent = text
    return li
  }))
  $('goal').textContent = unit.goal
  $('help').open = false
  showAdvice(0)
  $('nextStep').textContent = unit.next
  $('try').textContent = step === course.length - 1 ? '回到第一步' : '練習「' + lessons[unit.lesson].title + '」 · 50 BPM'
  $('guide').scrollTop = 0
}

function changeStep(index) {
  step = index
  try { localStorage.setItem(courseKey, String(step)) } catch { /* 記憶體內仍可使用 */ }
  renderStep()
  $('course').children[step].focus({ preventScroll: true })
}

course.forEach(({name}, i) => {
  const button = document.createElement('button')
  button.textContent = (i + 1) + ' ' + name
  button.onclick = () => changeStep(i)
  $('course').append(button)
})
$('nextStep').onclick = () => step === course.length - 1 ? practiceStep() : changeStep(step + 1)
$('try').onclick = () => step === course.length - 1 ? changeStep(0) : practiceStep()
function practiceStep() {
  choose(course[step].lesson)
  $('bpm').value = 50
  tempo()
  $('guide').close()
  if (!mapping) $('hint').textContent = step === 4 ? '照低、高、低、休練習，不必對照示意位置。' : '先敲你找到的音區，只跟拍子和左右手。'
  $('start').focus()
}
let sampleBus
function quietSample() {
  if (!sampleBus) return
  const old = sampleBus
  sampleBus = null
  old.gain.setTargetAtTime(0, old.context.currentTime, 0.005)
  setTimeout(() => old.disconnect(), 50)
}
$('guide').addEventListener('close', quietSample)
$('film').addEventListener('click', quietSample)
for (const id of ['dry', 'ring']) {
  $(id).onclick = async () => {
    try {
      const ctx = await unlock()
      if (!$('guide').open) return
      quietSample()
      sampleBus = ctx.createGain()
      sampleBus.connect(ctx.output)
      strike(sampleBus, ctx.currentTime, midi[1], id === 'dry')
      $('listenError').textContent = ''
    } catch {
      $('listenError').textContent = '無法播放，請用 Safari 開啟後再試。'
    }
  }
}
renderStep()


const selects = places.map((place, pos) => {
  const label = document.createElement('label')
  label.textContent = place
  const select = document.createElement('select')
  select.required = true
  select.add(new Option('音名', ''))
  notes.forEach((note, i) => select.add(new Option(note, String(i))))
  label.append(select)
  $('fields').append(label)
  return select
})

$('status').onclick = $('setup').onclick = () => {
  $('direction').value = mapping?.direction ?? ''
  $('verified').checked = false
  $('feedback').textContent = ''
  $('reset').hidden = !mapping
  selects.forEach((select, i) => select.value = mapping?.ids[i] ?? '')
  openPanel('calibrate')
}

$('mapping').onchange = e => {
  if (e.target !== $('verified')) $('verified').checked = false
  $('feedback').textContent = ''
}
function save(data) {
  try {
    if (data) localStorage.setItem(storageKey, JSON.stringify(data))
    else localStorage.removeItem(storageKey)
  } catch {
    $('feedback').textContent = '這個瀏覽器無法儲存，請允許網站儲存資料後再試。'
    return
  }
  mapping = data
  renderPan()
  stop(true)
  $('calibrate').close()
}
$('mapping').onsubmit = event => {
  event.preventDefault()
  const direction = $('direction').value.trim()
  if (!direction) {
    $('feedback').textContent = '請先記下照片朝向。'
    return
  }
  const ids = selects.map(s => Number(s.value))
  const duplicate = ids.find((id, i) => ids.indexOf(id) !== i)
  if (duplicate !== undefined) {
    $('feedback').textContent = notes[duplicate] + ' 重複了，請再核對音名。'
    return
  }
  save({ direction, ids, verified: true })
}
$('reset').onclick = () => {
  if (confirm('要清除這個瀏覽器的九音設定嗎？')) save(null)
}

renderPan()
choose(0)
tempo()

async function checkOffline() {
  const label = $('offline')
  if (location.protocol === 'file:') {
    label.textContent = '本機離線版'
    return
  }
  label.textContent = '準備離線中'
  const failed = () => { label.textContent = '尚未備妥離線版' }
  const timer = setTimeout(failed, 12000)
  try {
    if (!('serviceWorker' in navigator)) throw new Error()
    const workers = navigator.serviceWorker
    if (!workers.controller) await workers.register('./sw.js', { updateViaCache: 'none' })
    const registration = await workers.ready
    if (workers.controller) registration.update().catch(() => {})
    const channel = new MessageChannel()
    channel.port1.onmessage = event => {
      clearTimeout(timer)
      channel.port1.close()
      if (event.data) label.textContent = '✓ 離線就緒'
      else failed()
    }
    registration.active.postMessage('check-offline', [channel.port2])
  } catch {
    clearTimeout(timer)
    failed()
  }
}
checkOffline()
window.addEventListener('online', checkOffline)
