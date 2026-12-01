import { guarded, Problem, readJson } from "@/lib/server/ai";
import { keyNames, looksLikeKey, type KeyName } from "@/lib/keys";

/** A free request that tells whether the service accepts the key. */
async function accepted(name: KeyName, key: string): Promise<boolean> {
  const response = await (name === "openrouter"
    ? fetch("https://openrouter.ai/api/v1/key", { headers: { Authorization: `Bearer ${key}` }, signal: AbortSignal.timeout(15_000) })
    : name === "gemini"
      ? // Listing one model is free and refuses bad keys.
        fetch("https://generativelanguage.googleapis.com/v1beta/models?pageSize=1", { headers: { "x-goog-api-key": key }, signal: AbortSignal.timeout(15_000) })
      : // An empty request: a bad key is refused before the missing file is noticed.
        fetch("https://api.sarvam.ai/speech-to-text", { method: "POST", headers: { "api-subscription-key": key }, body: new FormData(), signal: AbortSignal.timeout(15_000) })
  ).catch(() => null);
  if (!response) throw new Problem("I couldn’t check that key. Check your connection and try again.");
  if (response.status >= 500) throw new Problem("That service is having trouble. Try again in a moment.");
  // Sarvam's check is an incomplete request, so anything but a refusal passes.
  if (name === "sarvam") return response.status !== 401 && response.status !== 403;
  // Google answers a wrong key with 400. A busy (429) reply still means the key was recognised.
  return response.ok || response.status === 429;
}

/** Checks keys before the browser saves them. Nothing is stored here. */
export function POST(request: Request) {
  return guarded(request, "application/json", async () => {
    const body = await readJson(request);
    for (const name of keyNames) {
      const value = body[name];
      if (typeof value !== "string") continue;
      const key = value.trim();
      if (!looksLikeKey(key)) throw new Problem("That doesn’t look like an API key.", 400);
      if (!(await accepted(name, key)))
        throw new Problem(`${name === "openrouter" ? "OpenRouter" : name === "gemini" ? "Google" : "Sarvam"} didn’t accept that key. Check it and try again.`, 400);
    }
    return { accepted: true };
  });
}
