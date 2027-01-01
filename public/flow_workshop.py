"""FlowLab: synthetic RGB -> conditional flow -> receding-horizon kinematic arm.

Requires only NumPy. It learns two scripted demonstrations with a linear
conditional head. No pretrained weights, robot drivers or hardware commands.
Units below are cm and degrees in a teaching rig, never vendor control units.
"""
import argparse
import json
from pathlib import Path

import numpy as np

# H: output rows per inference. D: physical columns. Internal width is 32.
PROFILES = {"pi0": (50, 7), "pi05": (10, 7), "smolvla": (50, 6)}
START = np.array([34., 0., 22.])
COLORS = {"mint": (64, 240, 200), "purple": (166, 128, 255)}


def observe(task):
    """Two synthetic objects. The instruction selects an RGB mask."""
    image = np.zeros((64, 96, 3), np.uint8)
    for u, rgb in zip((24, 72), COLORS.values(), strict=True):
        image[28:37, u-4:u+5] = rgb
    _, cols = np.nonzero((image == COLORS[task]).all(axis=2))
    return int(cols.mean() > 48), image


def inverse(xyz):
    """Position of fingertips -> yaw, shoulder elevation, elbow flexion."""
    x, y, z = xyz
    r, h = np.hypot(x, y), z + 10 - 12
    c = (r*r + h*h - 35**2 - 29**2) / (2*35*29)
    if abs(c) > 1:
        raise ValueError("unreachable point")
    e = np.arccos(c)
    s = np.arctan2(h, r) + np.arctan2(29*np.sin(e), 35+29*c)
    return np.rad2deg([np.arctan2(y, x), s, e])


def forward(q):
    y, s, e = np.deg2rad(q[:3])
    r = 35*np.cos(s) + 29*np.cos(s-e)
    return np.array([r*np.cos(y), r*np.sin(y), 2+35*np.sin(s)+29*np.sin(s-e)])


def demo(model, side):
    """Approach, close and lift. The last observation has no following label."""
    h, _ = PROFILES[model]
    target = np.array([44., (2*side-1)*19., 3.])
    phase = np.arange(h+1)[:, None] / h

    def ramp(a, b):
        t = np.clip((phase-a)/(b-a), 0, 1)
        return t*t*(3-2*t)

    pos = START + (target-START)*ramp(0, .5) + np.array([0, 0, 21])*ramp(.7, 1)
    gap = 1-ramp(.5, .7)  # 1=open, 0=closed
    if model == "smolvla":
        joints = np.array([inverse(p) for p in pos])
        state = np.c_[joints, joints[:, 2]-joints[:, 1], np.zeros(h+1), gap]
        return state, state[1:].copy()
    state = np.c_[pos, np.zeros((h+1, 3)), gap, gap]
    action = np.c_[np.diff(pos, axis=0), np.zeros((h, 3)), gap[1:]]
    return state, action


def train(model, rng):
    h, d = PROFILES[model]
    windows = []
    for side in range(2):
        state, rows = demo(model, side)
        for j in range(h):
            # End padding is a synthetic hold, never a row of the next episode.
            hold = rows[-1].copy()
            if model != "smolvla":
                hold[:6] = 0
            chunk = np.vstack((rows[j:], np.tile(hold, (j, 1))))
            if model == "pi0":
                chunk[:, :6] -= state[j, :6]
            windows.append(chunk)
    a = np.stack(windows)
    if model == "pi05":
        lo, hi = np.quantile(a, [.01, .99], axis=(0, 1))
        scale = (hi-lo+1e-6)/2
        center = lo+scale
    else:
        center = a.mean(axis=(0, 1))
        scale = a.std(axis=(0, 1))+1e-6
    y = np.pad((a-center)/scale, ((0, 0), (0, 0), (0, 32-d)))
    # c is one-hot (detected side, progress). W[c] is a linear prediction of
    # the clean chunk. v=(x-W[c])/t. This tiny model can memorize both demos.
    w = np.zeros_like(y)
    losses = []
    for step in range(29):
        t = rng.beta(1.5, 1., size=(len(y), 1, 1))*.999+.001
        noise = rng.normal(size=y.shape)
        x = (1-t)*y+t*noise
        target = noise-y
        error = (x-w)/t-target
        losses.append(float(np.mean((t*error[:, :, :d])**2)))
        # Gradient of 0.5 * sum(t² * error²) w.r.t. W is -t*error.
        if step < 28:
            w += .5*t*error
    return w, center, scale, losses, y


