import React from "react";
import { Composition } from "remotion";
import { StevenCallahanShort, STEVEN_CALLAHAN_FRAMES } from "./videos/steven-callahan/Bridge";

export const RemotionRoot: React.FC = () => (
  <>
    <Composition id="StevenCallahanShort" component={StevenCallahanShort} durationInFrames={STEVEN_CALLAHAN_FRAMES} fps={30} width={1080} height={1920} />
  </>
);
