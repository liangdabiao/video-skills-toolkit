#!/usr/bin/env python3
"""直抓微信公众号 HTML：按正文顺序提取文本与原文图、过滤小图标/装饰 GIF、生成 contact sheet。

无需第三方解析 API、无需任何 API Key。
依赖：pip install requests beautifulsoup4 Pillow

用法：
    python scripts/fetch_article.py --url "https://mp.weixin.qq.com/s/xxx" --project-dir ./my-project

输出：
    work/source/article.json      # 标题/作者/正文/blocks(图文交错顺序)/images/skipped
    work/source/article.md        # 带图片位置锚点的 markdown（供 LLM 通读拆稿）
    work/source/images.json       # 每张图的宽高、宽高比、前后文语境
    work/source/contact_sheet.jpg # 带编号的缩略拼图（用 ViewImage 核对内容、剔除二维码/横幅）
    public/assets/article-images/img-NN.(png|jpg)
"""
import argparse
import concurrent.futures
import io
import json
import re
import time
from pathlib import Path

import requests
from bs4 import BeautifulSoup, NavigableString, Tag
from PIL import Image, ImageDraw, ImageFont

UA = (
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
    "AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36"
)
BLOCK_TAGS = {"p", "h1", "h2", "h3", "h4", "h5", "blockquote", "li", "figcaption"}
SKIP_STYLE = re.compile(r"display\s*:\s*none|visibility\s*:\s*hidden", re.I)


def fetch_html(url: str, retries: int = 5) -> str:
    last_err = None
    for attempt in range(retries):
        try:
            resp = requests.get(url, headers={"User-Agent": UA}, timeout=45)
            resp.raise_for_status()
            resp.encoding = "utf-8"
            html = resp.text
            if "js_content" in html:
                return html
            last_err = RuntimeError("页面未包含 js_content（链接失效或触发微信验证）")
        except Exception as e:  # noqa: BLE001
            last_err = e
        time.sleep(1.5 * (attempt + 1))
    raise RuntimeError(f"文章抓取失败：{last_err}")


def parse_article(html: str) -> tuple[dict, list[dict], list[str]]:
    soup = BeautifulSoup(html, "html.parser")

    def meta(key: str, attr: str = "property") -> str:
        tag = soup.find("meta", attrs={attr: key})
        return (tag.get("content") or "").strip() if tag else ""

    title = meta("og:title") or (soup.title.string.strip() if soup.title and soup.title.string else "公众号文章")
    author = meta("og:article:author") or meta("author", "name")
    account_tag = soup.find(id="js_name")
    account = account_tag.get_text(strip=True) if account_tag else author
    desc = meta("og:description")

    content = soup.find(id="js_content")
    if content is None:
        raise RuntimeError("未找到 #js_content")

    blocks: list[dict] = []
    urls_ordered: list[str] = []
    seen_urls: set[str] = set()

    def walk(node):
        for child in node.children:
            if isinstance(child, NavigableString) or not isinstance(child, Tag):
                continue
            if child.name in {"script", "style", "svg", "iframe", "audio", "video", "mpvoice"}:
                continue
            if SKIP_STYLE.search(child.get("style") or ""):
                continue

            if child.name == "img":
                u = (child.get("data-src") or child.get("src") or "").strip()
                dtype = (child.get("data-type") or "").lower()
                if not u.startswith("http") or u in seen_urls:
                    continue
                if dtype in {"emoticon", "emoji"} or ("res.wx.qq.com" in u and "mmbiz" not in u):
                    continue
                seen_urls.add(u)
                urls_ordered.append(u)
                blocks.append({"type": "img_ref", "ordinal": len(urls_ordered)})
                continue

            if not child.find("img") and not child.find(list(BLOCK_TAGS)):
                txt = re.sub(r"\s+", " ", child.get_text(" ", strip=True)).strip()
                if txt and (child.name in BLOCK_TAGS or len(txt) <= 2000):
                    if not blocks or blocks[-1].get("text") != txt:
                        blocks.append({"type": "text", "text": txt})
                continue

            walk(child)

    walk(content)
    return {"title": title, "author": author, "account": account, "description": desc}, blocks, urls_ordered


