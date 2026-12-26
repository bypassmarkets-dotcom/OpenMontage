import React from "react";
import { random } from "remotion";
import { Art, Layer } from "./Stage";

const INK = "#152536";

const Tree: React.FC<{ x: number; y: number; s: number; tone: [string, string, string] }> = ({ x, y, s, tone }) => (
  <g transform={`translate(${x} ${y}) scale(${s})`}>
    <path d="M-16 0 C-8 -80 -14 -130 -50 -190 L-26 -196 C-6 -160 0 -150 4 -140 C10 -170 26 -190 50 -206 L64 -194 C34 -160 20 -90 26 0 Z" fill="#6B4630" />
    <path d="M-190 -190 C-210 -260 -140 -310 -90 -300 C-70 -360 40 -370 74 -316 C140 -330 210 -270 184 -206 C170 -160 90 -170 40 -176 C-30 -160 -160 -140 -190 -190 Z" fill={tone[0]} />
    <path d="M-176 -214 C-180 -270 -130 -296 -86 -288 C-60 -344 34 -350 64 -304 C110 -314 150 -290 160 -254 C80 -270 -60 -262 -176 -214 Z" fill={tone[1]} />
    <path d="M-120 -262 C-100 -284 -80 -280 -66 -280 M-20 -322 C0 -334 30 -330 44 -314 M90 -290 C110 -292 124 -284 132 -272" fill="none" stroke={tone[2]} strokeWidth={9} strokeLinecap="round" />
  </g>
);

const Palm: React.FC<{ x: number; y: number; s: number }> = ({ x, y, s }) => (
  <g transform={`translate(${x} ${y}) scale(${s})`}>
    <path d="M-9 0 C-4 -140 -8 -260 2 -380 L14 -380 C10 -260 12 -140 14 0 Z" fill="#7A563B" />
    {[-150, -115, -80, -45, -10, 25, 160, 195].map((a) => (
      <path key={a} transform={`translate(8 -385) rotate(${a})`} d="M0 0 C30 -26 66 -26 96 -4 C66 6 30 10 0 0 Z" fill={a < -60 ? "#4F7F4A" : "#35653F"} />
    ))}
  </g>
);

const House: React.FC<{ x: number; y: number; s: number }> = ({ x, y, s }) => (
  <g transform={`translate(${x} ${y}) scale(${s})`} stroke={INK} strokeWidth={4} strokeLinejoin="round">
    {[-130, -50, 50, 130].map((p) => <rect key={p} x={p - 7} y={-90} width={14} height={90} fill="#5E3E2A" />)}
    <path d="M-170 -96 H170 V-82 H-170 Z" fill="#8A5B39" />
    <path d="M-148 -200 H148 V-96 H-148 Z" fill="#A8703F" />
    <path d="M-110 -200 V-96 M-74 -200 V-96 M74 -200 V-96 M112 -200 V-96" stroke="#7C4F2C" strokeWidth={4} />
    <rect x={-32} y={-180} width={64} height={84} fill="#4B2F20" />
    <rect x={86} y={-176} width={40} height={42} fill="#F2C766" />
    <path d="M-196 -190 L-130 -300 H130 L196 -190 Z" fill="#B5523A" />
    <path d="M-150 -230 H152 M-170 -208 H172 M-136 -254 H136 M-128 -278 H128" stroke="#8E3B2A" strokeWidth={4} />
    <path d="M-60 -82 L-110 0 M-36 -82 L-86 0 M-68 -62 H-44 M-80 -42 H-56 M-92 -20 H-68" stroke="#5E3E2A" strokeWidth={7} />
  </g>
);

const Clump: React.FC<{ x: number; y: number; s: number; seed: string; colors: string[] }> = ({ x, y, s, seed, colors }) => (
  <g transform={`translate(${x} ${y}) scale(${s})`}>
    {Array.from({ length: 11 }, (_, i) => {
      const a = (i - 5) * 9 + (random(`${seed}${i}`) - 0.5) * 12;
      const h = 90 + random(`${seed}h${i}`) * 70;
      return (
        <g key={i} transform={`rotate(${a})`}>
          <path d={`M-6 0 C-6 ${-h * 0.5} -2 ${-h * 0.8} ${a * 0.4} ${-h} C4 ${-h * 0.7} 7 ${-h * 0.4} 6 0 Z`} fill={colors[i % colors.length]} />
          {i % 3 === 1 ? <path d={`M${a * 0.4} ${-h} q10 -22 26 -14 M${a * 0.4} ${-h + 10} q12 -14 24 -6`} fill="none" stroke="#F3CE62" strokeWidth={8} strokeLinecap="round" /> : null}
        </g>
      );
    })}
  </g>
);

