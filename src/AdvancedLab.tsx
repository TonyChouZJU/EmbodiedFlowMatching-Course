import { useState, type ReactNode } from 'react'
import { Timeline } from './Research'
import {
  start,
  end,
  match,
  cost,
  schedule,
  shortAngle,
  cacheTime,
  profiles,
  sum,
  payoff,
  rtcWeights,
  quantiles,
} from './experiments'
import { gaussian, type Point } from './math'

const teal = '#4cede0',
  blue = '#619fff',
  violet = '#b89aff',
  white = '#e4edff',
  rose = '#ff8d95',
  gray = '#9cacc8',
  gold = '#ffca76',
  rule = '#354a68'
const seq = (n: number) => Array.from({ length: n }, (_, i) => i)
const rad = Math.PI / 180
const fixed = (n: number) => Number(n.toFixed(2))
const opt = match()
const rand = gaussian(3343)
const vectors = seq(460).map((i) => [rand(), rand(), (i % 2 ? 1.65 : -1.65) + 0.24 * rand(), 0.34 * rand()])
function text(
  x: number,
  y: number,
  value: ReactNode,
  color = gray,
  size = 17,
  anchor: 'start' | 'middle' | 'end' = 'middle',
) {
  return (
    <text x={x} y={y} fontSize={size} fill={color} textAnchor={anchor}>
      {value}
    </text>
  )
}
function line(x: number, y: number, u: number, v: number, color = rule, width = 1, dash?: string) {
  return (
    <line
      x1={x}
      y1={y}
      x2={u}
      y2={v}
      stroke={color}
      strokeWidth={width}
      strokeDasharray={dash}
      strokeLinecap="round"
    />
  )
}
function curve(pts: Point[], color: string, width = 3) {
  return (
    <polyline
      points={pts.map((p) => p.join(',')).join(' ')}
      fill="none"
      stroke={color}
      strokeWidth={width}
      strokeLinecap="round"
    />
  )
}
function dot(x: number, y: number, color: string, r = 5) {
  return <circle cx={x} cy={y} fill={color} r={r} stroke="#0c1522" strokeWidth="1.2" />
}
function rect(x: number, y: number, w: number, h: number, color: string, r = 4) {
  return <rect x={x} y={y} width={w} height={h} rx={r} fill={color} />
}
function Numbers() {
  const [input, set] = useState(
    '92, 87, 95, 112, 89, 99, 93, 91, 89, 94, 93, 91, 120, 107, 99, 92, 103, 101, 135, 240',
  )
  const q = quantiles(input)
  return (
    <details className="numbers">
      <summary>用自己的延迟数据计算 P50 / P95</summary>
      <label>
        粘贴逐次请求耗时，单位为毫秒。用空格或逗号分隔，默认值是教学样本。
        <textarea value={input} onChange={(e) => set(e.target.value)} aria-label="逐次请求延迟" />
      </label>
      <div aria-live="polite">
        {q
          ? q.n + ' 次　 P50 ' + q.p50 + ' ms　 P95 ' + q.p95 + ' ms　 最大值 ' + q.max + ' ms'
          : '请输入非负数值'}
      </div>
    </details>
  )
}
type Knob = [string, number, number, number, number, string?]
const inputs: Record<string, Knob[]> = {
  '7.2': [['生成时间', 0, 1, 0.01, 0.5]],
  '7.3': [['生成时间', 0, 1, 0.01, 0.43]],
  '7.4': [
    ['起始方向', -180, 180, 5, 170, '°'],
    ['目标方向', -180, 180, 5, -170, '°'],
    ['转动进度', 0, 1, 0.01, 0.5],
  ],
  '7.5': [
    ['起始时刻 r', 0, 0.85, 0.05, 0.2],
    ['区间长度（剩余时间占比）', 10, 100, 5, 75, '%'],
  ],
  '8.1': [['模型加速倍率', 1, 6, 0.25, 2, '×']],
  '8.2': [
    ['速度评估次数', 1, 16, 1, 8],
    ['每步额外读写', 0, 6, 0.5, 1, ' ms'],
    ['缓存前缀长度', 128, 2048, 128, 512],
  ],
  '8.3': [
    ['额外编译时间', 0, 4000, 100, 1000, ' ms'],
    ['编译后单次耗时', 8, 50, 1, 24, ' ms'],
    ['请求次数', 1, 200, 1, 100],
  ],
  '8.4': [
    ['推理延迟', 0, 600, 10, 120, ' ms'],
    ['旧队列剩余', 2, 16, 1, 10, ' 步'],
  ],
  '8.5': [],
}
const modes: Record<string, string[]> = {
  '7.3': ['配对 A', '配对 B', '配对 C'],
  '8.1': profiles.map((p) => p.name),
  '8.4': ['线性引导', '指数引导'],
  '8.5': ['联合训练', '冻结骨干', '知识隔离'],
}
function compare(title: string[], panel: (i: number) => ReactNode) {
  return (
    <>
      {line(300, 23, 300, 287)}
      {[0, 1].map((i) => (
        <g transform={'translate(' + i * 300 + ',0)'} key={i}>
          {text(150, 35, title[i], white, 20)}
          {panel(i)}
        </g>
      ))}
    </>
  )
}
export function AdvancedLab({ id }: { id: string }) {
  const [vals, set] = useState(() => inputs[id]?.map((p) => p[4]) ?? [])
  const [mode, pick] = useState(id === '8.5' ? 2 : 0)
  const [a, b, c] = vals
  let info = '',
    value = '',
    caption = '',
    graphic: ReactNode
  if (id === '7.1') return <Timeline />
  switch (id) {
    case '7.2': {
      graphic = compare(['线性日程', '方差保持日程'], (i) => {
        const { signal, noise } = schedule(a, !!i)
        return (
          <>
            {line(24, 148, 276, 148)}
            {line(150, 53, 150, 235)}
            <svg x="8" y="45" width="284" height="190">
              {vectors.map(([x, y, u, v], k) => (
                <circle
                  key={k}
                  cx={142 + (noise * x + signal * u) * 45}
                  cy={103 - (noise * y + signal * v) * 45}
                  r="2.35"
                  opacity=".8"
                  fill={k % 2 ? teal : violet}
                />
              ))}
            </svg>
            {text(150, 272, 'α = ' + signal.toFixed(2) + '    σ = ' + noise.toFixed(2), gray, 18)}
          </>
        )
      })
      info = '系数平方和 · 线性 / VP'
      value = schedule(a, false).power.toFixed(2) + '  /  1.00'
      caption = '每个点都由同一对样本混合得到，颜色标记目标簇。试试两端和中点，比较两幅图中的分散程度。'
      break
    }
    case '7.3': {
      const pairing = [
        [0, 3, 4, 7, 1, 5, 6, 2],
        [3, 5, 0, 4, 7, 6, 2, 1],
        [4, 0, 1, 2, 5, 7, 6, 3],
      ][mode]
      graphic = compare(['打乱配对', '批内最优配对'], (i) => {
        const order = i ? opt : pairing
        const paths = order.map((j, k) => [
          25 + start[k][0] * 62,
          210 - start[k][1] * 62,
          25 + end[j][0] * 62,
          210 - end[j][1] * 62,
        ])
        return (
          <>
            {paths.map(([x, y, u, v], k) => (
              <g key={k}>
                {line(x, y, u, v, i ? '#3f9895' : '#7763bc', 1.6)}
                {dot(x, y, violet)}
                {dot(u, v, teal)}
              </g>
            ))}
            {paths.map(([x, y, u, v], k) => (
              <g key={k}>{dot(x + a * (u - x), y + a * (v - y), white, 5)}</g>
            ))}
            {text(150, 275, 'C = ' + cost(order).toFixed(3), i ? teal : violet, 20)}
          </>
        )
      })
      info = '平均平方距离降幅'
      value = ((1 - cost(opt) / cost(pairing)) * 100).toFixed(1) + '%'
      caption =
        '紫点为起点，青点为终点，白点随时间移动。左侧可切换三组不同的排列，右侧使用相同的两组端点重算最优指派。'
      break
    }
    case '7.4': {
      const delta = shortAngle(a, b)
      graphic = compare(['直接插值', '圆上短弧'], (i) => {
        const color = i ? teal : violet,
          d = i ? delta : b - a
        const coord = (angle: number, r = 84): Point => [
          150 + r * Math.cos(angle * rad),
          150 - r * Math.sin(angle * rad),
        ]
        const arc = (f: number) => seq(91).map((j) => coord(a + (d * f * j) / 90))
        const [x, y] = coord(a + c * d)
        return (
          <>
            <circle cx="150" cy="150" r="84" fill="none" stroke={rule} strokeWidth="2" />
            {seq(24).map((j) => (
              <g key={j}>{line(...coord(15 * j, 90), ...coord(15 * j, j % 6 ? 94 : 100), rule, 2)}</g>
            ))}
            {text(266, 157, '0°')}
            {line(150, 150, ...coord(a), gray, 1, '4 5')}
            <g opacity=".38">{curve(arc(1), color, 7)}</g>
            {curve(arc(c), color, 6)}
            {dot(...coord(a), gold)}
            {dot(...coord(a + d), white)}
            {line(150, 150, x, y, color, 3)}
            {dot(150, 150, color)}
            {dot(x, y, color, 7)}
            {text(150, 276, '转角 ' + d + '°', color, 19)}
          </>
        )
      })
      info = '当前方向 · 直接 / 短弧'
      value = fixed(a + c * (b - a)) + '° / ' + fixed(a + c * delta) + '°'
      caption = '金色为起点，白色为终点。读数保留连续转角，超过 180° 仍以原方向继续计数。'
      break
    }
    case '7.5': {
      const t = a + ((1 - a) * b) / 100,
        slope = 2 * a,
        avg = t + a
      const xy = (x: number, y: number): Point => [62 + x * 484, 254 - y * 211]
      const prediction = a * a + slope * (t - a)
      graphic = (
        <>
          {line(62, 32, 62, 254)}
          {line(62, 254, 552, 254)}
          {curve(
            seq(101).map((i) => xy(i / 100, (i / 100) ** 2)),
            white,
            2,
          )}
          {line(...xy(a, a * a), ...xy(t, prediction), violet, 3)}
          {line(...xy(a, a * a), ...xy(t, t * t), teal, 3)}
          {line(...xy(t, t * t), ...xy(t, prediction), rose, 1.8, '4 4')}
          {dot(...xy(a, a * a), white)}
          {dot(...xy(t, prediction), violet)}
          {dot(...xy(t, t * t), teal)}
          {text(83, 49, '位置 x(t) = t²', white, 17, 'start')}
          {text(83, 82, '起点切线斜率  ' + slope.toFixed(2), violet, 17, 'start')}
          {text(83, 112, '区间平均速度  ' + avg.toFixed(2), teal, 17, 'start')}
          {text(80, 283, '0')}
          {text(300, 283, '生成时间')}
          {text(544, 283, '1')}
        </>
      )
      info = '一次欧拉更新的绝对误差'
      value = (t * t - prediction).toFixed(4)
      caption =
        '区间 [' +
        a.toFixed(3) +
        ', ' +
        t.toFixed(3) +
        ']。青色割线连接实际起止状态，紫色切线表示按起点速度推进。拉长区间，观察红色误差线。'
      break
    }
    case '8.1': {
      const parts = profiles[mode].parts,
        changed = [parts[0] / a, ...parts.slice(1)]
      const colors = [violet, blue, teal, gold]
      graphic = (
        <>
          {[parts, changed].map((list, i) => (
            <g key={i} transform={'translate(0,' + i * 95 + ')'}>
              {text(40, 42, i ? '推算结果' : '原始分项之和', white, 18, 'start')}
              {text(558, 42, sum(list).toFixed(1) + ' ms', i ? teal : white, 20, 'end')}
              {rect(40, 58, 520, 34, '#1b2c42')}
              {list.map((v, k) => (
                <g key={k}>{rect(40 + sum(list.slice(0, k)) * 3.72, 58, v * 3.72 - 1, 34, colors[k], 2)}</g>
              ))}
            </g>
          ))}
          {['模型', '网络', '缩放', '其他'].map((name, i) => (
            <g key={i}>
              {rect(40 + 135 * i, 225, 12, 12, colors[i], 2)}
              {text(60 + 135 * i, 237, name, gray, 17, 'start')}
              {text(40 + 135 * i, 267, parts[i] + ' ms', white, 17, 'start')}
            </g>
          ))}
        </>
      )
      value = (sum(parts) / sum(changed)).toFixed(2) + '×'
      info = '端到端加速倍率'
      caption =
        '上方采用作者公布的分项耗时，下方只改变模型速度。其余环节合计 ' +
        sum(parts.slice(1)).toFixed(1) +
        ' ms，是本例模型无限加速时仍然存在的开销。'
      break
    }
    case '8.2': {
      const { repeat, cached, mib } = cacheTime(a, b, c)
      const scale = 510 / Math.max(repeat, cached)
      graphic = (
        <>
          {['每次重新编码', '前缀仅编码一次'].map((name, i) => (
            <g key={name} transform={'translate(0,' + i * 98 + ')'}>
              {text(44, 50, name, white, 18, 'start')}
              {text(556, 50, (i ? cached : repeat) + ' ms', i ? teal : white, 18, 'end')}
              {rect(44, 67, 510, 38, '#1b2c42')}
              {i === 1 && rect(44, 67, 36 * scale, 38, violet, 0)}
              {seq(a).map((j) => {
                const x = 44 + (i ? 36 + j * (5 + b) : j * 41) * scale
                return (
                  <g key={j}>
                    {!i && rect(x, 67, 36 * scale, 38, violet, 0)}
                    {i === 1 && rect(x, 67, b * scale, 38, gold, 0)}
                    {rect(x + (i ? b : 36) * scale, 67, 5 * scale, 38, teal, 0)}
                    {line(x, 67, x, 105, '#121a2a', 1)}
                  </g>
                )
              })}
            </g>
          ))}
          {text(107, 260, '前缀计算', violet)}
          {text(292, 260, '动作后缀', teal)}
          {text(471, 260, '缓存读写', gold)}
        </>
      )
      info = '假设加速比 / 前缀显存'
      value = (repeat / cached).toFixed(2) + '× / ' + mib + ' MiB'
      caption = '调整调用次数，观察何时读取缓存反而更慢。前缀长度只用于估算存储量，耗时参数固定以隔离变量。'
      break
    }
    case '8.3': {
      const threshold = payoff(a, 40, b),
        limit = Math.max(8000, a + b * 200)
      const xy = (x: number, y: number): Point => [60 + x * 2.4, 246 - (y * 206) / limit]
      graphic = (
        <>
          {seq(5).map((i) => (
            <g key={i}>
              {line(60, 246 - 51.5 * i, 540, 246 - 51.5 * i)}
              {text(45, 252 - 51.5 * i, fixed((limit * i) / 4000), gray, 15, 'end')}
            </g>
          ))}
          {text(72, 25, '累计时间 (s)', gray, 16, 'start')}
          {text(385, 25, '普通执行', violet)}
          {text(507, 25, '编译后', teal)}
          {line(...xy(0, 0), ...xy(200, 8000), violet, 3)}
          {line(...xy(0, a), ...xy(200, a + 200 * b), teal, 3)}
          {line(...xy(c, 0), ...xy(c, limit), gray, 1, '4 4')}
          {dot(...xy(c, 40 * c), violet)}
          {dot(...xy(c, a + c * b), teal)}
          {text(60, 275, '0')}
          {text(300, 275, '请求次数')}
          {text(538, 275, '200')}
        </>
      )
      info = '累计耗时首次更短'
      value = threshold ? '第 ' + threshold + ' 次' : '当前条件下无净收益'
      caption =
        '示例基线 40 ms / 次。执行 ' +
        c +
        ' 次，普通版共 ' +
        (c * 0.04).toFixed(2) +
        ' 秒，编译版含启动共 ' +
        ((a + b * c) / 1000).toFixed(2) +
        ' 秒。'
      break
    }
    case '8.4': {
      const { weights, d, gap } = rtcWeights(a, b, !!mode)
      graphic = (
        <>
          {text(44, 36, '旧队列', white, 18, 'start')}
          {text(550, 36, '每格 50 ms', gray, 16, 'end')}
          {seq(16).map((i) => (
            <g key={i}>
              {rect(44 + i * 32, 53, 28, 27, i < d ? (i < b ? violet : rose) : i < b ? blue : '#223452', 3)}
              {text(58 + i * 32, 105, i, gray, 14)}
              {rect(44 + i * 32, 155, 28, 75, '#203049', 3)}
              {rect(44 + i * 32, 230 - weights[i] * 75, 28, weights[i] * 75, teal, 2)}
            </g>
          ))}
          {line(42 + d * 32, 46, 42 + d * 32, 84, white, 2)}
          {text(44, 139, '引导权重', white, 18, 'start')}
          {text(550, 139, '范围 0 – 1', gray, 16, 'end')}
          {text(102, 271, '已承诺', violet)}
          {text(300, 271, '可调整重叠', blue)}
          {text(492, 271, '缺口', rose)}
        </>
      )
      info = '已承诺 / 缺失周期'
      value = Math.min(b, d) + ' 步 / ' + gap + ' 步'
      caption = gap
        ? '预计需要 ' +
          d +
          ' 步旧动作，出现 ' +
          gap +
          ' 个无旧动作可用的周期。需要提前请求、降低延迟或执行安全回退。'
        : '白线标记推理完成后可用的首个控制步。可调整的重叠区有 ' +
          (b - d) +
          ' 步，青色高度表示生成时约束旧方案的权重。'
      break
    }
    case '8.5': {
      const blocks: [number, number, string, string][] = [
        [38, 115, '视觉语言骨干', blue],
        [216, 42, '词元预测', violet],
        [216, 188, '动作专家', teal],
        [420, 42, '离散损失', violet],
        [420, 188, '流匹配损失', teal],
      ]
      graphic = (
        <>
          {blocks.map(([x, y, name, col]) => (
            <g key={name}>
              {rect(x, y, 136, 52, col + '22', 9)}
              {text(x + 68, y + 33, name, col, 18)}
            </g>
          ))}
          {[0, 1].map((i) => {
            const y = i ? 214 : 68,
              col = i ? teal : violet,
              pass = i ? mode === 0 : mode !== 1
            return (
              <g key={i}>
                {line(106, i ? 167 : 115, 106, y, gray, 1.6)}
                {line(106, y, 215, y, gray, 1.6)}
                {line(352, y, 420, y, gray, 1.6)}
                <path d={'M215 ' + y + 'l-10 -6v12Z M420 ' + y + 'l-10 -6v12Z'} fill={gray} />
                <path
                  d={'M420 ' + (y + 15) + ' H352'}
                  fill="none"
                  stroke={col}
                  strokeWidth={2.5}
                  strokeDasharray="5 4"
                />
                <path d={'M352 ' + (y + 15) + ' l9 -5v10Z'} fill={col} />
                <path
                  d={'M216 ' + (y + 15) + ' H' + (pass ? '58 V' + (i ? 167 : 115) : '186')}
                  stroke={col}
                  fill="none"
                  strokeWidth={2.5}
                  strokeDasharray="5 4"
                />
                {pass ? (
                  <path d={i ? 'M58 167l-6 10h12Z' : 'M58 115l-6 -10h12Z'} fill={col} />
                ) : (
                  line(186, y + 6, 186, y + 24, rose, 4)
                )}
              </g>
            )
          })}
          {text(297, 144, '前向读取 →', gray, 16)}
          {text(300, 285, '虚线为梯度，红线为阻断', white, 17)}
        </>
      )
      info = '骨干接收的梯度'
      value = ['词元 + 动作', '不更新', '仅词元'][mode]
      caption = '简化计算图。切换模式时，连续专家始终可以读取骨干特征，变化的是反向传播的路径。'
    }
  }
  return (
    <>
      <div className="labgrid advanced">
        <div className="plot">
          <svg role="img" aria-label={info + ' ' + value} viewBox="0 0 600 300">
            {graphic}
          </svg>
        </div>
        <div className="knobs">
          {modes[id] && (
            <div className="choices">
              {modes[id].map((label, i) => (
                <button
                  key={label}
                  aria-pressed={mode === i}
                  className={mode === i ? 'active' : ''}
                  onClick={() => pick(i)}
                >
                  {label}
                </button>
              ))}
            </div>
          )}
          {inputs[id].map(([name, min, max, step, , unit], i) => (
            <label key={name}>
              <span>
                {name}
                <b>
                  {vals[i]}
                  {unit}
                </b>
              </span>
              <input
                aria-label={name}
                type="range"
                value={vals[i]}
                min={min}
                max={max}
                step={step}
                onChange={(e) => set(vals.map((val, k) => (i === k ? Number(e.target.value) : val)))}
                style={{
                  background:
                    'linear-gradient(90deg,var(--mint) ' +
                    ((vals[i] - min) * 100) / (max - min) +
                    '%,var(--border) 0)',
                }}
              />
            </label>
          ))}
          <div className="readout" aria-live="polite">
            {info}
            <b>{value}</b>
          </div>
        </div>
      </div>
      <div className="caption">{caption}</div>
      {id === '8.1' && <Numbers />}
    </>
  )
}
