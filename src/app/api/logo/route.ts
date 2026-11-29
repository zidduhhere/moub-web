import { facts } from "@/lib/brand";
import { chat, clip, guarded, images, Problem, readBrand, readJson } from "@/lib/server/ai";
import { imageFinish, logoPrompt } from "@/lib/server/skills";

const styles = ["symbol", "wordmark", "monogram", "emblem"];

/** Wispr writes the brief, then an image model draws three concepts. */
export function POST(request: Request) {
  return guarded(request, "application/json", async () => {
    const body = await readJson(request);
    const brand = readBrand(body.brand);
    const style = styles.find((s) => s === body.style);
    if (!brand.name || !style) throw new Problem("Add your brand name first.", 400);
    const direction = clip(body.direction, 300);
    const refine = clip(body.refine, 300);
    const brief = [
      `Style: ${style}`,
      `Brand:\n${facts(brand)}`,
      direction && `Creative direction from the person: ${direction}`,
      refine && `Refinement requested: ${refine}`,
    ].filter(Boolean).join("\n");
    const prompt = await chat(logoPrompt, brief);
    return { images: await images(`${prompt} ${imageFinish}`, { count: 3, aspect: "1:1", transparent: true, signal: request.signal }) };
  });
}
