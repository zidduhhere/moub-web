import { imagePrompt, outputs, presetFor, aspectRatio, type Output } from "@/lib/creative";
import { clip, guarded, images, Problem, readBrand, readJson } from "@/lib/server/ai";

const picture = (v: unknown): v is string => typeof v === "string" && /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(v);

/** Iris draws one poster or social creative, or revises one. */
export function POST(request: Request) {
  return guarded(request, "application/json", async () => {
    const body = await readJson(request, 9_000_000);
    const brand = readBrand(body.brand);
    const brief = clip(body.brief, 2000);
    const output = typeof body.output === "string" && Object.hasOwn(outputs, body.output) ? (body.output as Output) : null;
    if (!brand.name || !brief || !output) throw new Problem("Describe what to make first.", 400);
    const logo = picture(body.logo) ? body.logo : null;
    const photos: string[] = (Array.isArray(body.photos) ? body.photos : []).filter(picture).slice(0, 3);
    const previous = picture(body.previous) ? body.previous : null;
    const change = previous ? clip(body.change, 500) : "";
    if (previous && !change) throw new Problem("Say what to change.", 400);
    const preset = presetFor(output, clip(body.presetId, 40));
    const side = (v: unknown) => (typeof v === "number" && v >= 1 && v <= 10_000 ? Math.round(v) : 0);
    const sent = (body.shape ?? {}) as Record<string, unknown>;
    const shape = previous && side(sent.width) && side(sent.height) ? { width: side(sent.width), height: side(sent.height) } : undefined;
    const prompt = imagePrompt({
      shape,
      brand, brief, output, presetId: preset.id, variant: Number(body.variant) || 0,
      hasLogo: Boolean(logo), photos: photos.length, change: change || undefined,
      memory: clip(body.memory, 1200) || undefined,
    });
    // The current creative leads a revision; then the logo, then the person's photos.
    const references = [previous, logo, ...(previous ? [] : photos)].filter((x) => x !== null);
    const [image] = await images(prompt, { aspect: aspectRatio({ ...preset, ...shape }), references, signal: request.signal });
    return { image };
  });
}
