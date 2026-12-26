import { random } from "remotion";

/** Timing below is in frames at 30 fps, measured on or tuned from limited-animation references. */

export type Span = [from: number, to: number];
export type Mouth = "smile" | "half" | "open" | "wide";

const inside = (frame: number, spans: Span[]) => spans.some(([a, b]) => frame >= a && frame < b);

/** Flap the mouth while someone speaks: closed, half, open, half every 4-5 frames, a new width each time. */
export const talk = (frame: number, spans: Span[], seed = "talk"): Mouth => {
  const span = spans.find(([a, b]) => frame >= a && frame < b);
  if (!span) return "smile";
  let start = span[0];
  for (let i = 0; ; i++) {
    const length = random(`${seed}-len-${span[0]}-${i}`) < 0.2 ? 5 : 4;
    if (frame < start + length) {
      const peak: Mouth = random(`${seed}-peak-${span[0]}-${i}`) < 0.4 ? "wide" : "open";
      return (["smile", "half", peak, "half", "half"] as const)[frame - start];
    }
    start += length;
  }
};

/** 0 = open, 1 = shut. One 4-frame blink at a random point in every 2.6-second window. */
export const blink = (frame: number, seed = "blink"): number => {
  const window = 78;
  const n = Math.floor(frame / window);
  const at = n * window + 8 + Math.floor(random(`${seed}-${n}`) * (window - 20));
  return [0.6, 1, 1, 0.5][frame - at] ?? 0;
};

/** Two sines that never line up, so an idle head drifts without looping visibly. Range about -1..1. */
export const drift = (frame: number, seconds = 2.4, phase = 0): number =>
  0.65 * Math.sin((frame / 30 / seconds) * 2 * Math.PI + phase) +
  0.35 * Math.sin((frame / 30 / (seconds * 0.61)) * 2 * Math.PI + phase * 2.3);

export interface Walk {
  bob: number;
  sway: number;
  legL: number;
  legR: number;
  liftL: number;
  liftR: number;
  armL: number;
  armR: number;
}

/** One stride (two steps) every 16 frames: 3.75 bobs a second. `amount` 0..1 fades the walk in and out. */
export const walk = (frame: number, amount: number): Walk => {
  const p = (frame / 16) * 2 * Math.PI;
  return {
    bob: -Math.abs(Math.sin(p)) * 16 * amount,
    sway: Math.sin(p) * 1.8 * amount,
    legL: Math.sin(p) * 17 * amount,
    legR: -Math.sin(p) * 17 * amount,
    liftL: Math.max(0, Math.cos(p)) * 26 * amount,
    liftR: Math.max(0, -Math.cos(p)) * 26 * amount,
    armL: -Math.sin(p) * 20 * amount,
    armR: Math.sin(p) * 20 * amount,
  };
};

export const speaking = inside;
