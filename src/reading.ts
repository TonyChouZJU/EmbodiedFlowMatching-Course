import { models, type Model } from './workshop.ts'

// Function names refer to the pinned upstream links in pointers().
// Shapes include the batch axis until a device-specific API removes it.
export function reading(m: Model, stage: number): [string, string][] {
  const a = models[m],
    legacy = m === 'pi0',
    smol = m === 'smolvla'
  const H = a.rows
  const lines: [string, string][][] = smol
    ? [
        [
          ['observe', '在教学脚本里选择青色或紫色掩码，找出方块所在的一侧。'],
          ['demo → train', '把五个关节与一个夹爪值编排为 50 × 6 的动作窗口，训练一个条件速度模型。'],
          ['integrate → forward', '从 50 × 32 的噪声生成动作，取前 6 维，按正运动学计算指尖位置。'],
        ],
        [
          ['rename_map', 'top → camera1，wrist → camera2。两个键都需要 observation.images. 前缀。'],
          ['prepare_images', '每路 [1,3,480,640] → [1,3,512,512]。两路分别编码，保持训练时的相机顺序。'],
          [
            'prepare_state / prepare_action',
            '处理器先按训练集统计量标准化。状态 [1,6] → [1,32]，动作 [1,50,6] → [1,50,32]。',
          ],
        ],
        [
          ['embed_image', '先得到每路 1024 个图像块，连接器合并成 64 个位置，两路共 128 个位置。'],
          ['embed_prefix', '图像、语言、状态沿序列轴拼接。用脚本检查结果 [1,177,960]。'],
          [
            'embed_suffix → action_out_proj',
            '将动作投影结果与时间嵌入拼接，末轴 1440 → 720。专家输出经投影回 32。',
          ],
        ],
        [
          ['sample_time', '一个样本的所有动作行共享同一个时刻。'],
          ['VLAFlowMatching.forward', '调用 make_flow_matching_inputs，计算未归约的平方误差 [1,50,32]。'],
          [
            'SmolVLAPolicy.forward → update_policy',
            '截取前 6 列，若有时间掩码则只平均有效元素。用标量损失反向传播，裁剪梯度，再更新参数。',
          ],
        ],
        [
          ['prepare_images → embed_prefix', '编码两路相机、指令和状态，构建 past_key_values。'],
          [
            'euler_integrate → denoise_step',
            '重复评估后缀，缓存复用到本次预测结束。默认从 1 向 0 走 10 步。',
          ],
          ['predict_action_chunk → post', '裁剪 [1,50,32] → [1,50,6]，再按保存的统计量反归一化。'],
        ],
        [
          [
            'reset → select_action',
            '同步队列为空时查询一次，把动作块交换前两轴为 [50,1,6]，从前端弹出 [1,6]。',
          ],
          ['post → robot_action_processor', '把策略输出解码到原单位，逐项核对设备特征名、关节次序和标定。'],
          [
            'send_action → get_observation',
            '目标经设备端限幅后写入，下一帧重新读取相机与位置。教学回放以 forward 替代硬件。',
          ],
        ],
      ]
    : [
        [
          ['observe', '在教学脚本里根据文字选取颜色掩码，得到目标所在侧。'],
          ['demo → train', '把末端位移、转动和夹爪信号编排为 ' + H + ' × 7 的动作窗口，训练条件速度模型。'],
          [
            'integrate → inverse',
            '从 ' + H + ' × 32 的噪声生成动作，裁出有效列，累加位移后用逆运动学得到连杆姿态。',
          ],
        ],
        [
          [
            'RepackTransform → LiberoInputs',
            '将 image、wrist_image、state 映射到 observation/ 下的同名字段。两个相机各产生 [1,224,224,3]，空槽用布尔掩码标出。',
          ],
          [
            legacy ? 'DeltaActions → Normalize' : 'Normalize',
            legacy
              ? '前六列减去初始状态对应分量，最后一列夹爪保持原值，再按均值和标准差归一化。'
              : '保留数据集本身的增量语义。取各列的 q01 与 q99 做分位数缩放。',
          ],
          [
            'TokenizePrompt → PadStatesAndActions',
            '文本容量 ' + a.text + '，状态 8 → 32，动作 [1,' + H + ',7] → [1,' + H + ',32]。',
          ],
        ],
        [
          [
            'embed_prefix',
            '三个视觉槽与文字位置拼接，共 ' + a.prefix + ' 个位置。图像掩码和文本掩码按相同顺序拼接。',
          ],
          [
            'embed_suffix',
            legacy
              ? '时间向量逐行复制后和动作拼接，末轴 2048 → 1024，前方再加状态词元。'
              : '动作经线性投影得到 10 个位置。时间单独生成 adarms_cond，配置关闭了离散状态输入。',
          ],
          ['action_out_proj', '从后缀输出保留最后 ' + H + ' 个位置，将末轴 1024 映射为 32。'],
        ],
        [
          ['compute_loss', '从 actions.shape 抽噪声，从批量轴抽时间，广播成 [1,1,1]。'],
          ['make_attn_mask → action_out_proj', '按前缀及后缀的可见性计算速度，逐项对照 noise − actions。'],
          [
            'train_step',
            '沿最后 32 列求均方误差得到 [1,' + H + ']。再平均样本与时间轴，求梯度并更新可训练参数。',
          ],
        ],
        [
          ['Policy.infer', '为单次观测增加批量轴。固定初始噪声可复查各次输出。'],
          ['sample_actions', '前缀单独计算一次。循环更新动作后缀，每步的速度与样本均为 [1,' + H + ',32]。'],
          [
            'Unnormalize → LiberoOutputs',
            (legacy ? '反标准化并加回初态的前六维。' : '逆分位数缩放。') +
              '取前 7 列，单次请求返回 [' +
              H +
              ',7]。',
          ],
        ],
        [
          ['client.infer', '队列为空时，使用最新的两幅相机画面、8 维状态与任务文本。'],
          ['action_plan.extend', '从 ' + H + ' 行中取前 5 行入队。剩余部分不执行。'],
          ['popleft → env.step', '每轮弹出一个 7 维指令，读取下一帧、奖励和终止标记。已终止时清空旧队列。'],
        ],
      ]
  return lines[stage]
}
