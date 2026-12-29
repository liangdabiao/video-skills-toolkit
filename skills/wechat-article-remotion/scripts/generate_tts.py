#!/usr/bin/env python3
"""edge-tts 批量生成配音 + WordBoundary 词级时间戳，并拼接成采样级精确的 voice.wav。

无需 MiniMax / MediaKit / R2 / ASR 任何密钥。只需本机安装 edge-tts 与 ffmpeg。
依赖：pip install edge-tts

用法：
    python scripts/generate_tts.py --project-dir . --script narration.json \
        --voice zh-CN-YunjianNeural --rate "+18%"

narration.json 元素至少含 {"text": "..."}，可选 "voice"、"rate"、"pauseAfter"（秒，默认 0.28）。
输出：
    work/audio/tts/seg-XX.mp3, seg-XX.json
    public/assets/audio/voice.wav          # 48kHz 单声道 PCM 拼接，无 MP3 编码延迟累积
    work/audio/timing.json                 # 每段精确 startSec/endSec 与校正后的词级时间戳
"""
import argparse
import asyncio
import json
import subprocess
from array import array
from pathlib import Path

import edge_tts

SR = 48000
BYTES_PER_SAMPLE = 2


def decode_pcm(mp3_path: Path) -> array:
    out = subprocess.check_output(
        ["ffmpeg", "-v", "error", "-i", str(mp3_path), "-f", "s16le", "-ac", "1", "-ar", str(SR), "-"],
        timeout=120,
    )
    samples = array("h")
    samples.frombytes(out)
    return samples


def trim_silence(samples: array) -> tuple[array, float, float]:
    """按 20ms 窗口裁剪首尾静音，前留 60ms 后留 80ms。返回 (裁剪后 samples, trimStartSec, trimEndSec)。"""
    win = int(SR * 0.02)
    if len(samples) < win:
        return samples, 0.0, 0.0
    peak = max(abs(x) for x in samples) or 1
    thresh = max(200, int(peak * 0.02))
    first, last = 0, len(samples) - win
    for i in range(0, len(samples) - win, win):
        if max(abs(x) for x in samples[i : i + win]) >= thresh:
            first = i
            break
    for i in range(len(samples) - win, -1, -win):
        if max(abs(x) for x in samples[i : i + win]) >= thresh:
            last = i + win
            break
    start = max(0, first - int(SR * 0.06))
    end = min(len(samples), last + int(SR * 0.08))
    if end <= start:
        return samples, 0.0, len(samples) / SR
    return samples[start:end], start / SR, end / SR


async def synth_one(sem, idx, item, default_voice, default_rate, tts_dir: Path):
    voice = item.get("voice") or default_voice
    rate = item.get("rate") or default_rate
    text = item["text"]
    mp3_path = tts_dir / f"seg-{idx:02d}.mp3"
    json_path = tts_dir / f"seg-{idx:02d}.json"
    async with sem:
        for attempt in range(3):
            try:
                comm = edge_tts.Communicate(text, voice, rate=rate, boundary="WordBoundary")
                bounds = []
                with open(mp3_path, "wb") as f:
                    async for chunk in comm.stream():
                        if chunk["type"] == "audio":
                            f.write(chunk["data"])
                        elif chunk["type"] == "WordBoundary":
                            bounds.append({
                                "text": chunk["text"],
                                "offset": chunk["offset"] / 10_000_000.0,
                                "duration": chunk["duration"] / 10_000_000.0,
                            })
                json_path.write_text(json.dumps({"text": text, "boundaries": bounds}, ensure_ascii=False, indent=2), encoding="utf-8")
                return idx, mp3_path, bounds
            except Exception as e:  # noqa: BLE001
                print(f"  ! seg-{idx:02d} TTS 重试 {attempt + 1}: {e}")
                await asyncio.sleep(2 * (attempt + 1))
    raise RuntimeError(f"第 {idx} 段 TTS 多次失败")


async def run_all(items, voice, rate, tts_dir: Path):
    sem = asyncio.Semaphore(4)
    tasks = [synth_one(sem, i, it, voice, rate, tts_dir) for i, it in enumerate(items, 1)]
    return await asyncio.gather(*tasks)


def main() -> None:
    ap = argparse.ArgumentParser(description="edge-tts 生成配音与精确词级时间轴")
    ap.add_argument("--project-dir", default=".", help="项目根目录")
    ap.add_argument("--script", required=True, help="narration.json 路径（数组，每项含 text）")
    ap.add_argument("--voice", default="zh-CN-YunjianNeural", help="默认男声 Yunjian；女声可选 zh-CN-XiaoyiNeural")
    ap.add_argument("--rate", default="+18%", help="语速，默认 +18%%（女声建议 +12%%~+15%%）")
    args = ap.parse_args()

    project = Path(args.project_dir).expanduser().resolve()
    items = json.loads(Path(args.script).read_text(encoding="utf-8"))
    tts_dir = project / "work/audio/tts"
    audio_dir = project / "public/assets/audio"
    tts_dir.mkdir(parents=True, exist_ok=True)
    audio_dir.mkdir(parents=True, exist_ok=True)

    print(f"[1/2] edge-tts 合成 {len(items)} 段配音（voice={args.voice}, rate={args.rate}）")
    results = sorted(asyncio.run(run_all(items, args.voice, args.rate, tts_dir)), key=lambda r: r[0])

    print("[2/2] 裁剪首尾静音并采样级拼接 voice.wav")
    out_pcm = array("h")
    seg_timings = []
    for idx, mp3_path, bounds in results:
        item = items[idx - 1]
        gap = float(item.get("pauseAfter", 0.28))
        pcm, trim_start, trim_end = trim_silence(decode_pcm(mp3_path))
        seg_start = len(out_pcm) / SR
        out_pcm.extend(pcm)
        seg_end = len(out_pcm) / SR
        adj_bounds = [
            {
                "text": b["text"],
                "start": round(seg_start + max(0.0, b["offset"] - trim_start), 4),
                "end": round(seg_start + max(0.0, min(trim_end - trim_start, b["offset"] + b["duration"] - trim_start)), 4),
            }
            for b in bounds
        ]
        seg_timings.append({
            "index": idx,
            "text": item["text"],
            "startSec": round(seg_start, 4),
            "endSec": round(seg_end, 4),
            "duration": round(seg_end - seg_start, 4),
            "boundaries": adj_bounds,
        })
        silence = array("h", [0]) * int(SR * gap)
        out_pcm.extend(silence)

    # 峰值归一到约 -2 dBFS，保证人声清晰且 BGM 相对更轻
    peak = max((abs(x) for x in out_pcm), default=0)
    if 0 < peak < 26000:
        factor = min(2.5, 26000 / peak)
        out_pcm = array("h", (int(max(-32768, min(32767, x * factor))) for x in out_pcm))

    wav_path = audio_dir / "voice.wav"
    subprocess.run(
        ["ffmpeg", "-y", "-v", "error", "-f", "s16le", "-ar", str(SR), "-ac", "1", "-i", "-", "-c:a", "pcm_s16le", str(wav_path)],
        input=out_pcm.tobytes(),
        check=True,
        timeout=120,
    )
    timing = {
        "sampleRate": SR,
        "totalDuration": round(len(out_pcm) / SR, 4),
        "segments": seg_timings,
    }
    (project / "work/audio/timing.json").write_text(json.dumps(timing, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"完成：{wav_path}（{timing['totalDuration']}s）")


if __name__ == "__main__":
    main()
