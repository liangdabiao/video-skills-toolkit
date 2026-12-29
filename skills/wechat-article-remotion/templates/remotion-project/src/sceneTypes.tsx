import type {CSSProperties} from "react";
import {Easing, Img, interpolate, staticFile, useCurrentFrame, useVideoConfig} from "remotion";
import {fonts, palettes, type Palette} from "./theme";
import {enterStyle, frameFromSeconds, progress, toParts} from "./shared";
import type {ArticleScene, Caption, Chapter, RichPart, ThemeName} from "./types";

export type {ArticleScene, ArticleVideoProps, Caption} from "./types";

const RichText = ({parts, color, accent}: {parts: RichPart[]; color: string; accent: string}) => (
  <>
    {parts.map((pt, i) => (
      <span
        key={i}
        style={{
          color: pt.tone === "accent" ? accent : color,
          fontWeight: pt.tone === "accent" ? 700 : pt.weight,
        }}
      >
        {pt.text}
      </span>
    ))}
  </>
);

const Eyebrow = ({
  text,
  palette,
  appearAt,
  frame,
  fps,
  centered = false,
}: {
  text?: string;
  palette: Palette;
  appearAt: number;
  frame: number;
  fps: number;
  centered?: boolean;
}) => {
  if (!text) return null;
  return (
    <div
      style={{
        ...enterStyle(frame, fps, appearAt, 0.4, 12),
        display: "inline-flex",
        alignSelf: centered ? "center" : "flex-start",
        padding: "7px 18px",
        borderRadius: 999,
        backgroundColor: palette.accentSoft,
        color: palette.accent,
        fontSize: 23,
        fontWeight: 700,
        letterSpacing: 0.8,
        marginBottom: 18,
      }}
    >
      {text}
    </div>
  );
};

// 长图纵向扫读：宽度铺满容器（完整等比渲染，不裁切任何左右内容），随时间平滑下移
const ScrollImage = ({
  src,
  boxW,
  boxH,
  aspect,
  durationFrames,
}: {
  src: string;
  boxW: number;
  boxH: number;
  aspect: number;
  durationFrames: number;
}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const renderedH = boxW / Math.max(0.1, aspect);
  const maxShift = Math.max(0, renderedH - boxH);
  const fromF = Math.min(Math.round(0.9 * fps), durationFrames * 0.2);
  const toF = Math.max(fromF + 1, durationFrames - Math.round(0.9 * fps));
  const shift = interpolate(frame, [fromF, toF], [0, -maxShift], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.inOut(Easing.sin),
  });
  return (
    <div style={{position: "absolute", inset: 14, overflow: "hidden"}}>
      <Img
        src={staticFile(src)}
        style={{width: "100%", height: "auto", display: "block", objectFit: "contain", transform: `translateY(${shift}px)`}}
      />
    </div>
  );
};

