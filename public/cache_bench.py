"""Compare prefix KV reuse in a small synthetic attention model on CPU.

Run with Python 3 and NumPy. This is an untrained educational example.
It does not load a robot model, access a device or send control commands.
"""
import argparse
import math
from time import perf_counter_ns

import numpy as np


def make_sampler(seed, length, steps):
    """Build one attention head with a fixed observation and a changing action block."""
    rng = np.random.default_rng(seed)
    width = 64
    scale = 1 / math.sqrt(width)

    def normal(count):
        return rng.normal(size=(count, width)).astype(np.float32)

    # S observation tokens, 16 synthetic action tokens and a time embedding.
    observation, noise, time_vector = normal(length), normal(16), normal(1)
    wq, wk, wv = (normal(width) * scale for _ in range(3))

    def prefix():
        # Observation tokens have no dependence on the action suffix or time.
        return observation @ wk, observation @ wv

    def sample(cache):
        # This work is inside the timed call. Never reuse across requests.
        saved = prefix() if cache else None
        x = noise.copy()
        for i in range(steps):
            k0, v0 = saved if cache else prefix()
            suffix = x + (i / steps) * time_vector
            q = suffix @ wq
            k = np.concatenate((k0, suffix @ wk))
            v = np.concatenate((v0, suffix @ wv))
            scores = (q @ k.T) * scale
            p = np.exp(scores - scores.max(axis=1, keepdims=True))
            p /= p.sum(axis=1, keepdims=True)
            velocity = np.tanh(p @ v)
            x += velocity / steps
        return x

    return sample, 2 * observation.nbytes


def measure(sample, runs):
    baseline, reused = sample(False), sample(True)
    if not (np.isfinite(baseline).all() and np.isfinite(reused).all()):
        raise ValueError("Nonfinite output")
    np.testing.assert_allclose(baseline, reused, rtol=1e-5, atol=1e-6)
    print(f"max |difference| = {np.max(np.abs(baseline - reused)):.3g}")
    for _ in range(5):
        sample(False)
        sample(True)
    ms = {False: [], True: []}
    for i in range(runs):
        # Alternate the order of each pair to reduce ordering bias.
        for reuse in ((True, False) if i % 2 else (False, True)):
            start = perf_counter_ns()
            sample(reuse)
            ms[reuse].append((perf_counter_ns() - start) / 1_000_000)
    return ms


def nearest(values, fraction):
    return sorted(values)[math.ceil(fraction * len(values)) - 1]


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--prefix", type=int, default=256)
    parser.add_argument("--steps", type=int, default=8)
    parser.add_argument("--runs", type=int, default=50)
    parser.add_argument("--seed", type=int, default=7)
    parser.add_argument("--raw", action="store_true", help="Print timings in ms for lesson 8.1")
    args = parser.parse_args()
    if min(args.prefix, args.steps, args.runs) < 1:
        parser.error("prefix, steps and runs must be positive")
    sample, size = make_sampler(args.seed, args.prefix, args.steps)
    print(f"NumPy {np.__version__} | S={args.prefix} NFE={args.steps} n={args.runs}")
    print(f"Prefix KV only = {size / 1024:.1f} KiB (one head, float32)")
    times = measure(sample, args.runs)
    for reuse, values in times.items():
        mode = "cached" if reuse else "repeat"
        print(f"{mode} P50={nearest(values, .50):.4f} ms P95={nearest(values, .95):.4f} ms")
        if args.raw:
            print(", ".join(f"{v:.6f}" for v in values))
    print(f"P50 speedup = {nearest(times[False], .50) / nearest(times[True], .50):.2f}x")


if __name__ == "__main__":
    main()
