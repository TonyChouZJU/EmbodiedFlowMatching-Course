import { useId, useState } from 'react'
import { ArrowUpRight, ArrowRight, LibraryBig, Search, BookOpen, Link2, X } from 'lucide-react'
import { kinds, sources, credits, type Key } from './sources'
import { lessons } from './course'
import './research.css'

function cite(key: Key) {
  const item = sources[key]
  return (
    <a key={key} target="_blank" rel="noreferrer" href={item.url}>
      {item.title}
      <ArrowUpRight size={14} />
    </a>
  )
}
export function Credits({ id }: { id: string }) {
  if (!credits[id]) return null
  const [caption, ...keys] = credits[id]
  return (
    <div className="credits">
      <div>
        <Link2 size={15} />
        图解来源<span>{caption}</span>
      </div>
      <div>{keys.map(cite)}</div>
    </div>
  )
}
const all = Object.entries(sources)
const seq = (n: number) => Array.from({ length: n }, (_, i) => i)
function FlowArt({ phase = 0 }: { phase?: number }) {
  const id = useId()
  return (
    <svg viewBox="0 0 260 180" aria-hidden="true">
      <defs>
        <linearGradient id={id}>
          <stop stopColor="#845fff" />
          <stop offset=".42" stopColor="#517aff" />
          <stop offset=".68" stopColor="#39dbff" />
          <stop offset="1" stopColor="#52ffd2" />
        </linearGradient>
        <radialGradient id={id + 'g'}>
          <stop stopColor="#4988ff" stopOpacity=".3" />
          <stop offset="1" stopColor="#4588ff" stopOpacity="0" />
        </radialGradient>
      </defs>
      <ellipse cx="134" cy="90" rx="126" ry="85" fill={'url(#' + id + 'g)'} />
      {seq(55).map((i) => {
        const h = i / 54
        const theta = 2 * Math.PI * h
        const pts = seq(76).map((j) => {
          const t = j / 75,
            a = theta + t * (phase + 0.8) * 1.72
          return [
            18 + 221 * t + 12 * Math.sin(a * 2 + 1) * (1 - t),
            90 +
              Math.cos(t * 4.2 + 0.3) * 22 +
              (27 + 21 * Math.cos(2 * Math.PI * t)) * Math.cos(a) +
              17 * Math.sin(4 * t + theta * 2),
          ]
        })
        return (
          <g key={i}>
            <polyline
              points={pts.map((p) => p.join(',')).join(' ')}
              stroke={'url(#' + id + ')'}
              fill="none"
              opacity={i % 5 === 0 ? 0.95 : 0.42}
              strokeWidth={i % 5 === 0 ? 1.25 : 0.68}
            />
            {[0, 1, 2, 3, 4].map((j) => {
              const k = (i * 53 + j * 16) % 76
              return (
                <circle
                  key={j}
                  cx={pts[k][0]}
                  cy={pts[k][1]}
                  r={j === 4 ? 1.35 : 0.75}
                  fill={k < 30 ? '#b299ff' : k > 46 ? '#6fffdc' : '#7bcfff'}
                />
              )
            })}
          </g>
        )
      })}
    </svg>
  )
}
function ChipArt() {
  const id = useId()
  return (
    <svg viewBox="0 0 260 180" aria-hidden="true">
      <defs>
        <linearGradient id={id} x1="0" y1="1" x2="1" y2="0">
          <stop stopColor="#163364" />
          <stop offset=".7" stopColor="#115074" />
          <stop offset="1" stopColor="#0a9f99" />
        </linearGradient>
      </defs>
      {[1, -1].map((d) => (
        <g key={d} transform={'translate(131,117) scale(' + d + ',1)'}>
          {seq(10).map((i) => (
            <g key={i} transform={'translate(' + i * 6 + ',' + -i * 3 + ')'}>
              <path d="M28 14 L60 30 h24" fill="none" stroke="#419aee" opacity=".55" />
              <circle cx="84" cy="30" r="1.45" fill="#40cbde" />
              <path d="M25 -14 L60 -32 v-18" fill="none" stroke="#52dcff" opacity=".5" />
              <circle cx="60" cy="-50" r="1" fill="#89efff" />
            </g>
          ))}
        </g>
      ))}
      {[0, 1, 2].map((k) => (
        <g key={k} transform={'translate(131,' + (110 - k * 24) + ')'}>
          <path d="M-80 0 L0 40 80 0 V10 L0 50 -80 10Z" stroke="#4191ca" fill="#101e3a" />
          <path
            d="M-80 0 L0 40 80 0 0 -40Z"
            fill={'url(#' + id + ')'}
            stroke={k === 2 ? '#76ffe1' : '#55cfea'}
            strokeWidth={1.5}
          />
          <path d="M-80 6 L0 46 80 6" stroke="#48ffe1" fill="none" opacity=".77" />
          <g transform="matrix(1 .5 -1 .5 0 -33)">
            {seq(36).map((i) => (
              <rect
                x={11 * (i % 6)}
                y={11 * Math.floor(i / 6)}
                width="9"
                height="9"
                rx=".9"
                key={i}
                fill={['#1fc7bd', '#7ee8f7', '#5c9dfd', '#118aac'][i % 4]}
                opacity={0.4 + ((i * 61) % 10) * 0.065}
              />
            ))}
          </g>
        </g>
      ))}
    </svg>
  )
}
export function Research({ go }: { go: (i: number) => void }) {
  const [filter, set] = useState('全部')
  const [term, query] = useState('')
  const enter = (id: string) => go(lessons.findIndex((l) => l.id === id))
  const results = all.filter(
    ([, s]) =>
      (filter === '全部' || s.kind === filter) &&
      [s.title, s.author, s.focus, s.lesson].join(' ').toLowerCase().includes(term.toLowerCase().trim()),
  )
  return (
    <article className="research">
      <div className="meta">
        <span className="eyebrow">
          <LibraryBig size={16} />
          研究导读
        </span>
        <i />
        {all.length} 份资料
      </div>
      <h1>从论文到机器人</h1>
      <p className="intro">沿算法和工程两条路线读原文，回到实验检验你的理解。</p>
      <div className="portals">
        {['流匹配算法演进', '工程加速与优化'].map((name, i) => (
          <button key={name} onClick={() => enter(i ? '8.1' : '7.1')} className="gateway">
            {i ? <ChipArt /> : <FlowArt />}
            <span>第 0{7 + i} 章</span>
            <b>{name}</b>
            <small>{i ? '延迟、缓存与实时控制' : '从连续流到单步策略'}</small>
            <span>
              进入章节 <ArrowRight size={16} />
            </span>
          </button>
        ))}
      </div>
      <button className="chapterLink" onClick={() => enter('9.1')}>
        <BookOpen size={18} />
        <span>
          第 09 章　具身流匹配全流程实战<small>π₀ · π₀.₅ · SmolVLA</small>
        </span>
        <ArrowRight size={18} />
      </button>
      <div className="catalog-head">
        <h2>资料索引</h2>
        <label>
          <Search size={16} />
          <input
            type="search"
            placeholder="搜索作者、方法或项目"
            value={term}
            aria-label="检索研究资料"
            onChange={(e) => query(e.target.value)}
          />
        </label>
      </div>
      <div className="filter">
        {['全部', ...kinds].map((k) => (
          <button key={k} onClick={() => set(k)} aria-pressed={filter === k}>
            {k}
          </button>
        ))}
        <small>共 {results.length} 项</small>
      </div>
      {!results.length && (
        <button
          className="clear"
          onClick={() => {
            set('全部')
            query('')
          }}
        >
          没有匹配的资料，清除筛选 <X size={16} />
        </button>
      )}
      {results.map(([k, s]) => (
        <div key={k} className="publication">
          <span data-type={s.kind}>{s.kind}</span>
          <div>
            <small>{s.author}</small>
            <a href={s.url} target="_blank" rel="noreferrer">
              {s.title}
              <ArrowUpRight size={16} />
            </a>
            <p>{s.focus}</p>
          </div>
          <button onClick={() => enter(s.lesson)} title={'学习 ' + s.lesson}>
            <BookOpen size={15} />
            {s.lesson}
          </button>
        </div>
      ))}
      <p className="scope">
        优先收录提出关键方法的原论文、作者图解和可核对的实现。论文年份取首次预印本时间。项目仓库会演进，闭源系统只引述公开说明，实验图由课程独立绘制。
      </p>
    </article>
  )
}

