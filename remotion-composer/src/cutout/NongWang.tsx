import React, { useId } from "react";
import type { Mouth } from "./motion";

/**
 * Nong Wang as a 2D cut-out: every part is its own layer with its own pivot, so a
 * composition animates numbers and never redraws art.
 * Canvas 1000 x 1400, soles on y = GROUND, centred on x = 500.
 */
export const CANVAS = { width: 1000, height: 1400 };
export const GROUND = 1340;
/** Hair tip to soles. */
export const BODY_HEIGHT = 1260;

export const C = {
  ink: "#152536",
  skin: "#EDB083", skinShade: "#D88C62", blush: "#E8795A",
  hair: "#16394D", hairLight: "#2A6E83", hairTip: "#35BFCB",
  iris: "#7A3F1C", eyeWhite: "#FFFBF2",
  mouth: "#6A1B24", tongue: "#E8776D", teeth: "#FFF9EE",
  shirt: "#2F478F", shirtShade: "#213268", trim: "#D9482F",
  scarfA: "#FFC23D", scarfB: "#D9482F", scarfC: "#FFF1CF",
  shorts: "#EAD9B8", shortsShade: "#CDB487",
  shoe: "#1F8F92", shoeShade: "#14686C", sole: "#FFF4E0", sock: "#FFF9EE",
  pack: "#C9743A", packShade: "#8C4A25", map: "#F6E7C4", pin: "#FFD166",
};

export type Mood = "calm" | "happy" | "surprised" | "thinking" | "sad" | "determined";
export type Hand = "relaxed" | "open" | "point";

export interface NongWangProps {
  mood?: Mood;
  mouth?: Mouth;
  /** 0 open, 1 shut. */
  blink?: number;
  /** -1 faces viewer's left, 1 faces viewer's right: slides the face over the head. */
  turn?: number;
  headTilt?: number;
  headDrop?: number;
  /** Degrees the hair crests lag behind the head. */
  hairSway?: number;
  bodyTilt?: number;
  bob?: number;
  /** Degrees outward from hanging. L is the viewer's left. */
  armL?: [shoulder: number, elbow: number];
  armR?: [shoulder: number, elbow: number];
  handL?: Hand;
  handR?: Hand;
  /** Point both feet to the viewer's left (-1) or right (1) while walking; 0 stands with toes out. */
  feet?: -1 | 0 | 1;
  legL?: number;
  legR?: number;
  liftL?: number;
  liftR?: number;
  /** Light of the scene: a tint multiplied over the character and a rim on one side. */
  light?: { tint: string; amount: number; rim: string; side: 1 | -1 };
  /** Draw only this layer, for the design sheet. */
  only?: "head" | "hair" | "body" | "arm" | "leg" | "pack" | "scarf";
  style?: React.CSSProperties;
  viewBox?: string;
}

const line = { stroke: C.ink, strokeWidth: 7, strokeLinejoin: "round", strokeLinecap: "round" } as const;
const rot = (deg: number, x: number, y: number) => `rotate(${deg} ${x} ${y})`;

const Leg: React.FC<{ x: number; angle: number; lift: number; flip: 1 | -1; id: string }> = ({ x, angle, lift, flip, id }) => (
  <g transform={`translate(${x} ${1010 - lift}) rotate(${angle}) scale(${flip} 1)`}>
    <path d="M-34 40 C-34 130 -30 190 -28 240 L30 240 C34 180 38 120 38 40 Z" fill={C.skin} {...line} />
    <path d="M12 60 C16 130 14 190 10 236 L30 236 C34 180 38 120 38 60 Z" fill={C.skinShade} opacity={0.55} />
    <path d="M-34 208 C-10 218 14 218 36 208 L36 270 L-32 270 Z" fill={C.sock} {...line} />
    <path d="M-40 268 C-74 274 -100 296 -100 322 L48 322 C52 296 50 276 40 262 C16 274 -14 276 -40 268 Z" fill={`url(#${id}shoe)`} {...line} />
    <path d="M-104 316 C-60 322 0 322 52 314 L52 330 C0 336 -60 336 -104 330 Z" fill={C.sole} {...line} strokeWidth={5} />
    <path d="M-52 276 L-34 296 M-30 278 L-12 296" stroke={C.sole} strokeWidth={6} strokeLinecap="round" />
    <path d="M-60 -60 C-66 0 -62 50 -58 78 C-20 92 24 92 62 76 C66 30 64 -20 58 -60 Z" fill={`url(#${id}shorts)`} {...line} />
    <path d="M-59 54 C-20 68 26 68 63 52" fill="none" stroke={C.shortsShade} strokeWidth={6} />
  </g>
);

