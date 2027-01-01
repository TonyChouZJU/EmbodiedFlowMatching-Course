import type { Lesson } from './course.ts'
export const models = {
  pi0: {
    name: 'π₀',
    profile: 'pi0_libero',
    rows: 50,
    dim: 7,
    state: 8,
    text: 48,
    prefix: 816,
    suffix: 51,
    width: 2048,
    expert: 1024,
  },
  pi05: {
    name: 'π₀.₅',
    profile: 'pi05_libero',
    rows: 10,
    dim: 7,
    state: 8,
    text: 200,
    prefix: 968,
    suffix: 10,
    width: 2048,
    expert: 1024,
  },
  smolvla: {
    name: 'SmolVLA',
    profile: 'smolvla_base · SO-100',
    rows: 50,
    dim: 6,
    state: 6,
    text: 48,
    prefix: 177,
    suffix: 50,
    width: 960,
    expert: 720,
  },
}
export type Model = keyof typeof models
export type Task = 'mint' | 'purple'
export type Trace = {
  state: number[]
  target: number[][]
  head: number[][]
  noise: number[][]
  center: number[]
  scale: number[]
  decoded: number[][]
  loss: number[]
  commands: number[][]
  frames: number[][]
}
export const milestones = ['总览', '数据', '架构', '训练', '推理', '执行']
export const repo = 'https://github.com/TonyChouZJU/EmbodiedFlowMatching-Course/blob/main/'
const openpi =
  'https://github.com/Physical-Intelligence/openpi/blob/215abfb217dbac7d5f1273282331b9b1866c0479/'
const lerobot = 'https://github.com/huggingface/lerobot/blob/bba596a450a12705ae1641bd7e42354af137d54f/'
const op = openpi + 'src/openpi/',
  lr = lerobot + 'src/lerobot/'
const pi = op + 'models/pi0.py#L',
  sm = lr + 'policies/smolvla/modeling_smolvla.py#L'
