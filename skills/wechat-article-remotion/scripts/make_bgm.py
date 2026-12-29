#!/usr/bin/env python3
"""合成无版权、无缝循环的柔和 ambient 垫乐（纯 numpy，无任何外部音乐版权风险）。

频率全部取循环时长的整数倍，保证首尾相位连续，Remotion loop 播放零咔哒声。
默认输出音量适中，播放时配合 bgmGain=0.04 极轻衬底。

用法：
    python scripts/make_bgm.py --project-dir . --duration 64
"""
import argparse
import wave
from pathlib import Path

import numpy as np


def main() -> None:
    ap = argparse.ArgumentParser(description="生成无缝循环柔和垫乐 BGM")
    ap.add_argument("--project-dir", default=".")
    ap.add_argument("--duration", type=float, default=64.0, help="循环长度（秒）")
    args = ap.parse_args()

    sr = 48000
    n = int(sr * args.duration)
    t = np.arange(n, dtype=np.float64) / sr
    out = np.zeros(n, dtype=np.float64)

    # Cmaj9 -> Am9 -> Fmaj9 -> G6add9 四和弦循环，频率对齐 1/duration 的整数倍，保证无缝循环
    chord_sets = [
        [130.81, 164.81, 196.00, 246.94, 293.66],
        [110.00, 164.81, 196.00, 246.94, 261.63],
        [87.31, 130.81, 174.61, 220.00, 329.63],
        [98.00, 146.83, 196.00, 220.00, 293.66],
    ]
    seg_len = args.duration / len(chord_sets)
    seg_samples = int(round(seg_len * sr))
    overlap = int(sr * 2.0)  # 2s 交叉淡化消除和弦切换感

    for ci, freqs in enumerate(chord_sets):
        seg_n = seg_samples + overlap * 2
        tt = np.arange(seg_n, dtype=np.float64) / sr
        local = np.zeros(seg_n, dtype=np.float64)
        for fi, f in enumerate(freqs):
            # 量化到基频周期整数倍（以 seg_n/sr 为周期）
            period = seg_n / sr
            k = round(f * period)
            fq = k / period
            lfo = 0.5 + 0.5 * np.sin(2 * np.pi * (0.125 + 0.03 * fi) * tt + fi)
            local += (0.22 / (fi + 1) ** 0.6) * np.sin(2 * np.pi * fq * tt + fi * 0.7) * (0.65 + 0.35 * lfo)
            local += 0.03 * np.sin(2 * np.pi * fq * 2.0 * tt + fi)  # 极轻二次泛音
        # 余弦窗包络（首尾淡入淡出，与相邻段重叠）
        win = np.ones(seg_n, dtype=np.float64)
        ramp = int(overlap)
        win[:ramp] = 0.5 - 0.5 * np.cos(np.pi * np.arange(ramp) / ramp)
        win[-ramp:] = 0.5 + 0.5 * np.cos(np.pi * np.arange(ramp) / ramp)

        start = (ci * seg_samples - overlap) % n
        seg_full = local * win
        # 分段写入（处理回绕）
        for s in range(seg_n):
            idx = (start + s) % n
            out[idx] += seg_full[s]

    # 全局轻柔呼吸
    out *= 0.85 + 0.15 * np.sin(2 * np.pi * (2 / args.duration) * t)
    peak = np.max(np.abs(out)) or 1.0
    out = out / peak * 0.28  # 峰值约 -11dB，配合默认 gain=0.04 后极低衬底

    stereo = np.stack([out, np.roll(out, int(sr * 0.013))], axis=1)  # 极轻微立体声展宽（13ms）
    pcm = (stereo * 32767).astype(np.int16)

    wav_path = Path(args.project_dir).resolve() / "public/assets/audio/bgm.wav"
    wav_path.parent.mkdir(parents=True, exist_ok=True)
    with wave.open(str(wav_path), "wb") as wf:
        wf.setnchannels(2)
        wf.setsampwidth(2)
        wf.setframerate(sr)
        wf.writeframes(pcm.tobytes())
    print(f"完成：{wav_path}（{args.duration}s 无缝循环）")


if __name__ == "__main__":
    main()
