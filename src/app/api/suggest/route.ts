import { facts, normalizeHex } from "@/lib/brand";
import { chat, clip, guarded, jsonArray, lightModel, Problem, readBrand, readJson } from "@/lib/server/ai";
import { palettePrompt, taglinePrompt, voicePreviewPrompt } from "@/lib/server/skills";

/** Wispr's written suggestions: a voice preview, palettes or taglines. */
export function POST(request: Request) {
  return guarded(request, "application/json", async () => {
    const body = await readJson(request);
    const brand = readBrand(body.brand);
    const avoid = Array.isArray(body.avoid) ? body.avoid.slice(0, 20).map((a) => clip(a, 80)) : [];
    // Colors only matter when picking colors; elsewhere the model tends to recite them.
    const user = `Brand:\n${facts({ ...brand, palette: [] })}${avoid.length ? `\nDo not repeat these: ${avoid.join(" | ")}` : ""}`;

    switch (body.kind) {
      case "voicePreview":
        return { text: await chat(voicePreviewPrompt, user, { maxTokens: 1536 }) };
      case "palettes": {
        const palettes = jsonArray(await chat(palettePrompt, user, { model: lightModel, maxTokens: 2560 })).flatMap((p) => {
          const colors = (Array.isArray(p.colors) ? p.colors : []).map(normalizeHex).filter((c) => c !== null).slice(0, 5);
          return clip(p.name) && colors.length >= 4 ? [{ name: clip(p.name, 40), colors, reason: clip(p.reason, 200) }] : [];
        });
        if (!palettes.length) throw new Problem("I couldn’t pick colors just now. Try again.");
        return { palettes: palettes.slice(0, 3) };
      }
      case "taglines": {
        const taglines = jsonArray(await chat(taglinePrompt, user, { maxTokens: 4096 })).flatMap((t) => {
          const line = clip(t.line, 200).replace(/^["“]+|["”]+$/g, "");
          return line && line.length <= 80 ? [{ line, why: clip(t.why, 200) }] : [];
        });
        if (!taglines.length) throw new Problem("I couldn’t write taglines just now. Try again.");
        return { taglines };
      }
      default:
        throw new Problem("Unsupported request.", 400);
    }
  });
}
