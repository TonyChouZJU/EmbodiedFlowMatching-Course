import { reading } from './reading'
import { useEffect, useMemo, useState, lazy, Suspense, type ReactNode } from 'react'
import {
  Play,
  Pause,
  ArrowRight,
  ChevronRight,
  FileCode2,
  ArrowUpRight,
  Download,
  Box,
  ChartSpline,
  RotateCcw,
} from 'lucide-react'
import {
  models,
  milestones,
  repo,
  sampleRows,
  unpack,
  pointers,
  inverseAngles,
  startFrame,
  type Trace,
  type Task,
  type Model,
} from './workshop'
import './workshop.css'

const Arm = lazy(() => import('./Arm'))
const seq = (n: number) => Array.from({ length: n }, (_, i) => i)
const fmt = (x: number, p = 3) => Number(x.toFixed(p)).toString()
const shape = (...size: number[]) => '[' + size.join(', ') + ']'
const cols = (m: Model) =>
  m === 'smolvla'
    ? ['底座', '肩', '肘', '腕屈伸', '腕旋转', '夹爪']
    : ['Δx', 'Δy', 'Δz', 'Δrx', 'Δry', 'Δrz', '夹爪']
const mint = '#53edd6',
  purple = '#b399ff',
  chalk = '#dfe9fc',
  slate = '#9aabc4'