type Milestone = [string, string, string, string, Key[]]
const milestones: Milestone[] = [
  [
    '2018',
    '连续流',
    '用微分方程描述生成',
    '学习速度场，从简单分布连续地变到数据分布。似然训练要追踪体积变化，计算代价随积分累积。',
    ['neural', 'ffjord'],
  ],
  [
    '2020',
    '概率流',
    '同一分布可以有多种动力学',
    '扩散的随机演化有对应的确定性概率流 ODE。它们可以共享每一时刻的分布，轨迹却不同。',
    ['score', 'bridge'],
  ],
  [
    '2022',
    '速度回归',
    '用已知插值训练未知的流',
    '整流、随机插值和条件速度回归在同一年出现。构造可直接监督的局部目标，训练可以绕开整段数值积分。',
    ['rf', 'si', 'fm'],
  ],
  [
    '2023',
    '配对与几何',
    '起点、终点与几何都能改',
    '批内 OT 改变配对，黎曼流匹配改变路径所在的空间。机器人研究则开始用生成模型联合规划多步动作。',
    ['ot', 'rfm', 'dp'],
  ],
  [
    '2024',
    '少步策略',
    '从图像条件到动作生成',
    'π₀ 用连续动作专家连接视觉语言模型。FlowPolicy 探索单步点云策略，Shortcut Models 研究如何把步长也作为输入。',
    ['p0', 'fp', 'shortcut'],
  ],
  [
    '2025',
    '实时控制',
    '减少生成等待，衔接执行',
    'MeanFlow 学习区间平均速度。SmolVLA 将感知、推理与执行解耦，RTC 进一步约束新动作与旧计划重叠的部分。',
    ['mean', 'smol', 'rtc'],
  ],
  [
    '2026',
    '多任务生成',
    '把动作与视频放入同一系统',
    'π₁ 官方说明将动作与视频帧生成交给以流匹配训练的生成专家。这里依据项目团队公开材料，完整训练流程及执行性能未独立复现。',
    ['p1'],
  ],
]
export function Timeline() {
  const [stage, set] = useState(2)
  const [year, , name, desc, keys] = milestones[stage]
  return (
    <>
      <div className="years">
        {milestones.map(([y, label], i) => (
          <button key={y} aria-pressed={i === stage} onClick={() => set(i)}>
            <b>{y}</b>
            <i />
            {label}
          </button>
        ))}
      </div>
      <div className="epoch">
        <div className="epoch-art">{stage >= 5 ? <ChipArt /> : <FlowArt phase={stage * 0.86} />}</div>
        <div>
          <div className="readout">
            {year} <span>/</span> {milestones[stage][1]}
          </div>
          <h3>{name}</h3>
          <p>{desc}</p>
          <div className="epoch-links">{keys.map(cite)}</div>
        </div>
      </div>
      <div className="caption">
        点选年份查看研究问题和原始资料。按论文首次公开或作者发布的年份整理，时间相近的工作可能彼此独立。配图为主题插画。
      </div>
    </>
  )
}