const HandShape: React.FC<{ hand: Hand }> = ({ hand }) => {
  if (hand === "open") {
    return (
      <g>
        <path
          d="M-24 -10 C-36 10 -58 14 -62 28 C-64 42 -48 44 -34 38 C-40 60 -50 84 -44 92 C-34 100 -24 84 -20 68 C-20 92 -20 112 -8 114 C6 114 4 92 6 70 C12 90 20 106 32 100 C42 94 34 72 28 54 C34 40 30 10 22 -10 Z"
          fill={C.skin} {...line}
        />
        <path d="M-18 34 C-6 42 8 42 20 34" fill="none" stroke={C.skinShade} strokeWidth={5} strokeLinecap="round" />
      </g>
    );
  }
  if (hand === "point") {
    return (
      <g>
        <path d="M-22 -10 C-34 20 -34 54 -14 62 L-16 118 C-14 134 10 134 12 118 L14 62 C40 54 40 16 24 -10 Z" fill={C.skin} {...line} />
        <path d="M14 62 C16 48 12 40 4 36 M34 40 C24 44 14 40 10 32" fill="none" {...line} strokeWidth={5} />
      </g>
    );
  }
  return (
    <g>
      <path d="M-24 -10 C-38 16 -38 58 -14 70 C10 78 34 66 34 40 C36 20 30 2 22 -10 Z" fill={C.skin} {...line} />
      <path d="M22 8 C44 12 50 34 40 48 C32 56 22 48 22 36" fill={C.skin} {...line} />
      <path d="M-14 66 C-14 54 -10 48 -4 44 M6 72 C4 60 8 54 12 50" fill="none" {...line} strokeWidth={4} />
    </g>
  );
};

/** Drawn hanging down from the shoulder; the viewer's right arm is the mirror image. */
const Arm: React.FC<{ side: 1 | -1; pose: [number, number]; hand: Hand; id: string }> = ({ side, pose, hand, id }) => (
  <g transform={`translate(${500 + side * 118} 700) scale(${-side} 1) rotate(${pose[0]})`}>
    <g transform={`translate(0 112) rotate(${pose[1]})`}>
      <path d="M-30 -14 C-30 40 -28 80 -24 112 L22 112 C28 80 30 36 30 -14 C16 -34 -16 -34 -30 -14 Z" fill={C.skin} {...line} />
      <path d="M8 0 C12 40 10 80 6 108 L21 108 C26 80 28 36 27 0 Z" fill={C.skinShade} opacity={0.5} />
      <g transform="translate(0 112)">
        <HandShape hand={hand} />
        <path d="M-27 -14 C-10 -6 10 -6 26 -14 L25 4 C10 10 -10 10 -26 4 Z" fill={C.trim} {...line} strokeWidth={5} />
      </g>
    </g>
    <path d="M-38 -34 C-52 20 -52 76 -48 112 C-20 126 20 126 46 112 C50 70 46 10 34 -34 C16 -52 -20 -52 -38 -34 Z" fill={`url(#${id}shirt)`} {...line} />
    <path d="M-49 92 C-20 106 20 106 48 92 L46 112 C20 126 -20 126 -48 112 Z" fill={C.trim} {...line} strokeWidth={5} />
    <path d="M-24 -6 C-32 24 -32 50 -30 74" fill="none" stroke="#fff" opacity={0.18} strokeWidth={9} strokeLinecap="round" />
  </g>
);

const Pack: React.FC<{ id: string }> = ({ id }) => (
  <g>
    <g transform={rot(-9, 500, 640)}>
      <rect x={296} y={604} width={408} height={62} rx={14} fill={C.map} {...line} />
      <path d="M330 606 V664 M670 606 V664" stroke={C.trim} strokeWidth={20} />
      <ellipse cx={300} cy={635} rx={15} ry={31} fill={C.scarfC} {...line} />
      <path d="M300 622 C308 628 308 642 300 648" fill="none" stroke={C.packShade} strokeWidth={5} />
      <ellipse cx={700} cy={635} rx={15} ry={31} fill={C.scarfC} {...line} />
    </g>
    <path d="M354 680 C346 780 346 860 372 912 L628 912 C654 860 654 780 646 680 Z" fill={`url(#${id}pack)`} {...line} />
  </g>
);

