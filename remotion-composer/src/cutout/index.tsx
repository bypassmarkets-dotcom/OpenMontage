import React from "react";
import { Composition, registerRoot, Still } from "remotion";
import { MotionTest } from "./MotionTest";
import { Sheet } from "./Sheet";

const Root: React.FC = () => (
  <>
    <Composition id="CutoutTestVertical" component={MotionTest} width={1080} height={1920} fps={30} durationInFrames={300} />
    <Composition id="CutoutTestWide" component={MotionTest} width={1920} height={1080} fps={30} durationInFrames={300} />
    <Still id="CutoutSheet" component={Sheet} width={2400} height={4690} />
  </>
);

registerRoot(Root);
