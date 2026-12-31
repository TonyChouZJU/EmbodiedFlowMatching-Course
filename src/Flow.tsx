import { useEffect, useRef, useState } from 'react'
import { Maximize, Minimize, Pause, Play, RotateCcw, ChevronDown, Activity } from 'lucide-react'

function rng(seed: number) {
  return () => {
    seed = (Math.imul(1664525, seed) + 1013904223) | 0
    return (seed >>> 0) / 4294967296
  }
}
const random = rng(340)
const normal = () => Math.sqrt(-2 * Math.log(1 - random())) * Math.cos(random() * Math.PI * 2)
const seeds = Array.from({ length: 2600 }, () => [
  normal(),
  normal(),
  normal(),
  random(),
  random(),
  normal(),
  random(),
])
const palette = ['#9670ff', '#8364ff', '#526eff', '#329aff', '#22e3ff', '#3af6e4', '#54ffdc']
type Ctx = CanvasRenderingContext2D
function line(c: Ctx, ax: number, ay: number, bx: number, by: number, color: string, weight = 1) {
  c.strokeStyle = color
  c.lineWidth = weight
  c.beginPath()
  c.moveTo(ax, ay)
  c.lineTo(bx, by)
  c.stroke()
}
function dot(c: Ctx, x: number, y: number, r: number, color: string) {
  c.fillStyle = color
  c.beginPath()
  c.arc(x, y, r, 0, Math.PI * 2)
  c.fill()
}
function glow(c: Ctx, x: number, y: number, r: number, r2: number, color: string) {
  c.save()
  c.translate(x, y)
  c.scale(r, r2)
  const g = c.createRadialGradient(0, 0, 0, 0, 0, 1)
  g.addColorStop(0, color)
  g.addColorStop(1, 'transparent')
  dot(c, 0, 0, 1, 'transparent')
  c.fillStyle = g
  c.fill()
  c.restore()
}
function drawScene(w: number, h: number, c: Ctx) {
  const narrow = w < 640
  const size = Math.min(w * (narrow ? 0.49 : 0.4), h * 0.952)
  const left = w * (narrow ? 0.927 : 0.95) - size * 0.955
  const bottom = h * (narrow ? 0.84 : 0.963)
  const end = left + 0.199 * size,
    floor = bottom - 0.126 * size,
    ey = bottom - 0.175 * size
  const start = w * (narrow ? 0.16 : 0.147),
    sy = h * 0.54,
    span = end - start
  const unit = Math.min(1, w / 850 + 0.21)
  const height = Math.min(h, span * 0.8)
  function point(i: number, t: number) {
    const [dx, dy, dz, k, , q] = seeds[i]
    const s = 1 - t,
      spread = Math.pow(s, 2.5)
    const y =
      sy +
      (ey - sy) * t * t +
      height * (0.09 * Math.sin(t * 2 * Math.PI) - 0.23 * Math.sin(t * Math.PI) ** 2)
    const x = start + t * span
    return [
      x + dx * w * 0.053 * spread + dz * unit * 8 * Math.sin(Math.PI * t),
      y +
        height *
          (0.133 * dy * spread +
            0.092 * dz * Math.sin(Math.PI * 1.8 * t) * s +
            0.039 * q * Math.sin(t * 7 + k * 4) * Math.sin(Math.PI * t)),
    ]
  }
  // Perspective floor with fixed vanishing point and two softly lit contact shadows
  c.save()
  const horizon = Math.min(floor, ey) - size * 0.17
  const vanish = w * 0.45
  for (let i = -32; i <= 42; i++) {
    line(c, vanish + i * size * 0.046, horizon, vanish + i * size * 0.18, h, '#56bffc1a', 0.85)
  }
  for (let i = 0; i < 20; i++) {
    const yy = horizon + size * (Math.pow(1.17, i) - 1) * 0.021
    line(c, 0, yy, w, yy, '#57b2e718', 0.85)
  }
  c.globalCompositeOperation = 'destination-in'
  const mask = c.createLinearGradient(0, horizon, 0, h)
  mask.addColorStop(0, 'transparent')
  mask.addColorStop(0.56, '#ffffff')
  mask.addColorStop(1, '#ffffff25')
  c.fillStyle = mask
  c.fillRect(0, 0, w, h)
  c.restore()
  glow(c, left + 0.63 * size, floor, size * 0.31, size * 0.086, '#000')
  glow(c, end, ey + 0.043 * size, size * 0.18, size * 0.043, '#30f7ee99')
  glow(c, end, ey, size * 0.21, size * 0.21, '#00d7bb30')
  glow(c, start, sy, w * 0.21, height * 0.58, '#6430ff38')
  glow(c, start + span * 0.5, sy, span * 0.52, height * 0.37, '#0165ea2a')
  const g = c.createLinearGradient(start, 0, end, 0)
  palette.forEach((a, i) => g.addColorStop(i / (palette.length - 1), a))
  c.globalCompositeOperation = 'lighter'
  function trail(i: number, from: number, to: number, step: number) {
    c.beginPath()
    for (let t = from; t < to; t += step) c.lineTo(...(point(i, t) as [number, number]))
    c.lineTo(...(point(i, to) as [number, number]))
    c.stroke()
  }
  c.strokeStyle = g
  for (let i = 0; i < 170; i++) {
    c.globalAlpha = i % 7 === 1 ? 0.46 : 0.135
    c.lineWidth = unit * (i % 7 === 1 ? 1.05 : 0.6)
    trail(i, seeds[i][4] * 0.26, 1, 0.008)
  }
  for (let i = 0; i < seeds.length; i++) {
    const [dx, dy, , k, l, q, u] = seeds[i]
    if (i < 1580) {
      const x = start + dx * w * 0.054,
        y = sy + dy * height * 0.133
      c.globalAlpha = (0.36 + k * 0.68) * Math.max(0, 1 - (dx * dx + dy * dy) * 0.044)
      dot(c, x, y, unit * (0.4 + 1.42 * l * l), u > 0.65 ? '#8374ff' : u > 0.15 ? '#6e46fa' : '#c6a5ff')
    }
    const t = Math.pow(u, 1.2)
    const [x, y] = point(i, t)
    const color = palette[Math.floor(t * 6)]
    c.globalAlpha = 0.17 + 0.72 * k
    dot(c, x, y + q * height * 0.025, unit * (0.2 + l * 0.97), color)
    if (i % 14 === 0) {
      c.globalAlpha = 0.28
      dot(c, x, y + q * height * 0.1, unit * (0.45 + l), color)
    }
  }
  c.globalAlpha = 1
  c.globalCompositeOperation = 'source-over'
  // Glass target and projected footprint
  const r = size * 0.064
  c.save()
  c.translate(end, ey)
  c.beginPath()
  c.ellipse(0, r * 0.93, 1.95 * r, 0.52 * r, 0, 0, Math.PI * 2)
  c.strokeStyle = '#38ffda70'
  c.lineWidth = 1
  c.stroke()
  const poly = (p: number[][], fill: string) => {
    c.beginPath()
    p.forEach(([x, y]) => c.lineTo(x * r, y * r))
    c.closePath()
    c.fillStyle = fill
    c.fill()
    c.strokeStyle = '#83ffed'
    c.lineWidth = 1
    c.stroke()
  }
  c.shadowColor = '#03ffc8'
  c.shadowBlur = r * 0.53
  poly(
    [
      [-1, -0.55],
      [-0.32, -0.99],
      [1, -0.81],
      [0.42, -0.37],
    ],
    '#50ffdf9c',
  )
  poly(
    [
      [-1, -0.55],
      [0.42, -0.37],
      [0.42, 1.05],
      [-1, 0.83],
    ],
    '#12cacb99',
  )
  poly(
    [
      [0.42, -0.37],
      [1, -0.81],
      [1, 0.59],
      [0.42, 1.05],
    ],
    '#03a4a08c',
  )
  c.restore()
  return { left, bottom, size, point, unit, start, sy, end, ey, height }
}

