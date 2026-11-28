import { guarded, Problem, speechToText } from "@/lib/server/ai";

/** One WAV chunk of up to 30 seconds. The browser splits longer recordings. */
export function POST(request: Request) {
  return guarded(request, "audio/wav", async () => {
    if (Number(request.headers.get("content-length")) > 1_100_000) throw new Problem("That recording is too long.", 413);
    const wav = await request.blob();
    if (wav.size > 1_100_000) throw new Problem("That recording is too long.", 413);
    return { transcript: await speechToText(wav) };
  });
}
