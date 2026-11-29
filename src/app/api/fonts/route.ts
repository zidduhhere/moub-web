import { cacheLife } from "next/cache";
import { curated, isFamilyName, type Category, type Family } from "@/lib/fonts";

const kinds: Record<string, Category> = {
  "Sans Serif": "Sans", Serif: "Serif", Display: "Display", Handwriting: "Script", Monospace: "Mono",
};

/** Every Google Fonts family, most popular first. Public data, no key needed. */
async function catalogue(): Promise<Family[]> {
  "use cache";
  cacheLife("days");
  const response = await fetch("https://fonts.google.com/metadata/fonts", { signal: AbortSignal.timeout(15_000) });
  if (!response.ok) throw new Error(`Google Fonts ${response.status}`);
  const text = await response.text();
  const items: { family: string; category: string; popularity: number }[] =
    JSON.parse(text.slice(text.indexOf("{"))).familyMetadataList;
  return items
    .filter((f) => kinds[f.category] && isFamilyName(f.family))
    .sort((a, b) => a.popularity - b.popularity)
    .map((f) => ({ name: f.family, category: kinds[f.category], moods: [] }));
}

export async function GET() {
  try {
    return Response.json({ families: await catalogue(), full: true });
  } catch (error) {
    console.error("Couldn't load the font catalogue:", error);
    return Response.json({ families: curated, full: false });
  }
}