type Scene = ReturnType<typeof drawScene>
function drawActive(c: Ctx, scene: Scene, t: number) {
  const { point, unit } = scene
  c.clearRect(0, 0, c.canvas.width, c.canvas.height)
  c.globalCompositeOperation = 'lighter'
  for (let i = 0; i < 260; i++) {
    const u = Math.max(0, t - seeds[i][4] * 0.096)
    const [x, y] = point(i, u)
    const color = palette[Math.round(u * 6)]
    const [a, b] = point(i, Math.max(0, u - 0.052))
    const g = c.createLinearGradient(a, b, x, y)
    g.addColorStop(0, 'transparent')
    g.addColorStop(1, color)
    c.globalAlpha = i % 4 ? 0.4 : 0.84
    c.strokeStyle = g
    c.lineWidth = unit * (0.4 + seeds[i][3])
    c.beginPath()
    c.moveTo(a, b)
    c.lineTo(x, y)
    c.stroke()
    dot(c, x, y, unit * (0.5 + seeds[i][3]), color)
    if (i % 6 === 1) glow(c, x, y, 8, 8, color + '67')
  }
  for (let i = 0; i < 7; i++) {
    const [x, y] = point(i, t)
    glow(c, x, y, 13, 13, palette[Math.round(t * 6)])
    c.globalAlpha = 1
    dot(c, x, y, unit * 2.2, '#e3fcff')
  }
}

