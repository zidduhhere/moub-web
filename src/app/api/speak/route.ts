import { languages, maxNarration, speakers, wavSeconds } from "@/lib/voice";
import { clip, guarded, Problem, readJson, textToSpeech } from "@/lib/server/ai";

/** One scene's narration from Sarvam. */
export function POST(request: Request) {
  return guarded(request, "application/json", async () => {
    const body = await readJson(request, 5_000);
    const text = clip(body.text, maxNarration);
    const language = clip(body.language, 10), speaker = clip(body.speaker, 20);
    if (!text) throw new Problem("Give the voice something to say.", 400);
    if (!Object.hasOwn(languages, language) || !Object.hasOwn(speakers, speaker)) throw new Problem("Choose a voice first.", 400);
    const audio = await textToSpeech(text, language, speaker, request.signal);
    return { audio, seconds: wavSeconds(audio) };
  });
}
