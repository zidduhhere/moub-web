// Posters and social creatives, ported from the app's Projects.swift, StyleTags.swift
// and ImagePrompt.swift. Pure: used by the browser and the server.
import { colorRoles, voices, type Brand } from "./brand.ts";
import { pairingById } from "./fonts.ts";
import pack from "./styles.json" with { type: "json" };

export const outputs = { poster: "Poster", social: "Social creative", campaign: "Campaign plan", video: "Video" } as const;
export type Output = keyof typeof outputs;

type Preset = { id: string; label: string; width: number; height: number };
const p = (id: string, label: string, width: number, height: number): Preset => ({ id, label, width, height });
export const presets: Record<Output, Preset[]> = {
  poster: [
    p("poster-a4", "A4 portrait", 2480, 3508), p("poster-18x24", "18 × 24 in", 1800, 2400),
    p("poster-9x16", "Vertical 9:16", 1440, 2560), p("poster-4x5", "Portrait 4:5", 1600, 2000),
    p("poster-square", "Square 1:1", 2048, 2048), p("poster-landscape", "Landscape 16:9", 3840, 2160),
    p("poster-banner", "Banner 21:9", 2560, 1080),
  ],
  social: [
    p("social-portrait", "Portrait 4:5", 1080, 1350), p("social-square", "Square 1:1", 1080, 1080),
    p("social-3x4", "Portrait 3:4", 1080, 1440), p("social-story", "Story 9:16", 1080, 1920),
    p("social-wide", "Wide 1.91:1", 1200, 628), p("social-16x9", "Landscape 16:9", 1920, 1080),
  ],
  // Campaigns are plans, not pictures: the single preset is a placeholder so plan math works.
  campaign: [p("campaign-plan", "Campaign plan", 0, 0)],
  // Gemini Omni only makes 16:9 and 9:16 here.
  video: [
    p("video-vertical", "Vertical 9:16", 720, 1280),
    p("video-landscape", "Landscape 16:9", 1280, 720),
  ],
};
/** The chosen preset, or the output's default when it doesn't belong to it. */
export const presetFor = (output: Output, id?: string | null) =>
  presets[output].find((x) => x.id === id) ?? presets[output][0];

const ratios: [string, number][] = [
  ["1:1", 1], ["3:2", 1.5], ["2:3", 2 / 3], ["4:3", 4 / 3], ["3:4", 0.75], ["16:9", 16 / 9], ["9:16", 9 / 16],
  ["4:5", 0.8], ["5:4", 1.25], ["2:1", 2], ["1:2", 0.5], ["3:1", 3], ["1:3", 1 / 3],
];
/** The nearest aspect ratio the image service accepts. */
export const aspectRatio = ({ width, height }: Preset) =>
  ratios.reduce((best, r) => (Math.abs(r[1] - width / height) < Math.abs(best[1] - width / height) ? r : best))[0];

export const clampQuantity = (n: unknown) => Math.min(4, Math.max(1, Math.round(Number(n)) || 1));

// MARK: /style tags

export const styles = pack.styles;

/** Reads known /tags out of a brief. Unknown slashes stay untouched. */
export function parseStyles(brief: string) {
  const found: (typeof styles)[number][] = [];
  const kept = brief.split(/\s+/).filter(Boolean).flatMap((token) => {
    const [, word, trailing] = token.match(/^(.*?)([,.;!?]*)$/)!;
    const style = word.startsWith("/") && styles.find((s) => s.tag === word.slice(1).toLowerCase());
    if (!style) return [token];
    if (!found.includes(style)) found.push(style);
    return trailing ? [trailing] : [];
  });
  return { styles: found, brief: kept.join(" ") };
}

// MARK: Prompts

export type Job = {
  brand: Brand;
  brief: string;
  output: Output;
  presetId: string;
  /** Which of the variations this is, from 0. */
  variant: number;
  hasLogo: boolean;
  photos: number;
  /** Set for a revision: the current creative is attached first. */
  change?: string;
  /** The current creative's size, when a revision must keep a shape the preset doesn't have. */
  shape?: { width: number; height: number };
  /** Short lessons remembered from the person's corrections and preferences. */
  memory?: string;
};

const finish =
  "Quality bar: professional, high-end design, print-ready. A clear focal hierarchy with one dominant visual, a deliberate typographic scale, generous margins and breathing room. Crisp, correctly spelled, legible typography. A cohesive limited palette taken from the brand colors. Sharp focus, fine detail, balanced composition, polished finish. Print only wording given above; invent no dates, prices, addresses, contact details or claims. No watermark, no lorem ipsum or placeholder text, no distorted or misspelled lettering, no extra limbs or warped faces, no stock-photo clichés, no other brands' logos.";

function brandBlock(brand: Brand, hasLogo: boolean): string {
  const font = pairingById(brand.fontPairing)?.heading;
  return [
    `Brand: ${brand.name}.`,
    brand.offering && `It offers: ${brand.offering}.`,
    brand.audience && !brand.audienceUndecided && `For: ${brand.audience}.`,
    brand.voices.length && `Voice: ${brand.voices.map((v) => voices[v].label.toLowerCase()).join(", ")}.`,
    brand.tagline && `Tagline, for tone (print it only if it fits the layout): "${brand.tagline}"`,
    brand.palette.length && `Brand colors, with the primary dominant: ${colorRoles(brand.palette)}. Do not write color codes.`,
    font && `Brand typeface feel: ${font}.`,
    hasLogo && "The attached logo image is the brand's real logo: place it exactly as given, unaltered, only where it fits the layout.",
  ].filter(Boolean).join(" ");
}

export function imagePrompt(job: Job): string {
  const preset = presetFor(job.output, job.presetId);
  const parsed = parseStyles(job.brief);
  const direction = parsed.styles.map((s) => s.direction).join(" ");
  const canvas = job.shape
    ? `Canvas ${job.shape.width}x${job.shape.height}, aspect ratio ${aspectRatio({ ...preset, ...job.shape })}.`
    : `Canvas ${preset.label} (${preset.width}x${preset.height}), aspect ratio ${aspectRatio(preset)}.`;
  const learning = job.memory?.trim()
    ? `Learned preferences and corrections from this person's earlier work: ${job.memory}. Respect them when they apply; the current brief wins if they conflict.`
    : "";
  const parts = job.change
    ? [
        brandBlock(job.brand, job.hasLogo),
        "The first attached image is the current creative.",
        `It was made from this brief: ${parsed.brief}.`,
        `Revise it as requested: ${job.change}.`,
        direction && `Art direction: ${direction}`,
        learning,
        canvas,
        "Keep the composition, brand identity and anything not mentioned in the request.",
      ]
    : [
        brandBlock(job.brand, job.hasLogo),
        `Task: create a finished ${job.output === "social" ? "social" : "poster"} creative.`,
        `Creative brief: ${parsed.brief}.`,
        job.photos > 0 && "The attached photos (other than any logo) are the person's own; use them as the main visual, unaltered in content.",
        canvas,
        direction && `Art direction: ${direction} Apply it to the whole composition while keeping the brand colors.`,
        learning,
        job.variant > 0 && "Give a clearly different composition and art direction from the other variants.",
      ];
  return [...parts.filter(Boolean), finish].join(" ");
}
