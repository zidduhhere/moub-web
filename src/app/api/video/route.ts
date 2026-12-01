import { facts, colorRoles } from "@/lib/brand";
import { parseScript, type VideoScript } from "@/lib/pipelines";
import { chat, clip, guarded, Problem, readBrand, readJson } from "@/lib/server/ai";
import { scriptPrompt } from "@/lib/server/skills";
import { video } from "@/lib/server/video";

function jsonObject(reply: string): unknown {
  try {
    return JSON.parse(reply.slice(reply.indexOf("{"), reply.lastIndexOf("}") + 1));
  } catch {
    return null;
  }
}

/** One continuous video prompt from Rhea's storyboard. */
function videoPrompt(script: VideoScript, brandBlock: string, memory: string): string {
  const beats = script.frames
    .map((f) => `At ${f.at}s: ${f.visual}${f.line ? ` (${f.line.startsWith("Caption:") ? f.line : `"${f.line}"`})` : ""}`)
    .join(" ");
  return [
    brandBlock,
    `An 8-second video. ${script.look ? `Visual style: ${script.look}.` : ""}`,
    `Sequence: ${beats}`,
    script.voiceover && `Voiceover or audio, spoken clearly: "${script.voiceover}".`,
    memory && `Learned preferences and corrections from this person's earlier work: ${memory}. Respect them when they apply.`,
    "Quality bar: smooth professional motion graphics, one continuous look, legible correctly spelled text only where specified, no watermarks, no warped faces, no other brands' logos.",
  ].filter(Boolean).join(" ");
}

/** Rhea scripts and produces one short video. */
export function POST(request: Request) {
  return guarded(request, "application/json", async () => {
    const body = await readJson(request, 100_000);
    const brand = readBrand(body.brand);
    const brief = clip(body.brief, 2000);
    if (!brand.name || !brief) throw new Problem("Describe the video first.", 400);
    const memory = clip(body.memory, 1200);
    const brandBlock = [
      `Brand: ${brand.name}.`,
      brand.offering && `It offers: ${brand.offering}.`,
      brand.palette.length && `Brand colors throughout: ${colorRoles(brand.palette)}.`,
    ].filter(Boolean).join(" ");

    // Phase one: the script, written by the chat model. One retry if malformed.
    const user = [
      `Brand:\n${facts({ ...brand, palette: [] })}`,
      `Video brief: ${brief}`,
      memory && `Lessons learned from this person's earlier feedback:\n${memory}`,
    ].filter(Boolean).join("\n\n");
    let script: VideoScript | null = null;
    for (let attempt = 0; attempt < 2 && !script; attempt++) {
      script = parseScript(jsonObject(await chat(scriptPrompt, user, { maxTokens: 4096 })));
    }
    if (!script) throw new Problem("Rhea couldn’t shape that script. Try again.");
    // Without Gemini the browser makes the video itself and only needs the script.
    if (body.scriptOnly === true) return { script };

    // Phase two: the shoot, on the video model.
    const aspectRatio = clip(body.presetId, 40) === "video-vertical" ? "9:16" : "16:9";
    const mp4 = await video(videoPrompt(script, brandBlock, memory), aspectRatio, request.signal);
    return { script, video: mp4 };
  });
}
