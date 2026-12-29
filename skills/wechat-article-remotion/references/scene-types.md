# 场景类型与数据模型

共 7 种场景。`build_timeline.py` 自动为每个场景补上 `start`、`titleAppearAt`、`itemAppearAts`、`imageSrc`、`imageAspect`，无需手填时间。

## 1. `cover` — 开场

| 字段 | 说明 |
|---|---|
| `eyebrow` | 顶部胶囊标签，可选 |
| `titleLines` | 字符串数组或 `RichPart[]` 数组，逐行进场；可在数组内用 `{text, tone:"accent"}` 标强调色 |
| `subtitle` | 副标题，可选 |

## 2. `list` — 要点 / 步骤

| 字段 | 说明 |
|---|---|
| `eyebrow` | 胶囊标签 |
| `heading` | 本屏主标题 |
| `items` | 字符串数组或 `{title, desc?}` 数组，建议 3-5 条 |

要点卡片按 `itemAppearAts` 逐条进场；若关键词在旁白中被念到，进场时间自动对齐到念出时刻，否则均匀分布。

## 3. `stat` — 数据 / 金句数字

| 字段 | 说明 |
|---|---|
| `number` | 主数字，Space Grotesk 粗体大字 |
| `unit` | 单位，如 `万 / 年` |
| `title` | 数字下方的说明 |
| `metrics` | 2-3 个补充指标：`{value, label}` 或字符串 |

## 4. `compare` — 两方对比

| 字段 | 说明 |
|---|---|
| `heading` | 对比主题 |
| `choices` | `{label?, title, points?, tone?}` 数组，通常 2 项；最后一项自动高亮强调色 |

## 5. `quote` — 引用金句

| 字段 | 说明 |
|---|---|
| `quote` | 金句原文，建议 ≤ 45 字 |
| `source` | 出处 |

## 6. `article-image` — 原文图完整展示

| 字段 | 说明 |
|---|---|
| `image` | `contact_sheet` 中的文件名，如 `img-05.jpg`；脚本自动解析为 `assets/article-images/img-05.jpg` 并写入 `imageAspect` |
| `eyebrow` / `title` | 图片上方的标签与标题 |
| `caption` | ≤ 14 字解读 |
| `bullets` | 1-4 条要点，配合图片说明 |
| `layoutMode` | `auto`（默认）/ `full` / `split` / `scroll` |

`auto` 布局决策：

| 画幅 | `imageAspect` | 布局 |
|---|---|---|
| 16:9 | ≥ 1.25 宽图 | 标题在上 + 大图 full（`contain`） |
| 16:9 | 0.78 – 1.25 方图 | 左图右要点 split |
| 16:9 | < 0.78 长图 | 左图右要点 + 图片纵向平滑扫读 |
| 9:16 | ≥ 0.55 普通图/宽图 | 标题在上 + 大图 + 下方要点板 |
| 9:16 | < 0.55 超长图 | 标题在上 + 图容器内纵向平滑扫读 |

**铁律**：所有 `<Img>` 使用 `objectFit: "contain"`；长图扫读时按容器宽度完整渲染整张图，仅做纵向平移，任何时刻都不裁切左右内容。

## 7. `outro` — 收尾

| 字段 | 说明 |
|---|---|
| `eyebrow` / `title` / `subtitle` | 收束文案 |
| `ctaLabel` | 可选胶囊按钮，如「关注公众号」 |