const Torso: React.FC<{ id: string }> = ({ id }) => (
  <g>
    <path d="M392 660 C372 760 356 870 346 950 C440 982 560 982 654 950 C644 870 628 760 608 660 C560 636 440 636 392 660 Z" fill={`url(#${id}shirt)`} {...line} />
    <path d="M560 660 C590 760 604 870 606 962 L652 948 C642 870 626 760 606 664 Z" fill={C.shirtShade} opacity={0.55} />
    <path d="M349 922 C440 954 560 954 651 922 L654 950 C560 982 440 982 346 950 Z" fill={C.trim} {...line} strokeWidth={5} />
    <path d="M424 800 C420 840 410 880 404 910 M470 860 C468 884 462 906 458 926" fill="none" stroke={C.ink} opacity={0.28} strokeWidth={6} strokeLinecap="round" />
    <path d="M404 660 C398 740 392 830 392 930 M596 660 C602 740 608 830 608 930" fill="none" stroke={C.ink} strokeWidth={40} />
    <path d="M404 660 C398 740 392 830 392 930 M596 660 C602 740 608 830 608 930" fill="none" stroke={C.pack} strokeWidth={27} />
    <rect x={374} y={822} width={40} height={30} rx={6} fill={C.pin} {...line} strokeWidth={5} />
    <rect x={586} y={822} width={40} height={30} rx={6} fill={C.pin} {...line} strokeWidth={5} />
    {/* Map-pin badge */}
    <path d="M546 846 C526 820 520 806 520 794 C520 778 532 768 546 768 C560 768 572 778 572 794 C572 806 566 820 546 846 Z" fill={C.pin} {...line} strokeWidth={5} />
    <circle cx={546} cy={793} r={9} fill={C.trim} />
  </g>
);

const Scarf: React.FC<{ id: string; sway: number }> = ({ id, sway }) => (
  <g>
    <g transform={rot(sway, 462, 690)}>
      <path d="M440 676 C430 730 420 776 404 812 L484 830 C492 780 494 730 494 684 Z" fill={`url(#${id}check)`} {...line} />
      <path d="M408 814 L402 836 M428 819 L424 842 M450 824 L447 846 M472 829 L471 850" {...line} strokeWidth={5} />
    </g>
    <path d="M372 632 C400 600 600 600 628 632 C642 664 620 694 582 700 C530 712 470 712 418 700 C380 694 358 664 372 632 Z" fill={`url(#${id}check)`} {...line} />
    <path d="M384 672 C440 698 560 698 616 672" fill="none" stroke={C.ink} opacity={0.3} strokeWidth={6} />
    <path d="M438 664 C446 648 484 648 494 664 C502 688 492 712 466 714 C440 712 430 688 438 664 Z" fill={C.trim} {...line} />
  </g>
);

/** One breaking wave of hair; three of them, large to small, spell "Wang Sam". */
const Crest: React.FC<{ x: number; y: number; s: number; tilt: number; id: string }> = ({ x, y, s, tilt, id }) => (
  <g transform={`translate(${x} ${y}) rotate(${tilt}) scale(${s})`}>
    <path
      d="M-72 60 C-96 -40 -60 -150 50 -176 C128 -192 182 -150 176 -96 C172 -62 134 -50 114 -72 C102 -88 114 -106 130 -102 C116 -126 78 -122 62 -92 C44 -56 58 0 92 60 Z"
      fill={`url(#${id}crest)`} {...line} strokeWidth={7 / s}
    />
    <path d="M-42 30 C-52 -40 -24 -112 44 -140 M-6 34 C-14 -20 0 -70 30 -104" fill="none" stroke="#fff" opacity={0.28} strokeWidth={9 / s} strokeLinecap="round" />
  </g>
);

const BROWS: Record<Mood, [string, string]> = {
  calm: ["M-34 4 C-14 -10 14 -10 32 2", "M-32 2 C-14 -10 14 -10 34 4"],
  happy: ["M-34 0 C-14 -22 14 -22 32 -4", "M-32 -4 C-14 -22 14 -22 34 0"],
  surprised: ["M-32 -16 C-12 -38 14 -38 32 -22", "M-32 -22 C-14 -38 12 -38 32 -16"],
  thinking: ["M-34 10 C-14 0 14 0 32 10", "M-32 -14 C-12 -34 14 -32 34 -12"],
  sad: ["M-34 16 C-18 0 6 -14 30 -16", "M-30 -16 C-6 -14 18 0 34 16"],
  determined: ["M-34 -14 C-14 -14 12 -2 32 14", "M-32 14 C-12 -2 14 -14 34 -14"],
};

