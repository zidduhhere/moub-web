"use client";

import { fps, ratios, reelFrames } from "@/lib/reel";
import { freshAudio } from "@/lib/voice";
import { loadFont } from "./brand-fonts";
import { ReelVideo, type ReelProps } from "./reel-video";

/** Renders the video here in the browser. MP4 where the browser can make it, otherwise WebM. */
export async function exportReel(
  props: ReelProps, families: string[], signal: AbortSignal, onProgress: (share: number) => void,
): Promise<Blob> {
  // Loaded only when someone exports: the renderer is large.
  const { canRenderMediaOnWeb, renderMediaOnWeb } = await import("@remotion/web-renderer");
  const { width, height } = ratios[props.reel.ratio];
  const muted = !props.reel.scenes.some((s) => freshAudio(s, props.reel.voice));
  const choices = [{ container: "mp4", videoCodec: "h264", audioCodec: "aac" }, { container: "webm", videoCodec: "vp8", audioCodec: "opus" }] as const;
  let choice: (typeof choices)[number] | undefined;
  for (const option of choices) {
    if ((await canRenderMediaOnWeb({ ...option, width, height, muted })).canRender) {
      choice = option;
      break;
    }
  }
  if (!choice) throw new Error("This browser can’t make videos. Try the latest Chrome, Firefox or Safari.");
  await Promise.allSettled(families.map(loadFont));
  const result = await renderMediaOnWeb({
    composition: { id: "reel", component: ReelVideo, defaultProps: props, durationInFrames: reelFrames(props.reel), fps, width, height },
    inputProps: props,
    ...choice,
    muted,
    signal,
    onProgress: ({ progress }) => onProgress(progress),
    // Remotion's free licence: individuals and for-profit teams of up to 3 people.
    licenseKey: "free-license",
  });
  return result.getBlob();
}
