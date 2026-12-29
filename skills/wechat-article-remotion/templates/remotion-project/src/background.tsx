import type {CSSProperties} from "react";
import {AbsoluteFill, useCurrentFrame} from "remotion";
import {palettes} from "./theme";
import type {ThemeName} from "./types";

export const GridBackground = ({themeName, isVertical}: {themeName: ThemeName; isVertical: boolean}) => {
  const p = palettes[themeName];
  const frame = useCurrentFrame();
  const drift = Math.sin(frame / 180) * 12;

  const wrapper: CSSProperties = {backgroundColor: p.canvas, overflow: "hidden"};
  const grid: CSSProperties = {
    position: "absolute",
    inset: -40,
    backgroundImage: `linear-gradient(${p.grid} 1px, transparent 1px), linear-gradient(90deg, ${p.grid} 1px, transparent 1px)`,
    backgroundSize: isVertical ? "54px 54px" : "72px 72px",
  };

  if (themeName === "guofeng") {
    return (
      <AbsoluteFill style={wrapper}>
        <div
          style={{
            position: "absolute",
            width: isVertical ? 680 : 760,
            height: isVertical ? 680 : 760,
            borderRadius: "50%",
            right: -180 + drift,
            top: -160,
            background: "radial-gradient(circle, rgba(176,58,46,0.07) 0%, rgba(176,58,46,0) 70%)",
          }}
        />
        <div style={{position: "absolute", inset: 28, border: "1px solid rgba(120,95,55,0.14)", borderRadius: 4}} />
        <AbsoluteFill style={grid} />
      </AbsoluteFill>
    );
  }

  const glowColor = themeName === "dark" ? "rgba(59,130,246,0.18)" : "rgba(235,178,82,0.16)";
  return (
    <AbsoluteFill style={wrapper}>
      <AbsoluteFill style={grid} />
      <div
        style={{
          position: "absolute",
          width: isVertical ? 700 : 1100,
          height: isVertical ? 700 : 800,
          borderRadius: "50%",
          left: -260 + drift,
          bottom: -240,
          background: `radial-gradient(circle, ${glowColor} 0%, transparent 68%)`,
        }}
      />
    </AbsoluteFill>
  );
};
