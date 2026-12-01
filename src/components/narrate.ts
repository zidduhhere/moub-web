"use client";

import type { Reel } from "@/lib/reel";
import { fitSeconds, freshAudio, narration, spoken, type Voice } from "@/lib/voice";
import { api } from "./api";

/**
 * Records every scene that needs it, one at a time, and lengthens scenes to fit.
 * `onScene` is given the video after each one, so finished narration is kept if a later one fails.
 */
export async function narrate(reel: Reel, voice: Voice, signal: AbortSignal, onScene: (next: Reel) => void = () => {}): Promise<Reel> {
  let current: Reel = { ...reel, voice };
  for (const scene of reel.scenes) {
    const text = narration(scene);
    if (!text || freshAudio(scene, voice)) continue;
    const { audio, seconds } = await api<{ audio: string; seconds: number }>("/api/speak", { text, ...voice }, signal);
    current = {
      ...current,
      scenes: current.scenes.map((s) => (s.id === scene.id
        ? { ...s, seconds: fitSeconds(s.seconds, seconds), audio: { data: `data:audio/wav;base64,${audio}`, seconds, said: spoken(voice, text) } }
        : s)),
    };
    onScene(current);
  }
  return current;
}
