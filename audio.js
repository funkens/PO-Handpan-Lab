// 以基音、八度、十二度和短促金屬泛音疊出敲擊與尾韻。
function partial(bus, at, hz, amplitude, decay) {
  const ctx = bus.context
  const osc = ctx.createOscillator()
  const gain = ctx.createGain()
  osc.frequency.value = hz
  gain.gain.setValueAtTime(0, at)
  gain.gain.linearRampToValueAtTime(amplitude, at + 0.006)
  gain.gain.exponentialRampToValueAtTime(0.00005, at + decay)
  osc.connect(gain).connect(bus)
  osc.start(at)
  osc.stop(at + decay)
}

export function strike(bus, at, midi, damped = false) {
  const hz = 440 * 2 ** ((midi - 69) / 12)
  const sustain = damped ? 0.13 : 2.9 * (300 / hz) ** 0.35
  partial(bus, at, hz, 0.26, sustain)
  partial(bus, at, hz * 1.002, 0.048, sustain * 0.8)
  partial(bus, at, hz * 2.003, 0.11, sustain * 0.62)
  partial(bus, at, hz * 2.995, 0.064, sustain * 0.5)
  partial(bus, at, hz * 4.27, 0.034, 0.22)
  partial(bus, at, hz * 5.91, 0.023, 0.075)
}

export function tick(bus, at, accent) {
  partial(bus, at, accent ? 1350 : 1000, 0.12, 0.084)
  partial(bus, at, 2250, 0.045, 0.045)
}

let context
export async function unlock() {
  if (!context || context.state === 'closed') {
    context = new AudioContext()
    const limiter = context.createDynamicsCompressor()
    limiter.threshold.value = -10
    limiter.ratio.value = 8
    limiter.attack.value = 0.002
    limiter.connect(context.destination)
    context.output = limiter
  }
  if (context.state !== 'running') await context.resume()
  return context
}

// 一次只排下一拍。停止時連同已排入音訊時鐘的聲音一起靜音。
export function sequence(ctx, period, sound, display) {
  const bus = ctx.createGain()
  bus.connect(ctx.output)
  let due = ctx.currentTime + 0.035
  let frame, pending = false
  function update() {
    const now = ctx.currentTime
    if (now > due + 0.15) due = now
    if (!pending && now + 0.09 >= due) {
      sound(bus, Math.max(now, due))
      pending = true
    }
    if (now >= due) {
      display()
      due += period()
      pending = false
    }
    frame = requestAnimationFrame(update)
  }
  update()
  return () => {
    cancelAnimationFrame(frame)
    bus.gain.setTargetAtTime(0, ctx.currentTime, 0.005)
    setTimeout(() => bus.disconnect(), 50)
  }
}