export function Flow() {
  const frame = useRef<HTMLDivElement>(null)
  const field = useRef<HTMLCanvasElement>(null)
  const motion = useRef<HTMLCanvasElement>(null)
  const [scene, setScene] = useState<Scene>()
  const [t, setT] = useState(0.35),
    [speed, setSpeed] = useState(1)
  const [playing, play] = useState(false),
    [full, expand] = useState(false)
  useEffect(() => {
    const render = () => {
      const { width: w, height: h } = frame.current!.getBoundingClientRect()
      const ratio = Math.min(2, window.devicePixelRatio)
      if (!w || !h) return
      for (const canvas of [field.current!, motion.current!]) {
        canvas.width = w * ratio
        canvas.height = h * ratio
        canvas.getContext('2d')!.scale(ratio, ratio)
      }
      setScene(drawScene(w, h, field.current!.getContext('2d')!))
    }
    const obs = new ResizeObserver(render)
    obs.observe(frame.current!)
    return () => obs.disconnect()
  }, [])
  useEffect(() => {
    if (scene) drawActive(motion.current!.getContext('2d')!, scene, t)
  }, [t, scene])
  useEffect(() => {
    if (!playing) return
    let id: number
    const start = performance.now()
    const step = (now: number) => {
      const value = t + ((now - start) * speed) / 9000
      setT(Math.min(1, value))
      if (value >= 1) play(false)
      else id = requestAnimationFrame(step)
    }
    id = requestAnimationFrame(step)
    return () => cancelAnimationFrame(id)
  }, [playing, speed])
  useEffect(() => {
    if (!full) return
    const close = (e: KeyboardEvent) => {
      if (e.key === 'Escape') expand(false)
    }
    window.addEventListener('keydown', close)
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = prev
      window.removeEventListener('keydown', close)
    }
  }, [full])
  const pauseLabel = playing ? '暂停' : '播放'
  const expandLabel = full ? '退出全屏' : '全屏查看'
  return (
    <section className={'flow' + (full ? ' full' : '')} aria-label="流匹配概念演示">
      <div ref={frame} className="scene">
        <canvas ref={field} />
        <canvas ref={motion} />
        <div className="overlay">
          <Activity size={18} />
          交互演示
        </div>
        <button
          className="expand icon"
          aria-label={expandLabel}
          title={expandLabel}
          onClick={() => expand(!full)}
        >
          {full ? <Minimize /> : <Maximize />}
        </button>
        {scene && (
          <>
            <img
              alt="机械臂夹爪与目标方块"
              draggable="false"
              src="./arm.webp"
              style={{ width: scene.size, top: scene.bottom - scene.size, left: scene.left }}
            />
            <div className="tag noise" style={{ left: scene.start, top: scene.sy + scene.height * 0.344 }}>
              <i />
              随机噪声{' '}
              <em>
                x<sub>0</sub>
              </em>
            </div>
            <div
              className="tag target"
              style={{
                left: scene.end - (scene.end - scene.start) * 0.26,
                top: scene.sy - scene.height * 0.326,
              }}
            >
              <i />
              目标动作{' '}
              <em>
                x<sub>1</sub>
              </em>
            </div>
          </>
        )}
      </div>
      <div className="controls">
        <button
          className="play"
          onClick={() => {
            if (t >= 1) setT(0)
            play(!playing)
          }}
          title={pauseLabel}
          aria-label={pauseLabel}
        >
          {playing ? <Pause size={17} fill="currentColor" /> : <Play size={17} fill="currentColor" />}
        </button>
        <button
          className="icon"
          title="重置演示"
          aria-label="重置演示"
          onClick={() => {
            play(false)
            setT(0)
          }}
        >
          <RotateCcw size={19} />
        </button>
        <div className="time">
          t = <span>{t.toFixed(2)}</span>
        </div>
        <input
          aria-label="生成时间"
          min="0"
          max="1"
          step=".001"
          value={t}
          type="range"
          onChange={(e) => {
            play(false)
            setT(+e.target.value)
          }}
          style={{ background: 'linear-gradient(to right,var(--turq) ' + t * 100 + '%,#374352 0)' }}
        />
        <label className="speed">
          <select aria-label="播放速度" value={speed} onChange={(e) => setSpeed(+e.target.value)}>
            {[0.5, 1, 1.5, 2].map((sp) => (
              <option key={sp} value={sp}>
                {sp}×
              </option>
            ))}
          </select>
          <ChevronDown size={14} />
        </label>
      </div>
    </section>
  )
}
