// Sarvam narration for studio videos: who can speak, what is said, and how long it takes. Pure.
import type { Scene } from "./reel.ts";

export const languages = { "en-IN": "English", "ml-IN": "Malayalam" } as const;
export type Language = keyof typeof languages;
/** Sarvam bulbul:v3 voices. */
export const speakers = { priya: "Priya", ritu: "Ritu", shubh: "Shubh", aditya: "Aditya" } as const;
export type Speaker = keyof typeof speakers;
export type Voice = { language: Language; speaker: Speaker };
/** `said` records the words and voice the audio was made from. */
export type SceneAudio = { data: string; seconds: number; said: string };

export const defaultVoice: Voice = { language: "en-IN", speaker: "priya" };
export const maxNarration = 300;

/** What the voice reads for a scene: its own words, or the words on screen. */
export function narration(scene: Pick<Scene, "title" | "caption" | "voiceover">) {
  const own = scene.voiceover.trim();
  if (own) return own.slice(0, maxNarration);
  const lines = [scene.title.trim(), scene.caption.trim()].filter(Boolean);
  return lines.map((line, i) => (i < lines.length - 1 && !/[.!?…]$/.test(line) ? `${line}.` : line)).join(" ").slice(0, maxNarration);
}

export const spoken = (voice: Voice, text: string) => `${voice.language}|${voice.speaker}|${text}`;

/** The scene's audio, if it still matches what should be said. */
export const freshAudio = (scene: Scene, voice: Voice | null) =>
  voice && scene.audio && scene.audio.said === spoken(voice, narration(scene)) ? scene.audio : null;

/** A scene long enough for its narration and a short breath, in half seconds. */
export const fitSeconds = (seconds: number, audio: number) => Math.min(20, Math.max(seconds, Math.ceil((audio + 0.3) * 2) / 2));

/** The length of a base64 WAV, or 0 if it isn't one. */
export function wavSeconds(base64: string) {
  try {
    const head = Uint8Array.from(atob(base64.slice(0, 400)), (c) => c.charCodeAt(0));
    const view = new DataView(head.buffer);
    const tag = (at: number) => String.fromCharCode(...head.subarray(at, at + 4));
    if (tag(0) !== "RIFF" || tag(8) !== "WAVE") return 0;
    let rate = 0;
    // Walk the chunks to the format and the sound itself.
    for (let at = 12; at + 8 <= head.length; ) {
      const size = view.getUint32(at + 4, true);
      if (tag(at) === "fmt ") rate = view.getUint32(at + 16, true);
      if (tag(at) === "data") {
        const total = Math.floor((base64.replace(/=+$/, "").length * 3) / 4) - (at + 8);
        return rate ? Math.round((Math.min(size, total) / rate) * 100) / 100 : 0;
      }
      at += 8 + size + (size % 2);
    }
  } catch {}
  return 0;
}
