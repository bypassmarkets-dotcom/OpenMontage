import React from "react";
import { AbsoluteFill, Easing, interpolate, Sequence, useCurrentFrame, useVideoConfig } from "remotion";
import data from "./mapData.json";
import { MapSet } from "./MapSet";
import { blink, drift, speaking, Span, talk, walk } from "./motion";
import { BODY_HEIGHT, CANVAS, GROUND, NongWang, NongWangProps } from "./NongWang";
import { RiceField } from "./Sets";
import { clamp, FONT, Layer, Motes, pop, Set2D, Subtitle, swing } from "./Stage";

const GOLDEN: NonNullable<NongWangProps["light"]> = { tint: "#FFC27A", amount: 0.3, rim: "#FFF0B8", side: 1 };

/** Stand a character on the set: x is the centre, y the soles, height hair tip to soles. */
const Actor: React.FC<{ x: number; y: number; height: number } & NongWangProps> = ({ x, y, height, ...pose }) => {
  const s = height / BODY_HEIGHT;
  return (
    <>
      <div style={{ position: "absolute", left: x - 330 * s, top: y - 34 * s, width: 620 * s, height: 74 * s, transform: "skewX(-24deg)", background: "radial-gradient(closest-side, rgba(60,28,40,.6), rgba(60,28,40,0))" }} />
      <div style={{ position: "absolute", left: x - (CANVAS.width / 2) * s, top: y - GROUND * s, width: CANVAS.width * s }}>
        <NongWang {...pose} />
      </div>
    </>
  );
};

const Hook: React.FC = () => {
  const frame = useCurrentFrame();
  const { width, height } = useVideoConfig();
  const portrait = height > width;
  const line = (text: string, at: number, color: string): React.ReactNode => {
    const k = pop(frame, at);
    return <div style={{ transform: `scale(${k}) rotate(-2deg)`, opacity: k ? 1 : 0, color }}>{text}</div>;
  };
  return (
    <div style={{ position: "absolute", top: height * (portrait ? 0.12 : 0.16), left: portrait ? 0 : "6%", right: portrait ? 0 : "auto", textAlign: "center", fontFamily: FONT, fontWeight: 700, fontSize: Math.min(width, height) * 0.125, lineHeight: 1.28, WebkitTextStroke: `${Math.min(width, height) * 0.017}px #152536`, paintOrder: "stroke fill" }}>
      {line("วังสามหมอ", 2, "#FFD166")}
      {line("อยู่ตรงไหน?", 9, "#FFF9EE")}
    </div>
  );
};

const WalkIn: React.FC = () => {
  const frame = useCurrentFrame();
  const speech: Span[] = [[14, 44], [50, 92]];
  const amount = interpolate(frame, [58, 70], [1, 0], clamp);
  const { width, height } = useVideoConfig();
  // The wide frame keeps its title on the left, so the walk happens to the right of it.
  const x = (width > height ? 360 : 0) + interpolate(frame, [0, 66], [560, 960], { ...clamp, easing: Easing.out(Easing.sin) });
  const pan = interpolate(frame, [0, 66], [-150, 0], { ...clamp, easing: Easing.out(Easing.sin) });
  const w = walk(frame, amount);
  const wave = swing(frame, 68);
  return (
    <Set2D push={0.03} x={pan} focus={[960, 1150]}>
      <RiceField>
        <Layer depth={1}>
          <Actor
            x={x + pan} y={1440} height={760} light={GOLDEN}
            mood="happy" mouth={talk(frame, speech, "s1")} blink={blink(frame, "a")}
            turn={interpolate(frame, [60, 72], [0.9, 0.1], clamp)} feet={amount > 0.3 ? 1 : 0}
            headTilt={drift(frame) * 1.6 + wave * 3} hairSway={-6 * amount + drift(frame, 1.1, 1) * 2.5}
            bodyTilt={w.sway + 1.5 * amount} bob={w.bob} legL={w.legL} legR={w.legR} liftL={w.liftL} liftR={w.liftR}
            armL={[12 + w.armL, 12]} armR={[12 + w.armR + wave * 112, 12 + wave * (8 + Math.sin(frame / 2.6) * 18)]} handR={wave > 0.4 ? "open" : "relaxed"}
          />
        </Layer>
      </RiceField>
      <Layer depth={1.3} blur={1.5}><Motes count={18} seed="dust" color="#FFF2BE" /></Layer>
    </Set2D>
  );
};

