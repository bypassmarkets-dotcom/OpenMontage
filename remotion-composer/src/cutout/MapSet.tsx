import React from "react";
import { Easing, interpolate, useCurrentFrame } from "remotion";
import data from "./mapData.json";
import { NongWang } from "./NongWang";
import { walk } from "./motion";
import { Art, clamp, FONT, Layer, pop } from "./Stage";

const LAT = 17.0;
const S = 2150; // world units per degree of longitude
const K = 1 / Math.cos((LAT * Math.PI) / 180);
const at = (lon: number, lat: number): [number, number] => [930 + (lon - 103.488) * S, 985 - (lat - 17.0165) * S * K];
const path = (pts: number[][], close = false) => pts.map(([a, b], i) => `${i ? "L" : "M"}${at(a, b).map((n) => n.toFixed(1)).join(" ")}`).join("") + (close ? "Z" : "");

/** Coordinates and sources: projects/wang-sam-mo/sources.md. The reservoir point is approximate. */
export const STOPS = [
  { label: "ที่ว่าการอำเภอ", at: at(103.42861, 16.94972), frame: 8, dx: -10, dy: 66 },
  { label: "อ่างเก็บน้ำลำพันชาด", at: at(103.5155, 17.003), frame: 42, dx: 60, dy: 64 },
  { label: "วนอุทยานวังสามหมอ", at: at(103.5007, 17.06092), frame: 74, dx: -262, dy: 8 },
];

type P = [number, number];
const [A, B, D] = STOPS.map((s) => s.at) as [P, P, P];
const legs: [P, P, P][] = [
  [A, [(A[0] + B[0]) / 2 - 20, (A[1] + B[1]) / 2 - 62], B],
  [B, [B[0] + 58, (B[1] + D[1]) / 2], D],
];
const bez = ([a, c, b]: [P, P, P], t: number): P => [0, 1].map((i) => (1 - t) ** 2 * a[i] + 2 * t * (1 - t) * c[i] + t * t * b[i]) as P;

export const MapSet: React.FC = () => {
  const frame = useCurrentFrame();
  const ease = { ...clamp, easing: Easing.inOut(Easing.quad) };
  const t = [interpolate(frame, [12, 42], [0, 1], ease), interpolate(frame, [46, 74], [0, 1], ease)];
  const leg = t[1] > 0 ? 1 : 0;
  const pos = bez(legs[leg], t[leg]);
  const moving = (t[leg] > 0 && t[leg] < 1) ? 1 : 0;
  const w = walk(frame, moving);
  return (
    <>
      <Layer depth={0.9}>
        <Art>
          <defs>
            <radialGradient id="parch" cx=".5" cy=".5" r=".62"><stop offset="0" stopColor="#F3DFB0" /><stop offset=".7" stopColor="#E4C68C" /><stop offset="1" stopColor="#B98C55" /></radialGradient>
            <clipPath id="district"><path d={path(data.district, true)} /></clipPath>
          </defs>
          <rect x={-300} y={-300} width={2520} height={2520} fill="url(#parch)" />
          {data.water.map((p, i) => <path key={i} d={path(p, true)} fill="#A9BFA4" stroke="#8C9C78" strokeWidth={2} />)}
          <path d={path(data.district, true)} fill="none" stroke="#8A5A33" opacity={0.25} strokeWidth={34} strokeLinejoin="round" />
          <path d={path(data.district, true)} fill="#D9C07A" stroke="#6B4226" strokeWidth={8} strokeLinejoin="round" />
          <g clipPath="url(#district)">
            {data.water.map((p, i) => <path key={i} d={path(p, true)} fill="#6FA9AE" stroke="#4F8890" strokeWidth={3} />)}
            {data.streams.map((s, i) => <path key={i} d={path(s.pts)} fill="none" stroke="#5E9BA3" strokeWidth={s.name === "ลำพันชาด" ? 9 : 4} strokeLinejoin="round" />)}
          </g>
          <g transform="translate(1385 1330)" fill="none" stroke="#6B4226" strokeWidth={5}>
            <circle r={44} /><path d="M0 -62 L12 0 L0 62 L-12 0 Z" fill="#D9482F" /><path d="M-62 0 L0 -10 L62 0 L0 10 Z" fill="#6B4226" />
            <text y={-76} textAnchor="middle" fontFamily={FONT} fontWeight={700} fontSize={36} fill="#6B4226" stroke="none">N</text>
          </g>
        </Art>
      </Layer>
      <Layer depth={0.9}>
        <Art>
          {legs.map((l, i) => {
            const d = Array.from({ length: 41 }, (_, k) => bez(l, (k / 40) * t[i]));
            return t[i] > 0 ? (
              <g key={i} fill="none" strokeLinecap="round" strokeLinejoin="round">
                <path d={"M" + d.map((p) => p.join(" ")).join("L")} stroke="#FFF3D2" strokeWidth={22} />
                <path d={"M" + d.map((p) => p.join(" ")).join("L")} stroke="#D9482F" strokeWidth={12} />
              </g>
            ) : null;
          })}
          {STOPS.map((s) => {
            const k = pop(frame, s.frame);
            const width = s.label.length * 21 + 44;
            return k > 0 ? (
              <g key={s.label}>
                <circle cx={s.at[0]} cy={s.at[1]} r={17 * k} fill="#FFD166" stroke="#152536" strokeWidth={6} />
                <g transform={`translate(${s.at[0] + s.dx} ${s.at[1] + s.dy}) scale(${k})`}>
                  <rect x={-width / 2} y={-32} width={width} height={64} rx={10} fill="#152536" />
                  <text textAnchor="middle" y={13} fontFamily={FONT} fontWeight={700} fontSize={38} fill="#FFF6DD">{s.label}</text>
                </g>
              </g>
            ) : null;
          })}
        </Art>
        <div style={{ position: "absolute", left: pos[0] - 95, top: pos[1] - 254, width: 190 }}>
          <NongWang mood={frame > 76 ? "happy" : "calm"} turn={leg ? -0.3 : 0.7} feet={moving ? (leg ? -1 : 1) : 0} {...{ legL: w.legL, legR: w.legR, liftL: w.liftL, liftR: w.liftR, bob: w.bob, bodyTilt: w.sway }}
            armL={[10 + w.armL, 10]} armR={frame > 76 ? [140, 14 + Math.sin(frame / 3) * 16] : [10 + w.armR, 10]} handR={frame > 76 ? "open" : "relaxed"} />
        </div>
      </Layer>
    </>
  );
};
