"""具身流匹配教学实验。仅依赖 NumPy，使用合成数据，不连接机器人。

运行 python toy_policy.py
可选 python toy_policy.py --steps 2000 --seed 7
"""
import argparse
import numpy as np


H, D = 8, 2  # 连续 8 个绝对位置，每个位置有两个归一化坐标


def demo(context, height):
    """由条件和高度生成参考动作块。两条绕行路线分别位于障碍的上、下方。"""
    phase = np.linspace(1 / H, 1, H)[None, :]
    x = np.broadcast_to(2 * phase - 1, (len(context), H))
    y = context * height * np.sin(np.pi * phase)
    return np.stack((x, y), axis=-1)


def network(rng):
    """单隐藏层速度网络，输入还包括一个生成时间和一个任务条件。"""
    width = 64
    return [
        rng.normal(0, 0.16, (H * D + 2, width)), np.zeros(width),
        rng.normal(0, 0.12, (width, H * D)), np.zeros(H * D),
    ]


def forward(weights, x, t, context):
    w1, b1, w2, b2 = weights
    inputs = np.concatenate([x, t, context], axis=1)
    hidden = np.tanh(inputs @ w1 + b1)
    return hidden @ w2 + b2, inputs, hidden


def train(rng, steps, batch=128):
    weights = network(rng)
    m = [np.zeros_like(w) for w in weights]
    v = [np.zeros_like(w) for w in weights]
    for step in range(1, steps + 1):
        # +1 表示从上方绕行，−1 表示从下方绕行。
        c = rng.choice([-1, 1], (batch, 1))
        actions = demo(c, rng.uniform(0.63, 0.83, (batch, 1)))
        x1 = actions.reshape(batch, H * D)
        x0 = rng.normal(size=x1.shape)
        t = rng.random((batch, 1))
        xt = (1 - t) * x0 + t * x1
        target = x1 - x0
        pred, inputs, hidden = forward(weights, xt, t, c)
        error = pred - target
        # 均方损失对输出的导数，再按链式法则传回隐藏层。
        grad_y = 2 * error / error.size
        grad_h = (grad_y @ weights[2].T) * (1 - hidden**2)
        grads = [inputs.T @ grad_h, grad_h.sum(0), hidden.T @ grad_y, grad_y.sum(0)]
        # Adam 参数更新，含一阶和二阶矩估计的偏差修正。
        for i, g in enumerate(grads):
            m[i] = 0.9 * m[i] + 0.1 * g
            v[i] = 0.999 * v[i] + 0.001 * g**2
            weights[i] -= 0.003 * (m[i] / (1 - 0.9**step)) / (
                np.sqrt(v[i] / (1 - 0.999**step)) + 1e-8)
        if step == 1 or step % 500 == 0:
            print(f"训练步 {step:4d}  本批均方损失 {np.mean(error**2):.4f}")
    return weights


def sample(weights, noise, context, n):
    """从新噪声做 n 步显式欧拉积分，生成完整的动作块。"""
    x = noise.copy()
    for k in range(n):
        t = np.full((len(x), 1), k / n)
        velocity, _, _ = forward(weights, x, t, context)
        x += velocity / n
    return x.reshape(len(x), H, D)


def evaluate(blocks, context):
    """检查整条折线，包含给定起点到第一个预测位置的线段。"""
    start = np.broadcast_to([-1, 0], (len(blocks), 1, 2))
    points = np.concatenate([start, blocks], axis=1)
    p = points[:, :-1]
    delta = points[:, 1:] - p
    # 原点在线段上的最近点。投影参数裁剪至 [0, 1]。
    u = -(p * delta).sum(-1) / np.maximum((delta**2).sum(-1), 1e-12)
    closest = p + np.clip(u, 0, 1)[..., None] * delta
    nearest = np.linalg.norm(closest, axis=-1).min(axis=1)
    error = np.linalg.norm(blocks[:, -1] - [1, 0], axis=-1)
    side_ok = blocks[:, H // 2 - 1, 1] * context[:, 0] > 0
    success = side_ok & (nearest > 0.35) & (error < 0.15)
    return success.mean(), error.mean(), (nearest <= 0.35).mean()


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--seed', type=int, default=7)
    parser.add_argument('--steps', type=int, default=2000)
    args = parser.parse_args()
    weights = train(np.random.default_rng(args.seed), args.steps)
    # 相同的 256 个新起点和条件用于所有求解步数，便于比较。
    noise = np.random.default_rng(args.seed + 1).normal(size=(256, H * D))
    context = np.tile([1, -1], len(noise) // 2)[:, None]
    for n in [2, 5, 10, 20]:
        blocks = sample(weights, noise, context, n)
        success, error, collision = evaluate(blocks, context)
        print(f"积分 {n:2d} 步  成功率 {success:.1%}  平均终点误差 {error:.3f}  碰撞率 {collision:.1%}")
    print("上方绕行的第一段预测动作块（绝对位置）")
    print(blocks[0].round(3))
