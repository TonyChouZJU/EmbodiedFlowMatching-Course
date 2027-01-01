# 第九章 · 从一帧观测到一次抓取

[打开工作台](https://tonychouzju.github.io/EmbodiedFlowMatching-Course/#/9.1) · [NumPy 教学脚本](public/flow_workshop.py) · [官方模型检查脚本](public/inspect_policy.py) · [网页实验数据](public/trace.json)

第一次学习可以先跑 A。想核对模型内部形状时，在 B 和 C 中选对应的环境。下载脚本时请保留 `.py` 扩展名。两个脚本只在本地处理数据，不连接硬件、不上传模型。

| 课节 | 带着问题动手 | 在源码里找什么 |
| --- | --- | --- |
| [9.1 总览](https://tonychouzju.github.io/EmbodiedFlowMatching-Course/#/9.1) | 改变指令后，终点怎样变？ | 模型配置及设备字段 |
| [9.2 数据](https://tonychouzju.github.io/EmbodiedFlowMatching-Course/#/9.2) | 改变第几列会影响夹爪？ | 归一化、填充与逆变换 |
| [9.3 架构](https://tonychouzju.github.io/EmbodiedFlowMatching-Course/#/9.3) | 哪些位置会被缓存？ | 前缀、后缀、状态和时间输入 |
| [9.4 训练](https://tonychouzju.github.io/EmbodiedFlowMatching-Course/#/9.4) | 一个预测误差怎样变成梯度？ | 速度标签、损失掩码和优化器 |
| [9.5 推理](https://tonychouzju.github.io/EmbodiedFlowMatching-Course/#/9.5) | 一次欧拉更新改动几行？ | 速度符号、积分步长、解码列数 |
| [9.6 执行](https://tonychouzju.github.io/EmbodiedFlowMatching-Course/#/9.6) | 下一帧由谁产生？ | 取队列、下发命令、读取反馈 |

## A. 只用 NumPy 完成闭环

在课程仓库根目录打开终端。若单独下载了文件，在下载目录执行并去掉命令中的 `public/`。以下使用 Python 3.12 和 Bash，Windows 可用 PowerShell 中的 `.venv\Scripts\Activate.ps1` 激活环境。

```bash
python -m venv .venv
source .venv/bin/activate
python -m pip install numpy
python public/flow_workshop.py --model all
python public/flow_workshop.py --model pi05 --task purple --steps 10 --take 1
python public/flow_workshop.py --model smolvla --task mint --take 5
python public/flow_workshop.py --export trace.json
```

1. `observe` 根据指令在合成 RGB 图中找色块。目标由侧别和当前控制阶段编码。图像分辨率为 64 × 96，视觉提取使用颜色掩码。
2. `demo` 构造接近、闭合、抬升三个阶段。LIBERO 风格使用末端增量和夹爪信号。SO-100 风格使用五个关节目标和夹爪。合成数据的单位是厘米、度和 0 至 1 的开度，不能传给真实设备。
3. `train` 为每个阶段生成一个窗口，拟合归一化统计、补齐到 32 维、采样时间与高斯噪声。参数表以侧别和阶段的独热编码为输入。采用带时间权重的速度回归，共更新 28 次。这种线性模型能记住两条示范，训练误差仅用于检查数值过程。
4. `integrate` 从噪声端往时间 0 积分。这个速度模型的最后一步恰好落在预测终点。调整 `--steps` 可以比较中间状态，真实网络未必有这个性质。
5. `run` 只执行前 `--take` 行，更新模拟状态，再根据新观测和阶段重建动作块。π₀ 教学分支额外将窗口参考状态的偏差补进相对动作编码，以匹配逆变换。SO-100 分支按关节目标计算正运动学。

**验收**　默认青色任务的末帧应接近 `[44, -19, 24]` 厘米，紫色任务应接近 `[44, 19, 24]`。把执行前缀从 5 改成 1，π₀.₅ 的请求数从 2 升为 10。脚本检查可达性、数值有限性和终点。未模拟物体动力学、碰撞、通信抖动及电机跟踪误差。

网页读取预先生成的 `public/trace.json`。其中 `noise`、`head`、`target` 和 `decoded` 对应第一次请求的有效列，`commands` 是队列逐行取出的控制量，`frames` 记录分段重新观测后的实际运动学结果，`loss` 为训练记录。第 9.5 节用这些参数实时重算欧拉积分。维护者可在仓库根目录执行 `python public/flow_workshop.py --export public/trace.json` 后运行 `npm test`，对比浏览器算法和脚本的逐行数值。

## B. 用 openpi 读 π₀ 与 π₀.₅

以下从课程仓库根目录出发，使用 [openpi 的固定版本](https://github.com/Physical-Intelligence/openpi/tree/215abfb217dbac7d5f1273282331b9b1866c0479)。建议按项目说明在 Linux 环境安装 Git、Git LFS 和 uv。与 C 使用不同虚拟环境，因为两个项目依赖的 LeRobot 和 Transformers 版本不同。

```bash
SCRIPT="$PWD/public/inspect_policy.py"
git clone https://github.com/Physical-Intelligence/openpi.git ../openpi-lab
cd ../openpi-lab
git checkout 215abfb217dbac7d5f1273282331b9b1866c0479
git submodule update --init --recursive
GIT_LFS_SKIP_SMUDGE=1 uv sync
GIT_LFS_SKIP_SMUDGE=1 uv pip install -e .
uv run python "$SCRIPT" pi0 --shapes-only
uv run python "$SCRIPT" pi05 --shapes-only
```

`--shapes-only` 使用 JAX 的 `eval_shape` 追踪模型创建、前后缀、训练损失和采样函数。这里显式重建 [pi0_libero](https://github.com/Physical-Intelligence/openpi/blob/215abfb217dbac7d5f1273282331b9b1866c0479/src/openpi/training/config.py#L653-L676) 与 [pi05_libero](https://github.com/Physical-Intelligence/openpi/blob/215abfb217dbac7d5f1273282331b9b1866c0479/src/openpi/training/config.py#L744-L763) 的模型配置，不用下载权重。结果为抽象形状，无法据此评估策略质量。

| 配置 | 前缀 | 后缀 | compute_loss | sample_actions | Policy.infer 的单个动作块 |
| --- | --- | --- | --- | --- | --- |
| pi0_libero | [1,816,2048] | [1,51,1024] | [1,50] | [1,50,32] | [50,7] |
| pi05_libero | [1,968,2048] | [1,10,1024] | [1,10] | [1,10,32] | [10,7] |

### 数据与训练

若已有匹配的模型，可以跳至推理。以下小规模检查仍会下载数据和大模型，完整微调按官方说明估计需要超过 70 GB 显存。统计量从预转换的 `physical-intelligence/libero` 训练集计算。若替换数据，先查看 [转换示例](https://github.com/Physical-Intelligence/openpi/blob/215abfb217dbac7d5f1273282331b9b1866c0479/examples/libero/convert_libero_data_to_lerobot.py)，同时修改训练配置的字段和数据集标识。

```bash
CFG=pi0_libero   # 第二次改成 pi05_libero
uv run scripts/compute_norm_stats.py --config-name "$CFG"
uv run scripts/train.py "$CFG" --exp-name=flowlab_check \
  --num-train-steps=20 --batch-size=4 --no-wandb-enabled
```

使用新的实验名，避免与已有输出冲突。核对 [数据映射](https://github.com/Physical-Intelligence/openpi/blob/215abfb217dbac7d5f1273282331b9b1866c0479/src/openpi/training/config.py#L282-L347)、[速度损失](https://github.com/Physical-Intelligence/openpi/blob/215abfb217dbac7d5f1273282331b9b1866c0479/src/openpi/models/pi0.py#L189-L214) 和 [train_step](https://github.com/Physical-Intelligence/openpi/blob/215abfb217dbac7d5f1273282331b9b1866c0479/scripts/train.py#L137-L180)。20 步只能检查管线，检查点目录名以训练脚本实际输出为准。

### 权重推理与仿真

π₀.₅ 默认下载官方 LIBERO 权重。π₀ 请指定已用 `pi0_libero` 微调且包含配套归一化资产的检查点目录，不能用基础权重直接替代。推理会用合成输入验证输出形状与有限性。

```bash
uv run python "$SCRIPT" pi05
uv run python "$SCRIPT" pi0 --checkpoint /path/to/trained/pi0_libero/step
```

用 [官方 LIBERO 示例](https://github.com/Physical-Intelligence/openpi/blob/215abfb217dbac7d5f1273282331b9b1866c0479/examples/libero/README.md) 运行真实仿真。按该项目说明准备 Docker、GPU 与渲染环境后，可在 openpi 根目录启动默认 π₀.₅ 服务和客户端。

```bash
SERVER_ARGS="--env LIBERO" CLIENT_ARGS="--args.num-trials-per-task 1 --args.replan-steps 5" \
  docker compose -f examples/libero/compose.yml up --build
```

若使用 π₀，将 `SERVER_ARGS` 改为 `--env LIBERO policy:checkpoint --policy.config pi0_libero --policy.dir ./checkpoints/pi0_libero/实验名/实际步号`，确保目录已挂载进服务容器。在 [main.py](https://github.com/Physical-Intelligence/openpi/blob/215abfb217dbac7d5f1273282331b9b1866c0479/examples/libero/main.py#L110-L155) 中观察何时发出请求、哪些动作入队、每次环境步进返回了什么。每个任务一次试验只能用于调试。

## C. 用 LeRobot 检查 SmolVLA

回到课程仓库根目录，新开终端。使用 Python 3.12、Git 和 uv。CPU 可运行推理及一次合成梯度检查。CPU 版 PyTorch 选用官方 CPU 源，若做 GPU 微调，请按硬件和 [LeRobot 安装说明](https://github.com/huggingface/lerobot/blob/bba596a450a12705ae1641bd7e42354af137d54f/docs/source/installation.mdx) 选择相应的构建。

```bash
SCRIPT="$PWD/public/inspect_policy.py"
git clone https://github.com/huggingface/lerobot.git ../lerobot-lab
cd ../lerobot-lab
git checkout bba596a450a12705ae1641bd7e42354af137d54f
uv venv --python 3.12
source .venv/bin/activate
uv pip install --index-url https://download.pytorch.org/whl/cpu torch==2.10.0 torchvision==0.25.0
uv pip install -e '.[smolvla]'
python "$SCRIPT" smolvla --device cpu --train-step
```

脚本使用 [基础检查点](https://huggingface.co/lerobot/smolvla_base/tree/5e8d12a6e2975b0e5e5fce7c8caf47c371d257b6) 的完整参数与处理器。策略已包含视觉语言权重，因此关闭重复加载。若已下载，可用 `--checkpoint /path/to/smolvla_base --vlm-dir /path/to/SmolVLM2` 指定本地目录。后者提供 [视觉语言配置和分词器](https://huggingface.co/HuggingFaceTB/SmolVLM2-500M-Video-Instruct/tree/4cde9d208e19519c36917aa170fffc7e381aa0ad)，无需再下载第二份模型参数。

**验收**　两路图像各为 [1,3,512,512]，状态补齐到 [1,32]。前缀 [1,177,960]，后缀 [1,50,720]，噪声 [1,50,32]，动作 [1,50,6]。检查全块第一行和重置后队列第一条动作一致。加上 `--train-step` 后，以合成图像与零动作标签做一次 SGD 更新，检查梯度有限。参数更新只保留在进程内。

### 换到 SO-100 数据

在 GPU 环境按 [官方教程](https://github.com/huggingface/lerobot/blob/bba596a450a12705ae1641bd7e42354af137d54f/docs/source/smolvla.mdx#L54-L71) 进行。先检查 [数据字段和帧率](https://huggingface.co/datasets/lerobot/svla_so100_pickplace/blob/728583b5eaf9e739a7f119e2def466fa1d552402/meta/info.json)，安装与 PyTorch、TorchCodec 匹配的 FFmpeg。下列命令将输出保留在本机。

```bash
lerobot-train \
  --policy.path=lerobot/smolvla_base \
  --dataset.repo_id=lerobot/svla_so100_pickplace \
  --rename_map='{"observation.images.top":"observation.images.camera1","observation.images.wrist":"observation.images.camera2"}' \
  --policy.push_to_hub=false --policy.device=cuda \
  --batch_size=4 --steps=20 --output_dir=outputs/train/flowlab
```

[SmolVLAPolicy](https://github.com/huggingface/lerobot/blob/bba596a450a12705ae1641bd7e42354af137d54f/src/lerobot/policies/smolvla/modeling_smolvla.py#L197-L354) 负责裁剪有效动作和管理同步队列。对照 [rollout 循环](https://github.com/huggingface/lerobot/blob/bba596a450a12705ae1641bd7e42354af137d54f/src/lerobot/rollout/strategies/episodic.py#L233-L294) 与 [SOFollower 驱动](https://github.com/huggingface/lerobot/blob/bba596a450a12705ae1641bd7e42354af137d54f/src/lerobot/robots/so_follower/so_follower.py#L167-L219) 区分预测值、允许下发的目标、实际写入值和下一帧传感器读数。

## 运行验证范围

已在 CPU 上运行 A 的三种接口和两种目标、B 的两种 JAX 形状追踪、C 的公开权重推理与单次梯度检查。未执行完整数据集微调、π 系列权重推理、LIBERO 仿真评测或真实机械臂实验。实际设备还需核对标定、关节次序与单位，完成限位、急停、碰撞、过期指令及通信中断测试。
