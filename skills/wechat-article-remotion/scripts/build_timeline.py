#!/usr/bin/env python3
"""把 narration.json + edge-tts timing.json 编译成 Remotion 的 src/demoData.ts。

自动生成：场景起止时间、精确到词的字幕与关键词高亮、要点进场时间、章节进度、图片宽高比与路径。
杜绝 LLM 手填时间轴。

用法：
    python scripts/build_timeline.py --project-dir . --script narration.json \
        --title "文章标题" --author "公众号名" --theme studio --bgm-gain 0.04
"""
import argparse
import json
import re
from pathlib import Path

CLAUSE_END = set("，。！？；：,.!?;:\n")


def build_char_times(text: str, bounds: list[dict]) -> list[float]:
    """为 text 的每个字符返回起始时间（秒）。按顺序匹配 WordBoundary，抗吞字/标点差异。"""
    times = [0.0] * len(text)
    pos = 0
    last_t = bounds[0]["start"] if bounds else 0.0
    for b in bounds:
        w = b["text"]
        idx = text.find(w, pos)
        if idx == -1:
            idx = pos
        if idx >= len(text):
            continue
        n = max(1, len(w))
        for k in range(n):
            if idx + k < len(text):
                times[idx + k] = b["start"] + (b["end"] - b["start"]) * (k / n)
        pos = min(len(text), idx + n)
        last_t = b["end"]
    # 补齐尾部未匹配字符
    for i in range(pos, len(text)):
        times[i] = last_t
    return times


def make_parts(text: str, highlights: list[str]) -> list[dict]:
    hl = [h for h in highlights if h]
    if not hl:
        return [{"text": text}]
    pattern = "(" + "|".join(re.escape(h) for h in sorted(hl, key=len, reverse=True)) + ")"
    parts = []
    for chunk in re.split(pattern, text):
        if not chunk:
            continue
        if chunk in hl:
            parts.append({"text": chunk, "tone": "accent"})
        else:
            parts.append({"text": chunk})
    return parts or [{"text": text}]


def split_captions(text: str, char_times: list[float], seg_end: float, max_chars: int, highlights: list[str]) -> list[dict]:
    n = len(text)
    chunks: list[tuple[int, int]] = []
    start = 0
    i = 0
    min_chars = max(6, int(max_chars * 0.5))
    while i < n:
        ch = text[i]
        should_break = (i + 1 - start >= min_chars and ch in CLAUSE_END) or (i + 1 - start >= max_chars)
        if should_break and i + 1 < n and text[i + 1] not in CLAUSE_END:
            end = i + 1
            # 去掉片段首尾空白
            while start < end and text[start].isspace():
                start += 1
            while end > start and text[end - 1].isspace():
                end -= 1
            if end > start:
                chunks.append((start, end))
            start = i + 1
        i += 1
    if start < n:
        while start < n and text[start].isspace():
            start += 1
        if start < n:
            chunks.append((start, n))

    caps = []
    for idx, (a, b) in enumerate(chunks):
        st = round(char_times[a], 3)
        if idx + 1 < len(chunks):
            en = round(max(st + 0.5, char_times[chunks[idx + 1][0]] - 0.04), 3)
        else:
            en = round(min(seg_end + 0.15, max(st + 0.6, char_times[b - 1] + 0.45)), 3)
        caps.append({"start": st, "end": en, "parts": make_parts(text[a:b], highlights)})
    return caps


def find_word_time(text: str, key: str, seg_start: float, bounds: list[dict]) -> float | None:
    clean = re.sub(r"[^\w一-龥]", "", key)
    if len(clean) < 2:
        return None
    for probe_len in (len(clean), 4, 3, 2):
        probe = clean[:probe_len]
        pos = text.find(probe)
        if pos == -1:
            continue
        # 找覆盖 pos 的 boundary
        char_times = build_char_times(text, bounds)
        if pos < len(char_times):
            t = char_times[pos]
            if t >= seg_start - 0.05:
                return t
    return None