def download_and_process(item: dict, raw_dir: Path, keep_gif: bool) -> dict:
    idx, url = item["ordinal"], item["url"]
    last_err = None
    for attempt in range(5):
        try:
            resp = requests.get(
                url,
                headers={"User-Agent": UA, "Referer": "https://mp.weixin.qq.com/"},
                timeout=45,
            )
            resp.raise_for_status()
            data = resp.content
            is_gif = "mmbiz_gif" in url or data[:3] == b"GIF"
            if is_gif and not keep_gif:
                (raw_dir / f"raw-{idx:03d}.gif").write_bytes(data)
                return {"ok": False, "reason": "gif", "ordinal": idx, "url": url}

            im = Image.open(io.BytesIO(data))
            if is_gif:
                im.seek(0)
            orig_w, orig_h = im.size
            if max(orig_w, orig_h) < 220 or min(orig_w, orig_h) < 80:
                return {"ok": False, "reason": f"small_or_thin({orig_w}x{orig_h})", "ordinal": idx, "url": url}

            has_alpha = im.mode in ("RGBA", "LA") or (im.mode == "P" and "transparency" in im.info)
            out_dir = item["out_dir"]
            out_dir.mkdir(parents=True, exist_ok=True)
            if im.format == "PNG" or has_alpha:
                rgba = im.convert("RGBA")
                bg = Image.new("RGBA", rgba.size, (255, 255, 255, 255))
                bg.alpha_composite(rgba)
                final_im = bg.convert("RGB")
                fname = f"img-{idx:02d}.png"
                final_im.save(out_dir / fname, "PNG", optimize=True)
            else:
                final_im = im.convert("RGB")
                fname = f"img-{idx:02d}.jpg"
                final_im.save(out_dir / fname, "JPEG", quality=95, subsampling=0)

            return {
                "ok": True,
                "ordinal": idx,
                "filename": fname,
                "staticFile": f"assets/article-images/{fname}",
                "width": final_im.width,
                "height": final_im.height,
                "imageAspect": round(final_im.width / final_im.height, 4),
                "sourceUrl": url,
                "wasGif": is_gif,
            }
        except Exception as e:  # noqa: BLE001
            last_err = str(e)
            time.sleep(1.2 * (attempt + 1))
    return {"ok": False, "reason": f"download_failed: {last_err}", "ordinal": idx, "url": url}


