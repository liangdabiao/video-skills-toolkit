import {Composition, Folder} from "remotion";
import {demoProject} from "./demoData";
import {ArticleVideo} from "./ArticleVideo";
import type {ArticleVideoProps} from "./types";

const calcDuration = ({props}: {props: ArticleVideoProps}) => ({
  durationInFrames: Math.max(1, Math.round(props.durationSeconds * props.fps)),
  fps: props.fps,
});

export const RemotionRoot = () => (
  <Folder name="WechatArticle">
    <Composition
      id="ArticleVideo16x9"
      component={ArticleVideo}
      width={1920}
      height={1080}
      defaultProps={demoProject}
      calculateMetadata={calcDuration}
    />
    <Composition
      id="ArticleVideo9x16"
      component={ArticleVideo}
      width={1080}
      height={1920}
      defaultProps={demoProject}
      calculateMetadata={calcDuration}
    />
  </Folder>
);