type Example = { m: Model; task: Task; d: Trace; stage: number }
type Book = Record<Model, Record<Task, Trace>>
let source: Book | undefined
let selection: Model = 'pi0'
let color: Task = 'mint'
function Switch({ options, value, set }: { options: string[]; value: number; set: (v: number) => void }) {
  return (
    <div className="choices">
      {options.map((x, i) => (
        <button
          key={x}
          className={i === value ? 'active' : ''}
          aria-pressed={i === value}
          onClick={() => set(i)}
        >
          {x}
        </button>
      ))}
    </div>
  )
}
function Knob({
  name,
  value,
  set,
  max,
  min = 0,
  display,
}: {
  name: string
  value: number
  set: (v: number) => void
  max: number
  min?: number
  display?: string
}) {
  return (
    <label>
      <span>
        {name}
        <b>{display ?? value}</b>
      </span>
      <input
        type="range"
        aria-label={name}
        min={min}
        max={max}
        value={value}
        onChange={(e) => set(Number(e.target.value))}
        style={{
          background:
            'linear-gradient(90deg,var(--mint) ' +
            ((value - min) * 100) / (max - min) +
            '%,var(--border) 0)',
        }}
      />
    </label>
  )
}
function Board({ plot, ctrl, note }: { plot: ReactNode; ctrl: ReactNode; note: string }) {
  return (
    <>
      <div className="labgrid">
        <div className="plot">{plot}</div>
        <div className="knobs">{ctrl}</div>
      </div>
      <div className="caption">{note}</div>
    </>
  )
}
function Read({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="readout">
      {label}
      <b>{value}</b>
    </div>
  )
}
function useTimer(max: number, start: number, ms: number) {
  const [index, setIndex] = useState(start),
    [playing, play] = useState(false)
  useEffect(() => {
    if (!playing) return
    if (index >= max) {
      play(false)
      return
    }
    const tick = setTimeout(() => setIndex((i) => i + 1), ms)
    return () => clearTimeout(tick)
  }, [index, playing, max, ms])
  const seek = (k: number) => {
    play(false)
    setIndex(k)
  }
  const controls = (label: string) => (
    <div className="walkPlay">
      <button
        onClick={() => {
          if (index >= max) setIndex(0)
          play(!playing)
        }}
      >
        {playing ? <Pause size={16} /> : <Play size={16} fill="currentColor" />}
        {playing ? '暂停' : index === max ? '重新播放' : label}
      </button>
      <button title="回到起点" aria-label="回到起点" onClick={() => seek(0)}>
        <RotateCcw size={16} />
      </button>
    </div>
  )
  return { index, seek, controls }
}
function AxisChart({ frames, index, task }: { frames: number[][]; index: number; task: Task }) {
  const x = (i: number) => 50 + frames[i][1] * 7.3 + 225
  const y = (i: number) => 254 - frames[i][2] * 8.4
  const path = frames.map((_, i) => x(i) + ',' + y(i))
  const paint = task === 'mint' ? mint : purple
  return (
    <svg viewBox="0 0 550 310" role="img" aria-label="指尖在侧向与高度平面上的投影">
      {seq(6).map((i) => (
        <g key={i}>
          <path d={'M56 ' + (254 - i * 42) + 'H505'} stroke="#2c4058" />
          <text x="42" y={259 - i * 42} textAnchor="end">
            {i * 5}
          </text>
        </g>
      ))}
      {[-20, -10, 0, 10, 20].map((j) => (
        <g key={j}>
          <path d={'M' + (275 + j * 7.3) + ' 44V254'} stroke="#283c56" />
          <text x={275 + j * 7.3} y="278" textAnchor="middle">
            {j}
          </text>
        </g>
      ))}
      <text x="56" y="26">
        高度 z / cm
      </text>
      <text x="503" y="300" textAnchor="end">
        侧向 y / cm
      </text>
      {[-19, 19].map((j, i) => (
        <rect
          key={j}
          x={275 + j * 7.3 - 22}
          y={j === (task === 'mint' ? -19 : 19) && frames[index][3] < 0.01 ? y(index) - 25 : 204}
          width="44"
          height="50"
          rx="4"
          fill={i ? purple : mint}
          fillOpacity=".28"
          stroke={i ? purple : mint}
        />
      ))}
      <polyline points={path.join(' ')} fill="none" stroke={slate} strokeDasharray="5 5" strokeWidth="2" />
      <polyline points={path.slice(0, index + 1).join(' ')} fill="none" stroke={paint} strokeWidth="3" />
      <circle cx={x(index)} cy={y(index)} r="12" fill={paint} opacity=".22" />
      <circle cx={x(index)} cy={y(index)} r="5" fill={chalk} stroke={paint} strokeWidth="2" />
    </svg>
  )
}
function Replay({ m, task, d, stage }: Example) {
  const { rows, dim } = models[m]
  const [flat, setFlat] = useState(false)
  const track = useMemo(() => ({ frames: [startFrame, ...d.frames], purple: task === 'purple' }), [d, task])
  const { index: i, seek, controls } = useTimer(rows, stage ? Math.ceil(rows * 0.7) : 0, 5200 / rows)
  const pos = track.frames[i],
    angles = inverseAngles(pos)
  const phase =
    i === 0 ? '等待执行' : i <= rows * 0.5 ? '接近目标' : i <= rows * 0.7 ? '闭合夹爪' : '抬升物体'
  const view = (
    <>
      <div className="walkView">
        <button aria-pressed={!flat} onClick={() => setFlat(false)}>
          <Box size={14} />
          3D
        </button>
        <button aria-pressed={flat} onClick={() => setFlat(true)}>
          <ChartSpline size={14} />
          2D
        </button>
      </div>
      {flat ? (
        <AxisChart frames={track.frames} index={i} task={task} />
      ) : (
        <Suspense fallback="加载三维场景…">
          <Arm track={track} angles={angles} frame={i} />
        </Suspense>
      )}
      {!flat && (
        <span className="walkTag">
          <i />
          {phase}
        </span>
      )}
    </>
  )
  const point = pos
    .slice(0, 3)
    .map((x) => fmt(x, 1))
    .join(', ')
  return (
    <>
      <Board
        plot={view}
        ctrl={
          <>
            {stage === 0 ? (
              <div className="walkSpec">
                {[
                  [m === 'smolvla' ? '关节状态' : '末端状态', shape(1, models[m].state)],
                  ['带噪动作', shape(1, rows, 32)],
                  ['解码动作', shape(1, rows, dim)],
                ].map(([k, v]) => (
                  <span key={k}>
                    {k}
                    <b>{v}</b>
                  </span>
                ))}
              </div>
            ) : (
              <div className="walkSpec">
                <span>
                  请求轮次
                  <b>
                    {Math.max(1, Math.ceil(i / 5))} / {rows / 5}
                  </b>
                </span>
                <span>
                  本轮已执行<b>{i ? 1 + ((i - 1) % 5) : 0} / 5</b>
                </span>
                <span>
                  夹爪开度<b>{Math.round(pos[3] * 100)}%</b>
                </span>
              </div>
            )}
            <Knob name="控制帧" value={i} set={seek} max={rows} display={i + ' / ' + rows} />
            {controls('播放抓取')}
            <Read label="指尖坐标 (x, y, z) · cm" value={'[' + point + ']'} />
          </>
        }
        note={
          stage
            ? '每 5 帧重新观测并生成一块。2D 显示侧向与高度投影，3D 可拖动旋转。当前姿态来自合成任务的运动学计算。'
            : '播放慢动作，切换方块或视图。形状来自所选开源配置，轨迹来自教学脚本，未连接设备。'
        }
      />
      {stage === 5 && (
        <div className="walkLog">
          <div>
            {i ? '当前动作 · 第 ' + i + ' 行' : '初始位姿 · 等待指令'}
            <b>{phase}</b>
          </div>
          <div>
            {cols(m).map((name, j) => (
              <span key={name}>
                {name}
                <b>{i ? fmt(d.commands[i - 1][j]) : '—'}</b>
              </span>
            ))}
          </div>
          <small>
            底座 / 肩 / 肘　{angles.map((v) => fmt(v, 1) + '°').join('　')}　·　
            {m === 'smolvla' ? '关节目标为角度' : '平移增量为厘米，旋转增量为零'}，夹爪用 0 – 1 表示。
          </small>
        </div>
      )}
    </>
  )
}
function Matrix({ m, d }: Example) {
  const { rows, dim } = models[m]
  const [mode, set] = useState(2),
    [i, row] = useState(Math.floor(rows * 0.2)),
    [j, col] = useState(0)
  const width = mode === 2 ? 32 : dim
  const pick = Math.min(j, width - 1)
  const raw = unpack(d.target, d, m)
  const cells = mode === 0 ? raw : d.target
  const h = 218 / rows,
    w = 470 / width
  const data = cells[i][pick] ?? 0
  const plate = (
    <svg role="img" aria-label="动作值矩阵，横轴为特征，纵轴为动作行" viewBox="0 0 556 322">
      <text x="54" y="31" style={{ fill: chalk }}>
        动作矩阵　{shape(1, rows, width)}
      </text>
      <text x="525" y="31" textAnchor="end">
        第 {i + 1} 行 · 第 {pick + 1} 列
      </text>
      {seq(rows).map((r) => (
        <g key={r}>
          {(r === 0 || r === rows - 1 || r % 10 === 9) && (
            <text textAnchor="end" x="40" y={55 + (r + 0.5) * h}>
              {r + 1}
            </text>
          )}
          {seq(width).map((c) => {
            const v = cells[r][c],
              amp = Math.min(
                1,
                Math.abs(v ?? 0) /
                  (mode ? 2 : Math.max(0.001, ...cells.map((line) => Math.abs(line[c] ?? 0)))),
              )
            return (
              <rect
                key={c}
                x={54 + c * w}
                y={50 + r * h}
                width={w - 1}
                height={Math.max(1, h - 0.6)}
                rx="1"
                style={{ cursor: 'crosshair' }}
                fill={v === undefined ? '#26374e' : v >= 0 ? mint : purple}
                opacity={v === undefined ? 0.7 : 0.13 + 0.87 * amp}
                onClick={() => {
                  row(r)
                  col(c)
                }}
              />
            )
          })}
        </g>
      ))}
      <rect
        x="53"
        y={49 + i * h}
        width="472"
        height={h + 1}
        stroke={chalk}
        opacity=".8"
        fill="none"
        pointerEvents="none"
      />
      <rect
        x={54 + pick * w}
        y="49"
        width={w - 1}
        height="220"
        stroke={chalk}
        opacity=".8"
        fill="none"
        pointerEvents="none"
      />
      {['正值', '负值', '填充列'].map((s, k) => (
        <g key={s}>
          <circle cx={74 + k * 117} cy="298" r="5" fill={[mint, purple, '#476080'][k]} />
          <text x={88 + k * 117} y="303">
            {s}
          </text>
        </g>
      ))}
    </svg>
  )
  return (
    <Board
      plot={plate}
      ctrl={
        <>
          <Switch
            options={['原始', '归一化', '补齐']}
            value={mode}
            set={(v) => {
              col(Math.min(j, dim - 1))
              set(v)
            }}
          />
          <Knob name="动作行" value={i + 1} set={(v) => row(v - 1)} min={1} max={rows} />
          <Knob name="特征列" value={pick + 1} set={(v) => col(v - 1)} min={1} max={width} />
          <Read label={cols(m)[pick] ?? '填充列'} value={fmt(data, 5)} />
        </>
      }
      note={
        pick >= dim
          ? '灰色列在补齐时写入零。加噪后这里仍可能有值，不能作为控制命令。'
          : '点选单元格查看合成样本。原始 ' +
            fmt(raw[i][pick], 4) +
            (m === 'pi0' && pick < 6 ? '，扣除初态 ' + fmt(d.state[pick], 4) : '') +
            '，' +
            (m === 'pi05' ? '分位数' : '标准差') +
            '归一化后为 ' +
            fmt(d.target[i][pick], 4) +
            '。颜色深浅按幅值映射，原始值各列单独缩放。'
      }
    />
  )
}
function Architecture({ m }: Example) {
  const [b, batch] = useState(1),
    [part, pick] = useState(3)
  const a = models[m],
    smol = m === 'smolvla',
    legacy = m === 'pi0'
  const modules = [
    [
      '图像编码',
      shape(b, smol ? 128 : 768, a.width),
      smol
        ? '每路图像缩放至 512 × 512，经视觉编码器和连接器得到 64 个位置。'
        : '每个 224 × 224 槽位输出 256 个位置。第三路是空图，掩码关闭。',
    ],
    [
      '文本编码',
      shape(b, a.text, a.width),
      '词元编号 ' + shape(b, a.text) + ' 查表得到稠密向量，填充位置不参与有效注意力。',
    ],
    [
      '状态投影',
      m === 'pi05' ? '本配置关闭' : shape(b, 1, smol ? a.width : a.expert),
      smol
        ? '6 维补齐到 32 维，经 state_proj 变成最后一个前缀词元。'
        : legacy
          ? '8 维补到 32 维，线性投影后放在动作后缀之前。'
          : 'pi05_libero 不写入状态文本，后缀也不加状态词元。',
    ],
    [
      '视觉语言前缀',
      shape(b, a.prefix, a.width),
      smol
        ? '2 × 64 + 48 + 1 = 177 个位置。推理时为前缀构建一次键值缓存。'
        : '3 × 256 + ' + a.text + ' = ' + a.prefix + ' 个位置。文字和视觉向量沿序列轴拼接。',
    ],
    [
      '动作与时间',
      shape(b, a.suffix, a.expert),
      m === 'pi05'
        ? '动作投影到 1024 维，时间通过条件归一化调制专家层。'
        : '动作与时间向量在末轴拼接，再映射到 ' +
          a.expert +
          ' 维。' +
          (legacy ? '另加 1 个状态位置。' : ''),
    ],
    [
      '速度投影',
      shape(b, a.rows, 32),
      '动作专家读取前缀信息，保留最后 ' +
        a.rows +
        ' 行，经 action_out_proj 映射到 32 维。每次调用预测速度。',
    ],
  ]
  const tile = (i: number) => (
    <button key={i} aria-pressed={part === i} onClick={() => pick(i)}>
      {modules[i][0]}
      <b>{modules[i][1]}</b>
    </button>
  )
  return (
    <Board
      plot={
        <div className="walkModel">
          <div>{[0, 1, 2].map(tile)}</div>
          <svg viewBox="0 0 510 44" aria-hidden="true">
            <path d="M85 0V18H124V42 M255 0V18H124" stroke={mint} fill="none" />
            <path
              d={legacy ? 'M425 0V18H454V42L450 37M454 42L458 37' : smol ? 'M425 0V18H124V42' : ''}
              stroke={purple}
              fill="none"
            />
            <path d="M119 36L124 43L129 36" fill={mint} />
            <text x="384" y="36" textAnchor="middle" style={{ fill: purple }}>
              Xₜ · t ↓
            </text>
          </svg>
          <div>
            {tile(3)}
            <ArrowRight size={18} />
            {tile(4)}
          </div>
          <svg viewBox="0 0 510 48" aria-hidden="true">
            <path d="M387 0V20H255V47" stroke={mint} fill="none" />
            <path d="M250 40L255 47L260 40" fill={mint} />
            <text x="222" y="25" textAnchor="end">
              动作专家
            </text>
          </svg>
          <div>{tile(5)}</div>
        </div>
      }
      ctrl={
        <>
          <Knob name="批量 B" min={1} max={8} value={b} set={batch} />
          <Read label={modules[part][0]} value={modules[part][1]} />
          <p>{modules[part][2]}</p>
        </>
      }
      note="点选模块查看输入来源和维度。尺寸包括被掩码遮挡的位置。改变批量，只增加第一个轴。"
    />
  )
}
function chart(values: number[][], labels: string[], cursor?: number) {
  const all = values.flat(),
    lo = Math.min(...all, 0),
    hi = Math.max(...all, 0.05)
  const y = (v: number) => 245 - ((v - lo) / (hi - lo)) * 180,
    x = (i: number) => 78 + (i * 435) / (values[0].length - 1)
  return (
    <svg viewBox="0 0 554 306" role="img" aria-label={labels.join('与') + '的对照曲线'}>
      {seq(5).map((i) => (
        <g key={i}>
          <path d={'M78 ' + (65 + 45 * i) + 'H515'} stroke="#2b405a" />
          <text x="67" y={70 + 45 * i} textAnchor="end">
            {fmt(hi - ((hi - lo) * i) / 4, 2)}
          </text>
        </g>
      ))}
      {values.map((line, i) => (
        <g key={i}>
          <text x={78 + i * 245} y="32" style={{ fill: i ? mint : purple }}>
            {labels[i]}
          </text>
          <polyline
            points={line.map((v, j) => x(j) + ',' + y(v)).join(' ')}
            stroke={i ? mint : purple}
            strokeWidth={i ? 2.7 : 2}
            fill="none"
            strokeLinejoin="round"
            strokeDasharray={i ? '' : '5 4'}
          />
        </g>
      ))}
      {cursor !== undefined && (
        <>
          <path d={'M' + x(cursor) + ' 65v180'} stroke={slate} strokeDasharray="3 4" />
          <circle cx={x(cursor)} cy={y(values[0][cursor])} r="6" fill={mint} />
        </>
      )}
      <text x="78" y="280">
        {cursor === undefined ? 1 : 0}
      </text>
      <text x="297" y="280" textAnchor="middle">
        {cursor === undefined ? '动作行' : '参数更新次数'}
      </text>
      <text x="516" y="280" textAnchor="end">
        {values[0].length - (cursor === undefined ? 0 : 1)}
      </text>
    </svg>
  )
}
function Train({ m, d }: Example) {
  const [t, set] = useState(60),
    [n, update] = useState(2)
  const i = Math.floor(d.noise.length * 0.2)
  const j = m === 'smolvla' ? 0 : 1
  const r = t / 100,
    A = d.target[i][j],
    eps = d.noise[i][j],
    x = A * (1 - r) + eps * r,
    v = (x - A * (1 - 2 ** -n)) / r
  return (
    <Board
      plot={
        <div className="walkTrain">
          <div>
            {[
              ['示范 A', A],
              ['混合 Xₜ', x],
              ['噪声 ε', eps],
            ].map(([k, value], i) => (
              <div key={i}>
                {k}
                <b>{fmt(+value)}</b>
              </div>
            ))}
          </div>
          <div className="walkMix">
            <i style={{ width: t + '%' }} />
          </div>
          {chart([d.loss.map((x) => Math.log10(x))], ['加权 MSE · log₁₀'], n)}
        </div>
      }
      ctrl={
        <>
          <Knob name="训练时刻 t" min={1} max={100} value={t} set={set} display={r.toFixed(2)} />
          <Knob name="参数更新次数" max={28} value={n} set={update} />
          <div className="walkSpec">
            <span>
              目标速度<b>{fmt(eps - A, 4)}</b>
            </span>
            <span>
              预测速度<b>{fmt(v, 4)}</b>
            </span>
          </div>
          <Read label="全训练集加权 MSE" value={d.loss[n].toExponential(3)} />
        </>
      }
      note={
        '选取第 ' +
        (i + 1) +
        ' 行的 ' +
        cols(m)[j] +
        ' 分量。上方是单个样本，曲线是教学脚本记录的完整训练过程。改变观察时刻不会改写这条训练记录。'
      }
    />
  )
}
function Sampling({ m, d }: Example) {
  const [n, set] = useState(10),
    [j, col] = useState(m === 'smolvla' ? 0 : 1)
  const { index: k, seek, controls } = useTimer(n, 0, 450)
  const z = sampleRows(d, n, k)
  const line = z.map((row) => row[j]),
    target = d.target.map((row) => row[j])
  const error = Math.sqrt(line.reduce((sum, v, i) => sum + (v - target[i]) ** 2, 0) / line.length)
  return (
    <Board
      plot={chart([target, line], ['示范 · ' + cols(m)[j], '采样 · t = ' + (1 - k / n).toFixed(2)])}
      ctrl={
        <>
          <Switch
            options={['1 步', '5 步', '10 步', '20 步']}
            value={[1, 5, 10, 20].indexOf(n)}
            set={(v) => {
              set([1, 5, 10, 20][v])
              seek(0)
            }}
          />
          <Knob
            name="特征列"
            min={1}
            max={models[m].dim}
            value={j + 1}
            set={(v) => col(v - 1)}
            display={cols(m)[j]}
          />
          <Knob name="积分进度" max={n} value={k} set={seek} display={k + ' / ' + n} />
          {controls('播放采样')}
          <Read label="归一化单列均方根误差" value={error.toFixed(5)} />
        </>
      }
      note={
        '每条曲线横跨整个动作块。紫色虚线仅供对照。' +
        (k === n
          ? '完成解码，首行 ' + cols(m)[j] + ' = ' + fmt(unpack(z, d, m)[0][j], 4) + '。'
          : '青色是中间样本，不能直接交给机器人。')
      }
    />
  )
}
function Experiment({ data, stage }: { data: Book; stage: number }) {
  const [m, select] = useState(selection),
    [task, choose] = useState(color)
  const a = models[m],
    keys = Object.keys(models) as Model[]
  const Panel = [Replay, Matrix, Architecture, Train, Sampling, Replay][stage]
  const input = { m, task, stage, d: data[m][task] }
  const entry = m === 'smolvla' ? 'LeRobot · bba596a' : 'openpi · 215abfb'
  const shapes =
    stage === 2
      ? [
          ['视觉位置', String(m === 'smolvla' ? 128 : 768)],
          ['文本位置', String(a.text)],
          ['前缀长度', String(a.prefix)],
          ['后缀长度', String(a.suffix)],
          ['动作行数', String(a.rows)],
        ]
      : stage === 3
        ? [
            ['时间 t', shape(1, 1, 1)],
            ['混合动作', shape(1, a.rows, 32)],
            ['速度标签', shape(1, a.rows, 32)],
            ['平均损失', '标量'],
          ]
        : [
            ['状态', shape(1, a.state)],
            ['动作', shape(1, a.rows, a.dim)],
            ['模型输入', shape(1, a.rows, 32)],
            ['解码', shape(1, a.rows, a.dim)],
            ['单步', shape(a.dim)],
          ]
  return (
    <div className={'workshop w' + stage}>
      <div className="walkBar">
        <Switch
          options={keys.map((k) => models[k].name)}
          value={keys.indexOf(m)}
          set={(v) => {
            selection = keys[v]
            select(selection)
          }}
        />
        <span>{a.profile}</span>
        {stage !== 2 && (
          <div className="walkObjects">
            {(['mint', 'purple'] as const).map((c, i) => (
              <button
                key={c}
                aria-pressed={task === c}
                onClick={() => {
                  color = c
                  choose(c)
                }}
              >
                <i style={{ background: i ? purple : mint }} />
                {i ? '紫色块' : '青色块'}
              </button>
            ))}
          </div>
        )}
      </div>
      <div className="walkRoute">
        {milestones.map((name, i) => (
          <a key={i} className={i === stage ? 'here' : ''} href={'#/9.' + (i + 1)}>
            <b>{String(i + 1).padStart(2, '0')}</b>
            {name}
            {i < 5 && <ChevronRight size={13} />}
          </a>
        ))}
      </div>
      <Panel key={m + task} {...input} />
      <div className="walkShapes">
        {shapes.map(([k, v]) => (
          <span key={k}>
            {k}
            <b>{v}</b>
          </span>
        ))}
      </div>
      <div className="walkCode">
        <div>
          <FileCode2 size={16} />
          {entry}
        </div>
        {pointers(m, stage).map(([name, url]) => (
          <a key={name} href={url} target="_blank" rel="noreferrer">
            {name}
            <ArrowUpRight size={14} />
          </a>
        ))}
      </div>
      <details className="walkFiles" open>
        <summary>
          {a.name} · {stage === 0 ? '教学脚本导读' : '源码导读'}
        </summary>
        <ol>
          {reading(m, stage).map(([name, desc]) => (
            <li key={name}>
              <code>{name}</code>
              {desc}
            </li>
          ))}
        </ol>
      </details>
      <details className="walkFiles">
        <summary>运行本节代码与环境配置</summary>
        <p>
          下载脚本后在同目录运行。NumPy
          版本可离线训练并回放。官方权重版本需要另装对应项目，使用合成输入，不连接机械臂。
        </p>
        <pre>
          python -m pip install numpy{'\n'}python flow_workshop.py --model {m} --task {task}
          {'\n\n'}# 在对应的官方项目环境运行{'\n'}
          {m !== 'smolvla' && (
            <>
              python inspect_policy.py {m} --shapes-only{'\n'}
            </>
          )}
          python inspect_policy.py {m}
          {m === 'pi0'
            ? ' --checkpoint /path/to/pi0_libero/checkpoint'
            : m === 'smolvla'
              ? ' --train-step'
              : ''}
        </pre>
        <div>
          {['flow_workshop.py', 'inspect_policy.py'].map((file) => (
            <a href={'./' + file} download key={file}>
              <Download size={14} />
              {file}
            </a>
          ))}
          <a href={repo + 'WORKSHOP.md'} target="_blank" rel="noreferrer">
            安装与微调指南
            <ArrowUpRight size={14} />
          </a>
        </div>
      </details>
    </div>
  )
}
export default function Workshop({ stage }: { stage: number }) {
  const [book, save] = useState(source),
    [failed, fail] = useState(false)
  useEffect(() => {
    if (source) return
    const controller = new AbortController()
    fetch('./trace.json', { signal: controller.signal })
      .then((r) => {
        if (!r.ok) throw Error('trace')
        return r.json()
      })
      .then((d) => {
        source = d
        save(d)
      })
      .catch(() => {
        if (!controller.signal.aborted) fail(true)
      })
    return () => controller.abort()
  }, [])
  return book ? (
    <Experiment data={book} stage={stage} />
  ) : (
    <div className="caption">
      {failed ? (
        <button onClick={() => location.reload()}>实验数据加载失败，点击重试</button>
      ) : (
        '正在读取训练记录…'
      )}
    </div>
  )
}