const REST: Record<Mood, React.ReactNode> = {
  calm: <path d="M-34 -2 C-14 16 14 16 34 -4" fill="none" {...line} />,
  happy: (
    <g>
      <path d="M-46 -12 C-20 -2 20 -2 46 -14 C42 30 18 44 -2 44 C-24 44 -42 26 -46 -12 Z" fill={C.mouth} {...line} />
      <path d="M-36 -5 C-14 2 14 2 36 -7 L32 8 C12 15 -12 15 -32 9 Z" fill={C.teeth} />
      <path d="M-24 33 C-12 20 12 20 22 32 C10 42 -10 42 -24 33 Z" fill={C.tongue} />
    </g>
  ),
  surprised: <ellipse cx={0} cy={12} rx={19} ry={26} fill={C.mouth} {...line} />,
  thinking: <path d="M-22 8 C-8 0 8 4 26 -4" fill="none" {...line} />,
  sad: <path d="M-30 18 C-14 0 14 0 30 18" fill="none" {...line} />,
  determined: <path d="M-32 6 C-10 10 14 6 36 -8" fill="none" {...line} />,
};

const TALK: Record<Exclude<Mouth, "smile">, React.ReactNode> = {
  half: <path d="M-26 -2 C-10 -8 10 -8 26 -2 C22 14 10 18 0 18 C-10 18 -22 14 -26 -2 Z" fill={C.mouth} {...line} />,
  open: (
    <g>
      <path d="M-32 -6 C-12 -14 12 -14 32 -6 C30 24 16 36 0 36 C-16 36 -30 24 -32 -6 Z" fill={C.mouth} {...line} />
      <path d="M-18 27 C-8 16 8 16 18 27 C8 34 -8 34 -18 27 Z" fill={C.tongue} />
    </g>
  ),
  wide: (
    <g>
      <path d="M-42 -8 C-16 -18 16 -18 42 -8 C40 32 20 48 0 48 C-20 48 -40 32 -42 -8 Z" fill={C.mouth} {...line} />
      <path d="M-33 -6 C-12 -13 12 -13 33 -6 L30 5 C10 0 -10 0 -30 5 Z" fill={C.teeth} />
      <path d="M-24 36 C-12 22 12 22 24 36 C12 46 -12 46 -24 36 Z" fill={C.tongue} />
    </g>
  ),
};

const FACE = "M320 400 C318 280 400 236 500 236 C600 236 682 280 680 400 C682 500 640 566 572 604 C528 626 472 626 428 604 C360 566 318 500 320 400 Z";

const Eye: React.FC<{ x: number; mood: Mood; shut: number; turn: number; clip: string }> = ({ x, mood, shut, turn, clip }) => {
  const big = mood === "surprised" ? 1.14 : 1;
  const gazeX = turn * 9 + (mood === "thinking" ? 9 : 0);
  const gazeY = mood === "thinking" ? -14 : mood === "sad" ? 8 : 3;
  const lid = mood === "sad" ? 0.22 : mood === "determined" ? 0.16 : 0;
  const cover = Math.max(shut, lid);
  if (shut >= 0.95) {
    return <path d={`M${x - 36} 436 C${x - 16} 456 ${x + 16} 456 ${x + 36} 436`} fill="none" {...line} strokeWidth={9} />;
  }
  return (
    <g transform={`translate(${x} 432) scale(${big})`}>
      <clipPath id={clip}><ellipse rx={35} ry={45} /></clipPath>
      <ellipse rx={35} ry={45} fill={C.eyeWhite} />
      <g clipPath={`url(#${clip})`}>
        <ellipse cx={gazeX} cy={gazeY} rx={mood === "surprised" ? 19 : 25} ry={mood === "surprised" ? 25 : 34} fill={C.iris} />
        <ellipse cx={gazeX} cy={gazeY + 2} rx={13} ry={19} fill={C.ink} />
        <ellipse cx={gazeX} cy={gazeY + 22} rx={14} ry={7} fill="#C98142" opacity={0.75} />
        <circle cx={gazeX + 9} cy={gazeY - 15} r={8} fill="#fff" />
        <rect x={-40} y={-48} width={80} height={94 * cover} fill={C.skin} />
      </g>
      <path d={`M-38 ${-14 + 60 * cover} C-30 ${-52 + 86 * cover} 30 ${-52 + 86 * cover} 38 ${-14 + 60 * cover}`} fill="none" {...line} strokeWidth={10} />
    </g>
  );
};

