import { intakeFields, parseExtraction } from "@/lib/brand";
import { chat, clip, guarded, Problem, readJson } from "@/lib/server/ai";
import { intakePrompt } from "@/lib/server/skills";

/** Reads a description (or one answer) into brand fields. */
export function POST(request: Request) {
  return guarded(request, "application/json", async () => {
    const body = await readJson(request);
    const transcript = clip(body.text, 6000);
    if (!transcript) throw new Problem("Say or type something first.", 400);
    const focus = intakeFields.find((f) => f === body.focus);
    const system = focus
      ? `${intakePrompt}\nThe transcript is the person's answer to a single question about "${focus}". Fill only that key; leave the others null. A short plain answer such as "Sunday Studio" is a valid name.`
      : intakePrompt;
    const extraction = parseExtraction(await chat(system, transcript, { maxTokens: 1024 }));
    if (!extraction) throw new Problem("I couldn’t read that. Try again.");
    return { extraction };
  });
}
