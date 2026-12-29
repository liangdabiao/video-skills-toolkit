import type {ArticleVideoProps} from "./types";

// 脚手架默认示例；真实制作时由 scripts/build_timeline.py 自动覆盖本文件
export const demoProject: ArticleVideoProps = {
  title: "公众号文章视频",
  author: "示例公众号",
  fps: 30,
  theme: "studio",
  durationSeconds: 18,
  voiceAudio: "",
  bgmAudio: "",
  bgmGain: 0.04,
  chapters: [
    {label: "开篇", start: 0},
    {label: "要点", start: 5},
    {label: "收束", start: 13},
  ],
  scenes: [
    {
      kind: "cover",
      start: 0,
      eyebrow: "公众号文章",
      highlights: ["完整保留"],
      titleLines: ["把公众号文章", [{text: "完整保留", tone: "accent"}, {text: "转成视频"}]],
      subtitle: "支持 16:9 与 9:16 双画幅、三套主题、长图平滑扫读",
    },
    {
      kind: "list",
      start: 5,
      eyebrow: "核心能力",
      heading: "三步出片",
      highlights: ["原文图", "词级时间戳", "确认"],
      items: [
        "直抓原文：图文顺序与原文图完整保留，不裁切",
        "精确配音：edge-tts 词级时间戳自动生成字幕时间轴",
        "先审后渲：核对拼图与样张后，再出正式成片",
      ],
    },
    {
      kind: "outro",
      start: 13,
      eyebrow: "完成",
      title: "给好内容一个新载体",
      subtitle: "编辑 narration.json 并运行 pipeline 即可替换成任意公众号文章",
    },
  ],
  captions: [
    {start: 0.2, end: 4.8, parts: [{text: "把公众号文章转成视频，"}, {text: "完整保留", tone: "accent"}, {text: "每一张原文图。"}]},
    {start: 5.2, end: 12.8, parts: [{text: "直抓原文、"}, {text: "词级时间戳", tone: "accent"}, {text: "对齐字幕，先"}, {text: "确认", tone: "accent"}, {text: "再渲染。"}]},
    {start: 13.2, end: 17.5, parts: [{text: "给好内容一个新载体。"}]},
  ],
};
