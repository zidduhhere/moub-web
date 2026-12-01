// A short video made from scenes, drawn by Remotion in the browser. Pure data and checks.
import { normalizeHex, textOn, type Brand } from "./brand.ts";
import type { VideoScript } from "./pipelines.ts";
import { languages, speakers, type SceneAudio, type Voice } from "./voice.ts";

export const fps = 30;
export const maxScenes = 6;
export const templates = { bold: "Bold", photo: "Photo" } as const;
export type Template = keyof typeof templates;
export const ratios = {
  vertical: { label: "Vertical 9:16", width: 720, height: 1280 },
  landscape: { label: "Landscape 16:9", width: 1280, height: 720 },
} as const;
export type Ratio = keyof typeof ratios;

/** `image` is a data URL held by the video itself, so deleting a project never breaks it. */
export type Scene = {
  id: string; title: string; caption: string; image: string | null; seconds: number;
  /** What the voice says, when it differs from the words on screen. */
  voiceover: string; audio: SceneAudio | null;
};
export type Reel = {
  id: string; name: string; template: Template; ratio: Ratio;
  background: string; text: string; accent: string; showLogo: boolean;
  /** Null for a silent video. */
  voice: Voice | null;
  scenes: Scene[]; updatedAt: number;
};

export const newScene = (title = "", caption = ""): Scene => ({
  id: crypto.randomUUID(), title, caption, image: null, seconds: 3, voiceover: "", audio: null,
});

export function newReel(brand: Brand, template: Template): Reel {
  const background = normalizeHex(brand.palette[0] ?? "") ?? "#121212";
  const text = textOn(background);
  const accent = brand.palette.map((c) => normalizeHex(c)).find((c) => c && c !== background && c !== text) ?? "#CC6039";
  return {
    id: crypto.randomUUID(), name: `${brand.name || "My"} video`.slice(0, 80), template, ratio: "vertical",
    background, text, accent, showLogo: Boolean(brand.logo), voice: null, updatedAt: Date.now(),
    scenes: [
      newScene(brand.name.slice(0, 80), brand.tagline.slice(0, 140)),
      newScene(brand.offering.slice(0, 80) || "What we do", brand.audience ? `For ${brand.audience}`.slice(0, 140) : ""),
    ],
  };
}

/**
 * The video made when Gemini isn't available: one scene for each line of Rhea's script
 * that's meant to be read, or the brand's own words when there's no script.
 */
export function reelFromScript(brand: Brand, script: VideoScript | null, { id, name, ratio }: { id: string; name: string; ratio: Ratio }): Reel {
  const base = { ...newReel(brand, "bold"), id, name: name.slice(0, 80), ratio };
  const spoken = (script?.frames ?? [])
    .map((f) => ({ at: f.at, line: f.line.replace(/^caption:\s*/i, "").replace(/^["“]|["”]$/g, "").trim() }))
    .filter((f) => f.line)
    .slice(0, maxScenes);
  if (!spoken.length) return base;
  // Each scene lasts until the next line is due; the first also covers any quiet opening.
  const scenes = spoken.map((f, i) => {
    const until = spoken[i + 1]?.at ?? script!.duration;
    const seconds = Math.min(8, Math.max(2, until - (i ? f.at : 0)));
    return { ...newScene(f.line.slice(0, 80), f.line.length > 80 ? f.line.slice(80, 220) : ""), seconds: Math.round(seconds * 2) / 2 };
  });
  return { ...base, scenes };
}

export const sceneFrames = (scene: Scene) => Math.round(scene.seconds * fps);
export const reelFrames = (reel: Reel) => reel.scenes.reduce((sum, s) => sum + sceneFrames(s), 0);
export const sceneStarts = (reel: Reel) =>
  reel.scenes.map((_, i) => reel.scenes.slice(0, i).reduce((sum, s) => sum + sceneFrames(s), 0));

const words = (v: unknown, max: number) => (typeof v === "string" ? v.slice(0, max) : "");

function readAudio(input: unknown): SceneAudio | null {
  const a = (input ?? {}) as Record<string, unknown>;
  const seconds = Number(a.seconds);
  return typeof a.data === "string" && a.data.startsWith("data:audio/") && typeof a.said === "string" && seconds > 0
    ? { data: a.data, seconds, said: a.said } : null;
}

function readVoice(input: unknown): Voice | null {
  const v = (input ?? {}) as Record<string, unknown>;
  return typeof v.language === "string" && Object.hasOwn(languages, v.language) && typeof v.speaker === "string" && Object.hasOwn(speakers, v.speaker)
    ? { language: v.language, speaker: v.speaker } as Voice : null;
}

/** Reads saved videos, dropping what can't be used. */
export function parseReels(input: unknown): Reel[] {
  return (Array.isArray(input) ? input : []).flatMap((raw): Reel[] => {
    const r = (raw ?? {}) as Record<string, unknown>;
    const scenes = (Array.isArray(r.scenes) ? r.scenes : []).flatMap((rawScene): Scene[] => {
      const s = (rawScene ?? {}) as Record<string, unknown>;
      if (typeof s.id !== "string") return [];
      const seconds = Number(s.seconds);
      return [{
        id: s.id, title: words(s.title, 80), caption: words(s.caption, 140),
        image: typeof s.image === "string" && s.image.startsWith("data:image/") ? s.image : null,
        seconds: Number.isFinite(seconds) ? Math.min(20, Math.max(1, seconds)) : 3,
        voiceover: words(s.voiceover, 300), audio: readAudio(s.audio),
      }];
    }).slice(0, maxScenes);
    if (typeof r.id !== "string" || !scenes.length) return [];
    const color = (v: unknown, fallback: string) => (typeof v === "string" ? normalizeHex(v) : null) ?? fallback;
    return [{
      id: r.id, name: words(r.name, 80) || "Untitled video",
      template: r.template === "photo" ? "photo" : "bold",
      ratio: r.ratio === "landscape" ? "landscape" : "vertical",
      background: color(r.background, "#121212"), text: color(r.text, "#FFFFFF"), accent: color(r.accent, "#CC6039"),
      showLogo: r.showLogo === true, voice: readVoice(r.voice), scenes, updatedAt: Number(r.updatedAt) || 0,
    }];
  });
}