def integrate(w, noise, n):
    x = noise.copy()
    for k in range(n):
        t = (n-k)/n  # velocity is never evaluated at t=0
        v = (x-w)/t
        x -= v/n
    return x


def run(model, task, n, take, seed):
    rng = np.random.default_rng(seed)
    h, d = PROFILES[model]
    w, center, scale, losses, y = train(model, rng)
    side, image = observe(task)
    states, _ = demo(model, side)
    obs = states[0].copy()
    xyz = START.copy()
    frames, commands, requests = [], [], 0
    initial = {}
    for j in range(0, h, take):
        # New observation and phase select a new H-row prediction.
        side, _ = observe(task)
        idx = side*h+j
        noise = rng.normal(size=(h, 32))
        head = w[idx].copy()
        if model == "pi0":
            # Equivariant skip for the extra delta encoding. A new observation
            # changes the reference of every relative row by the same amount.
            head[:, :6] += (states[j, :6]-obs[:6])/scale[:6]
        z = integrate(head, noise, n)
        command = z[:, :d]*scale+center
        if model == "pi0":
            command[:, :6] += obs[:6]
        if j == 0:
            initial = {"state": obs.copy(), "target": y[idx, :, :d], "head": w[idx, :, :d],
                       "noise": noise[:, :d], "center": center, "scale": scale,
                       "decoded": command, "loss": losses}
        requests += 1
        for row in command[:min(take, h-j)]:
            if not np.isfinite(row).all():
                raise ValueError("invalid command")
            if model == "smolvla":
                obs = row.copy()
                xyz = forward(obs)
            else:
                xyz += row[:3]
                obs[:3] = xyz
                obs[6:] = row[-1]
            if xyz[2] < 0 or np.linalg.norm(xyz[:2]) > 64:
                raise ValueError("outside teaching workspace")
            commands.append(row.copy())
            frames.append([*xyz, row[-1]])
    expected = [44., (2*side-1)*19., 24.]
    np.testing.assert_allclose(xyz, expected, atol=2e-4)
    print(model, task, "RGB", image.shape, "state", obs.shape, "W", w.shape,
          "velocity", z.shape, "actions", command.shape)
    print(f"weighted MSE {losses[0]:.6g} -> {losses[-1]:.3g} | "
          f"requests {requests} | fingertip cm {xyz.round(3)}")
    return {**initial, "frames": frames, "commands": np.array(commands)}


def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("--model", choices=[*PROFILES, "all"], default="all")
    p.add_argument("--task", choices=list(COLORS), default="mint")
    p.add_argument("--steps", type=int, default=10)
    p.add_argument("--take", type=int, default=5)
    p.add_argument("--seed", type=int, default=7)
    p.add_argument("--export", type=Path, help="write both cases as a JSON trace")
    args = p.parse_args()
    if args.steps < 1 or args.take < 1:
        p.error("steps and take must be positive")
    profiles = PROFILES if args.model == "all" else [args.model]
    data = {m: {task: run(m, task, args.steps, args.take, args.seed)
                for task in (list(COLORS) if args.export else [args.task])} for m in profiles}
    if args.export:
        args.export.write_text(json.dumps(data, default=lambda x: x.round(8).tolist(),
                                         separators=(",", ":"), allow_nan=False), encoding="utf8")


if __name__ == "__main__":
    main()
