import type {CSSProperties} from "react";
import {Easing, interpolate} from "remotion";
import type {RichPart} from "./types";

export const ease = Easing.bezier(0.16, 1, 0.3, 1);

export const progress = (frame: number, start: number, duration: number): number =>
  interpolate(frame, [start, start + duration], [0, 1], {
    easing: ease,
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

export const frameFromSeconds = (seconds: number, fps: number): number =>
  Math.round(seconds * fps);

export const clamp = (v: number, min: number, max: number): number =>
  Math.min(max, Math.max(min, v));

export const enterStyle = (
  frame: number,
  fps: number,
  appearSec = 0,
  durSec = 0.5,
  dy = 22,
): CSSProperties => {
  const p = progress(frame, frameFromSeconds(appearSec, fps), frameFromSeconds(durSec, fps));
  return {
    opacity: p,
    transform: `translateY(${(1 - p) * dy}px)`,
  };
};

export const toParts = (input: string | RichPart[] | undefined, highlights: string[] = []): RichPart[] => {
  if (!input) return [];
  if (Array.isArray(input)) return input;
  const hl = highlights.filter(Boolean);
  if (!hl.length) return [{text: input}];
  const pattern =
    "(" + hl.map((h) => h.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|") + ")";
  return input
    .split(new RegExp(pattern, "g"))
    .filter(Boolean)
    .map((s) => (hl.includes(s) ? {text: s, tone: "accent" as const} : {text: s}));
};
