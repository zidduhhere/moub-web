import { guarded, Problem, readJson } from "@/lib/server/ai";
import { keyNames, keyStatus, saveKeys, type KeyName } from "@/lib/server/keys";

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
  return response.status !== 401 && response.status !== 403;
}

/** Saves keys typed into the app. Replies with their status, never their value. */
export function POST(request: Request) {
  return guarded(request, "application/json", async () => {
    const body = await readJson(request);
    const changes: Partial<Record<KeyName, string>> = {};
    for (const name of keyNames) {
      const value = body[name];
      if (typeof value !== "string") continue;
      const key = value.trim();
      if (key && (key.length > 300 || !/^[\x21-\x7e]+$/.test(key))) throw new Problem("That doesn’t look like an API key.", 400);
      if (key && !(await accepted(name, key)))
        throw new Problem(`${name === "openrouter" ? "OpenRouter" : name === "gemini" ? "Google" : "Sarvam"} didn’t accept that key. Check it and try again.`, 400);
      changes[name] = key;
    }
    await saveKeys(changes);
    return { status: await keyStatus() };
  });
}