def make_contact_sheet(images: list[dict], img_dir: Path, out_path: Path, cols: int = 4, max_per_sheet: int = 24) -> list[str]:
    if not images:
        return []
    sheets = []
    try:
        font = ImageFont.truetype("arial.ttf", 22)
    except Exception:
        font = ImageFont.load_default(size=22)
    cell_w, thumb_h, label_h, pad = 420, 270, 54, 16

    for page, start in enumerate(range(0, len(images), max_per_sheet), 1):
        chunk = images[start : start + max_per_sheet]
        rows = (len(chunk) + cols - 1) // cols
        canvas = Image.new("RGB", (cols * (cell_w + pad) + pad, rows * (thumb_h + label_h + pad) + pad), (32, 34, 40))
        draw = ImageDraw.Draw(canvas)
        for i, im_meta in enumerate(chunk):
            r, c = divmod(i, cols)
            x = pad + c * (cell_w + pad)
            y = pad + r * (thumb_h + label_h + pad)
            with Image.open(img_dir / im_meta["filename"]) as im:
                thumb = im.convert("RGB")
                thumb.thumbnail((cell_w - 12, thumb_h - 12))
                canvas.paste(thumb, (x + (cell_w - thumb.width) // 2, y + (thumb_h - thumb.height) // 2))
            draw.rectangle([x, y + thumb_h, x + cell_w, y + thumb_h + label_h], fill=(18, 20, 26))
            draw.text((x + 10, y + thumb_h + 12), f"{im_meta['filename']}  {im_meta['width']}x{im_meta['height']}", fill=(240, 240, 240), font=font)
        dest = out_path if page == 1 else out_path.with_name(f"contact_sheet_{page}.jpg")
        canvas.save(dest, "JPEG", quality=88)
        sheets.append(dest.name)
    return sheets


def main() -> None:
    ap = argparse.ArgumentParser(description="抓取公众号文章（正文+原文图按序保留）")
    ap.add_argument("--url", required=True, help="mp.weixin.qq.com 文章链接")
    ap.add_argument("--project-dir", default=".", help="Remotion 项目目录（默认当前目录）")
    ap.add_argument("--keep-gif", action="store_true", help="GIF 也取首帧保留（默认跳过 GIF 贴纸）")
    args = ap.parse_args()

    project = Path(args.project_dir).expanduser().resolve()
    source_dir = project / "work/source"
    img_dir = project / "public/assets/article-images"
    raw_dir = project / "work/source/raw_imgs"
    for d in (source_dir, img_dir, raw_dir):
        d.mkdir(parents=True, exist_ok=True)

    print(f"[1/4] 抓取 HTML：{args.url}")
    html = fetch_html(args.url)
    meta, blocks, urls_ordered = parse_article(html)
    meta["url"] = args.url

    print(f"[2/4] 下载并处理图片：发现 {len(urls_ordered)} 个唯一图片 URL")
    tasks = [{"ordinal": i, "url": u, "out_dir": img_dir} for i, u in enumerate(urls_ordered, 1)]
    results = []
    with concurrent.futures.ThreadPoolExecutor(max_workers=8) as ex:
        futures = [ex.submit(download_and_process, t, raw_dir, args.keep_gif) for t in tasks]
        for fut in concurrent.futures.as_completed(futures):
            results.append(fut.result())
    results.sort(key=lambda r: r["ordinal"])

    images = [r for r in results if r["ok"]]
    skipped = [r for r in results if not r["ok"]]
    url_to_meta = {im["sourceUrl"]: im for im in images}

    print("[3/4] 写 article.json / article.md / images.json")
    md_lines = [
        f"# {meta['title']}", "",
        f"- 公众号：{meta.get('account') or meta.get('author') or '未知'}",
        f"- 链接：{args.url}", "",
    ]
    rebuilt_blocks = []
    plain_text_parts = []
    for b in blocks:
        if b["type"] == "text":
            md_lines.append(b["text"] + "\n")
            rebuilt_blocks.append(b)
            plain_text_parts.append(b["text"])
        else:
            im_meta = url_to_meta.get(urls_ordered[b["ordinal"] - 1])
            if im_meta:
                md_lines.append(f"![{im_meta['filename']}]({im_meta['staticFile']})\n")
                rebuilt_blocks.append({"type": "image", "filename": im_meta["filename"], "staticFile": im_meta["staticFile"]})
            else:
                rebuilt_blocks.append({"type": "skipped_image"})

    for im in images:
        pos = next((i for i, rb in enumerate(rebuilt_blocks) if rb.get("filename") == im["filename"]), 0)
        before = next((rebuilt_blocks[j]["text"] for j in range(pos - 1, max(-1, pos - 8), -1) if rebuilt_blocks[j]["type"] == "text"), "")
        after = next((rebuilt_blocks[j]["text"] for j in range(pos + 1, min(len(rebuilt_blocks), pos + 8)) if rebuilt_blocks[j]["type"] == "text"), "")
        im["contextBefore"] = before[:120]
        im["contextAfter"] = after[:120]

    article = {**meta, "text": "\n".join(plain_text_parts), "blocks": rebuilt_blocks, "images": images, "skipped": skipped}
    (source_dir / "article.json").write_text(json.dumps(article, ensure_ascii=False, indent=2), encoding="utf-8")
    (source_dir / "article.md").write_text("\n".join(md_lines), encoding="utf-8")
    (source_dir / "images.json").write_text(json.dumps(images, ensure_ascii=False, indent=2), encoding="utf-8")

    print("[4/4] 生成 contact_sheet.jpg")
    sheets = make_contact_sheet(images, img_dir, source_dir / "contact_sheet.jpg")
    print(f"完成：保留 {len(images)} 张图，跳过 {len(skipped)} 张。拼图：{', '.join(sheets)}")
    print("下一步：用 ViewImage 查看 work/source/contact_sheet.jpg，核对并剔除二维码/关注横幅后再拆稿。")


if __name__ == "__main__":
    main()
