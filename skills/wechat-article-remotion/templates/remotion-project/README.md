# WeChat Article Remotion Project

由 `wechat-article-remotion` 脚手架生成的 Remotion 4.0.552 工程。

## 常用命令

```bash
npm install
npm run typecheck
npm run still            # 16:9 静态帧
npm run render:preview   # 16:9 低清预览
npm run render           # 16:9 正式成片
npx remotion render src/index.ts ArticleVideo9x16 renders/video-9x16.mp4 --crf=20 --concurrency=4 --overwrite
```

## 关键文件

- `src/demoData.ts`：画面唯一真相，由 `scripts/build_timeline.py` 自动生成。
- `src/ArticleVideo.tsx`：音轨、场景序列与前后层。
- `src/sceneTypes.tsx`：7 种场景组件、顶栏与字幕层。
- `src/theme.ts`：三套主题与字体加载。
- `public/assets/audio/voice.wav`：edge-tts 拼接配音。
- `public/assets/audio/bgm.wav`：无缝循环垫乐（音量由 `bgmGain` 控制，默认 0.04）。
- `public/assets/article-images/`：公众号原文图。