/** Late-afternoon rice fields. `children` stand between the path and the grass in front of the lens. */
export const RiceField: React.FC<{ defocus?: number; children: React.ReactNode }> = ({ defocus = 0, children }) => (
  <>
    <Layer depth={0.06} blur={defocus * 0.5}>
      <Art>
        <defs>
          <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#5FA9C6" /><stop offset=".45" stopColor="#F6D592" /><stop offset=".62" stopColor="#F9B96C" />
          </linearGradient>
          <radialGradient id="sun"><stop offset="0" stopColor="#FFFBE0" /><stop offset=".22" stopColor="#FFF0B4" /><stop offset="1" stopColor="#FFDf90" stopOpacity="0" /></radialGradient>
        </defs>
        <rect x={-300} y={-300} width={2520} height={2520} fill="url(#sky)" />
        <circle cx={1290} cy={800} r={520} fill="url(#sun)" />
        {[[620, 520, 1], [1250, 430, 1.25], [980, 250, 0.8], [330, 330, 1.1], [1620, 600, 0.9]].map(([x, y, s]) => (
          <g key={x} transform={`translate(${x} ${y}) scale(${s})`}>
            <path d="M-170 30 C-180 -10 -120 -30 -90 -20 C-70 -70 10 -76 36 -32 C70 -56 130 -36 130 2 C170 0 180 30 160 40 H-150 Z" fill="#FFF6DD" opacity={0.92} />
            <path d="M-160 34 C-100 14 60 18 164 30 C170 40 160 40 160 40 H-150 Z" fill="#F3BE86" opacity={0.7} />
          </g>
        ))}
      </Art>
    </Layer>
    <Layer depth={0.2} blur={defocus * 0.8}>
      <Art>
        <path d="M-300 1010 C-100 900 120 860 330 880 C420 800 560 770 700 846 C840 800 940 830 1050 880 C1200 780 1390 800 1500 870 C1680 830 1900 860 2220 960 V1200 H-300 Z" fill="#7FA6A4" />
        <path d="M-300 1050 C0 960 260 940 480 980 C700 920 900 950 1080 990 C1330 910 1600 930 2220 1040 V1200 H-300 Z" fill="#5F9282" />
      </Art>
    </Layer>
    <Layer depth={0.42} blur={defocus}>
      <Art>
        {Array.from({ length: 15 }, (_, i) => (
          <Tree key={i} x={-150 + i * 160 + random(`t${i}`) * 70} y={1112 + random(`y${i}`) * 14} s={0.42 + random(`s${i}`) * 0.22} tone={["#3E7350", "#5B9156", "#93B95F"]} />
        ))}
        <Palm x={1180} y={1120} s={0.62} /><Palm x={1260} y={1126} s={0.8} /><Palm x={250} y={1120} s={0.7} />
        <path d="M-300 1106 H2220 V1500 H-300 Z" fill="#D7B24E" />
        {[1106, 1128, 1156, 1192, 1238, 1296].map((y, i) => (
          <path key={y} d={`M-300 ${y} C300 ${y - 6} 1400 ${y + 8} 2220 ${y} V${y + 10 + i * 6} C1400 ${y + 16 + i * 6} 300 ${y + 4 + i * 5} -300 ${y + 10 + i * 6} Z`} fill={i % 2 ? "#8FA548" : "#B9A544"} />
        ))}
      </Art>
    </Layer>
    <Layer depth={0.62} blur={defocus}>
      <Art>
        <Tree x={510} y={1270} s={1.15} tone={["#2F6547", "#4C8850", "#A5C663"]} />
        <House x={760} y={1262} s={0.95} />
        <path d="M-300 1258 C200 1240 700 1252 1100 1250 C1500 1244 1900 1256 2220 1250 V1700 H-300 Z" fill="#A9A443" />
        {Array.from({ length: 44 }, (_, i) => (
          <Clump key={i} x={-120 + (i % 22) * 100 + random(`cx${i}`) * 50} y={1282 + Math.floor(i / 22) * 40} s={0.36 + Math.floor(i / 22) * 0.1} seed={`c${i}`} colors={["#7F9A3E", "#C6B34A", "#95A845"]} />
        ))}
      </Art>
    </Layer>
    <Layer depth={1} blur={defocus * 0.6}>
      <Art>
        <path d="M-600 1376 C0 1350 700 1366 1200 1356 C1700 1350 2100 1366 2600 1360 V2300 H-600 Z" fill="#C98F55" />
        <path d="M-600 1386 C0 1362 700 1378 1200 1370 C1700 1362 2100 1378 2600 1372 V1396 C1800 1386 800 1402 -600 1410 Z" fill="#E7B878" />
        <path d="M-600 1560 C200 1540 1300 1556 2600 1544 V2300 H-600 Z" fill="#7E9440" />
        {Array.from({ length: 34 }, (_, i) => {
          const x = -400 + random(`px${i}`) * 2700, y = 1410 + random(`py${i}`) * 120, r = 8 + random(`pr${i}`) * 26;
          return <ellipse key={i} cx={x} cy={y} rx={r * 1.6} ry={r * 0.34} fill={i % 3 ? "#AE7443" : "#EFC68B"} opacity={0.6} />;
        })}
        {Array.from({ length: 26 }, (_, i) => (
          <Clump key={i} x={-480 + i * 115 + random(`ex${i}`) * 40} y={1378} s={0.3 + random(`es${i}`) * 0.16} seed={`e${i}`} colors={["#6F8E3B", "#9FB04A", "#557A38"]} />
        ))}
      </Art>
    </Layer>
    {children}
    <Layer depth={1.55} blur={5}>
      <Art>
        {Array.from({ length: 26 }, (_, i) => (
          <Clump key={i} x={-500 + i * 118} y={1790 + random(`fy${i}`) * 90} s={1.5 + random(`fs${i}`) * 0.7} seed={`f${i}`} colors={["#3F6A35", "#5C8439", "#7D9B3F"]} />
        ))}
        <rect x={-700} y={1780} width={3600} height={500} fill="#46703A" />
      </Art>
    </Layer>
  </>
);
