"use client";

import { Audio } from "@remotion/media";
import { AbsoluteFill, Img, interpolate, Sequence, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { sceneFrames, sceneStarts, type Reel, type Scene } from "@/lib/reel";
import { freshAudio } from "@/lib/voice";
import type { Fonts } from "./editor-canvas";

// The composition both the preview and the export draw. The browser renderer supports only
// some CSS, so this keeps to flexbox, transforms, opacity, radius and linear gradients,
// and orders layers back to front instead of using z-index.

export type ReelProps = { reel: Reel; fonts: Fonts; logo: string | null };

function SceneView({ scene, reel, fonts, last }: { scene: Scene; reel: Reel; fonts: Fonts; last: boolean }) {
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const unit = Math.min(width, height) / 100;
  const wide = width > height;
  const length = sceneFrames(scene);
  const enter = (delay: number) => spring({ frame: frame - delay, fps, config: { damping: 200 } });
  const rise = (delay: number) => ({ opacity: enter(delay), transform: `translateY(${(1 - enter(delay)) * 6 * unit}px)` });
  // Each scene fades out into the next; the last one holds.
  const leave = last ? 1 : interpolate(frame, [length - 8, length], [1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const photo = reel.template === "photo" && scene.image;
  const ink = photo ? "#FFFFFF" : reel.text;

  const words = (
    <div style={{ display: "flex", flexDirection: "column", gap: 3 * unit, color: ink, minWidth: 0 }}>
      <div style={{ width: 14 * unit * enter(0), height: 1.4 * unit, borderRadius: unit, backgroundColor: reel.accent }} />
      {scene.title && (
        <div style={{ ...rise(4), fontFamily: fonts.heading, fontWeight: 700, fontSize: (scene.title.length > 30 ? 8 : 11) * unit, lineHeight: 1.1 }}>
          {scene.title}
        </div>
      )}
      {scene.caption && <div style={{ ...rise(10), fontFamily: fonts.body, fontSize: 4.6 * unit, lineHeight: 1.35 }}>{scene.caption}</div>}
    </div>
  );

  if (photo) {
    return (
      <AbsoluteFill style={{ opacity: leave }}>
        <Img src={scene.image!} style={{ width: "100%", height: "100%", objectFit: "cover", transform: `scale(${interpolate(frame, [0, length], [1, 1.08])})` }} />
        <AbsoluteFill style={{ backgroundImage: "linear-gradient(to bottom, rgba(0,0,0,0) 35%, rgba(0,0,0,0.78) 100%)" }} />
        <AbsoluteFill style={{ display: "flex", flexDirection: "column", justifyContent: "flex-end", padding: 8 * unit }}>{words}</AbsoluteFill>
      </AbsoluteFill>
    );
  }
  return (
    <AbsoluteFill style={{ opacity: leave, display: "flex", flexDirection: wide ? "row" : "column", justifyContent: "center", alignItems: wide ? "center" : "stretch", gap: 6 * unit, padding: 9 * unit }}>
      {scene.image && (
        <div style={{ ...rise(0), display: "flex", width: wide ? "46%" : "100%", height: wide ? "78%" : "52%", borderRadius: 5 * unit, overflow: "hidden" }}>
          <Img src={scene.image} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
        </div>
      )}
      <div style={{ display: "flex", flexDirection: "column", width: wide && scene.image ? "48%" : "100%" }}>{words}</div>
    </AbsoluteFill>
  );
}

export function ReelVideo({ reel, fonts, logo }: ReelProps) {
  const { width, height } = useVideoConfig();
  const unit = Math.min(width, height) / 100;
  const starts = sceneStarts(reel);
  return (
    <AbsoluteFill style={{ backgroundColor: reel.background }}>
      {reel.scenes.map((scene, i) => (
        <Sequence key={scene.id} from={starts[i]} durationInFrames={sceneFrames(scene)}>
          <SceneView scene={scene} reel={reel} fonts={fonts} last={i === reel.scenes.length - 1} />
          {/* Only narration that still matches the words is played. */}
          {freshAudio(scene, reel.voice) && <Audio src={scene.audio!.data} />}
        </Sequence>
      ))}
      {reel.showLogo && logo && (
        <div style={{ position: "absolute", top: 6 * unit, left: 6 * unit, display: "flex", padding: 1.6 * unit, borderRadius: 3 * unit, backgroundColor: "#FFFFFF" }}>
          <Img src={logo} style={{ width: 13 * unit, height: 13 * unit, objectFit: "contain" }} />
        </div>
      )}
    </AbsoluteFill>
  );
}
