# 从流匹配到机器人控制的六个问题

[全部 43 份资料与课程入口](https://tonychouzju.github.io/EmbodiedFlowMatching-Course/#/research) · [交互时间线](https://tonychouzju.github.io/EmbodiedFlowMatching-Course/#/7.1)

初读可以沿下面六个问题走一遍。每次读论文前，先在互动实验里做一次预测，再看原文中哪些假设能支持这个预测。资料按对方法的原创贡献、作者提供的图解和可检查的实现选取。年份采用预印本首次提交时间。开源实现会随版本变化，做对照实验时请记录提交号、模型权重版本与硬件。

## 1. 训练一个流为什么可以跳过积分？

[Neural ODE](https://arxiv.org/abs/1806.07366) 与 [FFJORD](https://arxiv.org/abs/1810.01367) 从连续动力系统与似然计算出发。[概率流 ODE](https://arxiv.org/abs/2011.13456) 提供了另一个视角。即使每个时刻的概率分布相同，单条样本的运动也可以有不同描述。

2022 年的 [Rectified Flow](https://arxiv.org/abs/2209.03003)、[随机插值](https://arxiv.org/abs/2209.15571) 和 [Flow Matching](https://arxiv.org/abs/2210.02747) 可以并读。它们利用可构造的中间状态与速度监督训练生成器。看到两条条件路径交叉时，先想一想给定当前位置与时刻的平方损失会偏好哪个速度，再试[第 3.2 节](https://tonychouzju.github.io/EmbodiedFlowMatching-Course/#/3.2)。推理得到完整轨迹通常仍需求解动力系统。

## 2. 哪些设计选择能单独改变？

| 改动 | 保持不变的部分 | 推荐原图、代码与课程实验 |
| --- | --- | --- |
| 信号与噪声的混合系数 | 同一批起止样本 | [Diffusion Meets Flow Matching](https://diffusionflow.github.io/) 的系数曲线 → [双峰点云对照](https://tonychouzju.github.io/EmbodiedFlowMatching-Course/#/7.2) |
| 起点与终点的配对 | 两端各自的经验分布 | [TorchCFM](https://github.com/atong01/conditional-flow-matching) 与[批内 OT](https://arxiv.org/abs/2302.00482) → [8 点最优指派](https://tonychouzju.github.io/EmbodiedFlowMatching-Course/#/7.3) |
| 状态空间的几何 | 起始方向和目标方向 | [黎曼流匹配](https://arxiv.org/abs/2302.03660) 与[球面示例](https://github.com/facebookresearch/flow_matching/blob/main/examples/2d_riemannian_flow_matching_sphere.ipynb) → [跨越角度接缝](https://tonychouzju.github.io/EmbodiedFlowMatching-Course/#/7.4) |

[Rectified Flow 作者图解](https://rectifiedflow.github.io/blog/2024/intro/) 展示了如何借助已学到的流重新配对。对照批内最优运输，辨认每种方法在什么时候决定谁和谁配对。训练配对线的形状也不能直接代表生成轨迹。

## 3. 哪些单步方法需要专门训练？

[Shortcut Models](https://arxiv.org/abs/2410.12557) 用两次较短更新约束一次较长更新。[MeanFlow](https://arxiv.org/abs/2505.13447) 改为学习区间平均速度。[FlowPolicy](https://github.com/zql-kk/FlowPolicy) 在三维点云条件下研究一致性流匹配。三者都关注减少生成步数，监督信号和评测任务各有区别。

在[第 7.5 节](https://tonychouzju.github.io/EmbodiedFlowMatching-Course/#/7.5) 把起点设为 0，再把区间拉到最长。抛物线起点的切线给出零位移，割线却给出单位位移。此时可以看到，直接把现成欧拉求解器改成一步，可能带来很大的离散误差。

## 4. 机器人策略怎样消费模型输出？

先观察 [Diffusion Policy 项目页](https://diffusion-policy.cs.columbia.edu/) 的多种可行行为与滚动时域，再对照 [π₀](https://arxiv.org/abs/2410.24164) 和 [openpi 的 sample_actions](https://github.com/Physical-Intelligence/openpi/blob/main/src/openpi/models/pi0.py)。前者示范扩散策略，后两份资料把流匹配动作专家和视觉语言条件联系起来。记录动作块长度、执行步数和生成过程的网络调用次数，这三个数字可以完全不同。

[SmolVLA](https://huggingface.co/blog/smolvla) 展示异步推理，[GR00T N1](https://arxiv.org/abs/2503.14734) 讨论跨本体适配。[π*₀.₆](https://www.physicalintelligence.company/blog/pistar06) 与 [π₁](https://www.physicalintelligence.company/blog/pi1) 的系统案例依据作者公开披露，分别关注经验学习、动作与视频生成。公开视频能展示行为，无法单独证明训练数据覆盖率或新环境的成功率。

## 5. 哪一项优化值得先做？

1. 先读 [Physical Intelligence 延迟表](https://www.physicalintelligence.company/research/real_time_chunking)。移动平台的分项之和为 138.7 ms，其中模型占 97 ms。若模型时间减半且其余环节串行不变，端到端仍需 90.2 ms，约快 1.54 倍。在[第 8.1 节](https://tonychouzju.github.io/EmbodiedFlowMatching-Course/#/8.1) 切换固定平台，再算一次。
2. 在[第 8.2 节](https://tonychouzju.github.io/EmbodiedFlowMatching-Course/#/8.2) 分开看计算量和显存。运行 [CPU 对照脚本](public/cache_bench.py)，检查相同输入下的输出误差、P50、P95。脚本测量单头注意力的合成负载。
3. 按 [PyTorch 计时建议](https://docs.pytorch.org/tutorials/recipes/recipes/benchmark.html) 分离编译成本与稳定运行，分别对照[编译](https://docs.pytorch.org/tutorials/intermediate/torch_compile_tutorial.html)和[混合精度](https://docs.pytorch.org/tutorials/recipes/recipes/amp_recipe.html)。再用[知识隔离架构图](https://www.physicalintelligence.company/research/knowledge_insulation)检查训练时哪些损失更新了骨干。

## 6. 新动作来得及接上旧动作吗？

在 20 Hz 控制下，每条命令覆盖 50 ms。若在控制周期边界发出请求，120 ms 的推理延迟需要旧计划覆盖 3 步。当旧队列只有 2 步时，至少有 1 个周期需要额外处理。

在[第 8.4 节](https://tonychouzju.github.io/EmbodiedFlowMatching-Course/#/8.4) 重现这个缺口，然后对照 [RTC 原论文](https://arxiv.org/abs/2506.07339)、[LeRobot 权重实现](https://github.com/huggingface/lerobot/blob/main/src/lerobot/policies/rtc/modeling_rtc.py)和[训练期动作条件](https://arxiv.org/abs/2512.05964)。推理期引导要计算额外梯度，训练期条件要求模型学过对应输入。二者都需要足够的控制预算和过期动作处理。

---

课程图形由代码独立绘制。原始链接、重绘范围、数据性质见各节图解下方和 [来源清单](src/sources.ts)。
