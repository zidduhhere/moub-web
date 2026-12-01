import "server-only";
import { emptyBrand, brandTypes, normalizeHex, reaches, differentiators, voices, type Brand } from "@/lib/brand";
import { getAuth0 } from "@/lib/auth0";
import type { KeyName } from "@/lib/keys";
import { readKey } from "./keys";

// Models match the app's TressaVoiceConfig, OpenRouterProvider and ImagePrompt.
const chatModel = "google/gemini-3.8-flash";
export const lightModel = "google/gemini-2.5-flash-lite";
const imageModels = ["openai/gpt-image-2.5-sunburst", "openai/gpt-image-2.5-flare"];
const openRouter = "https://openrouter.ai/api/v1";

/** An error whose message is safe to show. */
export class Problem extends Error {
  constructor(message: string, readonly status = 502) {
    super(message);
  }
}

async function key(name: KeyName) {
  const value = await readKey(name);
  if (!value) throw new Problem(`Add your ${name === "openrouter" ? "OpenRouter" : "Sarvam"} key in Settings to use this.`, 503);
  return value;
}

/**
 * Runs a paid route. Only this app's own pages may call it (the content type
 * forces a preflight cross-origin), and sign-in is required once Auth0 is set up.
 */
export async function guarded(request: Request, contentType: string, work: () => Promise<object>) {
  try {
    if (!request.headers.get("content-type")?.startsWith(contentType)) throw new Problem("Unsupported request.", 415);
    if (request.headers.get("sec-fetch-site") === "cross-site") throw new Problem("Not allowed.", 403);
    const auth0 = getAuth0();
    if (auth0 && !(await auth0.getSession())) throw new Problem("Sign in to continue.", 401);
    return Response.json(await work());
  } catch (error) {
    if (error instanceof Problem) return Response.json({ error: error.message }, { status: error.status });
    console.error(error);
    return Response.json({ error: "Something went wrong. Try again." }, { status: 500 });
  }
}

export async function readJson(request: Request, limit = 20_000): Promise<Record<string, unknown>> {
  const raw = await request.text();
  if (raw.length > limit) throw new Problem("That’s too long.", 413);
  try {
    return JSON.parse(raw) ?? {};
  } catch {
    throw new Problem("Unsupported request.", 400);
  }
}

export const clip = (value: unknown, max = 600) => (typeof value === "string" ? value.trim().slice(0, max) : "");

/** Takes only known, bounded fields from what the browser sent. */
export function readBrand(input: unknown): Brand {
  const b = (input ?? {}) as Record<string, unknown>;
  const known = <T extends object>(table: T, v: unknown): v is keyof T => typeof v === "string" && Object.hasOwn(table, v);
  const list = <T extends object>(table: T, v: unknown) => (Array.isArray(v) ? v.filter((x) => known(table, x)) : []);
  return {
    ...emptyBrand,
    name: clip(b.name, 80),
    type: known(brandTypes, b.type) ? b.type : null,
    offering: clip(b.offering),
    audience: clip(b.audience),
    audienceUndecided: b.audienceUndecided === true,
    reach: known(reaches, b.reach) ? b.reach : null,
    reachDetail: clip(b.reachDetail, 120),
    differentiators: list(differentiators, b.differentiators),
    voices: list(voices, b.voices).slice(0, 2),
    tagline: clip(b.tagline, 80),
    fontPairing: clip(b.fontPairing, 140) || null,
    palette: (Array.isArray(b.palette) ? b.palette : []).map(normalizeHex).filter((x) => x !== null).slice(0, 5),
  };
}

