# 视觉规范与自检清单

## 三套主题

| 主题 | 画布 | 主文字 | 强调色 | 卡片 |
|---|---|---|---|---|
| `studio`（默认） | `#f7f8f3` | `#151922` | `#2f6fff` | 白底半透明 |
| `dark` | `#0c1222` | `#f1f5f9` | `#5ea1ff` | 深蓝半透明 |
| `guofeng` | `#f3ede1` | `#2a251e` | `#b03a2e` | 宣纸米白 |

字体：Noto Sans SC（400 / 700）用于正文与标题；Space Grotesk（400 / 700）用于数字、编号与英文标签。字体通过 `FontFace` + `delayRender` 在渲染前加载完成，避免前几帧回退字体。

## 双画幅安全区

| 项 | 16:9（1920×1080） | 9:16（1080×1920） |
|---|---|---|
| 顶栏 | 68px | 92px |
| 内容区上边界 | 94px | 116px |
| 内容区下边界 | 912px（距底 168px） | 1728px（距底 192px） |
| 内容区左右 | 96px | 52px |
| 字幕区 | 底部 36px，字号 42px | 底部 48px，字号 40px |

字幕无底色，使用主题适配的柔和 text-shadow 保证对比度。

## 动效

- 场景切换：不重叠 Sequence，场景内 0.22s 整体淡入；背景常驻，无文字重影。
- 元素进场：标题 0.12s、胶囊 0.05s、要点按 `itemAppearAts` 逐条 0.45s 淡入 + 22px 上移。
- 背景：微弱网格 + 缓慢漂移光晕；不出戏。
- 长图扫读：按场景时长线性平滑从顶部滚到底部，首尾各留 0.9s 停留。

## 音频

- 人声：`public/assets/audio/voice.wav`，48kHz 单声道，段间 0.28s 静音（章节处可自定义 `pauseAfter`），采样级拼接无累计漂移。
- BGM：`public/assets/audio/bgm.wav`，64s 无缝循环柔和垫乐，首尾淡入 1.4s / 淡出 2.4s，默认增益 `0.04`。

## 交付前自检

1. `npm run typecheck` 通过。
2. 用 `ViewImage` 检查至少 2 张关键帧静态图（封面 + 一张 `article-image` 场景）：顶栏/正文/字幕互不重叠，图片完整不裁切，中文文字无回退字体。
3. `npm run render:preview` 后抽 4 个时间点帧拼图检查：封面、图片场景、最长字幕、尾页；字幕文本与当前画面一致，关键词不高亮提前。
4. `ffprobe` 确认画幅、fps、时长与 `work/timeline-summary.json` 一致。
5. `ffmpeg -i <成片> -af volumedetect -vn -f null -`：mean_volume 约 -23 ~ -19 dB，max_volume 在 -6 ~ -2 dB 之间且不削波；BGM 仅极轻衬底，句间不跳动。
