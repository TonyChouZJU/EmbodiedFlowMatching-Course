import { AdvancedLab } from './AdvancedLab'
import { lazy, Suspense, useState, useRef, type ReactNode } from 'react'
import { Activity, RotateCcw } from 'lucide-react'
import {
  gaussian,
  integrate,
  rotate,
  armPoints,
  blankModel,
  sample,
  epoch,
  stats,
  type Point,
} from './math'
import './lab.css'

const Workshop = lazy(() => import('./Workshop'))
const Arm = lazy(() => import('./Arm'))
const aqua = '#51ecd5',
  violet = '#ad88ff',
  blue = '#60aeff',
  rose = '#fa8f9f',
  gray = '#a9b7d2'
const rand = gaussian(251)
const cloud: Point[] = Array.from({ length: 450 }, () => [rand(), rand()])
const target: Point[] = cloud.map((_, i) => [(i % 2 ? 1 : -1) * 1.9 + rand() * 0.3, rand() * 0.45])
const fixed = (x: number) => x.toFixed(2)
const seq = (n: number) => Array.from({ length: n }, (_, i) => i)
const pair = (a: number, b: number) => '(' + fixed(a) + ', ' + fixed(b) + ')'
type Input = [string, number, number, number, number, string?]
const knobs: Record<string, Input[]> = {
  '1.2': [
    ['底座', -90, 90, 1, 22, '°'],
    ['肩关节', 50, 85, 1, 62, '°'],
    ['肘关节', 20, 108, 1, 88, '°'],
  ],
  '1.3': [['上方路线占比', 0, 100, 1, 50, '%']],
  '2.1': [
    ['执行步数', 1, 3, 1, 3],
    ['位移缩放', 0, 1.4, 0.1, 1],
  ],
  '2.2': [
    ['水平均值', -2, 2, 0.1, 0],
    ['标准差', 0.1, 1.6, 0.1, 0.8],
  ],
  '2.3': [['欧拉步数', 2, 40, 1, 5]],
  '3.1': [['生成时间', 0, 1, 0.01, 0.45]],
  '3.2': [['上方速度占比', 0, 100, 1, 65, '%']],
  '3.3': [['预测速度', -3, 5, 0.1, 0]],
  '4.1': [],
  '4.2': [
    ['执行前缀', 1, 16, 1, 4, ' 步'],
    ['控制频率', 10, 50, 5, 20, ' Hz'],
  ],
  '4.3': [['积分步数', 1, 24, 1, 4]],
  '5.1': [['课程时间 t', 0, 1, 0.01, 0.35]],
  '5.2': [
    ['剩余动作', 0, 10, 1, 3, ' 步'],
    ['请求延迟', 10, 500, 10, 200, ' ms'],
  ],
  '5.3': [['有效维数', 1, 12, 1, 7]],
  '5.4': [
    ['当前价值', 0, 1, 0.01, 0.4],
    ['下一状态价值', 0, 1, 0.01, 0.58],
    ['优势阈值', 0, 0.3, 0.01, 0.1],
  ],
  '6.1': [],
  '6.2': [
    ['速度评估次数', 1, 30, 1, 10],
    ['单次网络耗时', 1, 25, 1, 8, ' ms'],
    ['缓冲长度', 1, 12, 1, 4, ' 步'],
  ],
}
function path(pts: Point[], color: string, width = 2, dotted = false) {
  return (
    <polyline
      points={pts.map((p) => p.join(',')).join(' ')}
      stroke={color}
      strokeWidth={width}
      fill="none"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeDasharray={dotted ? '6 6' : undefined}
    />
  )
}
function arrow(x: number, y: number, u: number, v: number, color: string, w = 3) {
  const a = Math.atan2(v - y, u - x)
  const tip = w + 4
  return (
    <g>
      {path(
        [
          [x, y],
          [u, v],
        ],
        color,
        w,
      )}
      {path(
        [
          [u - tip * Math.cos(a - 0.52), v - tip * Math.sin(a - 0.52)],
          [u, v],
          [u - tip * Math.cos(a + 0.52), v - tip * Math.sin(a + 0.52)],
        ],
        color,
        w,
      )}
    </g>
  )
}
function marker(x: number, y: number, color: string, r = 5) {
  return <circle cx={x} cy={y} r={r} fill={color} stroke="#0e1825" strokeWidth={1.5} />
}
function Label({
  x,
  y,
  children,
  color = gray,
}: {
  x: number
  y: number
  children: ReactNode
  color?: string
}) {
  return (
    <text x={x} y={y} textAnchor="middle" fill={color} fontSize={16}>
      {children}
    </text>
  )
}
function Plane({ children, zero = 300, mid = 150 }: { children: ReactNode; zero?: number; mid?: number }) {
  return (
    <>
      {arrow(25, mid, 577, mid, '#47637e', 1.2)}
      {arrow(zero, 284, zero, 16, '#47637e', 1.2)}
      <Label x={566} y={mid - 11}>
        x
      </Label>
      <Label x={zero + 15} y={27}>
        y
      </Label>
      {children}
    </>
  )
}
function points(pts: Point[], scale: number, cx: number, cy: number, color: string) {
  return (
    <g opacity={0.78}>
      {pts.map(([x, y], i) => (
        <circle key={i} cx={cx + x * scale} cy={cy - y * scale} r={1.95} fill={color} />
      ))}
    </g>
  )
}
function Bar({ y, width, color, text }: { y: number; width: number; color: string; text: string }) {
  return (
    <g>
      <text x={52} y={y - 14} fill={gray} fontSize={18}>
        {text}
      </text>
      <rect x={52} y={y} width={496} height={28} rx={5} fill="#1c2c40" />
      <rect x={52} y={y} width={Math.min(width, 1) * 496} height={28} rx={5} fill={color} />
    </g>
  )
}
function Experiment({ id }: { id: string }) {
  const [params, set] = useState(() => knobs[id].map((k) => k[4]))
  const [pick, choose] = useState(false)
  const trainer = useRef({ model: blankModel(), rand: gaussian(4242) })
  const [round, train] = useState({ epoch: 0, loss: 0 })
  const [a, b, c] = params
  let graphic: ReactNode,
    controls: ReactNode,
    info = '',
    value = '',
    caption = ''
  switch (id) {
    case '1.2': {
      const [x, y, z] = armPoints(a, b, c)[2]
      info = '腕部位置 (x, y, z) · cm'
      value = [x, y, z].map((n) => n.toFixed(1)).join('  /  ')
      caption = '连杆长度为 35 和 29 cm，肩轴高 12 cm。青点为腕部在地面的投影。'
      break
    }
    case '1.3': {
      const amp = (a / 50 - 1) * 106
      function route(h: number, col: string, w: number) {
        return path(
          seq(81).map((i) => [54 + (492 * i) / 80, 150 - h * Math.sin((Math.PI * i) / 80) ** 2]),
          col,
          w,
        )
      }
      graphic = (
        <>
          <circle cx="300" cy="150" r="44" fill="#ff677520" stroke={rose} strokeDasharray="5 4" />
          <Label x={300} y={155} color={rose}>
            障碍物
          </Label>
          {route(106, violet, 2)}
          {route(-106, blue, 2)}
          {route(amp, aqua, 4)}
          {marker(54, 150, violet, 8)}
          {marker(546, 150, aqua, 8)}
          <Label x={54} y={182}>
            起点
          </Label>
          <Label x={546} y={182}>
            终点
          </Label>
        </>
      )
      info = '平均路线与障碍物'
      value = Math.abs(amp) <= 44 ? '发生碰撞' : '未相交'
      caption = '青色粗线是两条示范的逐点平均。试试让上、下两条示范各占一半。'
      break
    }
    case '2.1': {
      const pts: Point[] = [
        [0, 0],
        [2, 1],
        [3, 3],
        [2, 4],
      ]
      const route: Point[] = pts.slice(0, a + 1).map(([x, y]) => [305 + x * b * 40, 262 - y * b * 40])
      graphic = (
        <>
          <Plane zero={305} mid={262}>
            {seq(6).map((i) => (
              <g opacity={0.32} key={i}>
                {path(
                  [
                    [345 + i * 40, 22],
                    [345 + i * 40, 262],
                  ],
                  gray,
                  1,
                  true,
                )}
                {path(
                  [
                    [305, 222 - i * 40],
                    [545, 222 - i * 40],
                  ],
                  gray,
                  1,
                  true,
                )}
              </g>
            ))}
            {path(route, aqua, 3)}
            {route.map(([x, y], i) => (
              <g key={i}>
                {marker(x, y, aqua, 6)}
                <Label x={x + 20} y={y - 7}>
                  p{i}
                </Label>
              </g>
            ))}
          </Plane>
          {path(
            [
              [98, 70],
              [88, 70],
              [88, 208],
              [98, 208],
            ],
            gray,
          )}
          {path(
            [
              [207, 70],
              [217, 70],
              [217, 208],
              [207, 208],
            ],
            gray,
          )}
          {[
            [2, 1],
            [1, 2],
            [-1, 1],
          ].map(([x, y], i) => (
            <g key={i}>
              <Label x={126} y={100 + i * 44} color={i < a ? aqua : gray}>
                {x}
              </Label>
              <Label x={181} y={100 + i * 44} color={i < a ? aqua : gray}>
                {y}
              </Label>
            </g>
          ))}
          <Label x={151} y={49}>
            动作矩阵 A
          </Label>
        </>
      )
      info = '执行后的位置 · cm'
      value = pair(pts[a][0] * b, pts[a][1] * b)
      caption = '高亮行按顺序执行。每一格是 1 厘米，原点为初始位置。'
      break
    }
    case '2.2': {
      graphic = (
        <Plane>
          {points(
            cloud.map(([x, y]) => [a + x * b, y * b]),
            36,
            300,
            150,
            violet,
          )}
          <circle cx={300 + a * 36} cy="150" r={36 * b} stroke={aqua} fill="none" strokeDasharray="6 4" />
          {marker(300 + a * 36, 150, aqua, 5)}
        </Plane>
      )
      info = '均值 / 单轴方差'
      value = pair(a, 0) + ' / ' + fixed(b * b)
      caption = '450 个固定的基准样本。青点标出理论均值，虚线圆半径为一个标准差。'
      break
    }
    case '2.3': {
      const coords: Point[] = rotate(a).map(([x, y]) => [300 + 87 * x, 178 - 87 * y])
      const [x, y] = coords[a]
      graphic = (
        <>
          {seq(105).map((i) => {
            const x = (i % 15) * 40 + 20,
              y = Math.floor(i / 15) * 40 + 34
            return (
              <g key={i} opacity=".68">
                {arrow(x, y, x + (y - 178) * 0.113, y - (x - 300) * 0.113, '#5774ac', 1.5)}
              </g>
            )
          })}
          <path
            d="M387 178 A87 87 0 0 0 300 91"
            stroke={violet}
            strokeWidth="3"
            fill="none"
            strokeDasharray="5 4"
          />
          {path(coords, aqua, 2.5)}
          {coords.map(([x, y], i) => (
            <g key={i}>{marker(x, y, aqua, a > 20 ? 3 : 5)}</g>
          ))}
          {marker(300, 91, violet, 6)}
        </>
      )
      info = '终点与精确解的距离'
      value = fixed(Math.hypot(x - 300, y - 91) / 87)
      caption = '速度场将位置向量逆时针转 90° 后乘以 π/2。紫色虚线是单位圆上的精确路径，青线是欧拉近似。'
      break
    }
    case '3.1': {
      const pts: Point[] = cloud.map(([x, y], i) => [
        (1 - a) * x + a * target[i][0],
        (1 - a) * y + a * target[i][1],
      ])
      graphic = (
        <Plane>
          {points(target, 52, 300, 150, '#3c5265')}
          {points(pts, 52, 300, 150, aqua)}
          {path(
            [
              [300 + 52 * cloud[0][0], 150 - 52 * cloud[0][1]],
              [300 + 52 * target[0][0], 150 - 52 * target[0][1]],
            ],
            violet,
            2,
            true,
          )}
          {marker(300 + 52 * pts[0][0], 150 - 52 * pts[0][1], violet, 7)}
        </Plane>
      )
      info = '紫色样本的当前位置'
      value = pair(...pts[0])
      caption = '青色为当前分布，灰色为双峰示范，虚线标出一对固定端点。'
      break
    }
    case '3.2': {
      const y = (a / 50 - 1) * 106
      graphic = (
        <>
          {path(
            [
              [95, 44],
              [505, 256],
            ],
            blue,
            1.5,
            true,
          )}
          {path(
            [
              [95, 256],
              [505, 44],
            ],
            violet,
            1.5,
            true,
          )}
          {arrow(300, 150, 505, 44, violet)}
          {arrow(300, 150, 505, 256, blue)}
          {arrow(300, 150, 505, 150 - y, aqua, 5)}
          {marker(300, 150, aqua, 7)}
          <Label x={484} y={29} color={violet}>
            路径 A
          </Label>
          <Label x={484} y={282} color={blue}>
            路径 B
          </Label>
        </>
      )
      info = '条件平均速度'
      value = pair(2, a / 50 - 1)
      caption = '两条路径的速度分别是 (2, 1) 和 (2, −1)。青色箭头是模型在交点处的最优预测。'
      break
    }
    case '3.3': {
      const pts: Point[] = seq(101).map((i) => [60 + i * 4.8, 246 - 8 * (i * 0.08 - 5) ** 2])
      const loss = (a - 2) ** 2
      graphic = (
        <>
          {path(
            [
              [60, 25],
              [60, 246],
              [550, 246],
            ],
            gray,
            1,
          )}
          {path(pts, violet, 3)}
          {path(
            [
              [240 + 60 * a, 246],
              [240 + 60 * a, 246 - loss * 8],
            ],
            aqua,
            2,
            true,
          )}
          {marker(240 + a * 60, 246 - loss * 8, aqua, 7)}
          {seq(9).map((i) => (
            <Label x={60 + i * 60} y={272} key={i}>
              {i - 3}
            </Label>
          ))}
          <Label x={106} y={25}>
            损失
          </Label>
          <Label x={491} y={228}>
            速度预测
          </Label>
        </>
      )
      info = '单元素平方损失'
      value = '(' + a.toFixed(1) + ' − 2)² = ' + fixed(loss)
      caption = '这次配对的目标速度是 2。寻找使损失最小的预测值。'
      break
    }
    case '4.1': {
      const x = pick ? 447 : 153
      graphic = (
        <>
          {[violet, aqua].map((color, i) => (
            <g key={i}>
              <rect
                x={119 + 294 * i}
                y={39}
                width="68"
                height="68"
                fill={color + '32'}
                stroke={color}
                strokeWidth="2"
                rx={8}
              />
            </g>
          ))}
          {seq(42).map((i) => (
            <path
              key={i}
              d={
                'M300 261 Q300 ' +
                (145 + cloud[i][0] * 51) +
                ' ' +
                (x + cloud[i][0] * 11) +
                ' ' +
                (73 + cloud[i][1] * 11)
              }
              stroke={pick ? aqua : violet}
              strokeWidth={1.5}
              fill="none"
              opacity=".32"
            />
          ))}
          {marker(300, 261, 'white', 7)}
        </>
      )
      controls = (
        <div className="choices">
          {['抓紫色方块', '抓青色方块'].map((v, i) => (
            <button className={+pick === i ? 'active' : ''} key={i} onClick={() => choose(!!i)}>
              {v}
            </button>
          ))}
        </div>
      )
      info = '当前任务条件'
      value = pick ? '抓青色方块' : '抓紫色方块'
      caption = '示意模型保持图像、起点和随机种子不变。切换指令，观察生成轨迹指向哪个目标。'
      break
    }

    case '4.2': {
      graphic = (
        <>
          {seq(3).map((j) => (
            <g key={j}>
              <Label x={63} y={71 + j * 79}>
                第 {j + 1} 块
              </Label>
              {seq(16).map((i) => (
                <rect
                  key={i}
                  x={113 + ((i + j * a) * 450) / (16 + 2 * a)}
                  y={49 + j * 79}
                  width={450 / (16 + 2 * a) - 2}
                  height={31}
                  rx={2}
                  fill={i < a ? aqua : '#46537c'}
                />
              ))}
            </g>
          ))}
          {arrow(110, 269, 565, 269, gray, 1.5)}
        </>
      )
      info = '重规划间隔 / 预测时长'
      value = fixed(a / b) + ' / ' + fixed(16 / b) + ' s'
      caption = '每行代表一次新预测。青色是已执行的动作，其余预测在下一轮被替换。横轴是物理时间。'
      break
    }
    case '4.3': {
      const euler = integrate(a),
        heun = integrate(a, true)
      const curve = (values: number[], color: string) =>
        path(
          values.map((v, i) => [60 + (480 * i) / (values.length - 1), 247 - 114 * (v - 1)]),
          color,
          2.8,
        )
      graphic = (
        <>
          {path(
            [
              [60, 22],
              [60, 247],
              [551, 247],
            ],
            gray,
            1.3,
          )}
          {curve(euler, violet)}
          {curve(heun, aqua)}
          {path(
            seq(81).map((i) => [60 + 6 * i, 247 - 114 * (Math.exp(i / 80) - 1)]),
            '#ffffff',
            1.6,
            true,
          )}
          <Label x={163} y={62} color={violet}>
            欧拉法 · {a} 次
          </Label>
          <Label x={163} y={94} color={aqua}>
            Heun 法 · {a * 2} 次
          </Label>
          <Label x={60} y={272}>
            0
          </Label>
          <Label x={540} y={272}>
            1
          </Label>
          <Label x={300} y={272}>
            生成时间
          </Label>
        </>
      )
      info = '终点误差 · 欧拉 / Heun'
      value = (Math.E - euler[a]).toFixed(4) + ' / ' + (Math.E - heun[a]).toFixed(4)
      caption = '白色虚线是精确解。比较两种方法的终点误差时，也要记录速度评估的次数。'
      break
    }
    case '5.1': {
      graphic = (
        <>
          {[0, 1].map((j) => (
            <g key={j}>
              {j ? arrow(531, 211, 69, 211, violet) : arrow(69, 87, 531, 87, aqua)}
              {marker(69 + 462 * a, 87 + j * 124, 'white', 8)}
              <Label x={69} y={62 + j * 124}>
                {j ? 's = 1' : 't = 0'}
              </Label>
              <Label x={531} y={62 + j * 124}>
                {j ? 's = 0' : 't = 1'}
              </Label>
              <Label x={300} y={62 + j * 124} color={j ? violet : aqua}>
                {j ? 'openpi · s = ' + fixed(1 - a) : '本课 · t = ' + fixed(a)}
              </Label>
            </g>
          ))}
          <Label x={69} y={150}>
            噪声 −2
          </Label>
          <Label x={531} y={150}>
            动作 4
          </Label>
        </>
      )
      info = '同一中间值 · 两种约定'
      value = fixed(-2 + 6 * a) + ' = ' + fixed((1 - a) * -2 + a * 4)
      caption = '箭头标出时间变量增大的方向。生成时两个白点都从左向右，源码中的 s 从 1 递减到 0。'
      break
    }
    case '5.2':
    case '6.2': {
      const budget = (id === '5.2' ? a : c) * 50,
        cost = id === '5.2' ? b : 35 + a * b
      const max = Math.max(budget, cost, 250)
      graphic = (
        <>
          <Bar y={83} width={budget / max} text={'现有缓冲可维持 ' + budget + ' ms'} color={blue} />
          <Bar
            y={199}
            width={cost / max}
            text={'新动作就绪需 ' + cost + ' ms'}
            color={cost > budget ? rose : aqua}
          />
        </>
      )
      info = id === '5.2' ? '预计执行空档' : '时间余量'
      value = (id === '5.2' ? Math.max(0, cost - budget) : budget - cost) + ' ms'
      caption =
        '控制频率固定为 20 Hz。' +
        (id === '5.2'
          ? '调整请求时机和延迟，让动作队列保持连续。'
          : '固定开销 35 ms。负余量意味着当前方案赶不上执行进度。')
      break
    }
    case '5.3': {
      graphic = (
        <>
          {seq(96).map((i) => (
            <rect
              key={i}
              x={78 + (i % 12) * 38}
              y={37 + Math.floor(i / 12) * 29}
              width={32}
              height={23}
              rx={4}
              fill={i % 12 < a ? aqua : '#43506a'}
              opacity={i % 12 < a ? 0.82 : 0.54}
            />
          ))}
          <Label x={300} y={289}>
            动作分量 →
          </Label>
          <text transform="translate(45 176)rotate(-90)" fill={gray} fontSize={16}>
            动作步
          </text>
        </>
      )
      info = '有效元素 / 总元素'
      value = a * 8 + ' / 96'
      caption = '8 步 × 12 维的示例动作块。青色位置参与损失，灰色为填充。'
      break
    }
    case '5.4': {
      const diff = Math.round((b - a) * 100) / 100
      graphic = (
        <>
          <Bar y={83} width={a} text={'当前价值 ' + fixed(a)} color={violet} />
          <Bar y={199} width={b} text={'下一状态价值 ' + fixed(b)} color={aqua} />
          {a + c <= 1 &&
            path(
              [
                [52 + 496 * (a + c), 56],
                [52 + 496 * (a + c), 245],
              ],
              '#fff',
              2,
              true,
            )}
        </>
      )
      info = '估计优势 / 优势条件'
      value = fixed(diff) + ' / ' + (diff > c ? '正优势' : '未超过阈值')
      caption = '即时奖励取 0。虚线是当前价值加阈值，超出 1 时在图外。尝试让下一状态价值越过它。'
      break
    }
    case '6.1': {
      const { model, rand } = trainer.current
      const output = sample(model, cloud),
        { mean, sd } = stats(output)
      const advance = (count: number) => {
        let loss = 0
        for (let i = 0; i < count; i++) loss = epoch(model, rand)
        train({ epoch: round.epoch + count, loss })
      }
      graphic = (
        <Plane zero={254}>
          {points(output, 45, 254, 150, aqua)}
          <circle
            cx="344"
            cy="105"
            r="27"
            stroke={violet}
            strokeWidth={2}
            strokeDasharray="5 3"
            fill="none"
          />
          {marker(344, 105, violet, 5)}
          <Label x={467} y={94} color={violet}>
            目标 (2, 1)
          </Label>
        </Plane>
      )
      controls = (
        <>
          <div className="choices">
            <button onClick={() => advance(1)}>训练 1 轮</button>
            <button className="active" onClick={() => advance(50)}>
              训练 50 轮
            </button>
          </div>
          <div className="trainstat">
            第 {round.epoch} 轮 · 损失 {round.epoch ? round.loss.toFixed(3) : '—'}
          </div>
        </>
      )
      info = '生成均值 / 合并标准差'
      value = pair(mean[0], mean[1]) + ' / ' + fixed(sd)
      caption =
        '青点来自固定测试噪声的积分结果。训练约 300 轮，检查均值与轴向标准差是否接近 (2, 1) 和 0.30。紫圈半径为 0.60。'
      break
    }
  }
  return (
    <>
      <div className="labgrid">
        <div className="plot">
          {id === '1.2' ? (
            <Suspense fallback={<p>正在加载三维场景…</p>}>
              <Arm angles={params} />
            </Suspense>
          ) : (
            <svg viewBox="0 0 600 300" role="img" aria-label={info + ' ' + value}>
              {graphic}
            </svg>
          )}
        </div>
        <div className="knobs">
          {knobs[id].map(([label, min, max, step, , suffix], i) => (
            <label key={i}>
              <span>
                {label}
                <b>
                  {params[i]}
                  {suffix}
                </b>
              </span>
              <input
                type="range"
                aria-label={label}
                value={params[i]}
                min={min}
                max={max}
                step={step}
                style={{
                  background:
                    'linear-gradient(90deg,var(--mint) ' +
                    ((params[i] - min) * 100) / (max - min) +
                    '%,var(--border) 0)',
                }}
                onChange={(e) => set(params.map((p, j) => (j === i ? Number(e.target.value) : p)))}
              />
            </label>
          ))}
          {controls}
          <div className="readout" aria-live="polite">
            {info}
            <b>{value}</b>
          </div>
        </div>
      </div>
      <div className="caption">{caption}</div>
    </>
  )
}

export default function Lab({ id, title }: { id: string; title: string }) {
  const [key, reset] = useState(0)
  return (
    <section className="lab">
      <header>
        <Activity size={18} />
        {title}
        <button className="icon" title="重置实验" aria-label="重置实验" onClick={() => reset(key + 1)}>
          <RotateCcw size={18} />
        </button>
      </header>
      {id.startsWith('9.') ? (
        <Suspense fallback={<div className="caption">正在准备实验…</div>}>
          <Workshop stage={Number(id.slice(2)) - 1} key={key} />
        </Suspense>
      ) : Number(id) >= 7 ? (
        <AdvancedLab id={id} key={key} />
      ) : (
        <Experiment id={id} key={key} />
      )}
    </section>
  )
}
