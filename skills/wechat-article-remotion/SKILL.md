---
name: wechat-article-remotion
description: 把任意微信公众号文章（mp.weixin.qq.com）转成 Remotion 视频，自包含双画幅（16:9 / 9:16）与三套主题（studio / dark / guofeng）。直抓原文 HTML 保留图文顺序与原文图，edge-tts 词级时间戳自动对齐字幕与要点进场，长图平滑扫读，极轻 BGM 衬底。当用户要把公众号文章转成视频、公众号链接视频化、或搭建文章转视频 Remotion 工程时使用。
---

# WeChat Article Remotion

把公众号文章拆成结构化旁白和画面，渲染成可发布的横屏或竖屏视频。全程无需任何外部 API Key。

## 输出规格

| 项 | 默认 | 可选 |
|---|---|---|
| 画幅 | 1920×1080 @ 30fps（`ArticleVideo16x9`） | 1080×1920（`ArticleVideo9x16`） |
| 主题 | `studio` 暖白 `#f7f8f3` | `dark` 深色、`guofeng` 国风纸色 |
| 配音 | edge-tts `zh-CN-YunjianNeural`，语速 `+18%` | `zh-CN-XiaoyiNeural` 等 edge-tts 音色 |
| BGM | 内置无缝循环柔和垫乐，音量 `0.04` 极轻衬底 | `--bgm-gain` 调整；留空关闭 |
| 原文图 | `object-fit: contain` 永不裁切 | 超高长图自动纵向平滑扫读 |
| 字体/SFX | 随 skill 内置（Noto Sans SC / Space Grotesk） | 无需跨 skill 复制 |

## 环境依赖

- Python 3.10+：`python -m pip install requests beautifulsoup4 Pillow edge-tts numpy`
- `ffmpeg`（含 `ffprobe`）在 PATH 中
- Node.js 18+ 与 npm

## 端到端流程

```text
[1] 脚手架
    python <skill>/scripts/scaffold_wechat_article_project.py \
      --project-dir ./my-video --title "文章标题" --article-url "<url>" --install

[2] 抓文抓图
    python <skill>/scripts/fetch_article.py --url "<url>" --project-dir ./my-video
    · 直抓 mp.weixin.qq.com HTML，保留正文段落与图片的原始交错顺序
    · 自动跳过微信表情、装饰 GIF、过小的图标
    · 输出 work/source/article.md、article.json、images.json、contact_sheet.jpg
    · 用 ViewImage 查看 contact_sheet.jpg，剔除二维码 / 关注横幅 / 无关配图（在下一步不引用即可）

[3] 拆稿写 narration.json（在工作目录）
    · 按 references/beat-checklist.md 写 6-12 段，每段 = 一句到两句口播 + 一个画面
    · 先给用户确认拆稿方案（章节、选图、旁白风格），再进入配音
    · 字段示例见 references/scene-types.md

[4] 生成配音与底乐
    python <skill>/scripts/generate_tts.py --project-dir ./my-video \
      --script ./my-video/narration.json --voice zh-CN-YunjianNeural --rate "+18%"
    python <skill>/scripts/make_bgm.py --project-dir ./my-video

[5] 编译时间轴 + 关键帧检查
    python <skill>/scripts/build_timeline.py --project-dir ./my-video \
      --script ./my-video/narration.json --title "文章标题" --theme studio
    · 词级时间戳自动计算字幕起止、关键词高亮、要点进场时刻、章节进度与总帧数
    · 输出 src/demoData.ts（唯一画面真相）
    cd ./my-video && npm run typecheck && npm run still
    · 把关键帧静态图给用户确认后再渲染

[6] 渲染与自检
    npm run render:preview
    ffprobe -v error -show_entries format=duration:stream=width,height -of default=noprint_wrappers=1 renders/preview.mp4
    ffmpeg -i renders/preview.mp4 -af volumedetect -vn -f null - 2>&1 | grep -E "mean_volume|max_volume"
    · 抽 4 个时间点帧拼图，用 ViewImage 检查：顶栏/字幕无重叠、图片完整不裁切、字幕与当前画面一致
    · 确认后：npm run render（竖屏用 npx remotion render src/index.ts ArticleVideo9x16 renders/video.mp4 ...）
```

> 任何重做、改参数重出或正式渲染前，先把现图/方案交给用户确认；不擅自重跑。

## 7 种场景

| kind | 用途 | 核心字段 |
|---|---|---|
| `cover` | 开场标题 | `eyebrow, titleLines, subtitle` |
| `list` | 要点 / 步骤 | `eyebrow, heading, items[]` |
| `stat` | 数字 / 金句数据 | `eyebrow, number, unit, title, metrics[]` |
| `compare` | 两方对比 | `eyebrow, heading, choices[]` |
| `quote` | 大段引用 | `quote, source` |
| `article-image` | 公众号原文图完整展示 | `image`（文件名）、`title`、`caption`、`bullets[]`、`layoutMode` |
| `outro` | 收尾 CTA | `eyebrow, title, subtitle, ctaLabel` |

图片场景自动按 `imageAspect` 选择布局：宽图全幅展示、方图左图右要点、超高长图纵向平滑扫读；`object-fit: contain` 始终生效。

## 硬规则

1. 原文图永不裁切（`objectFit: "contain"`）；长图只能扫读，不能 crop。
2. 时间轴由 `build_timeline.py` 从词级时间戳自动生成，禁止手填秒数。
3. 字幕无底色，关键词用 `highlights` 自动标主题强调色；关键词不能先于字幕出现。
4. `src/demoData.ts` 是画面唯一真相，组件内不写死业务文案。
5. BGM 默认 `0.04` 极轻衬底，句间不跳动；最终成片人声 mean_volume 约 -23 ~ -19 dB 且不削波。

## 常用命令

```bash
npm run typecheck       # tsc --noEmit
npm run still           # 16:9 关键帧静态图
npm run render:preview  # 16:9 低清预览
npm run render          # 16:9 正式成片
npx remotion still src/index.ts ArticleVideo9x16 renders/cover-9x16.png --frame=15 --overwrite
npx remotion render src/index.ts ArticleVideo9x16 renders/video-9x16.mp4 --crf=20 --concurrency=4 --overwrite
```

首次渲染若 Remotion 下载 Chrome Headless Shell 较慢，可加 `--browser-executable` 指向本机 Chrome 或 Edge，例如 `--browser-executable="C:/Program Files/Google/Chrome/Application/chrome.exe"`。

## 参考文档

- [references/beat-checklist.md](references/beat-checklist.md) — narration.json 拆稿清单
- [references/scene-types.md](references/scene-types.md) — 7 种场景字段与图片布局规则
- [references/visual-guide.md](references/visual-guide.md) — 三主题配色、双画幅安全区与抽帧自检清单
