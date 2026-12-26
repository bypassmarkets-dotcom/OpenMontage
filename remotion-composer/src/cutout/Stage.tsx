import React from "react";
import { AbsoluteFill, cancelRender, continueRender, delayRender, Easing, interpolate, random, useCurrentFrame, useVideoConfig } from "remotion";
import kanitBold from "../../../projects/wang-sam-mo/web/fonts/Kanit-Bold.ttf";
import kanitMedium from "../../../projects/wang-sam-mo/web/fonts/Kanit-Medium.ttf";
import paper from "./paper.png";

/** Every set is painted on a square world; a frame of any shape shows its centre. */
export const WORLD = 1920;
export const FONT = "KanitCutout";

if (typeof FontFace !== "undefined") {
  queueMicrotask(() => {
    const handle = delayRender("Loading Kanit");
    Promise.all([[kanitBold, "700"], [kanitMedium, "500"]].map(([url, weight]) => new FontFace(FONT, `url(${url})`, { weight }).load()))
      .then((faces) => {
        faces.forEach((f) => document.fonts.add(f));
        continueRender(handle);
      })
      .catch(cancelRender);
  });
}

export const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;
export const pop = (frame: number, at: number) =>
  interpolate(frame, [at, at + 9], [0, 1], { ...clamp, easing: Easing.out(Easing.back(1.8)) });

/** Raise an arm: quick, with a small overshoot so the hand never swings behind the head. */
export const swing = (frame: number, at: number) =>
  interpolate(frame, [at, at + 11], [0, 1], { ...clamp, easing: Easing.out(Easing.back(0.7)) });

interface Camera { zoom: number; x: number; y: number; focus: [number, number] }
const CameraContext = React.createContext<Camera>({ zoom: 1, x: 0, y: 0, focus: [960, 960] });

/** Slow push-in on the whole set. `push` is the share of size gained per second. */
export const Set2D: React.FC<{ push?: number; x?: number; y?: number; focus?: [number, number]; children: React.ReactNode }> = ({
  push = 0.025, x = 0, y = 0, focus = [960, 960], children,
}) => {
  const frame = useCurrentFrame();
  const { width, height, fps } = useVideoConfig();
  const scale = Math.max(width, height) / WORLD;
  return (
    <AbsoluteFill style={{ overflow: "hidden" }}>
      <div
        style={{
          position: "absolute", width: WORLD, height: WORLD, left: (width - WORLD) / 2, top: (height - WORLD) / 2, transform: `scale(${scale})`,
        }}
      >
        <CameraContext.Provider value={{ zoom: 1 + (push * frame) / fps, x, y, focus }}>{children}</CameraContext.Provider>
      </div>
      <AbsoluteFill style={{ backgroundImage: `url(${paper})`, mixBlendMode: "soft-light", opacity: 0.75 }} />
    </AbsoluteFill>
  );
};

/** One sheet of the set. depth 0 = sky, 1 = where the character stands, above 1 = in front of the lens. */
export const Layer: React.FC<{ depth: number; blur?: number; children: React.ReactNode }> = ({ depth, blur = 0, children }) => {
  const cam = React.useContext(CameraContext);
  const zoom = 1 + (cam.zoom - 1) * (0.35 + 0.65 * depth);
  return (
    <div
      style={{
        position: "absolute", inset: 0, transformOrigin: `${cam.focus[0]}px ${cam.focus[1]}px`,
        transform: `translate(${-cam.x * depth}px, ${-cam.y * depth}px) scale(${zoom})`,
        filter: blur ? `blur(${blur}px)` : undefined,
      }}
    >
      {children}
    </div>
  );
};

export const Art: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <svg viewBox={`0 0 ${WORLD} ${WORLD}`} width={WORLD} height={WORLD} style={{ position: "absolute", overflow: "visible" }}>{children}</svg>
);

export const Motes: React.FC<{ count: number; seed: string; color: string; size?: number }> = ({ count, seed, color, size = 9 }) => {
  const frame = useCurrentFrame();
  return (
    <Art>
      {Array.from({ length: count }, (_, i) => {
        const r = (k: string) => random(`${seed}-${i}-${k}`);
        const x = r("x") * 1500 + 210 + frame * (1.2 + r("vx") * 2.4) + Math.sin(frame / 14 + r("p") * 6) * 16;
        const y = 300 + ((r("y") * 1300 + frame * (0.5 + r("vy") * 1.6)) % 1300);
        return (
          <ellipse key={i} cx={x} cy={y} rx={size * (0.5 + r("s"))} ry={size * 0.55 * (0.5 + r("s"))} fill={color}
            opacity={0.35 + 0.5 * r("o")} transform={`rotate(${frame * 5 * (r("w") - 0.5) + r("a") * 180} ${x} ${y})`} />
        );
      })}
    </Art>
  );
};

/** One short line at a time, bottom centre, clear of the 9:16 app buttons. */
export const Subtitle: React.FC<{ lines: { from: number; to: number; text: string }[] }> = ({ lines }) => {
  const frame = useCurrentFrame();
  const { width, height } = useVideoConfig();
  const line = lines.find((l) => frame >= l.from && frame < l.to);
  if (!line) return null;
  const portrait = height > width;
  return (
    <div
      style={{
        position: "absolute", left: "6%", right: "6%", bottom: height * (portrait ? 0.17 : 0.06), textAlign: "center",
        fontFamily: FONT, fontWeight: 700, fontSize: Math.min(width, height) * (portrait ? 0.062 : 0.056), lineHeight: 1.4, color: "#fff",
        WebkitTextStroke: `${Math.min(width, height) * 0.009}px #152536`, paintOrder: "stroke fill",
        textShadow: "0 3px 5px rgba(10,20,35,.85), 0 0 22px rgba(10,20,35,.75), 0 0 6px rgba(10,20,35,.8)",
      }}
    >
      {line.text}
    </div>
  );
};
