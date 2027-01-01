"""Dry run with official LeRobot or openpi weights. No robot connection is opened.

Use the separate environments documented in WORKSHOP.md. Inputs are synthetic.
The optional training step is an in-memory gradient check, never saved.
"""
import argparse
from pathlib import Path

import numpy as np


def trace_openpi(args):
    """Trace the official JAX module without instantiating gigabytes of weights."""
    import jax
    import jax.numpy as jnp
    from openpi.models.pi0_config import Pi0Config

    # Explicit model settings from openpi training/config.py at 215abfb.
    cfg = (Pi0Config() if args.model == "pi0" else
           Pi0Config(pi05=True, action_horizon=10, discrete_state_input=False))

    def call(key):
        net = cfg.create(key)
        obs, actions = cfg.fake_obs(), cfg.fake_act()
        prefix = net.embed_prefix(obs)[0]
        suffix = net.embed_suffix(obs, actions, jnp.ones((1,), dtype=jnp.float32))[0]
        loss = net.compute_loss(key, obs, actions, train=True)
        output = net.sample_actions(key, obs, num_steps=args.steps)
        return prefix, suffix, loss, output

    tensors = jax.eval_shape(call, jax.random.key(7))
    sizes = [x.shape for x in tensors]
    h = cfg.action_horizon
    assert sizes == [(1, 768+cfg.max_token_len, 2048), (1, h+int(not cfg.pi05), 1024),
                     (1, h), (1, h, 32)]
    print(args.model, "abstract shapes only (prefix, suffix, loss, actions)", sizes)


def inspect_openpi(args):
    from openpi.policies import libero_policy, policy_config
    from openpi.training import config

    name = args.model + "_libero"
    cfg = config.get_config(name)
    path = args.checkpoint or "gs://openpi-assets/checkpoints/pi05_libero"
    print(name, "state in text:", cfg.model.discrete_state_input)
    np.random.seed(7)
    obs = libero_policy.make_libero_example()
    obs["prompt"] = "pick up the green cube"
    obs["observation/state"] = np.zeros(8, dtype=np.float32)
    shape = (cfg.model.action_horizon, cfg.model.action_dim)
    print("image", obs["observation/image"].shape, "state", obs["observation/state"].shape)
    policy = policy_config.create_trained_policy(cfg, path, sample_kwargs={"num_steps": args.steps})
    noise = np.random.default_rng(7).normal(size=shape).astype(np.float32)
    actions = np.asarray(policy.infer(obs, noise=noise)["actions"])
    print("noise", noise.shape, "decoded", actions.shape)
    assert actions.shape == (shape[0], 7) and np.isfinite(actions).all()
    return actions


def inspect_smol(args):
    import torch
    from lerobot.configs.policies import PreTrainedConfig
    from lerobot.policies.factory import make_pre_post_processors
    from lerobot.policies.smolvla.modeling_smolvla import SmolVLAPolicy

    torch.manual_seed(7)
    path = args.checkpoint or "lerobot/smolvla_base"
    cfg = PreTrainedConfig.from_pretrained(path)
    cfg.device = args.device
    cfg.num_steps = args.steps
    # The complete policy checkpoint already contains the vision/language parameters.
    cfg.load_vlm_weights = False
    if args.vlm_dir:
        cfg.vlm_model_name = str(Path(args.vlm_dir).resolve())
    overrides = {"device_processor": {"device": cfg.device},
                 "tokenizer_processor": {"tokenizer_name": cfg.vlm_model_name}}
    pre, post = make_pre_post_processors(cfg, pretrained_path=path, preprocessor_overrides=overrides)
    policy = SmolVLAPolicy.from_pretrained(path, config=cfg, strict=True).eval()
    raw = {
        "observation.images.camera1": torch.rand(3, 480, 640),
        "observation.images.camera2": torch.rand(3, 480, 640),
        "observation.state": torch.zeros(6),
        "task": "pick up the green cube",
    }
    batch = pre(raw)
    images, masks = policy.prepare_images(batch)
    state = policy.prepare_state(batch)
    print("images", [tuple(x.shape) for x in images], "state", tuple(state.shape))
    with torch.no_grad():
        prefix, _, _ = policy.model.embed_prefix(images, masks, batch["observation.language.tokens"],
                                                batch["observation.language.attention_mask"], state)
        print("prefix", tuple(prefix.shape))
        noise = torch.randn(1, cfg.chunk_size, cfg.max_action_dim, device=cfg.device)
        suffix, _, _ = policy.model.embed_suffix(noise, torch.ones(1, device=cfg.device))
        print("suffix", tuple(suffix.shape))
        policy.reset()
        chunk = policy.predict_action_chunk(batch, noise=noise.clone())
        actions = post(chunk).cpu().numpy()
        print("noise", tuple(noise.shape), "decoded", actions.shape)
        assert actions.shape == (1, cfg.chunk_size, 6) and np.isfinite(actions).all()
        policy.reset()
        first = post(policy.select_action(batch, noise=noise.clone())).cpu().numpy()
        np.testing.assert_allclose(first, actions[:, 0], rtol=1e-4, atol=1e-4)
        print("queue first row verified")
    if args.train_step:
        policy.train()
        optim = torch.optim.SGD((p for p in policy.parameters() if p.requires_grad), lr=1e-5)
        train_batch = pre({**raw, "action": torch.zeros(1, cfg.chunk_size, 6)})
        optim.zero_grad()
        loss, _ = policy(train_batch)
        loss.backward()
        norm = torch.nn.utils.clip_grad_norm_(policy.parameters(), 1.0, error_if_nonfinite=True)
        optim.step()
        print("synthetic train step: loss", loss.item(), "gradient norm", norm.item())
    return actions[0]


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("model", choices=["pi0", "pi05", "smolvla"])
    parser.add_argument("--checkpoint", help="matching trained policy directory (required for pi0)")
    parser.add_argument("--steps", type=int, default=10)
    parser.add_argument("--device", default="cpu", help="torch device for SmolVLA")
    parser.add_argument("--vlm-dir", help="optional local SmolVLM2 config and tokenizer directory")
    parser.add_argument("--train-step", action="store_true", help="SmolVLA only, uses synthetic labels")
    parser.add_argument("--shapes-only", action="store_true", help="JAX abstract trace for pi0 or pi05")
    args = parser.parse_args()
    if args.shapes_only:
        if args.model == "smolvla" or args.train_step or args.steps < 1:
            parser.error("use --shapes-only with pi0 or pi05, positive steps and no --train-step")
        trace_openpi(args)
        raise SystemExit(0)
    if args.model == "pi0" and not args.checkpoint:
        parser.error("provide a trained pi0_libero checkpoint with its normalization assets")
    if args.steps < 1 or (args.train_step and args.model != "smolvla"):
        parser.error("use positive steps; --train-step requires smolvla")
    result = inspect_smol(args) if args.model == "smolvla" else inspect_openpi(args)
    print("dry run only, no commands sent, rows:", len(result))