async function request(body: object) {
  const response = await fetch(`${openRouter}/chat/completions`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${await key("openrouter")}` },
    // Hidden reasoning tokens come out of max_tokens, so keep reasoning small.
    body: JSON.stringify({ model: chatModel, temperature: 0.4, reasoning: { effort: "low" }, ...body }),
    signal: AbortSignal.timeout(90_000),
  });
  if (!response.ok) {
    console.error("OpenRouter chat", response.status, await response.text());
    throw new Problem("I couldn’t reach my model. Try again in a moment.");
  }
  return (await response.json()).choices?.[0];
}

export async function chat(system: string, user: string, { model = chatModel, maxTokens = 3072 } = {}) {
  const choice = await request({
    model, max_tokens: maxTokens, messages: [{ role: "system", content: system }, { role: "user", content: user }],
  });
  const text: string = choice?.message?.content?.trim() ?? "";
  // A cut-off reply is worse than none.
  if (!text || choice.finish_reason === "length") throw new Problem("I couldn’t finish that. Try again.");
  return text;
}

/** One conversation turn that may call tools. */
export async function complete(system: string, history: object[], tools: object[]) {
  const choice = await request({ max_tokens: 4096, messages: [{ role: "system", content: system }, ...history], tools });
  const { content, tool_calls, reasoning_details } = choice?.message ?? {};
  if (!content?.trim() && !tool_calls?.length) throw new Problem("I couldn’t finish that. Try again.");
  return { role: "assistant", content: content ?? "", tool_calls, reasoning_details };
}

/** The JSON array in a model reply, or an empty one. */
export function jsonArray(reply: string): Record<string, unknown>[] {
  try {
    const items = JSON.parse(reply.slice(reply.indexOf("["), reply.lastIndexOf("]") + 1));
    return Array.isArray(items) ? items.filter((i) => i && typeof i === "object") : [];
  } catch {
    return [];
  }
}

/** Pictures as base64 PNGs. A retired model falls through to the next. */
export async function images(
  prompt: string,
  { count = 1, aspect, references = [], transparent = false, signal }:
    { count?: number; aspect: string; references?: string[]; transparent?: boolean; signal: AbortSignal },
): Promise<string[]> {
  const auth = `Bearer ${await key("openrouter")}`;
  for (const model of imageModels) {
    const response = await fetch(`${openRouter}/images`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: auth },
      body: JSON.stringify({
        model, prompt, n: count, quality: "high", aspect_ratio: aspect, output_format: "png",
        ...(transparent && { background: "transparent" }),
        ...(references.length && { input_references: references.map((url) => ({ type: "image_url", image_url: { url } })) }),
      }),
      signal: AbortSignal.any([signal, AbortSignal.timeout(280_000)]),
    });
    if (!response.ok) {
      console.error("OpenRouter images", model, response.status, await response.text());
      if (response.status === 400 || response.status === 404) continue;
      throw new Problem(`The image service replied with an error (${response.status}). Try again in a moment.`);
    }
    const data: { b64_json?: string }[] = (await response.json()).data ?? [];
    const found = data.flatMap((d) => (d.b64_json ? [d.b64_json] : []));
    if (found.length) return found;
  }
  throw new Problem("The image service didn’t return a picture. Try again.");
}

/** Narration for one scene, as a base64 WAV. */
export async function textToSpeech(text: string, language: string, speaker: string, signal: AbortSignal): Promise<string> {
  const response = await fetch("https://api.sarvam.ai/text-to-speech", {
    method: "POST",
    headers: { "Content-Type": "application/json", "api-subscription-key": await key("sarvam") },
    body: JSON.stringify({ text, target_language_code: language, model: "bulbul:v3", speaker, speech_sample_rate: 24000 }),
    signal: AbortSignal.any([signal, AbortSignal.timeout(60_000)]),
  });
  if (!response.ok) {
    console.error("Sarvam speech", response.status, await response.text());
    if (response.status === 403) throw new Problem("Sarvam didn’t accept that key. Check it in Settings.", 400);
    if (response.status === 429) throw new Problem("Your Sarvam quota is used up, or it’s busy. Try again later.", 429);
    throw new Problem("Sarvam couldn’t speak that. Try shorter, plainer words.");
  }
  const audio: unknown = (await response.json()).audios?.[0];
  if (typeof audio !== "string" || !audio) throw new Problem("Sarvam didn’t return any sound. Try again.");
  return audio;
}

/** One utterance (30 seconds at most) of 16 kHz mono WAV to English text, whatever Indian language or English was spoken. */
export async function speechToText(wav: Blob): Promise<string> {
  const form = new FormData();
  form.set("model", "saaras:v4");
  // Detect the language, and translate it to English.
  form.set("language_code", "unknown");
  form.set("mode", "translate");
  form.set("file", wav, "speech.wav");
  const response = await fetch("https://api.sarvam.ai/speech-to-text", {
    method: "POST",
    headers: { "api-subscription-key": await key("sarvam") },
    body: form,
    signal: AbortSignal.timeout(90_000),
  });
  if (!response.ok) {
    console.error("Sarvam", response.status, await response.text());
    throw new Problem("I couldn’t make that out. Try again, or type it.");
  }
  return String((await response.json()).transcript ?? "").trim();
}