export function pointers(m: Model, stage: number): [string, string][] {
  const paths: [string, string][][] =
    m === 'smolvla'
      ? [
          [
            [
              'SmolVLA 权重配置',
              'https://huggingface.co/lerobot/smolvla_base/blob/5e8d12a6e2975b0e5e5fce7c8caf47c371d257b6/config.json',
            ],
            [
              'SO-100 数据字段',
              'https://huggingface.co/datasets/lerobot/svla_so100_pickplace/blob/728583b5eaf9e739a7f119e2def466fa1d552402/meta/info.json',
            ],
          ],
          [
            ['处理器顺序', lr + 'policies/smolvla/processor_smolvla.py#L33-L88'],
            ['prepare_images / state / action', sm + '385-L472'],
            ['相机映射', lerobot + 'docs/source/smolvla.mdx#L54-L71'],
          ],
          [
            ['embed_prefix / embed_suffix', sm + '604-L739'],
            ['SmolVLMWithExpertModel', lr + 'policies/smolvla/smolvlm_with_expert.py#L105-L146'],
            [
              '视觉与语言宽度',
              'https://huggingface.co/HuggingFaceTB/SmolVLM2-500M-Video-Instruct/blob/4cde9d208e19519c36917aa170fffc7e381aa0ad/config.json',
            ],
          ],
          [
            ['VLAFlowMatching.forward', sm + '741-L774'],
            ['损失裁剪与掩码', sm + '315-L354'],
            ['update_policy', lr + 'scripts/lerobot_train.py#L230-L277'],
          ],
          [
            ['sample_actions', sm + '776-L862'],
            ['euler_integrate', lr + 'policies/common/flow_matching.py#L256'],
            ['动作裁剪', sm + '197-L231'],
          ],
          [
            ['select_action · 动作队列', sm + '256-L285'],
            ['执行循环', lr + 'rollout/strategies/episodic.py#L233-L294'],
            ['SOFollower.send_action', lr + 'robots/so_follower/so_follower.py#L167-L219'],
          ],
        ]
      : [
          [
            [models[m].profile, op + 'training/config.py#L' + (m === 'pi0' ? '653-L676' : '744-L763')],
            ['Pi0Config', op + 'models/pi0_config.py#L20-L42'],
            ['LIBERO 样本', op + 'policies/libero_policy.py#L10-L19'],
          ],
          [
            ['LiberoInputs / Outputs', op + 'policies/libero_policy.py#L28-L108'],
            ['额外差分', op + 'training/config.py#L325-L345'],
            ['Normalize', op + 'transforms.py#L115-L182'],
            ['模型输入变换', op + 'training/config.py#L108-L140'],
          ],
          [
            ['embed_prefix / embed_suffix', pi + '106-L187'],
            ['Gemma 隐层配置', op + 'models/gemma.py#L69-L88'],
            ['SigLIP 与投影层', pi + '68-L100'],
          ],
          [
            ['compute_loss', pi + '189-L214'],
            ['train_step', openpi + 'scripts/train.py#L137-L180'],
            ['LIBERO 微调指南', openpi + 'README.md#fine-tuning-base-models-on-your-own-data'],
          ],
          [
            ['sample_actions', pi + '217-L280'],
            ['Policy.infer', op + 'policies/policy.py#L68-L111'],
            ['策略加载与逆变换', op + 'policies/policy_config.py#L42'],
          ],
          [
            ['动作队列与 env.step', openpi + 'examples/libero/main.py#L110-L155'],
            ['仿真评估', openpi + 'examples/libero/README.md'],
            ['LiberoOutputs', op + 'policies/libero_policy.py#L91'],
          ],
        ]
  return paths[stage]
}
export function sampleRows(data: Trace, steps: number, k: number) {
  return data.noise.map((row, i) =>
    row.map((x, j) => {
      for (let z = 0; z < k; z++) x -= (x - data.head[i][j]) / ((steps - z) / steps) / steps
      return x
    }),
  )
}
export function unpack(z: number[][], d: Trace, m: Model) {
  return z.map((row) =>
    row.map((v, i) => v * d.scale[i] + d.center[i] + (m === 'pi0' && i < 6 ? d.state[i] : 0)),
  )
}
export function inverseAngles([x, y, z]: number[]) {
  const h = z - 2,
    r = Math.hypot(x, y)
  const e = Math.acos(Math.max(-1, Math.min(1, (r * r + h * h - 35 ** 2 - 29 ** 2) / (2 * 35 * 29))))
  const s = Math.atan2(h, r) + Math.atan2(29 * Math.sin(e), 35 + 29 * Math.cos(e))
  return [Math.atan2(y, x), s, e].map((n) => (n * 180) / Math.PI)
}
export const startFrame = [34, 0, 22, 1]
export function positions(rows: number[][], m: Model) {
  let [x, y, z] = startFrame
  return rows.map((row) => {
    if (m === 'smolvla') {
      const [a, s, e] = row.map((v) => (v * Math.PI) / 180)
      const r = 35 * Math.cos(s) + 29 * Math.cos(s - e)
      return [r * Math.cos(a), r * Math.sin(a), 2 + 35 * Math.sin(s) + 29 * Math.sin(s - e), row[5]]
    }
    x += row[0]
    y += row[1]
    z += row[2]
    return [x, y, z, row[6]]
  })
}
export const workshop: Lesson[] = [
  {
    id: '9.1',
    title: '从一帧观测到一次抓取',
    short: '实战全流程与环境',
    minutes: 10,
    lab: '抓取工作台 · 选择策略与目标',
    intro:
      '用 π₀、π₀.₅ 和 SmolVLA 完成同一道练习。先播放一次抓取，再沿着同一条示范追踪数据、模型、训练、推理和执行。',
    sections: [
      [
        '两条实验路线',
        '**第一次学**，先运行下方的 NumPy 脚本。它在本地合成一张有两种颜色方块的图像，按文字选取目标，用两条示范训练一个小型速度模型，再把生成的动作交给运动学模拟器。每次运行都会检查末端是否到达目标上方。网页里的轨迹来自这份脚本，切换颜色可以检验条件是否生效。\n**准备读源码**，用每节图下的链接打开固定版本。π₀ 与 π₀.₅ 对照 openpi 的 LIBERO 仿真配置，SmolVLA 对照 LeRobot 的双相机 SO-100 任务。真实模型的指令编码、视觉特征与动作单位各有约定。教学模型只复现动作接口、训练和执行过程，采用厘米、度和归一化开度。',
      ],
      [
        '先分清三种步数',
        '相机和传感器提供一次观测。策略根据图像、状态和任务生成一张动作表。每一行对应一个控制周期，模型可能在一次请求中多次更新整张表。控制器可以只执行前几行就再次观测。',
        'A\\in\\mathbb R^{B\\times H\\times D},\\qquad 1\\le K\\le H',
        '方括号中的尺寸从左向右读。$B$ 为批量，$H$ 为预测行数，$D$ 为设备接口每行的有效维度。$K$ 是实际取出的行数。采样步数 $N$ 表示生成这张表用了多少次欧拉更新。',
      ],
      [
        '建立验收标准',
        '先在三个配置分别检查张量末维、控制接口和时间方向，再比较同一条轨迹。π₀ 与 π₀.₅ 输出末端增量和夹爪信号，SO-100 示例输出五个关节目标与夹爪。脚本把三者转成同一套简化连杆的指尖坐标。不同模型显示相同的抓取终点是教学设计，不能用于比较真实策略性能。',
      ],
    ],
    quiz: [
      '一次请求预测 50 行，积分 10 步，控制器先取 5 行。执行多少个周期后重新观测？',
      ['50', '10', '5'],
      2,
      '预测行数 H、积分次数 N 和执行长度 K 分属三个环节。这里 K 等于 5。',
    ],
  },
  {
    id: '9.2',
    title: '把相机和示范整理成张量',
    short: '数据处理与归一化',
    minutes: 16,
    lab: '张量切片 · 从原始动作到 32 维',
    intro: '选中同一行和同一列，切换原始值、归一化和补齐后的矩阵。观察哪些值会进入训练，哪些只占位置。',
    sections: [
      [
        '从一次示范切出窗口',
        '把一次从开始到结束的记录称为一条示范。以第 j 帧为锚点，对齐当时的图像、状态、指令和从 j 开始的 H 行动作。按整条示范划分训练集和验证集，避免相互重叠的窗口跨集合。尾部不足 H 行时，按数据管线选择填充与掩码，不能跨到下一条示范。\n课程脚本的 demo 返回 H+1 帧状态和 H 行动作。train 从每个时刻切一个窗口，末尾用保持指令补足。网页显示第一个完整窗口。',
      ],
      [
        'openpi · 两种 LIBERO 配置',
        '环境把末端位置 3 维、轴角 3 维和夹爪读数 2 维拼成 8 维状态。LiberoInputs 处理主相机和腕部图像，第三个槽位放空图并屏蔽。将图像调整为 224 × 224，按高、宽、通道排列。7 维标签由平移增量、旋转增量与夹爪控制组成。\nLIBERO 的前六维本来就是增量。为兼容旧权重，pi0_libero 的 extra_delta_transform 仍然开启，会对窗口每行的前六维再减去窗口起始状态的前六维，输出时加回。pi05_libero 关闭这一步。',
      ],
      [
        'SmolVLA · SO-100 双相机',
        '示范集 lerobot/svla_so100_pickplace 的视频为 480 × 640 RGB、30 帧每秒。将 top 和 wrist 分别映射为 camera1、camera2。解码为通道在前的浮点张量，prepare_images 等比缩放并填边至 512 × 512，再把范围从 [0,1] 变为 [−1,1]。基础权重登记了第三路相机，本例只输入两路，empty_cameras 为 0。\n状态和动作各有 6 维。核对顺序为底座、肩、肘、腕屈伸、腕旋转、夹爪。先用匹配的统计量处理，再把最后一维补到 32。词元处理器为任务追加换行，返回编号与有效位掩码。',
      ],
      [
        '归一化和逆变换成对检查',
        'π₀ 与本例 SmolVLA 用均值和标准差，π₀.₅ 用分位数。只在训练集上拟合统计量，并与权重一起保存。脚本按维统计，图中数值来自合成数据。',
        'z=\\frac{a-\\mu}{\\sigma+\\epsilon},\\qquad z_q=2\\frac{a-q_{01}}{q_{99}-q_{01}+\\epsilon}-1',
        '$a$ 是进入归一化的单个值。$\\mu,\\sigma$ 为均值与标准差，$q_{01},q_{99}$ 是第 1 和 99 百分位。$\\epsilon$ 是防止除零的小量，教学脚本用 $10^{-6}$。$z,z_q$ 分别是两种结果。超出分位区间的结果可能超过 1 或低于 −1。',
      ],
    ],
    quiz: [
      '把 7 维动作补到 32 维后，多出的 25 列该如何理解？',
      ['新的关节目标', '占位列，解码时裁掉', '多出的控制周期'],
      1,
      '固定模型接口宽度便于批处理。物理动作仍为 7 维，裁剪和掩码要分别核对。',
    ],
  },
  {
    id: '9.3',
    title: '沿前缀和动作专家读模型',
    short: '模型架构与注意力',
    minutes: 17,
    lab: '模型剖面 · 点选模块检查形状',
    intro:
      '沿相机、文本、状态和带噪动作四条路径，追踪它们如何汇合。切换模型，找出状态和时间从哪里进入网络。',
    sections: [
      [
        '视觉和文字变成一串向量',
        '一个词元可以表示一个文字片段或一块图像。视觉语言模型先把它们转换成相同宽度的向量。openpi 的 SigLIP 用边长 14 的图像块，每个 224 像素见方的槽位提供 256 个词元。三槽位加上文字预留长度，分别得到 816 和 968 个位置。被遮挡的位置仍占张量空间。',
        'P=C(I/p)^2+L,\\qquad E_{\\rm prefix}\\in\\mathbb R^{B\\times P\\times W}',
        '这里的公式用于所选 openpi 配置。$C=3$ 是图像槽数，$I=224$ 为边长，$p=14$ 是图像块边长。$L$ 是文本预留长度，$W=2048$ 是骨干宽度，$P$ 是前缀容量。',
      ],
      [
        'π₀ 和 π₀.₅ 的三个分叉',
        'π₀ 的 state_proj 将补齐的 32 维状态投影成一个后缀词元。50 个动作词元与时间编码拼接后，经多层感知机回到 1024 维。动作专家共处理 51 个位置，输出时只保留最后 50 个。\nπ₀.₅ 通过时间多层感知机调制专家的自适应 RMS 归一化层。通用配置支持将状态离散后写入文本。这里选用的 pi05_libero 明确关闭 discrete_state_input，后缀也没有独立状态词元，环境仍可提供状态字段。不要把这组设置推广到所有 π₀.₅ 权重。',
      ],
      [
        'SmolVLA 把状态放到前缀',
        '每幅 512 像素图像按 16 像素分块形成 32 × 32 网格，经连接器每边再缩小 4 倍，得到 64 个视觉词元。两路图像加 48 个语言位置和 1 个状态词元，共 177 个位置，宽 960。动作专家宽度为 960 × 0.75 = 720，含 50 个动作位置。该权重保留语言骨干的前 16 层，交替使用自注意力与交叉注意力。',
      ],
      [
        '不同宽度如何交换信息？',
        '注意力把查询和键投影到可比较的宽度。查询与全部键做内积，应用可见性掩码，在键轴归一化，用结果混合值向量。最后将专家输出投影回 32 维速度。',
        'Y=\\operatorname{softmax}\\!\\left(\\frac{QK^\\top}{\\sqrt{d}}+M\\right)V',
        '省略批量和头轴。$Q$ 是 $S\\times d$ 的查询，$K$ 为 $P\\times d$ 的键，$V$ 为 $P\\times d_v$ 的值。$M$ 为 $S\\times P$ 的掩码，屏蔽项取负无穷。$Y$ 的形状为 $S\\times d_v$。这里用跨序列注意力解释维度，具体可见范围由每层实现决定。',
      ],
    ],
    quiz: [
      'pi05_libero 的状态向量在哪里进入本例网络？',
      ['作为一个额外的后缀词元', '总会被编码成文本', '此配置两条状态输入路径都未启用'],
      2,
      '配置关闭离散状态，π₀.₅ 的 embed_suffix 也跳过连续状态投影。其他配置要重新核对。',
    ],
  },
  {
    id: '9.4',
    title: '从带噪动作算出一次梯度',
    short: '流匹配训练与损失',
    minutes: 16,
    lab: '训练切片 · 调时间与参数更新次数',
    intro: '固定噪声和同一条示范，改变训练时间。对照速度标签、预测误差和一次更新真正改变的参数。',
    sections: [
      [
        '对齐代码里的时钟',
        '第 3 章把 0 放在噪声端。这三个实现的训练路径都把 1 放在噪声端。每条样本抽一个时间标量，扩成 [B,1,1] 与整张动作表广播相乘。训练用 Beta(1.5,1) 抽样后乘 0.999 再加 0.001。',
        'X_t=(1-t)A+t\\epsilon,\\qquad U_t=\\epsilon-A',
        '$A$ 是归一化、补齐后的动作，$\\epsilon$ 为相同形状的标准高斯噪声，$X_t$ 是训练输入。$U_t$ 是沿时间增大方向的目标速度。同一对端点在不同时刻共享这个速度标签。',
      ],
      [
        '从速度张量缩成一个数',
        '在 openpi 的 compute_loss 里，预测速度与标签逐元素相减、平方，再对最后 32 维平均，留下 [B,H]。train_step 继续求均值。SmolVLA 先保留设备的 6 维，若 batch 提供 pad.time.action，再剔除越出示范末端的行，并按有效元素数归一化。',
        '\\mathcal L=\\frac{\\sum_{b,h,j}m_{bhj}(v_{bhj}-U_{bhj})^2}{\\max(1,\\sum_{b,h,j}m_{bhj})}',
        '$b,h,j$ 是样本、动作行和特征列编号，$v$ 是网络预测，$U$ 是目标，$m$ 为参与统计的 0 或 1 标记。所选 openpi 路径对补齐后的所有元素取均值，此时掩码全为 1。',
      ],
      [
        '读懂小实验的梯度',
        '为了在 CPU 上从零跑通，脚本用图像里目标所在侧和当前阶段选择参数表中的一块 W。这个线性模型可以记住两个任务。它用带时间权重的速度损失，方便手算更新。切换迭代次数，看误差如何缩小。',
        'v=\\frac{X_t-W}{t},\\quad \\ell=\\tfrac12 t^2(v-U_t)^2,\\quad \\frac{\\partial\\ell}{\\partial W}=W-A',
        '$W$ 表示被选中的一个参数，$t>0$。代入插值式后梯度等于预测终点减去目标。初值为零、学习率为 0.5 时每次误差减半。图中曲线记录有效列的平均加权平方误差，不含二分之一。真实动作专家直接学习速度，并使用各自的损失。',
      ],
      [
        '换到正式训练脚本',
        'openpi 先核实数据映射并生成 norm_stats，再用对应基础权重初始化。SmolVLA 从 smolvla_base 加载，按字段映射和任务处理器准备批量，调用 update_policy。单步检查梯度有限后，保存模型、处理器和数据统计，重新加载做独立示范的回放。命令和依赖见下方运行指南。',
      ],
    ],
    quiz: [
      '固定 A 和噪声，只改变 t，哪一项保持不变？',
      ['中间输入 X', '目标速度 U', '网络接收的时间编码'],
      1,
      '直线插值的导数是噪声减去动作。改变时刻会改变中间位置和模型输入。',
    ],
  },
  {
    id: '9.5',
    title: '从高斯噪声解出整段动作',
    short: '积分采样与解码',
    minutes: 14,
    lab: '采样轨迹 · 逐步查看欧拉积分',
    intro:
      '把积分步拖到最左端，从纯噪声出发。每次更新都会同时改变所有预测行，直到生成一条可解码的动作序列。',
    sections: [
      [
        '做一次无标签推理',
        '加载与训练匹配的权重、相机映射和归一化统计。只提供观测和指令，先计算前缀并保存键值缓存。从 [B,H,32] 标准高斯噪声开始，在每一步更新后缀、读取缓存、预测相同形状的速度。',
        't_k=1-k/N,\\qquad X_{k+1}=X_k-\\frac{1}{N}v_\\theta(X_k,t_k\\mid o)',
        '$k=0,\\ldots,N-1$ 是积分索引，$N$ 是总评估次数，$o$ 为当前观测条件。$X_0$ 在此处表示第 0 次更新前的样本，对应时间 1。负号来自时间递减。',
      ],
      [
        '为什么这个小模型一步也能到？',
        '网页用脚本导出的噪声和训练后参数，在浏览器中重算每步。这里速度取当前位置与预测终点之差除以剩余时间。沿直线前进时最后一步必然落到预测终点，增加步数只会显示更多中间状态。真实神经网络的速度场可以弯曲，需在任务上重新测步数与精度。',
      ],
      [
        '输出还要通过设备适配器',
        'openpi 先逆归一化，π₀ 示例恢复额外减去的起始状态，再由 LiberoOutputs 只取前 7 列。单次 policy.infer 返回不含批量轴的 [H,7]。SmolVLA 的 predict_action_chunk 先截取 6 维动作，再经后处理器反归一化，保留 [B,H,6]。\n下方脚本先用合成图像核对接口。给 SmolVLA 两次传入相同噪声，分别取整块和队列第一行。若两者不同，先检查重置、随机数、处理器与模型模式。',
      ],
    ],
    quiz: [
      '初值为 0.8，速度为 2，N 为 10。一次更新后是多少？',
      ['0.6', '1.0', '−1.2'],
      0,
      '当前实现从时间 1 向 0 积分，步长为 −0.1，因此更新量为 −0.2。',
    ],
  },
  {
    id: '9.6',
    title: '把动作交给机械臂控制循环',
    short: '机械臂执行与再观测',
    minutes: 17,
    lab: '执行回放 · 关节、夹爪与轨迹',
    intro:
      '拖动控制帧，对照空间轨迹、动作行和控制队列。观察指尖何时接触目标、夹爪何时闭合，以及何时需要新观测。',
    sections: [
      [
        '执行端有自己的时钟',
        'LIBERO 客户端用队列保存动作。队列为空时重新采集主视图、腕部图像、状态和任务说明，调用 client.infer，只压入前 K 行。每个控制周期弹出一行交给 env.step，并检查环境是否终止。官方示例默认 K 为 5。',
        'T_{\\rm plan}=K/f,\\qquad n_{\\rm query}=\\lceil F/K\\rceil',
        '$f$ 是控制频率，$F$ 是本次回放的控制帧数，$T_{\\rm plan}$ 是无等待时每轮执行的秒数。$n_{\\rm query}$ 是同步策略的请求数，最后不足一块时提前结束。教学回放用 K=5 生成，播放器为慢放。',
      ],
      [
        'SmolVLA 的命令如何下发？',
        '在同步策略接口中，select_action 仅在队列空时查询策略，把前 n_action_steps 行按时间入队。切换任务或重置环境时调用 reset。基础配置该值为 50，教学脚本将执行前缀缩短到 5。实际 LeRobot rollout 还由执行引擎协调观测、动作处理和调度。\n按机器人特征名还原关节字典，检查标定、方向、单位和时间戳。SOFollower.send_action 可按 max_relative_target 限制目标相对当前位置的变化，写入 Goal_Position 后返回实际下发的命令。下一帧读取反馈，不能把命令值当作测得位置。',
      ],
      [
        '从动作行得到空间位置',
        '教学机械臂的底座可旋转，肩肘形成两个连杆。对末端增量先累加再解二连杆逆运动学。对关节目标直接做正运动学。手腕保持工具竖直，轨迹按指尖中心绘制。',
        '\\begin{aligned}r&=35\\cos s+29\\cos(s-e)\\\\ (x,y,z)&=(r\\cos b,r\\sin b,2+35\\sin s+29\\sin(s-e))\\end{aligned}',
        '$b,s,e$ 是底座、肩部和肘部角度，三角函数用弧度。$r$ 为水平伸展距离。连杆长 35 和 29 厘米，肩高 12 厘米，工具下伸 10 厘米。方块在闭合后跟随指尖，用于演示抓取时序，未计算接触和摩擦。',
      ],
      [
        '交付前做三次检查',
        '先用固定噪声验证输出形状、有限值与逆变换，再在仿真中记录末端误差、碰撞率和执行延迟。将脚本的 --take 改为 1 和 5，比较请求数。最后才是实机标定与隔离环境下的低速空载验证。厂商限位、急停、工作空间和通信超时保护需独立配置。\n本章两个脚本都不会打开设备或发送动作。合成任务通过只说明接口和运动学计算一致。',
      ],
    ],
    quiz: [
      '一张动作表执行到第 K 行后，下一次请求应该使用什么？',
      ['继续复用第一帧相机图像', '把噪声当作机器人状态', '重新读取图像与实际机器人状态'],
      2,
      '每轮利用实际观测更新计划，才能在执行偏离时得到反馈。',
    ],
  },
]
