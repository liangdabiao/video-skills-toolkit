# WeChat Article Remotion · 公众号文章转视频

把 `mp.weixin.qq.com` 文章转成可发布的横屏或竖屏 Remotion 视频。直抓原文 HTML，按正文顺序保留段落与原文图；原文图始终完整展示，不裁切、不替换。

## 能力

- 双画幅：16:9（1920×1080）与 9:16（1080×1920）两个 Composition。
- 三套主题：`studio` 暖白（默认）、`dark` 深色科技、`guofeng` 国风纸色。
- 自包含：字体、音效、无缝循环 BGM 均随 skill 提供，不依赖其他 skill 或外部 API Key。
- 精确时间轴：edge-tts 输出词级时间戳，程序化生成字幕起止、关键词高亮与要点进场时间。
- 长图适配：超高长图自动纵向平滑扫读，完整呈现且文字清晰可读。
- 极轻 BGM：默认增益 0.04，首尾淡入淡出，不抢人声。

## 安装

把本目录放到 `~/.workbuddy/skills/wechat-article-remotion/` 或项目 `.workbuddy/skills/` 下，并安装运行环境：

```bash
python -m pip install requests beautifulsoup4 Pillow edge-tts numpy
# 另需 ffmpeg 在 PATH 中、Node.js 18+ 与 npm
```

## 快速开始

```bash
python skills/wechat-article-remotion/scripts/scaffold_wechat_article_project.py \
  --project-dir ./my-video --title "文章标题" --article-url "https://mp.weixin.qq.com/s/xxxxx" --install

python skills/wechat-article-remotion/scripts/fetch_article.py \
  --url "https://mp.weixin.qq.com/s/xxxxx" --project-dir ./my-video
```

随后查看 `work/source/contact_sheet.jpg`，按 `SKILL.md` 写 `narration.json`，依次运行 `generate_tts.py`、`make_bgm.py`、`build_timeline.py`，最后 `npm run typecheck` → `npm run still` → `npm run render:preview` → `npm run render`。

## 目录

```text
SKILL.md                      主流程与硬规则
assets/fonts/                 内置中英文字体
assets/sfx/                   内置音效
scripts/fetch_article.py      抓 HTML、图文顺序、图片下载与 contact sheet
scripts/generate_tts.py       edge-tts 配音、词级时间戳与精确 PCM 拼接
scripts/make_bgm.py           生成无缝循环柔和垫乐
scripts/build_timeline.py     编译 narration + 时间戳为 src/demoData.ts
scripts/scaffold_wechat_article_project.py  自包含脚手架
templates/remotion-project/   Remotion 4.0.552 工程模板
references/                   拆稿清单、场景数据模型、视觉与自检规范
```

## 成本

edge-tts、BGM 合成与 Remotion 本地渲染均无 API 费用；仅消耗本地 CPU 与网络下载文章图片的时间。
