export type Tone = "accent" | "muted" | "default";

export type RichPart = {
  text: string;
  tone?: Tone;
  weight?: number;
};

export type ThemeName = "studio" | "dark" | "guofeng";

export type SceneKind =
  | "cover"
  | "list"
  | "stat"
  | "compare"
  | "quote"
  | "article-image"
  | "outro";

export type ArticleScene = {
  kind: SceneKind;
  start: number;
  eyebrow?: string;
  highlights?: string[];
  titleAppearAt?: number;
  captionAppearAt?: number;
  itemAppearAts?: number[];

  // cover
  titleLines?: (string | RichPart[])[];
  subtitle?: string;

  // list / article-image bullets
  heading?: string;
  items?: (string | {title: string; desc?: string})[];

  // stat
  number?: string;
  unit?: string;
  title?: string;
  metrics?: (string | {value: string; label: string})[];

  // compare
  choices?: {
    label?: string;
    title: string;
    points?: string[];
    tone?: "accent" | "muted";
  }[];

  // quote
  quote?: string;
  source?: string;

  // article-image
  imageSrc?: string;
  imageAspect?: number;
  caption?: string;
  bullets?: string[];
  layoutMode?: "auto" | "full" | "split" | "scroll";
  imagePanFocus?: string;

  // outro
  ctaLabel?: string;
};

export type Caption = {
  start: number;
  end: number;
  parts: RichPart[];
};

export type Chapter = {
  label: string;
  start: number;
};

export type ArticleVideoProps = {
  title: string;
  author?: string;
  fps: number;
  theme?: ThemeName;
  durationSeconds: number;
  voiceAudio?: string;
  bgmAudio?: string;
  bgmGain?: number;
  chapters: Chapter[];
  scenes: ArticleScene[];
  captions: Caption[];
};