const Fact: React.FC<{ number: string; unit: string; at: number }> = ({ number, unit, at }) => {
  const k = pop(useCurrentFrame(), at);
  return (
    <div style={{ transform: `scale(${k})`, background: "#152536", borderRadius: 22, padding: "10px 34px 16px", fontFamily: FONT, color: "#FFF6DD", textAlign: "center" }}>
      <div style={{ fontWeight: 700, fontSize: 132, lineHeight: 1.1, color: "#FFD166" }}>{number}</div>
      <div style={{ fontWeight: 700, fontSize: 52, lineHeight: 1.3 }}>{unit}</div>
    </div>
  );
};

const Explain: React.FC = () => {
  const frame = useCurrentFrame();
  const { width, height } = useVideoConfig();
  const speech: Span[] = [[4, 44], [52, 96]];
  const said = speaking(frame, speech) ? 1 : 0.4;
  const point = swing(frame, 50);
  const portrait = height > width;
  const x = portrait ? 800 : 820;
  return (
    <Set2D push={0.028} x={120} focus={[900, 900]}>
      <RiceField defocus={9}>
        <Layer depth={0.9}>
          <Actor
            x={x + 108} y={2310} height={1750} light={GOLDEN}
            mood={frame < 48 ? "calm" : "happy"} mouth={talk(frame, speech, "s2")} blink={blink(frame + 30, "b")}
            turn={interpolate(frame, [44, 52], [-0.15, 0.65], clamp)}
            headTilt={drift(frame, 1.9) * 1.8 * said - point * 2} headDrop={drift(frame, 1.3, 2) * 4 * said} hairSway={drift(frame - 3, 1.9) * 3}
            bodyTilt={drift(frame, 3.1, 1) * 0.5}
            armL={[14 + drift(frame, 2.6) * 2, 10]} armR={[10 + point * 114, 10 + point * 16 + drift(frame, 1.5) * 3 * point]} handR={point > 0.4 ? "point" : "relaxed"}
          />
        </Layer>
      </RiceField>
      <Layer depth={1.4} blur={3}><Motes count={14} seed="petal" color="#FFE08A" size={13} /></Layer>
      <div style={{ position: "absolute", left: portrait ? 1165 : 1270, top: portrait ? 410 : 600, display: "flex", flexDirection: portrait ? "column" : "row", gap: 24 }}>
        <Fact number="6" unit="ตำบล" at={54} />
        <Fact number="72" unit="หมู่บ้าน" at={74} />
      </div>
    </Set2D>
  );
};

const MapShot: React.FC = () => {
  const frame = useCurrentFrame();
  const { width, height } = useVideoConfig();
  const portrait = height > width;
  const u = Math.min(width, height) / 1080;
  return (
    <>
      <Set2D push={0.03} focus={[1000, 900]}><MapSet /></Set2D>
      <div style={{ position: "absolute", left: 60 * u, top: portrait ? height * 0.12 : 56 * u, transform: `scale(${pop(frame, 0)})`, transformOrigin: "left top", background: "#152536", borderLeft: `${14 * u}px solid #D9482F`, padding: `${10 * u}px ${30 * u}px ${14 * u}px`, fontFamily: FONT }}>
        <div style={{ fontWeight: 700, fontSize: 64 * u, lineHeight: 1.3, color: "#FFD166" }}>อำเภอวังสามหมอ</div>
        <div style={{ fontWeight: 500, fontSize: 36 * u, lineHeight: 1.4, color: "#FFF6DD" }}>จังหวัดอุดรธานี · เส้นทางโดยสังเขป</div>
      </div>
      <div style={{ position: "absolute", right: 24 * u, bottom: portrait ? height * 0.135 : 16 * u, fontFamily: FONT, fontWeight: 500, fontSize: 22 * u, color: "#5A3A22" }}>{data.credit}</div>
    </>
  );
};

export const MotionTest: React.FC = () => (
  <AbsoluteFill style={{ background: "#152536" }}>
    <Sequence durationInFrames={102}><WalkIn /><Hook /></Sequence>
    <Sequence from={102} durationInFrames={102}><Explain /></Sequence>
    <Sequence from={204} durationInFrames={96}><MapShot /></Sequence>
    <Subtitle
      lines={[
        { from: 14, to: 46, text: "สวัสดี เราน้องวัง" },
        { from: 50, to: 102, text: "ตามไปดูแผนที่กัน" },
        { from: 106, to: 148, text: "วังสามหมออยู่ในจังหวัดอุดรธานี" },
        { from: 152, to: 204, text: "มี 6 ตำบล 72 หมู่บ้าน" },
        { from: 210, to: 248, text: "จากที่ว่าการอำเภอ" },
        { from: 248, to: 300, text: "ผ่านอ่างเก็บน้ำ ไปถึงวนอุทยาน" },
      ]}
    />
  </AbsoluteFill>
);
