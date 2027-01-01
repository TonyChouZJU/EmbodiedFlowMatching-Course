type Practice = {
  title: string
  description: string
  language: string
  code: string
  link?: [string, string]
  download?: string
}
export const practice: Record<string, Practice> = {
  '5.1': {
    title: '实操 · 验证 ALOHA 的动作接口',
    description:
      '先按 openpi 的安装说明准备 Python 环境和兼容的加速设备。这段脚本会下载仿真检查点，用随机相机画面和 14 维状态测试一次推理。输出应为二维动作块，每行包含双臂的关节与夹爪指令。随机输入只能验证接口。要评估抓取，请改用仿真器的真实观测。',
    language: 'Python',
    code: 'import numpy as np\nfrom openpi.policies import aloha_policy, policy_config\nfrom openpi.training import config\nfrom openpi.shared import download\n\ncfg = config.get_config("pi0_aloha_sim")\npath = download.maybe_download("gs://openpi-assets/checkpoints/pi0_aloha_sim")\npolicy = policy_config.create_trained_policy(cfg, path)\nobs = aloha_policy.make_aloha_example()\nobs["prompt"] = "Transfer cube"\nblock = np.asarray(policy.infer(obs)["actions"])\nprint(block.shape, np.isfinite(block).all())\nassert block.ndim == 2 and block.shape[1] == 14',
    link: [
      '官方推理示例',
      'https://github.com/Physical-Intelligence/openpi/blob/main/examples/inference.ipynb',
    ],
  },
  '5.2': {
    title: '实操 · 跑通微调数据管线',
    description:
      '在支持 SmolVLA 的 LeRobot 环境与 CUDA 设备上，用公开 SO-100 搬运数据做 20 步小规模检查。首次运行会下载数据和权重。rename_map 将俯视与腕部相机配到正确输入，push_to_hub=false 使结果仅保存在本机。先确认特征形状正确、损失有限，再另选输出目录进行完整训练。20 步不足以验证抓取能力。',
    language: 'Bash',
    code: 'lerobot-train \\\n  --policy.path=lerobot/smolvla_base \\\n  --dataset.repo_id=lerobot/svla_so100_pickplace \\\n  --rename_map=\'{"observation.images.top":"observation.images.camera1","observation.images.wrist":"observation.images.camera2"}\' \\\n  --policy.push_to_hub=false \\\n  --policy.device=cuda --batch_size=4 --steps=20 \\\n  --output_dir=outputs/train/flowlab_check',
    link: ['LeRobot 官方训练指南', 'https://huggingface.co/docs/lerobot/smolvla'],
  },
  '5.3': {
    title: '实操 · 用 DROID 回放两个样本',
    description:
      '为了使用可运行的官方工具，这里明确切换到 Isaac-GR00T 的 N1.7 版本。安装对应版本，按项目指南获取骨干模型访问权限并准备 GPU，然后在仓库根目录运行。脚本会下载权重。检查本体标签是否对应末端与关节的相对动作，再比较预测和真值。这里的 8 是执行时域，不能当作原版 N1 的生成步数。',
    language: 'Bash',
    code: 'uv run python scripts/deployment/standalone_inference_script.py \\\n  --model-path nvidia/GR00T-N1.7-3B \\\n  --dataset-path demo_data/droid_sample \\\n  --embodiment-tag OXE_DROID_RELATIVE_EEF_RELATIVE_JOINT \\\n  --traj-ids 1 2 --inference-mode pytorch --execution-horizon 8',
    link: ['官方推理指南与环境要求', 'https://github.com/NVIDIA/Isaac-GR00T#inference'],
  },
  '6.1': {
    title: '独立实验 · 训练一条绕障路线',
    download: 'toy_policy.py',
    description:
      '把第一章的两条示范改造成有条件的生成任务。下载下方脚本，在所在目录打开终端，用安装了 Python 3 的环境运行。脚本只需要 NumPy。它会在本机生成示范，用单隐藏层神经网络学习速度，再从新噪声生成 8 行、每行 2 个绝对坐标的动作块。\n任务条件 +1 表示从上方通过，−1 表示从下方通过。从 (−1, 0) 出发，要求按指定方向绕过原点半径 0.35 的圆，最终距离 (1, 0) 小于 0.15。脚本逐段检测碰撞，并用同一批 256 个样本比较四种积分步数。试着解释为什么增加积分步数不一定能提升成功率。',
    language: 'Bash',
    code: 'python -m pip install numpy\npython toy_policy.py --seed 7 --steps 2000',
  },
  '8.2': {
    title: '独立实验 · 前缀只算一次，输出会变吗？',
    description:
      '下载脚本，在该目录打开终端。用 Python 和 NumPy 在 CPU 上跑两次对照。脚本固定随机种子、观测和初始噪声，用单头注意力模拟一次速度评估。每次请求都单独创建缓存，只有同一请求内的后续步骤可以复用。这里衡量的是合成算子的耗时，模型未训练。\n先看输出的最大绝对误差。脚本会检查数值是否有限、结果是否在容差内，再预热并交替计时。比较 1 步和 8 步的 P50、P95。P50 比值大于 1 表示缓存版更快。试着把 --raw 输出的任一行毫秒数据复制到第 8.1 节的计算器，检查分位数是否一致。不同 CPU、线程设置与后台负载会影响结果。',
    language: 'Bash',
    code: 'python -m pip install numpy\npython cache_bench.py --prefix 256 --steps 1 --runs 50\npython cache_bench.py --prefix 256 --steps 8 --runs 50 --raw',
    download: 'cache_bench.py',
  },
}