def main() -> None:
    ap = argparse.ArgumentParser(description="编译 narration + TTS 时间戳为 demoData.ts")
    ap.add_argument("--project-dir", default=".")
    ap.add_argument("--script", required=True, help="narration.json 路径")
    ap.add_argument("--title", default="")
    ap.add_argument("--author", default="")
    ap.add_argument("--theme", default="studio", choices=["studio", "dark", "guofeng"])
    ap.add_argument("--bgm-gain", type=float, default=0.04)
    ap.add_argument("--tail", type=float, default=1.8, help="片尾留白秒数")
    args = ap.parse_args()

    project = Path(args.project_dir).resolve()
    items = json.loads(Path(args.script).read_text(encoding="utf-8"))
    timing = json.loads((project / "work/audio/timing.json").read_text(encoding="utf-8"))
    segments = timing["segments"]
    if len(segments) != len(items):
        raise SystemExit(f"narration 段数({len(items)})与 TTS 段数({len(segments)})不一致")

    article_path = project / "work/source/article.json"
    article = json.loads(article_path.read_text(encoding="utf-8")) if article_path.exists() else {}
    img_meta_map = {im["filename"]: im for im in article.get("images", [])}

    fps = 30
    starts = [max(0.0, round(seg["startSec"] - 0.2, 3)) for seg in segments]
    ends = starts[1:] + [round(segments[-1]["endSec"] + args.tail, 3)]
    duration_seconds = round(ends[-1], 3)

    scenes = []
    captions = []
    chapters: list[dict] = []
    seen_chapters = set()

    for i, (item, seg) in enumerate(zip(items, segments)):
        st, en = starts[i], ends[i]
        dur = en - st
        chapter = item.get("chapter")
        if chapter and chapter not in seen_chapters:
            seen_chapters.add(chapter)
            chapters.append({"label": chapter, "start": st})

        kind = item.get("kind") or ("article-image" if item.get("image") or item.get("imageSrc") else "list")
        hl = item.get("highlights") or []
        text = item["text"]
        bounds = seg["boundaries"]
        seg_start = seg["startSec"]
        seg_end = seg["endSec"]
        is_vertical_hint = item.get("_vertical")  # 可选提示，默认按横屏上限切句，组件内会自适应

        scene: dict = {"kind": kind, "start": st}
        for k, v in item.items():
            if k in {"text", "kind", "chapter", "highlights", "pauseAfter", "voice", "rate", "image", "titleAppearAt", "captionAppearAt", "itemAppearAts", "_vertical"}:
                continue
            scene[k] = v

        scene["highlights"] = hl

        # 图片解析：支持 "img-03.jpg" / "img-03" / "assets/..." 或 None
        raw_img = item.get("image") or item.get("imageSrc")
        if kind == "article-image":
            if raw_img:
                base = Path(str(raw_img)).name
                meta = img_meta_map.get(base)
                if not meta:
                    stem = Path(base).stem
                    meta = next((m for fn, m in img_meta_map.items() if Path(fn).stem == stem), None)
                if meta:
                    scene["imageSrc"] = meta["staticFile"]
                    scene["imageAspect"] = meta["imageAspect"]
                elif raw_img.startswith("assets/"):
                    scene["imageSrc"] = raw_img
                else:
                    raise SystemExit(f"找不到图片：{raw_img}（请检查 images.json / contact_sheet）")
            scene.setdefault("layoutMode", "auto")

        # 字幕按词级时间切分（上限兼顾横竖屏可读性）
        max_chars = 20 if len(text) > 0 else 16
        captions.extend(split_captions(text, build_char_times(text, bounds), seg_end, max_chars, hl))

        # 要点进场时间对齐旁白提及时刻
        raw_items = scene.get("items") or scene.get("bullets") or []
        item_appear = []
        prev_rel = 0.0
        for j, it in enumerate(raw_items):
            it_text = it if isinstance(it, str) else (it.get("title") or it.get("text") or "")
            probe = (hl[j] if j < len(hl) else "") or re.sub(r"[^\w一-龥]", "", it_text)[:6]
            wt = find_word_time(text, probe, seg_start, bounds) if probe else None
            if wt is not None:
                rel = max(0.25, min(dur - 0.4, wt - st + 0.05))
            else:
                rel = min(dur - 0.4, 0.45 + j * max(0.35, (dur * 0.7) / max(1, len(raw_items))))
            # 保证视觉按条目顺序进场，同时尽量贴近口播提及时刻
            rel = max(prev_rel + 0.35, min(dur - 0.35, rel))
            prev_rel = rel
            item_appear.append(round(rel, 3))
        if item_appear:
            scene["itemAppearAts"] = item_appear
        scene["titleAppearAt"] = item.get("titleAppearAt", 0.1)
        scene["captionAppearAt"] = item.get("captionAppearAt", 0.4)
        scenes.append(scene)

    if not chapters:
        labels = ["开篇", "展开", "深入", "收束"]
        n = max(1, len(scenes))
        for li, label in enumerate(labels):
            idx = min(n - 1, int(n * li / len(labels)))
            chapters.append({"label": label, "start": scenes[idx]["start"]})

    bgm_file = project / "public/assets/audio/bgm.wav"
    props = {
        "title": args.title or article.get("title", "公众号文章视频"),
        "author": args.author or article.get("account") or article.get("author", ""),
        "fps": fps,
        "theme": args.theme,
        "durationSeconds": duration_seconds,
        "voiceAudio": "assets/audio/voice.wav",
        "bgmAudio": "assets/audio/bgm.wav" if bgm_file.exists() else "",
        "bgmGain": args.bgm_gain,
        "chapters": chapters,
        "scenes": scenes,
        "captions": captions,
    }

    out_ts = project / "src/demoData.ts"
    out_ts.parent.mkdir(parents=True, exist_ok=True)
    content = (
        'import type {ArticleVideoProps} from "./ArticleVideo";\n\n'
        "// 本文件由 scripts/build_timeline.py 自动生成，请勿手改时间字段\n"
        f"export const demoProject: ArticleVideoProps = {json.dumps(props, ensure_ascii=False, indent=2)};\n"
    )
    out_ts.write_text(content, encoding="utf-8")
    (project / "work/timeline-summary.json").write_text(
        json.dumps({"durationSeconds": duration_seconds, "sceneCount": len(scenes), "captionCount": len(captions), "chapters": chapters}, ensure_ascii=False, indent=2),
        encoding="utf-8",
    )
    print(f"完成：{len(scenes)} 个场景 / {len(captions)} 条字幕 / 总时长 {duration_seconds}s → {out_ts}")


if __name__ == "__main__":
    main()
