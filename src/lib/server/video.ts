import "server-only";
import { Problem } from "./ai";
import { readKey } from "./keys";

// Veo 3 Fast, the stable GA video model in the Gemini API: 8 seconds, 720p, $0.15/second.
// Preview models were shut down in October 2026; keep to GA model ids here.
const model = "veo-3.0-fast-generate-001";
const base = "https://generativelanguage.googleapis.com/v1beta";

/**
 * Makes one short video with Veo and returns it as base64 MP4.
 * Video generation is a long-running operation: start, poll, download.
 */
export async function video(prompt: string, aspectRatio: "16:9" | "9:16", signal: AbortSignal): Promise<string> {
  const key = await readKey("gemini");
  if (!key) throw new Problem("Add your Google Gemini key in Settings to make videos.", 503);
  const auth = { "x-goog-api-key": key };

  const started = await fetch(`${base}/models/${model}:predictLongRunning`, {
    method: "POST",
    headers: { ...auth, "Content-Type": "application/json" },
    body: JSON.stringify({
      instances: [{ prompt }],
      parameters: { aspectRatio, resolution: "720p" },
    }),
    signal,
  });
  if (!started.ok) {
    console.error("Veo start", started.status, await started.text());
    if (started.status === 401 || started.status === 403) throw new Problem("Google didn’t accept that key. Check it in Settings.", 400);
    if (started.status === 429) throw new Problem("The video service is busy right now. Wait a minute and try again.");
    throw new Problem("The video service wouldn’t start. Try again in a moment.");
  }
  const name = (await started.json()).name;
  if (!name) throw new Problem("The video service wouldn’t start. Try again in a moment.");

  // Polling: usually one to three minutes for eight seconds of video.
  const deadline = Date.now() + 8 * 60_000;
  for (;;) {
    if (Date.now() > deadline) throw new Problem("The video is taking too long. Try again in a moment.");
    await new Promise((resolve, reject) => {
      const timer = setTimeout(resolve, 5000);
      signal.addEventListener("abort", () => { clearTimeout(timer); reject(new DOMException("Aborted", "AbortError")); }, { once: true });
    });
    const status = await fetch(`${base}/${name}`, { headers: auth, signal }).catch(() => null);
    if (!status?.ok) continue;
    const operation = await status.json();
    if (!operation.done) continue;
    if (operation.error) {
      console.error("Veo operation", operation.error);
      throw new Problem("The video service couldn’t make that. Try a simpler brief.");
    }
    const uri = operation.response?.generateVideoResponse?.generatedSamples?.[0]?.video?.uri;
    if (!uri) throw new Problem("The video service didn’t return a video. Try again.");
    const download = await fetch(uri, { headers: auth, signal });
    if (!download.ok) throw new Problem("The video was made but couldn’t be fetched. Try again.");
    const bytes = Buffer.from(await download.arrayBuffer());
    return bytes.toString("base64");
  }
}
