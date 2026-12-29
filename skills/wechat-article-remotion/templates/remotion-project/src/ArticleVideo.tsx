import type {CSSProperties} from "react";
import {AbsoluteFill, Audio, Sequence, staticFile, useCurrentFrame, useVideoConfig} from "remotion";
import {ensureFontsLoaded, fonts, palettes} from "./theme";
import {clamp, frameFromSeconds} from "./shared";
import {GridBackground} from "./background";
import {CaptionLayer, SceneRenderer, TopBar} from "./sceneTypes";
import type {ArticleVideoProps, ThemeName} from "./types";

export type {ArticleScene, ArticleVideoProps, Caption, Chapter} from "./types";

const BgmTrack = ({src, gain, totalFrames}: {src: string; gain: number; totalFrames: number}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const fadeIn = clamp(frame / (1.4 * fps), 0, 1);
  const fadeOut = clamp((totalFrames - frame) / (2.4 * fps), 0, 1);
  return <Audio src={staticFile(src)} loop volume={gain * fadeIn * fadeOut} />;
};

export const ArticleVideo = ({
  title,
  author,
  fps,
  theme = "studio",
  durationSeconds,
  voiceAudio,
  bgmAudio,
  bgmGain = 0.04,
  chapters = [],
  scenes = [],
  captions = [],
}: ArticleVideoProps) => {
  ensureFontsLoaded();
  const {width, height} = useVideoConfig();
  const isVertical = height > width;
  const totalFrames = Math.max(1, frameFromSeconds(durationSeconds, fps));
  const palette = palettes[theme as ThemeName] ?? palettes.studio;

  const stageStyle: CSSProperties = {
    backgroundColor: palette.canvas,
    color: palette.ink,
    fontFamily: fonts.sans,
    overflow: "hidden",
  };

  return (
    <AbsoluteFill style={stageStyle}>
      <GridBackground themeName={theme as ThemeName} isVertical={isVertical} />
      {voiceAudio ? <Audio src={staticFile(voiceAudio)} volume={1} /> : null}
      {bgmAudio ? <BgmTrack src={bgmAudio} gain={bgmGain} totalFrames={totalFrames} /> : null}
      {scenes.map((scene, index) => {
        const from = frameFromSeconds(scene.start, fps);
        const nextFrom = index + 1 < scenes.length ? frameFromSeconds(scenes[index + 1].start, fps) : totalFrames;
        const durationInFrames = Math.max(1, nextFrom - from);
        return (
          <Sequence key={`${scene.kind}-${index}`} from={from} durationInFrames={durationInFrames} premountFor={fps}>
            <SceneRenderer scene={scene} durationFrames={durationInFrames} themeName={theme as ThemeName} author={author} />
          </Sequence>
        );
      })}
      <TopBar chapters={chapters} durationSeconds={durationSeconds} author={author} themeName={theme as ThemeName} />
      <CaptionLayer captions={captions} themeName={theme as ThemeName} />
    </AbsoluteFill>
  );
};

export const compositionMeta = (title: string) => ({title});
