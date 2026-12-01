import "server-only";
import { Problem } from "./ai";
import { readKey } from "./keys";

// Gemini Omni 1.2 Flash is Google's current Gemini API video model. It uses the
// same Google AI Studio key as Gemini; there is no separate Omni key.
const model = "gemini-omni-1.2-flash";
const base = "https://generativelanguage.googleapis.com/v1beta";

type Interaction = {
  status?: string;
  error?: unknown;
  steps?: {
    type?: string;
    content?: { type?: string; mime_type?: string; data?: unknown }[];
  }[];
};

function generatedVideo(interaction: Interaction): string | null {
  for (const step of interaction.steps ?? []) {
    if (step.type !== "model_output") continue;
    for (const content of step.content ?? []) {
      if (content.type === "video" && content.mime_type === "video/mp4" && typeof content.data === "string" && content.data) {
        return content.data;
      }
    }
  }
  return null;
}

/**
 * Makes one short video with Gemini Omni and returns it as base64 MP4.
 * Omni answers synchronously through the Interactions API; eight seconds can
 * still take several minutes, so the caller's stop button can abort the wait.
 */
export async function video(prompt: string, aspectRatio: "16:9" | "9:16", signal: AbortSignal): Promise<string> {
  const key = await readKey("gemini");
  if (!key) throw new Problem("Add your Google Gemini key in Settings to make videos.", 503);

  const response = await fetch(`${base}/interactions`, {
    method: "POST",
    headers: { "x-goog-api-key": key, "Content-Type": "application/json" },
    body: JSON.stringify({
      model,
      input: prompt,
      response_format: {
        type: "video",
        aspect_ratio: aspectRatio,
        duration: "8s",
        resolution: "720p",
      },
    }),
    signal: AbortSignal.any([signal, AbortSignal.timeout(8 * 60_000)]),
  });

  if (!response.ok) {
    const detail = await response.text();
    console.error("Gemini Omni video", response.status, detail);
    if (response.status === 401 || response.status === 403 || detail.includes("API key")) {
      throw new Problem("Google didn’t accept that key. Check it in Settings.", 400);
    }
    if (response.status === 429) throw new Problem("The video service is busy right now. Wait a minute and try again.");
    throw new Problem("The video service wouldn’t start. Try again in a moment.");
  }

  const interaction = await response.json() as Interaction;
  if (interaction.error) {
    console.error("Gemini Omni video interaction", interaction.error);
    throw new Problem("The video service couldn’t make that. Try a simpler brief.");
  }
  const mp4 = generatedVideo(interaction);
  if (!mp4) {
    console.error("Gemini Omni video interaction had no MP4", interaction.status ?? "unknown");
    throw new Problem("The video service didn’t return a video. Try again.");
  }
  return mp4;
}