const Head: React.FC<Required<Pick<NongWangProps, "mood" | "mouth" | "blink" | "turn" | "hairSway">> & { id: string }> = ({
  mood, mouth, blink, turn, hairSway, id,
}) => {
  const face = turn * 34;
  // The far eye closes up on the nose as the head turns.
  const eyeL = 418 + face + (turn < 0 ? -turn * 8 : 0);
  const eyeR = 582 + face - (turn > 0 ? turn * 8 : 0);
  const talking = mouth !== "smile";
  return (
    <g>
      <path d="M322 380 C276 420 282 520 322 566 L420 560 L420 380 Z M678 380 C724 420 718 520 678 566 L580 560 L580 380 Z" fill={C.hair} {...line} />
      <path d="M452 580 L452 660 C480 676 520 676 548 660 L548 580 Z" fill={C.skinShade} {...line} />
      {[-1, 1].map((s) => (
        <g key={s} transform={`translate(${500 + s * 184 - turn * 14} 446)`}>
          <ellipse rx={33} ry={42} fill={C.skin} {...line} />
          <path d={`M${s * 10} -18 C${s * -10} -10 ${s * -8} 14 ${s * 6} 18`} fill="none" stroke={C.skinShade} strokeWidth={7} strokeLinecap="round" />
        </g>
      ))}
      <path d={FACE} fill={`url(#${id}face)`} {...line} />
      <clipPath id={`${id}clip`}><path d={FACE} /></clipPath>
      <g clipPath={`url(#${id}clip)`} opacity={0.5} fill={C.blush}>
        <ellipse cx={376 + face} cy={516} rx={32} ry={19} />
        <ellipse cx={624 + face} cy={516} rx={32} ry={19} />
      </g>
      <g transform={`translate(${face} 0)`}>
        <path d={`M${492 + turn * 10} 488 C${500 + turn * 16} 500 ${512 + turn * 12} 498 ${514 + turn * 10} 488`} fill="none" stroke={C.skinShade} strokeWidth={8} strokeLinecap="round" />
        <g transform={`translate(${502 + turn * 8} 542)`}>{talking ? TALK[mouth] : REST[mood]}</g>
      </g>
      <Eye x={eyeL} mood={mood} shut={blink} turn={turn} clip={`${id}eL`} />
      <Eye x={eyeR} mood={mood} shut={blink} turn={turn} clip={`${id}eR`} />
      <Hair turn={turn} sway={hairSway} id={id} />
      <path d={BROWS[mood][0]} transform={`translate(${eyeL} 362)`} fill="none" stroke={C.ink} strokeWidth={13} strokeLinecap="round" />
      <path d={BROWS[mood][1]} transform={`translate(${eyeR} 362)`} fill="none" stroke={C.ink} strokeWidth={13} strokeLinecap="round" />
      {mood === "surprised" ? (
        <path d="M728 300 L774 276 M736 340 L790 338 M712 262 L742 220" {...line} strokeWidth={10} stroke={C.trim} />
      ) : null}
      {mood === "sad" ? (
        <path d="M690 360 C672 392 672 412 690 416 C708 412 708 392 690 360 Z" fill="#8FD3E8" {...line} strokeWidth={5} />
      ) : null}
    </g>
  );
};

const Hair: React.FC<{ turn: number; sway: number; id: string }> = ({ turn, sway, id }) => (
  <g transform={`translate(${turn * 10} 0)`}>
    <Crest x={600} y={236} s={0.5} tilt={14 + sway * 1.5} id={id} />
    <Crest x={516} y={222} s={0.72} tilt={5 + sway * 1.2} id={id} />
    <Crest x={410} y={236} s={0.98} tilt={-5 + sway} id={id} />
    <path
      d="M306 440 C292 330 330 220 430 196 C540 176 650 210 684 310 C698 352 698 400 694 440 C684 426 676 404 672 372 C650 366 628 350 612 324 C592 344 566 350 540 340 C520 332 506 318 498 300 C470 340 420 352 372 344 C346 364 330 398 326 432 C320 438 312 442 306 440 Z"
      fill={`url(#${id}cap)`} {...line}
    />
    <path d="M352 300 C368 256 400 232 446 222 M560 216 C606 226 640 256 654 300" fill="none" stroke="#fff" opacity={0.2} strokeWidth={10} strokeLinecap="round" />
  </g>
);

