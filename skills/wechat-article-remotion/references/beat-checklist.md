# narration.json 拆稿清单

把一篇公众号文章拆成 6-12 段旁白，每段对应一个画面场景。

## 步骤 0：通读并看图

1. 读 `work/source/article.md`：抓核心主题、作者想让读者带走的 3 个要点、最有信息密度的段落。
2. 用 `ViewImage` 看 `work/source/contact_sheet.jpg`（超过 24 张还有 `contact_sheet_2.jpg`）：按编号认清每张图的内容。
3. 剔除二维码、关注引导、文末横幅、与主题无关的表情包：在 `narration.json` 中不引用它们即可。
4. 对照 `images.json` 的 `contextBefore / contextAfter`，确认拟引用的图确实出现在对应论述附近。

## 步骤 1：写 narration.json

数组，每项一个对象：

```json
[
  {
    "chapter": "一 · 开场",
    "kind": "cover",
    "text": "今年我们公司裁掉了四个美工，AI 出图推不动，说白了不是工具不行，是老板太懒。",
    "eyebrow": "经营实盘笔记",
    "titleLines": ["裁掉四个美工之后", [{"text": "真正卡住的", "tone": "accent"}, {"text": "是人"}]],
    "subtitle": "同样是上 AI，为什么有的团队更快，有的还在排队？",
    "highlights": ["裁掉四个美工", "老板太懒"],
    "pauseAfter": 0.4
  },
  {
    "chapter": "二 · 算账",
    "kind": "stat",
    "text": "按深圳一个普通电商美工一年十万的综合成本，砍掉四个，一年直接省下四十万。",
    "eyebrow": "一笔最实在的账",
    "number": "40",
    "unit": "万 / 年",
    "title": "四个美工的综合成本",
    "highlights": ["四十万"],
    "metrics": [{"value": "4 人", "label": "裁撤岗位"}, {"value": "10 万", "label": "单人年成本"}]
  },
  {
    "chapter": "三 · 对照",
    "kind": "article-image",
    "text": "看这张图，流程切过来之后，运营自己就能出图。",
    "image": "img-05.jpg",
    "eyebrow": "原文图",
    "title": "AI 工作台界面",
    "caption": "运营自助出图流程",
    "bullets": ["模板固定", "一步生成", "无需排期"],
    "highlights": ["运营自己"]
  }
]
```

### 通用字段

| 字段 | 说明 |
|---|---|
| `text` | 必填。该段口播文本；生僻字/多音字直接写成口语同音，避免 TTS 误读 |
| `chapter` | 章节名，相同字符串自动合并为顶部进度中的一个章节 |
| `kind` | 场景类型；缺省时：有 `image` → `article-image`，否则 `list` |
| `kind` 对应字段 | 见 [scene-types.md](scene-types.md) |
| `highlights` | 2-5 个关键词；字幕与画面标题自动按主题色强调，时间由词级时间戳精确对齐 |
| `pauseAfter` | 该段结束后的停顿秒数，默认 0.28；章节切换建议 0.45-0.6 |
| `voice` / `rate` | 仅该段覆盖默认音色/语速 |

## 步骤 2：检查配额与节奏

| 文章长度 | 建议段数 | 建议成片时长 |
|---|---|---|
| 短文（< 1000 字） | 6-8 | 1.5-2.5 分钟 |
| 中等（1000-3000 字） | 8-10 | 2.5-4 分钟 |
| 长文（> 3000 字） | 10-14 | 4-6 分钟 |

- 口播忠于原文观点，不要照念「点击上方蓝字关注」等运营话术。
- 连续两段不要使用相同 `kind`，除非是连续展示多张原文图。
- 画面文字要短：标题 ≤ 16 字，要点每条 ≤ 22 字，图注 ≤ 14 字。
- `narration.json` 写完后先交给用户确认，再执行配音和渲染。