const ImageBox = ({
  scene,
  palette,
  mode,
  boxW,
  boxH,
  durationFrames,
  isVertical,
}: {
  scene: ArticleScene;
  palette: Palette;
  mode: "full" | "split" | "scroll";
  boxW: number;
  boxH: number;
  durationFrames: number;
  isVertical: boolean;
}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const aspect = scene.imageAspect ?? 16 / 9;
  const appear = enterStyle(frame, fps, scene.titleAppearAt ?? 0.12, 0.55, 16);
  const innerW = Math.max(100, boxW - 28);
  const innerH = Math.max(100, boxH - 28);
  const useScroll = mode === "scroll" && innerW / aspect > innerH + 40;

  return (
    <div
      style={{
        ...appear,
        position: "relative",
        width: "100%",
        height: "100%",
        minHeight: 0,
        borderRadius: 18,
        backgroundColor: palette.card,
        border: `1px solid ${palette.cardBorder}`,
        boxShadow: "0 18px 48px rgba(15,23,42,0.10)",
        overflow: "hidden",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      {useScroll ? (
        <ScrollImage src={scene.imageSrc || ""} boxW={innerW} boxH={innerH} aspect={aspect} durationFrames={durationFrames} />
      ) : (
        <Img
          src={staticFile(scene.imageSrc || "")}
          style={{
            maxWidth: "100%",
            maxHeight: "100%",
            width: "auto",
            height: "auto",
            objectFit: "contain", // 铁律：永不裁切
            display: "block",
          }}
        />
      )}
    </div>
  );
};

const BulletList = ({
  bullets,
  appearAts,
  palette,
  frame,
  fps,
  fontSize,
  compact = false,
}: {
  bullets: string[];
  appearAts?: number[];
  palette: Palette;
  frame: number;
  fps: number;
  fontSize: number;
  compact?: boolean;
}) => (
  <div style={{display: "flex", flexDirection: "column", gap: compact ? 12 : 18, width: "100%"}}>
    {bullets.map((b, i) => {
      const at = appearAts?.[i] ?? 0.4 + i * 0.5;
      return (
        <div
          key={i}
          style={{
            ...enterStyle(frame, fps, at, 0.42, 14),
            display: "flex",
            alignItems: "flex-start",
            gap: 16,
            padding: compact ? "12px 18px" : "18px 22px",
            borderRadius: 14,
            backgroundColor: palette.card,
            border: `1px solid ${palette.cardBorder}`,
          }}
        >
          <div
            style={{
              width: 10,
              height: 10,
              borderRadius: "50%",
              backgroundColor: palette.accent,
              marginTop: Math.round(fontSize * 0.45),
              flex: "none",
            }}
          />
          <div style={{fontSize, lineHeight: 1.42, color: palette.ink, fontWeight: 500}}>{b}</div>
        </div>
      );
    })}
  </div>
);

export const SceneRenderer = ({
  scene,
  durationFrames,
  themeName,
  author,
}: {
  scene: ArticleScene;
  durationFrames: number;
  themeName: ThemeName;
  author?: string;
}) => {
  const frame = useCurrentFrame();
  const {fps, width, height} = useVideoConfig();
  const palette = palettes[themeName];
  const isVertical = height > width;
  const hl = scene.highlights || [];

  const topSafe = isVertical ? 116 : 94;
  const bottomSafe = isVertical ? 192 : 168;
  const side = isVertical ? 52 : 96;
  const contentW = width - side * 2;
  const contentH = height - topSafe - bottomSafe;

  const sceneFade = Math.min(1, frame / Math.max(1, frameFromSeconds(0.22, fps)));
  const base: CSSProperties = {
    position: "absolute",
    left: side,
    right: side,
    top: topSafe,
    bottom: bottomSafe,
    display: "flex",
    flexDirection: "column",
    minHeight: 0,
    opacity: sceneFade,
    color: palette.ink,
    fontFamily: fonts.sans,
  };

  // ---------------- cover ----------------
  if (scene.kind === "cover") {
    const titleSize = isVertical ? 72 : 94;
    return (
      <div style={{...base, justifyContent: "center"}}>
        <Eyebrow text={scene.eyebrow || "公众号文章"} palette={palette} appearAt={0.05} frame={frame} fps={fps} />
        <div style={{display: "flex", flexDirection: "column", gap: 10}}>
          {(scene.titleLines || [scene.titleLines as unknown as string]).map((line, i) => (
            <div
              key={i}
              style={{
                ...enterStyle(frame, fps, (scene.titleAppearAt ?? 0.1) + i * 0.16, 0.6, 24),
                fontSize: titleSize,
                fontWeight: 700,
                lineHeight: 1.22,
                letterSpacing: -1,
              }}
            >
              <RichText parts={toParts(line as string | RichPart[], hl)} color={palette.ink} accent={palette.accent} />
            </div>
          ))}
        </div>
        <div
          style={{
            ...enterStyle(frame, fps, 0.45, 0.5, 16),
            width: 88,
            height: 5,
            borderRadius: 3,
            backgroundColor: palette.accent,
            marginTop: 34,
            marginBottom: 26,
          }}
        />
        {scene.subtitle ? (
          <div style={{...enterStyle(frame, fps, 0.55, 0.5, 14), fontSize: isVertical ? 34 : 36, color: palette.muted, lineHeight: 1.5, maxWidth: "85%"}}>
            {scene.subtitle}
          </div>
        ) : null}
        {author ? (
          <div style={{...enterStyle(frame, fps, 0.8, 0.4, 10), marginTop: 28, fontSize: 24, color: palette.muted, fontFamily: fonts.mono}}>
            {author}
          </div>
        ) : null}
      </div>
    );
  }

  // ---------------- list ----------------
  if (scene.kind === "list") {
    const items = scene.items || [];
    const fs = isVertical ? 38 : 34;
    const twoCols = !isVertical && items.length >= 4;
    return (
      <div style={base}>
        <Eyebrow text={scene.eyebrow} palette={palette} appearAt={0.05} frame={frame} fps={fps} />
        {scene.heading ? (
          <div style={{...enterStyle(frame, fps, scene.titleAppearAt ?? 0.1, 0.5, 18), fontSize: isVertical ? 52 : 56, fontWeight: 700, lineHeight: 1.3, marginBottom: 26}}>
            <RichText parts={toParts(scene.heading, hl)} color={palette.ink} accent={palette.accent} />
          </div>
        ) : null}
        <div
          style={{
            flex: 1,
            minHeight: 0,
            display: twoCols ? "grid" : "flex",
            gridTemplateColumns: twoCols ? "1fr 1fr" : undefined,
            flexDirection: twoCols ? undefined : "column",
            gap: isVertical ? 18 : 20,
          }}
        >
          {items.map((raw, i) => {
            const it = typeof raw === "string" ? {title: raw, desc: ""} : raw;
            const at = scene.itemAppearAts?.[i] ?? 0.35 + i * 0.5;
            const lit = progress(frame, frameFromSeconds(at, fps), frameFromSeconds(0.45, fps));
            return (
              <div
                key={i}
                style={{
                  opacity: 0.26 + 0.74 * lit,
                  transform: `translateY(${(1 - lit) * 12}px)`,
                  display: "flex",
                  alignItems: "center",
                  gap: 24,
                  flex: twoCols ? undefined : "1 1 0",
                  minHeight: 0,
                  padding: isVertical ? "20px 26px" : "22px 30px",
                  borderRadius: 18,
                  backgroundColor: palette.card,
                  border: `1px solid ${palette.cardBorder}`,
                  boxShadow: "0 10px 28px rgba(15,23,42,0.05)",
                }}
              >
                <div
                  style={{
                    width: isVertical ? 58 : 64,
                    height: isVertical ? 58 : 64,
                    borderRadius: 14,
                    backgroundColor: palette.accentSoft,
                    color: palette.accent,
                    fontFamily: fonts.mono,
                    fontSize: isVertical ? 30 : 32,
                    fontWeight: 700,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    flex: "none",
                  }}
                >
                  {String(i + 1).padStart(2, "0")}
                </div>
                <div style={{display: "flex", flexDirection: "column", gap: 6, minWidth: 0}}>
                  <div style={{fontSize: fs, fontWeight: 700, lineHeight: 1.3}}>
                    <RichText parts={toParts(it.title, hl)} color={palette.ink} accent={palette.accent} />
                  </div>
                  {it.desc ? <div style={{fontSize: fs - 8, color: palette.muted, lineHeight: 1.35}}>{it.desc}</div> : null}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  // ---------------- stat ----------------
  if (scene.kind === "stat") {
    const metrics = scene.metrics || [];
    return (
      <div style={{...base, justifyContent: "center", alignItems: "center"}}>
        <div style={{width: "100%", alignItems: "center", display: "flex", flexDirection: "column"}}>
          <div style={{alignSelf: "center"}}>
            <Eyebrow text={scene.eyebrow} palette={palette} appearAt={0.05} frame={frame} fps={fps} centered />
          </div>
          <div
            style={{
              ...enterStyle(frame, fps, scene.titleAppearAt ?? 0.15, 0.65, 26),
              display: "flex",
              alignItems: "baseline",
              gap: 14,
            }}
          >
            <span style={{fontFamily: fonts.mono, fontSize: isVertical ? 210 : 270, fontWeight: 700, color: palette.accent, lineHeight: 1}}>
              {scene.number}
            </span>
            {scene.unit ? <span style={{fontSize: isVertical ? 52 : 60, fontWeight: 700, color: palette.ink}}>{scene.unit}</span> : null}
          </div>
          {scene.title ? (
            <div style={{...enterStyle(frame, fps, 0.5, 0.5, 16), fontSize: isVertical ? 46 : 52, fontWeight: 700, marginTop: 20, textAlign: "center"}}>
              <RichText parts={toParts(scene.title, hl)} color={palette.ink} accent={palette.accent} />
            </div>
          ) : null}
        </div>
        {metrics.length ? (
          <div style={{display: "flex", gap: 20, width: "100%", marginTop: 54}}>
            {metrics.map((m, i) => {
              const obj = typeof m === "string" ? {value: m, label: ""} : m;
              return (
                <div
                  key={i}
                  style={{
                    ...enterStyle(frame, fps, scene.itemAppearAts?.[i] ?? 0.7 + i * 0.4, 0.45, 16),
                    flex: 1,
                    padding: "24px 28px",
                    borderRadius: 16,
                    backgroundColor: palette.card,
                    border: `1px solid ${palette.cardBorder}`,
                  }}
                >
                  <div style={{fontFamily: fonts.mono, fontSize: isVertical ? 40 : 44, fontWeight: 700, color: palette.ink}}>{obj.value}</div>
                  {obj.label ? <div style={{fontSize: 24, color: palette.muted, marginTop: 6}}>{obj.label}</div> : null}
                </div>
              );
            })}
          </div>
        ) : null}
      </div>
    );
  }

  // ---------------- compare ----------------
  if (scene.kind === "compare") {
    const choices = scene.choices || [];
    return (
      <div style={base}>
        <Eyebrow text={scene.eyebrow} palette={palette} appearAt={0.05} frame={frame} fps={fps} />
        {scene.heading ? (
          <div style={{...enterStyle(frame, fps, scene.titleAppearAt ?? 0.1, 0.5, 18), fontSize: isVertical ? 48 : 54, fontWeight: 700, marginBottom: 24}}>
            <RichText parts={toParts(scene.heading, hl)} color={palette.ink} accent={palette.accent} />
          </div>
        ) : null}
        <div style={{display: "flex", flexDirection: "column", gap: isVertical ? 18 : 0, flex: 1, minHeight: 0}}>
          {choices.map((c, i) => {
            const isAccent = c.tone !== "muted" && i === choices.length - 1;
            const borderColor = isAccent ? palette.accent : palette.cardBorder;
            return (
              <div
                key={i}
                style={{
                  ...enterStyle(frame, fps, scene.itemAppearAts?.[i] ?? 0.35 + i * 0.55, 0.5, 20),
                  flex: 1,
                  minHeight: 0,
                  display: "flex",
                  flexDirection: "column",
                  padding: isVertical ? "22px 26px" : "26px 34px",
                  borderRadius: 18,
                  backgroundColor: palette.card,
                  border: `2px solid ${borderColor}`,
                  boxShadow: "0 10px 30px rgba(15,23,42,0.06)",
                }}
              >
                {c.label ? (
                  <div style={{fontSize: 22, fontWeight: 700, color: isAccent ? palette.accent : palette.muted, letterSpacing: 1, marginBottom: 10}}>
                    {c.label}
                  </div>
                ) : null}
                <div style={{fontSize: isVertical ? 40 : 44, fontWeight: 700, marginBottom: 12}}>
                  <RichText parts={toParts(c.title, hl)} color={palette.ink} accent={palette.accent} />
                </div>
                <div style={{display: "flex", flexDirection: "column", gap: 10}}>
                  {(c.points || []).map((pt, k) => (
                    <div key={k} style={{fontSize: isVertical ? 30 : 30, color: palette.muted, lineHeight: 1.4, display: "flex", gap: 12}}>
                      <span style={{color: isAccent ? palette.accent : palette.muted}}>•</span>
                      <span>{pt}</span>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  // ---------------- quote ----------------
  if (scene.kind === "quote") {
    return (
      <div style={{...base, justifyContent: "center", alignItems: "center"}}>
        <div style={{fontFamily: fonts.mono, fontSize: 180, color: palette.accent, lineHeight: 0.7, opacity: 0.35, marginBottom: 24}}>“</div>
        <div
          style={{
            ...enterStyle(frame, fps, scene.titleAppearAt ?? 0.15, 0.6, 24),
            fontSize: isVertical ? 58 : 68,
            fontWeight: 700,
            lineHeight: 1.45,
            textAlign: "center",
            maxWidth: "92%",
          }}
        >
          <RichText parts={toParts(scene.quote || "", hl)} color={palette.ink} accent={palette.accent} />
        </div>
        {scene.source ? (
          <div style={{...enterStyle(frame, fps, 0.6, 0.4, 10), marginTop: 36, fontSize: 28, color: palette.muted}}>
            — {scene.source}
          </div>
        ) : null}
      </div>
    );
  }

  // ---------------- article-image ----------------
  if (scene.kind === "article-image") {
    const aspect = scene.imageAspect ?? 16 / 9;
    const bullets = scene.bullets || [];
    const cap = scene.caption;
    const explicit = scene.layoutMode && scene.layoutMode !== "auto" ? scene.layoutMode : null;
    let mode: "full" | "split" | "scroll";
    if (explicit === "full" || explicit === "split" || explicit === "scroll") {
      mode = explicit;
    } else if (!isVertical) {
      mode = aspect < 0.78 ? "scroll" : aspect < 1.25 ? "split" : "full";
    } else {
      mode = aspect < 0.55 ? "scroll" : "full";
    }

    const headerBlock = (
      <div style={{display: "flex", flexDirection: "column", marginBottom: 18, flex: "none"}}>
        <Eyebrow text={scene.eyebrow} palette={palette} appearAt={0.05} frame={frame} fps={fps} />
        {scene.title ? (
          <div style={{...enterStyle(frame, fps, scene.titleAppearAt ?? 0.12, 0.5, 18), fontSize: isVertical ? 46 : 52, fontWeight: 700, lineHeight: 1.3}}>
            <RichText parts={toParts(scene.title, hl)} color={palette.ink} accent={palette.accent} />
          </div>
        ) : null}
        {cap && mode === "full" ? (
          <div style={{...enterStyle(frame, fps, scene.captionAppearAt ?? 0.4, 0.4, 12), fontSize: isVertical ? 30 : 30, color: palette.muted, marginTop: 8}}>
            {cap}
          </div>
        ) : null}
      </div>
    );

    // 横屏 split / scroll：左图右要点
    if (!isVertical && (mode === "split" || mode === "scroll")) {
      const gap = 36;
      const imgW = Math.round((contentW - gap) * 0.58);
      const textW = contentW - gap - imgW;
      return (
        <div style={base}>
          <div style={{display: "flex", gap, flex: 1, minHeight: 0}}>
            <div style={{width: imgW, height: "100%", minHeight: 0}}>
              <ImageBox
                scene={scene}
                palette={palette}
                mode={mode === "scroll" ? "scroll" : "full"}
                boxW={imgW}
                boxH={contentH}
                durationFrames={durationFrames}
                isVertical={false}
              />
            </div>
            <div style={{width: textW, display: "flex", flexDirection: "column", minHeight: 0}}>
              <Eyebrow text={scene.eyebrow} palette={palette} appearAt={0.05} frame={frame} fps={fps} />
              <div style={{...enterStyle(frame, fps, scene.titleAppearAt ?? 0.12, 0.5, 18), fontSize: 48, fontWeight: 700, lineHeight: 1.3, marginBottom: 16}}>
                <RichText parts={toParts(scene.title || "", hl)} color={palette.ink} accent={palette.accent} />
              </div>
              {cap ? (
                <div style={{...enterStyle(frame, fps, scene.captionAppearAt ?? 0.4, 0.4, 12), fontSize: 30, color: palette.muted, lineHeight: 1.45, marginBottom: 22}}>
                  {cap}
                </div>
              ) : null}
              {bullets.length ? (
                <BulletList bullets={bullets} appearAts={scene.itemAppearAts} palette={palette} frame={frame} fps={fps} fontSize={30} compact />
              ) : null}
              {mode === "scroll" ? (
                <div style={{marginTop: "auto", fontSize: 20, color: palette.muted, fontFamily: fonts.mono, letterSpacing: 0.5}}>
                  LONG IMAGE · SMOOTH SCAN
                </div>
              ) : null}
            </div>
          </div>
        </div>
      );
    }

    // full（横屏宽图 / 竖屏普通图）：标题在上、大图 contain 居中，如有要点板在下方避免竖屏大片留白
    const headerH = isVertical ? (cap ? 210 : 170) : (cap ? 160 : 125);
    const bulletH = isVertical && bullets.length ? Math.min(420, 120 * bullets.length + 24) : 0;
    const imgH = Math.max(180, contentH - headerH - bulletH - (bulletH ? 24 : 0));
    return (
      <div style={base}>
        {headerBlock}
        <div style={{width: "100%", height: imgH, flex: "none", minHeight: 0}}>
          <ImageBox
            scene={scene}
            palette={palette}
            mode={mode === "scroll" ? "scroll" : "full"}
            boxW={contentW}
            boxH={imgH}
            durationFrames={durationFrames}
            isVertical={isVertical}
          />
        </div>
        {isVertical && bullets.length ? (
          <div style={{flex: 1, minHeight: 0, marginTop: 22}}>
            <BulletList bullets={bullets} appearAts={scene.itemAppearAts} palette={palette} frame={frame} fps={fps} fontSize={32} compact />
          </div>
        ) : null}
      </div>
    );
  }

  // ---------------- outro ----------------
  return (
    <div style={{...base, justifyContent: "center", alignItems: "center"}}>
      <div style={{width: "100%", display: "flex", flexDirection: "column", alignItems: "center"}}>
        <div style={{alignSelf: "center"}}>
          <Eyebrow text={scene.eyebrow || "总结"} palette={palette} appearAt={0.05} frame={frame} fps={fps} centered />
        </div>
        <div style={{...enterStyle(frame, fps, scene.titleAppearAt ?? 0.12, 0.6, 22), fontSize: isVertical ? 68 : 82, fontWeight: 700, textAlign: "center", lineHeight: 1.28}}>
          <RichText parts={toParts(scene.title || "", hl)} color={palette.ink} accent={palette.accent} />
        </div>
        {scene.subtitle ? (
          <div style={{...enterStyle(frame, fps, 0.5, 0.5, 14), fontSize: isVertical ? 34 : 38, color: palette.muted, textAlign: "center", lineHeight: 1.5, marginTop: 26, maxWidth: "80%"}}>
            {scene.subtitle}
          </div>
        ) : null}
        {scene.ctaLabel ? (
          <div
            style={{
              ...enterStyle(frame, fps, 0.75, 0.45, 12),
              marginTop: 42,
              padding: "14px 34px",
              borderRadius: 999,
              backgroundColor: palette.accent,
              color: "#ffffff",
              fontSize: 28,
              fontWeight: 700,
            }}
          >
            {scene.ctaLabel}
          </div>
        ) : null}
        {author ? <div style={{marginTop: 34, fontSize: 24, color: palette.muted, fontFamily: fonts.mono}}>{author}</div> : null}
      </div>
    </div>
  );
};

export const TopBar = ({
  chapters,
  durationSeconds,
  author,
  themeName,
}: {
  chapters: Chapter[];
  durationSeconds: number;
  author?: string;
  themeName: ThemeName;
}) => {
  const frame = useCurrentFrame();
  const {fps, width, height} = useVideoConfig();
  const palette = palettes[themeName];
  const isVertical = height > width;
  const t = frame / fps;
  const activeIdx = chapters.length
    ? Math.max(0, chapters.reduce((acc, c, i) => (t >= c.start ? i : acc), 0))
    : 0;
  const overall = Math.min(1, t / Math.max(0.1, durationSeconds));

  return (
    <div
      style={{
        position: "absolute",
        top: 0,
        left: 0,
        right: 0,
        height: isVertical ? 92 : 68,
        backgroundColor: palette.barBg,
        color: "#ffffff",
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        padding: `0 ${isVertical ? 36 : 72}px`,
        zIndex: 50,
        fontFamily: fonts.sans,
      }}
    >
      <div style={{display: "flex", alignItems: "center", gap: isVertical ? 12 : 22, overflow: "hidden"}}>
        {chapters.slice(0, isVertical ? 3 : 6).map((c, i) => (
          <div
            key={i}
            style={{
              display: "flex",
              alignItems: "center",
              gap: 9,
              fontSize: isVertical ? 20 : 22,
              fontWeight: i === activeIdx ? 700 : 500,
              color: i === activeIdx ? "#ffffff" : "rgba(255,255,255,0.50)",
              whiteSpace: "nowrap",
            }}
          >
            <span
              style={{
                width: 8,
                height: 8,
                borderRadius: "50%",
                backgroundColor: i === activeIdx ? palette.accent : "rgba(255,255,255,0.30)",
              }}
            />
            {c.label}
          </div>
        ))}
      </div>
      {author && !isVertical ? (
        <div style={{fontSize: 20, color: "rgba(255,255,255,0.55)", whiteSpace: "nowrap", marginLeft: 24}}>{author}</div>
      ) : null}
      <div style={{position: "absolute", left: 0, right: 0, bottom: 0, height: 3, backgroundColor: "rgba(255,255,255,0.12)"}}>
        <div style={{height: "100%", width: `${overall * 100}%`, backgroundColor: palette.accent}} />
      </div>
    </div>
  );
};

export const CaptionLayer = ({captions, themeName}: {captions: Caption[]; themeName: ThemeName}) => {
  const frame = useCurrentFrame();
  const {fps, width, height} = useVideoConfig();
  const palette = palettes[themeName];
  const isVertical = height > width;
  const active = captions.find((c) => frame >= frameFromSeconds(c.start, fps) - 2 && frame <= frameFromSeconds(c.end, fps) + 2);
  if (!active) return null;

  const since = Math.max(0, frame - (frameFromSeconds(active.start, fps) - 2));
  const fade = Math.min(1, since / 6);
  return (
    <div
      style={{
        position: "absolute",
        left: isVertical ? 44 : 96,
        right: isVertical ? 44 : 96,
        bottom: isVertical ? 48 : 36,
        minHeight: isVertical ? 100 : 86,
        display: "flex",
        alignItems: "flex-end",
        justifyContent: "center",
        textAlign: "center",
        pointerEvents: "none",
        zIndex: 60,
        opacity: fade,
        fontFamily: fonts.sans,
      }}
    >
      <div
        style={{
          fontSize: isVertical ? 40 : 42,
          fontWeight: 700,
          lineHeight: 1.38,
          color: palette.ink,
          textShadow: palette.captionShadow,
          maxWidth: "100%",
          wordBreak: "break-word",
        }}
      >
        <RichText parts={active.parts} color={palette.ink} accent={palette.accent} />
      </div>
    </div>
  );
};