const Defs: React.FC<{ id: string; light?: NongWangProps["light"] }> = ({ id, light }) => {
  const g = (name: string, from: string, to: string, extra: React.SVGProps<SVGLinearGradientElement> = { x1: 0, y1: 0, x2: 0.4, y2: 1 }) => (
    <linearGradient id={id + name} {...(extra as object)}>
      <stop offset="0" stopColor={from} />
      <stop offset="1" stopColor={to} />
    </linearGradient>
  );
  return (
    <defs>
      {g("face", "#F6C197", "#E39B6E")}
      {g("cap", C.hairLight, C.hair)}
      {g("crest", C.hairTip, C.hair, { x1: 0.7, y1: 0, x2: 0.3, y2: 0.95 })}
      {g("shirt", "#3D5AAE", C.shirtShade)}
      {g("shorts", "#F4E7CB", C.shortsShade)}
      {g("shoe", "#2BA9AB", C.shoeShade)}
      {g("pack", C.pack, C.packShade)}
      <pattern id={`${id}check`} width={44} height={44} patternUnits="userSpaceOnUse" patternTransform="rotate(8)">
        <rect width={44} height={44} fill={C.scarfC} />
        <rect width={22} height={22} fill={C.scarfB} />
        <rect x={22} y={22} width={22} height={22} fill={C.scarfA} />
        <path d="M0 11 H44 M0 33 H44" stroke="#fff" opacity={0.35} strokeWidth={2} />
      </pattern>
      {light ? (
        <filter id={`${id}light`} x="-5%" y="-5%" width="110%" height="110%" colorInterpolationFilters="sRGB">
          <feFlood floodColor={light.tint} floodOpacity={light.amount} result="t" />
          <feBlend in="t" in2="SourceGraphic" mode="multiply" result="m" />
          <feComposite in="m" in2="SourceAlpha" operator="in" result="lit" />
          <feOffset in="SourceAlpha" dx={-light.side * 9} dy={7} result="o" />
          <feComposite in="SourceAlpha" in2="o" operator="out" result="edge" />
          <feFlood floodColor={light.rim} floodOpacity={0.95} />
          <feComposite in2="edge" operator="in" result="rim" />
          <feGaussianBlur in="rim" stdDeviation={1.2} result="soft" />
          <feMerge><feMergeNode in="lit" /><feMergeNode in="soft" /></feMerge>
        </filter>
      ) : null}
    </defs>
  );
};

export const NongWang: React.FC<NongWangProps> = ({
  mood = "calm", mouth = "smile", blink = 0, turn = 0, headTilt = 0, headDrop = 0, hairSway = 0, bodyTilt = 0, bob = 0,
  armL = [8, 6], armR = [8, 6], handL = "relaxed", handR = "relaxed",
  feet = 0, legL = 0, legR = 0, liftL = 0, liftR = 0, light, only, style, viewBox,
}) => {
  // useId has colons, which url(#...) cannot take.
  const id = `nw${useId().replace(/\W/g, "")}`;
  const show = (part: NonNullable<NongWangProps["only"]>) => !only || only === part;
  return (
    <svg viewBox={viewBox ?? `0 0 ${CANVAS.width} ${CANVAS.height}`} style={{ overflow: "visible", display: "block", ...style }}>
      <Defs id={id} light={light} />
      <g filter={light ? `url(#${id}light)` : undefined}>
        {show("leg") ? (
          <>
            <Leg x={444} angle={legL} lift={liftL} flip={feet === 1 ? -1 : 1} id={id} />
            {only ? null : <Leg x={556} angle={legR} lift={liftR} flip={feet === -1 ? 1 : -1} id={id} />}
          </>
        ) : null}
        <g transform={`translate(0 ${bob}) ${rot(bodyTilt, 500, 960)}`}>
          {show("pack") ? <Pack id={id} /> : null}
          {show("body") ? <Torso id={id} /> : null}
          {show("arm") ? (
            <>
              <Arm side={-1} pose={armL} hand={handL} id={id} />
              {only ? null : <Arm side={1} pose={armR} hand={handR} id={id} />}
            </>
          ) : null}
          <g transform={`translate(0 ${headDrop}) ${rot(headTilt, 500, 620)}`}>
            {show("head") ? <Head mood={mood} mouth={mouth} blink={blink} turn={turn} hairSway={hairSway} id={id} /> : null}
            {only === "hair" ? <Hair turn={0} sway={0} id={id} /> : null}
          </g>
          {show("scarf") ? <Scarf id={id} sway={hairSway * 1.5} /> : null}
        </g>
      </g>
    </svg>
  );
};
