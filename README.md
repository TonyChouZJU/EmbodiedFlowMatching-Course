# FlowLab · 具身智能 Flow Matching 交互课程

[在线学习](https://tonychouzju.github.io/EmbodiedFlowMatching-Course/) · [全流程实战](https://tonychouzju.github.io/EmbodiedFlowMatching-Course/#/9.1) · [运行指南](WORKSHOP.md) · [研究导读](https://tonychouzju.github.io/EmbodiedFlowMatching-Course/#/research) · [专题阅读路线](RESEARCH.md) · [项目案例](https://tonychouzju.github.io/EmbodiedFlowMatching-Course/#/5.1) · [训练实验](https://tonychouzju.github.io/EmbodiedFlowMatching-Course/#/6.1)

从一次桌面抓取出发，理解模型怎样把随机噪声变成连续的机器人动作。课程共 9 章 34 节，每节有实验、讲解和随堂题。可按顺序学习，也可以用 Ctrl / ⌘ + K 搜索，或从公式手册返回对应的课。

| 章节 | 主要问题 | 动手实验 |
| --- | --- | --- |
| [01 直觉入门](https://tonychouzju.github.io/EmbodiedFlowMatching-Course/#/1.1) | 为什么从噪声生成动作？ | 粒子演示、三维关节联动、两条路线取平均 |
| [02 数学基础](https://tonychouzju.github.io/EmbodiedFlowMatching-Course/#/2.1) | 动作如何表示，速度如何变成路径？ | 矩阵逐行累积、高斯点云、旋转场积分 |
| [03 流匹配原理](https://tonychouzju.github.io/EmbodiedFlowMatching-Course/#/3.1) | 没有示范终点时，模型怎么知道往哪走？ | 概率路径、条件平均速度、均方损失 |
| [04 具身策略](https://tonychouzju.github.io/EmbodiedFlowMatching-Course/#/4.1) | 如何根据相机与指令控制机器人？ | 改变指令、滚动时域、比较求解器 |
| [05 项目实战](https://tonychouzju.github.io/EmbodiedFlowMatching-Course/#/5.1) | 论文与代码中的时间约定、接口和约束如何对应？ | π₀、SmolVLA、GR00T N1、π*₀.₆ |
| [06 训练与部署](https://tonychouzju.github.io/EmbodiedFlowMatching-Course/#/6.1) | 如何检查生成分布和控制延迟？ | 浏览器梯度训练、NumPy 绕障任务、时间预算 |
| [07 流匹配算法演进](https://tonychouzju.github.io/EmbodiedFlowMatching-Course/#/7.1) | 路径、配对、几何与步长如何改变生成？ | 研究时间线、双峰点云、最优运输、圆上短弧、区间平均速度 |
| [08 工程加速与优化](https://tonychouzju.github.io/EmbodiedFlowMatching-Course/#/8.1) | 如何定位瓶颈、复用计算并衔接动作块？ | 延迟分位数、KV 缓存、编译成本、实时动作块、梯度路径 |
| [09 具身流匹配全流程实战](https://tonychouzju.github.io/EmbodiedFlowMatching-Course/#/9.1) | 如何从一条示范走到机械臂抓取？ | π₀、π₀.₅、SmolVLA，张量切片、模型剖面、速度训练、采样与 3D 执行回放 |

第九章的[运行指南](WORKSHOP.md)包含 NumPy 合成任务、openpi 的 JAX 形状追踪和 LeRobot 权重推理。每个步骤都可切换具体配置，在源码导读中定位固定版本的函数。3D 轨迹来自教学模型与运动学模拟。

[研究导读](https://tonychouzju.github.io/EmbodiedFlowMatching-Course/#/research) 收录 20 篇论文、8 篇博客、10 个项目与代码入口、5 份课程及文档。按方法、作者、项目或节号搜索，点击标题查阅原文，点击节号进入相关实验。参考图均由课程重绘，相关实验标注了来源与改编方法。论文年份按首版预印本记录。

## 模型与数据边界

首课展示抽象的生成路径。三维机械臂用于演示连杆运动学，未模拟接触力。第六章浏览器实验使用合成高斯样本，实际计算梯度和欧拉积分。项目章节给出了论文、源码和模型卡入口，闭源系统的讨论限于公开资料。外部模型的推理和微调示例需要在各项目对应环境中运行，可能涉及权重下载、许可与 GPU 要求。

所有课程资源随静态站点提供。笔记、收藏、答题记录和学习进度保存在当前浏览器的 localStorage 中，清除站点数据会删除这些记录。网页不向机器人发送指令。

## 本地运行

建议使用 Node.js 24，数值测试直接使用 Node 的 TypeScript 支持。

```bash
npm ci
npm run dev
```

打开终端显示的本地地址。生产版使用相对资源路径与哈希路由，支持 GitHub Pages 仓库子目录。

```bash
npm test
npm run build
npm run preview -- --port 4173 --strictPort
```

在另一个终端中，可用 Python Playwright 和 Chromium 检查桌面、手机布局及全部课节的交互。

```bash
python -m pip install playwright
python -m playwright install chromium
python tests/browser.py http://127.0.0.1:4173/
python tests/workshop_browser.py http://127.0.0.1:4173/
```

有可用的系统 Chromium 时，测试会优先使用它。设置 `SCREENSHOT_DIR` 可保存两种尺寸的逐课截图。

## 独立实验

### 具身流匹配工作台

```bash
python -m pip install numpy
python public/flow_workshop.py --model all --task mint
python public/flow_workshop.py --model pi05 --task purple --take 1
```

### 绕障策略

```bash
python -m pip install numpy
python public/toy_policy.py --seed 7 --steps 2000
```

程序用合成示范训练单隐藏层速度网络，给定绕行方向生成 8 × 2 的绝对位置矩阵。用同一批 256 个未参与训练的起点比较 2、5、10 和 20 步积分，统计成功率、终点误差和折线碰撞率。结果只反映该合成任务。

### 前缀缓存对照实验

```bash
python public/cache_bench.py --prefix 256 --steps 1 --runs 50
python public/cache_bench.py --prefix 256 --steps 8 --runs 50 --raw
```

第 8.2 节的 NumPy 脚本在 CPU 上比较重复投影与复用前缀两种实现。模型是合成的单头注意力，先检验数值一致性再交替计时。`--raw` 的两行原始毫秒数可分别粘贴到第 8.1 节的 P50 / P95 计算器。第 8.1 节图表的基线为 Physical Intelligence 发布的数据，滑动后的数值来自串行耗时模型。第 8.2 与 8.3 节图表中的耗时为教学设定。

## 源码与发布

- `src/sources.ts` 维护资料与图解来源，`src/Research.tsx` 实现研究导读与时间线。
- `src/AdvancedLab.tsx` 和 `src/experiments.ts` 提供两章进阶实验和数值计算。
- `src/course.ts`、`src/extensions.ts` 存放章节、带符号解释的公式、教学代码和测验。
- `src/Flow.tsx`、`src/Arm.tsx`、`src/Lab.tsx` 分别实现 Canvas 粒子流、Three.js 三维连杆与 SVG 实验。无 WebGL 2 时，连杆模型采用 SVG 渲染。
- `src/math.ts` 提供积分、训练、采样和运动学计算。`src/practice.ts` 提供实操示例。
- `art/arm.py` 是首课机械臂的 Blender 建模和渲染脚本。使用 Blender 4.3 自带的 CC0 Studio HDRI，作者 Greg Zaal，Poly Haven。站点直接使用预渲染的 `public/arm.webp`，普通构建无需 Blender。

源码位于 `main`，GitHub Pages 的发布源为 `gh-pages` 分支根目录。确认已保存并推送源码后，维护者在具有仓库写权限的环境运行 `npm run deploy` 即可执行测试、构建和发布。该命令将更新线上站点。
