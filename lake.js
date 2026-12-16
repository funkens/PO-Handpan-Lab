// 只在視窗大小改變時重畫遠山與湖面。
const canvas = document.getElementById('lake')
const ctx = canvas.getContext('2d')
function draw() {
  const w = canvas.clientWidth
  const h = canvas.clientHeight
  const ratio = Math.min(devicePixelRatio, 2)
  canvas.width = w * ratio
  canvas.height = h * ratio
  ctx.scale(ratio, ratio)
  let seed = 142
  const random = () => (seed = seed * 16807 % 2147483647) / 2147483647
  const horizon = h * 0.72
  const sky = ctx.createLinearGradient(0, 0, 0, h)
  ;['#071620', '#102d40', '#255264', '#7a9a98', '#1b4050', '#081822'].forEach((color, i) =>
    sky.addColorStop([0, .32, .55, .72, .73, 1][i], color))
  ctx.fillStyle = sky
  ctx.fillRect(0, 0, w, h)
  for (let i = 0; i < w * h / 3600; i++) {
    const x = random() * w, y = random() * h * .58
    ctx.fillStyle = 'rgba(255,242,214,' + random() * .77 + ')'
    ctx.beginPath()
    ctx.arc(x, y, .26 + random() ** 4 * .9, 0, Math.PI * 2)
    ctx.fill()
  }
  const mx = w * .101, my = h * .245, radius = Math.min(23, w * .018)
  if (w > 700) {
    const halo = ctx.createRadialGradient(mx, my, radius, mx, my, radius * 8)
    halo.addColorStop(0, '#ffe7b53d')
    halo.addColorStop(.28, '#f5d29717')
    halo.addColorStop(1, '#f8dfaf00')
    ctx.fillStyle = halo
    ctx.fillRect(0, 0, w, horizon)
    ctx.fillStyle = '#ffedc5'
    ctx.beginPath()
    ctx.arc(mx, my, radius, -.06, 4.77)
    ctx.arc(mx + radius * .50, my - radius * .50, .66 * radius, 3.99, .73, true)
    ctx.fill()
  }

  function ridge(left, right, a, b, jag) {
    if (right - left < 2) {
      ctx.lineTo(right, b)
      return
    }
    const mid = (left + right) / 2
    const c = (a + b) / 2 + (random() - .5) * jag
    ridge(left, mid, a, c, jag * .57)
    ridge(mid, right, c, b, jag * .57)
  }
  const mountains = [
    ['#355969', [.46,.51,.43,.55,.52,.58,.49,.44,.54,.42,.46]],
    ['#234453', [.51,.59,.52,.58,.62,.56,.6,.55,.48,.55,.39]],
    ['#163544', [.55,.61,.65,.6,.65,.69,.65,.61,.59,.51,.54]],
    ['#0d2837', [.64,.66,.7,.71,.72,.72,.71,.68,.62,.64,.58]],
    ['#091d28', [.65,.695,.715,.74,.76,.76,.74,.72,.7,.67,.61]]
  ]
  for (const [color, heights] of mountains) {
    ctx.fillStyle = color
    ctx.beginPath()
    ctx.moveTo(0, horizon)
    ctx.lineTo(0, heights[0] * h)
    for (let i = 1; i < heights.length; i++) {
      ridge((i - 1) * w / 10, i * w / 10, heights[i-1] * h, heights[i] * h, h * .05)
    }
    ctx.lineTo(w, horizon)
    ctx.fill()
  }
  for (let i = 0; i < w * 1.75; i++) {
    const x = random() * w, y = random() ** 2
    const light = Math.max(0, 1 - Math.abs(x - mx) / (60 + y * 120))
    ctx.fillStyle = 'rgba(183,224,221,' + random() * (.12 + .2 * light) * (1 - y) + ')'
    ctx.fillRect(x, horizon + 2 + (h - horizon) * y, random() * (12 + y * 42), .4 + random() * .8)
  }
  for (const edge of [0, w]) {
    ctx.fillStyle = '#061721'
    const bank = x => h * (.835 + .18 * x / (.34 * w))
    ctx.beginPath()
    ctx.moveTo(edge, h)
    ctx.lineTo(edge, bank(0))
    ctx.lineTo(Math.abs(edge - .34 * w), bank(.34 * w))
    ctx.fill()
    for (let x = 0; x < w * .34; x += 2 + random() * 7) {
      const px = Math.abs(edge - x)
      const y = bank(x) + 5
      const size = 8 + (1 - x / (.34 * w)) ** 3 * (32 + random() ** 2 * h * .2)
      ctx.fillRect(px - size * .014, y - size, size * .028, size)
      for (let j = 0; j < 12; j++) {
        const half = (.025 + j * .011) * size * (.7 + .4 * random())
        const top = y - size + j * .062 * size
        ctx.beginPath()
        ctx.moveTo(px, top)
        ctx.lineTo(px - half, top + size * .22)
        ctx.lineTo(px, top + size * .18)
        ctx.lineTo(px + half, top + size * .22)
        ctx.fill()
      }
    }
  }
}
draw()
new ResizeObserver(draw).observe(canvas)
