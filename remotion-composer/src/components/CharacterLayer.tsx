import React from "react";
import { Video } from "@remotion/media";
import { AbsoluteFill, useVideoConfig } from "remotion";
import { resolveAsset } from "../lib/resolveAsset";

/** A pre-rendered character clip with an alpha channel (VP9 WebM or ProRes 4444), drawn over a cut. */
export interface CutCharacter {
  /** 1080x1920 clip, whole body about 1280px tall, feet centred 60px above the bottom edge. */
  src: string;
  /** Defaults to "right" in landscape and "center" in portrait. */
  side?: "left" | "right" | "center";
  /** Height of the standing character, head to feet, as a fraction of the frame height. */
  height?: number;
  /** Repeat the clip until the cut ends. Defaults to true. */
  loop?: boolean;
  source_in_seconds?: number;
}

export interface Box {
  left: number;
  top: number;
  width: number;
  height: number;
}

const CLIP_ASPECT = 1080 / 1920;
const FEET_FROM_BOTTOM = 60 / 1920;
// The arms need the width of the canvas, so the body fills only two thirds of its height.
const BODY_HEIGHT = 1280 / 1920;

/** Where the character stands, and the area left over for the cut's text or chart. */
export const layoutCharacter = (
  character: CutCharacter,
  frameWidth: number,
  frameHeight: number,
): { character: Box; content: Box } => {
  const portrait = frameHeight > frameWidth;
  const side = character.side ?? (portrait ? "center" : "right");
  const height = Math.round((frameHeight * (character.height ?? (portrait ? 0.5 : 0.78))) / BODY_HEIGHT);
  const width = Math.round(height * CLIP_ASPECT);
  const margin = Math.round(frameWidth * 0.02);
  const left =
    side === "left" ? margin : side === "right" ? frameWidth - margin - width : Math.round((frameWidth - width) / 2);
  // The transparent headroom of a tall clip may reach past the top of the frame.
  const box = { left, top: frameHeight - height, width, height };
  const headTop = frameHeight - Math.round(height * (FEET_FROM_BOTTOM + BODY_HEIGHT));

  if (portrait || side === "center") {
    // Text above the character's head, clear of the platform UI at the top.
    const top = Math.round(frameHeight * 0.0625);
    const sideGap = Math.round(frameWidth * 0.055);
    return {
      character: box,
      content: { left: sideGap, top, width: frameWidth - 2 * sideGap, height: Math.max(0, headTop - top) },
    };
  }
  const top = Math.round(frameHeight * 0.083);
  const contentLeft = side === "left" ? left + width + margin : margin;
  const contentRight = side === "left" ? frameWidth - margin : left - margin;
  return {
    character: box,
    // The bottom fifth stays free for captions.
    content: { left: contentLeft, top, width: Math.max(0, contentRight - contentLeft), height: Math.round(frameHeight * 0.8) - top },
  };
};

export const CharacterLayer: React.FC<{ character: CutCharacter }> = ({ character }) => {
  const { fps, width, height } = useVideoConfig();
  const box = layoutCharacter(character, width, height).character;
  const shadowHeight = box.height * 0.028;

  return (
    <AbsoluteFill style={{ pointerEvents: "none" }}>
      {/* The clip carries no floor shadow, so the same render works on any background. */}
      <div
        style={{
          position: "absolute",
          left: box.left + box.width * 0.22,
          top: box.top + box.height * (1 - FEET_FROM_BOTTOM) - shadowHeight / 2,
          width: box.width * 0.56,
          height: shadowHeight,
          background: "radial-gradient(closest-side, rgba(0,0,0,0.38), rgba(0,0,0,0))",
        }}
      />
      <Video
        src={resolveAsset(character.src)}
        muted
        loop={character.loop ?? true}
        trimBefore={Math.round((character.source_in_seconds ?? 0) * fps)}
        style={{ position: "absolute", ...box, objectFit: "contain" }}
      />
    </AbsoluteFill>
  );
};
