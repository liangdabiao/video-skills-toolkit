import {continueRender, delayRender, staticFile} from "remotion";
import type {ThemeName} from "./types";

const fontFiles = [
  {family: "Noto Sans SC", file: "assets/fonts/NotoSansSC-400.ttf", weight: "400"},
  {family: "Noto Sans SC", file: "assets/fonts/NotoSansSC-700.ttf", weight: "700"},
  {family: "Space Grotesk", file: "assets/fonts/SpaceGrotesk-400.ttf", weight: "400"},
  {family: "Space Grotesk", file: "assets/fonts/SpaceGrotesk-700.ttf", weight: "700"},
] as const;

let fontHandle: Promise<void> | null = null;

export const ensureFontsLoaded = (): void => {
  if (fontHandle || typeof document === "undefined") return;
  const handle = delayRender("Loading bundled fonts");
  fontHandle = Promise.all(
    fontFiles.map(async (font) => {
      const face = new FontFace(font.family, `url(${staticFile(font.file)})`, {
        weight: font.weight,
        style: "normal",
        display: "block",
      });
      const loaded = await face.load();
      document.fonts.add(loaded);
    }),
  )
    .then(() => document.fonts.ready.then(() => undefined))
    .then(() => continueRender(handle))
    .catch((err) => {
      console.error("Font loading failed", err);
      continueRender(handle);
    });
};

export const fonts = {
  sans: '"Noto Sans SC", "PingFang SC", "Microsoft YaHei", sans-serif',
  mono: '"Space Grotesk", "Noto Sans SC", monospace',
};

export type Palette = {
  canvas: string;
  ink: string;
  muted: string;
  accent: string;
  accentSoft: string;
  card: string;
  cardBorder: string;
  grid: string;
  barBg: string;
  captionShadow: string;
  choiceB: string;
};

export const palettes: Record<ThemeName, Palette> = {
  studio: {
    canvas: "#f7f8f3",
    ink: "#151922",
    muted: "#6d7380",
    accent: "#2f6fff",
    accentSoft: "rgba(47,111,255,0.10)",
    card: "rgba(255,255,255,0.94)",
    cardBorder: "rgba(28,38,54,0.09)",
    grid: "rgba(44,58,78,0.07)",
    barBg: "#202024",
    captionShadow: "0 2px 10px rgba(255,255,255,0.95), 0 0 3px rgba(255,255,255,0.9)",
    choiceB: "#64748b",
  },
  dark: {
    canvas: "#0c1222",
    ink: "#f1f5f9",
    muted: "#94a3b8",
    accent: "#5ea1ff",
    accentSoft: "rgba(94,161,255,0.16)",
    card: "rgba(23,32,53,0.92)",
    cardBorder: "rgba(148,163,184,0.16)",
    grid: "rgba(94,161,255,0.07)",
    barBg: "#131c31",
    captionShadow: "0 2px 12px rgba(0,0,0,0.85)",
    choiceB: "#94a3b8",
  },
  guofeng: {
    canvas: "#f3ede1",
    ink: "#2a251e",
    muted: "#7a7060",
    accent: "#b03a2e",
    accentSoft: "rgba(176,58,46,0.10)",
    card: "#fbf8f1",
    cardBorder: "rgba(90,70,40,0.14)",
    grid: "rgba(120,95,55,0.05)",
    barBg: "#2a251e",
    captionShadow: "0 2px 8px rgba(243,237,225,0.95)",
    choiceB: "#5f6b5d",
  },
};
