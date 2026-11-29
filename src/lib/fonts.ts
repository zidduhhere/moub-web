// Google Fonts, ported from the app's GoogleFonts.swift. Pure: browser and server.
import type { Voice } from "./brand.ts";

export const categories = ["Sans", "Serif", "Display", "Script", "Mono"] as const;
export type Category = (typeof categories)[number];
export type Family = { name: string; category: Category; moods: Voice[] };
export type Pairing = { id: string; name: string; heading: string; body: string; reason: string };

const letters: Record<string, Voice> = { f: "friendly", c: "clear", p: "playful", o: "confident", t: "thoughtful", r: "refined" };
const list = (category: Category, entries: string) =>
  entries.split(", ").map((entry): Family => {
    const [name, moods] = entry.split(":");
    return { name, category, moods: [...moods].map((l) => letters[l]) };
  });

/** Families chosen to cover moods; also the list used if the full catalogue can't be reached. */
export const curated: Family[] = [
  ...list("Sans", "Inter:co, DM Sans:fc, Poppins:fp, Montserrat:oc, Work Sans:ct, Manrope:cr, Nunito:fp, Plus Jakarta Sans:of, Outfit:cp, Lexend:cf, Space Grotesk:op, Sora:ro, Figtree:fc, Rubik:pf, Karla:tc, Raleway:rt, Josefin Sans:rp, Quicksand:fp, Mulish:cf, Albert Sans:co, Urbanist:ro, Be Vietnam Pro:fo, Nunito Sans:fc, Lato:cf"),
  ...list("Serif", "Playfair Display:ro, Cormorant Garamond:rt, Lora:tf, Merriweather:tc, Libre Baskerville:tr, EB Garamond:tr, DM Serif Display:or, Fraunces:pt, Crimson Pro:tc, Source Serif 4:ct, Bitter:fo, Spectral:rt, Newsreader:tc, Instrument Serif:rp, Young Serif:fo, Gloock:or"),
  ...list("Display", "Bebas Neue:op, Anton:o, Abril Fatface:or, Righteous:po, Archivo Black:oc, Syne:pr, Unbounded:po, Bricolage Grotesque:pf, Lilita One:pf, Fredoka:pf, Chivo:oc, Big Shoulders Display:o, Poiret One:rp, Limelight:rp"),
  ...list("Script", "Pacifico:pf, Caveat:fp, Dancing Script:fr, Great Vibes:r, Sacramento:rf, Satisfy:fp, Kalam:ft, Shadows Into Light:pf, Permanent Marker:po, Amatic SC:pf"),
  ...list("Mono", "JetBrains Mono:co, IBM Plex Mono:ct, Space Mono:pc, DM Mono:cr, Fira Code:co, Roboto Mono:cf"),
];

/** Heading and body pairs that work well together. */
const pairs: [string, string, string][] = [
  ["Playfair Display", "Inter", "A high-contrast serif with a quiet sans. Elegant and easy to read."],
  ["DM Serif Display", "DM Sans", "Warm display serif over a friendly sans. Editorial but approachable."],
  ["Fraunces", "Work Sans", "Soft, characterful serif with a clean partner. Personality without noise."],
  ["Cormorant Garamond", "Manrope", "Delicate and refined. Suits calm, considered brands."],
  ["Poppins", "Lora", "Round geometric headlines over a gentle serif. Friendly and trustworthy."],
  ["Space Grotesk", "Inter", "Techy grotesk with a neutral body. Confident and modern."],
  ["Montserrat", "Merriweather", "Strong sans headlines, readable serif text. Clear and sure."],
  ["Bebas Neue", "Karla", "Tall, loud headlines with a plain companion. Hard to ignore."],
  ["Fredoka", "Nunito", "Rounded and cheerful throughout. Made for playful brands."],
  ["Abril Fatface", "Lato", "Dramatic fat-face headlines with a neutral body. Bold and fashionable."],
  ["Syne", "DM Sans", "Quirky wide headlines, tidy text. Creative studios and makers."],
  ["Lora", "Source Serif 4", "An all-serif voice for writers and thinkers."],
  ["Outfit", "Inter", "Geometric and open. A modern, clear default."],
  ["Pacifico", "Quicksand", "A hand-lettered feel for casual, friendly brands."],
  ["Instrument Serif", "Manrope", "Sharp, fashionable serif with a precise body."],
  ["Young Serif", "Figtree", "Chunky friendly serif, easy sans. Great for food and craft."],
];

/** A family name safe to put in a stylesheet address or a prompt. */
export const isFamilyName = (name: string) => /^[A-Za-z0-9][A-Za-z0-9 ]{0,60}$/.test(name);

export const pairingId = (heading: string, body: string) => `gf:${heading}|${body}`;

function pairing(heading: string, body: string): Pairing {
  const reason = pairs.find((p) => p[0] === heading && p[1] === body)?.[2] ?? `${heading} for headlines, ${body} for text.`;
  return { id: pairingId(heading, body), name: `${heading} + ${body}`, heading, body, reason };
}

// Ids saved by the first web version.
const earlier: Record<string, [string, string]> = {
  "warm-round": ["Nunito", "Nunito Sans"], "plain-speak": ["Inter", "Inter"], "bright-geo": ["Jost", "Nunito Sans"],
  "strong-slab": ["Zilla Slab", "Inter"], "story-serif": ["Lora", "Source Serif 4"], "quiet-lux": ["Bodoni Moda", "Lato"],
};

export function pairingById(id: string | null): Pairing | null {
  if (!id) return null;
  const [heading, body] = id.startsWith("gf:") ? id.slice(3).split("|") : (earlier[id] ?? []);
  return heading && body && isFamilyName(heading) && isFamilyName(body) ? { ...pairing(heading, body), id } : null;
}

/** Pairings that best match the chosen voices; hand-picked ones win ties. */
export function pairingIdeas(chosen: Voice[], limit = 6): Pairing[] {
  const score = (name: string) => {
    const moods = curated.find((f) => f.name === name)?.moods ?? [];
    return chosen.reduce((sum, v) => sum + (moods.includes(v) ? 2 - moods.indexOf(v) : 0), 0);
  };
  return [...pairs].sort((a, b) => score(b[0]) - score(a[0])).slice(0, limit).map(([h, b]) => pairing(h, b));
}
