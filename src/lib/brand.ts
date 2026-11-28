// The brand profile and its copy tables, ported from the app's Brand.swift,
// BrandIntake.swift and ColorWords.swift. Pure: used by the browser and the server.

export const brandTypes = {
  product: "A product brand",
  service: "A service business",
  personal: "A personal brand",
  place: "A place people visit",
  community: "A community or organisation",
  undecided: "Still figuring it out",
} as const;
export type BrandType = keyof typeof brandTypes;

export const typeCopy: Record<BrandType, { offering: string; example: string; audience: string }> = {
  product: { offering: "What do you sell?", example: "e.g. Refillable skincare for everyday use", audience: "Who are your products for?" },
  service: { offering: "What do you help people with?", example: "e.g. Websites and visual identities for small businesses", audience: "Who do you work with?" },
  personal: { offering: "What do you want to be known for?", example: "e.g. Making personal finance easier to understand", audience: "Who do you want to reach?" },
  place: { offering: "What brings people to your place?", example: "e.g. Coffee, fresh bakes, and a quiet place to work", audience: "Who do you want walking through the door?" },
  community: { offering: "What brings your community together?", example: "e.g. Helping students build and share creative projects", audience: "Who is this community for?" },
  undecided: { offering: "What’s the idea behind your brand?", example: "Describe what you’re building in a sentence", audience: "Who is your brand for?" },
};
export const asksReach = (type: BrandType | null) => type === "service" || type === "place";

export const reaches = {
  local: "In a local area",
  country: "Across a country",
  online: "Online, wherever they are",
  mix: "A mix of these",
} as const;
export type Reach = keyof typeof reaches;
export const reachFields: Record<Reach, { label: string; example: string } | null> = {
  local: { label: "City or area", example: "e.g. Kochi" },
  country: { label: "Country", example: "e.g. India" },
  mix: { label: "Areas you serve (optional)", example: "e.g. Kochi, Thrissur" },
  online: null,
};

export const differentiators = {
  quality: "The quality",
  price: "The price",
  approach: "My approach",
  experience: "The experience",
  other: "Something else",
  undecided: "I’m still working this out",
} as const;
export type Differentiator = keyof typeof differentiators;

export const voices = {
  friendly: { label: "Friendly", detail: "warm and approachable", weSay: "warm greetings, first names, plain thanks", weAvoid: "“Dear valued customer” and stiff formality" },
  clear: { label: "Clear", detail: "direct and easy to understand", weSay: "short sentences, one idea at a time", weAvoid: "jargon, hedging, five clauses in a row" },
  playful: { label: "Playful", detail: "light and expressive", weSay: "light wordplay and the odd surprise, sparingly", weAvoid: "corporate stiffness and heavy disclaimers" },
  confident: { label: "Confident", detail: "assured and decisive", weSay: "direct claims and decisive calls to action", weAvoid: "“maybe”, “we think”, apologising for existing" },
  thoughtful: { label: "Thoughtful", detail: "considered and informative", weSay: "context first, measured promises", weAvoid: "hype, countdown pressure, superlatives" },
  refined: { label: "Refined", detail: "composed and understated", weSay: "understated phrasing, exact words", weAvoid: "all-caps, loud punctuation, hype" },
} as const;
export type Voice = keyof typeof voices;
export const voiceLimit = 2;

export type Brand = {
  name: string;
  type: BrandType | null;
  offering: string;
  audience: string;
  audienceUndecided: boolean;
  reach: Reach | null;
  reachDetail: string;
  differentiators: Differentiator[];
  voices: Voice[];
  /** The introduction the person confirmed on the voice preview. */
  voiceSample: string;
  fontPairing: string | null;
  palette: string[];
  /** The chosen logo as a data URL. */
  logo: string | null;
  tagline: string;
  /** Why a choice was suggested; cleared when the person changes it by hand. */
  rationale: { palette?: string; typography?: string; tagline?: string };
};

export const emptyBrand: Brand = {
  name: "", type: null, offering: "", audience: "", audienceUndecided: false,
  reach: null, reachDetail: "", differentiators: [], voices: [], voiceSample: "",
  fontPairing: null, palette: [], logo: null, tagline: "", rationale: {},
};

// MARK: Colors

export type Palette = { name: string; colors: string[]; reason: string };

export const palettes: (Palette & { voices: Voice[] })[] = [
  { name: "Ember", colors: ["#CC6039", "#F2E8DC", "#2B2420", "#E5A15B"], voices: ["friendly", "confident"], reason: "Burnt orange with warm neutrals. Inviting and sure of itself." },
  { name: "Garden", colors: ["#4B6B4C", "#F1EBDD", "#D9A441", "#26332A"], voices: ["thoughtful", "friendly"], reason: "Muted greens and soft gold. Grounded, natural, trustworthy." },
  { name: "Dusk", colors: ["#8C79B8", "#EDE8F5", "#4F73E0", "#1F1B2E"], voices: ["playful", "refined"], reason: "Lavender and blue. Imaginative without being loud." },
  { name: "Ink and paper", colors: ["#1A1A1A", "#F4F1EA", "#A08B4A", "#6B6B68"], voices: ["refined", "clear", "confident"], reason: "Near-black with warm paper and a touch of ochre. Composed and timeless." },
  { name: "Citrus pop", colors: ["#F2C14E", "#CC6039", "#4F73E0", "#FFF8E7"], voices: ["playful", "confident"], reason: "Sunny yellow with punchy orange and blue. Hard to ignore." },
  { name: "Sea glass", colors: ["#4F73E0", "#DCE7F7", "#4B6B4C", "#14203A"], voices: ["clear", "thoughtful"], reason: "Clear blue and calm green. Clean, open, easy on the eyes." },
];

/** Three suggestions, best matches for the chosen voices first (earlier traits weigh more). */
export function suggestions<T extends { voices: readonly string[] }>(all: readonly T[], chosen: Voice[]): T[] {
  const score = (item: T) =>
    chosen.reduce((sum, v) => sum + (item.voices.includes(v) ? 3 - item.voices.indexOf(v) : 0), 0);
  return [...all].sort((a, b) => score(b) - score(a)).slice(0, 3);
}

/** "cc6039" or "#CC6039" → "#CC6039"; null if it isn't six hex digits. */
export function normalizeHex(input: unknown): string | null {
  const hex = typeof input === "string" ? input.trim().replace(/^#/, "").toUpperCase() : "";
  return /^[0-9A-F]{6}$/.test(hex) ? `#${hex}` : null;
}

function channels(hex: string) {
  const n = parseInt((normalizeHex(hex) ?? "#000000").slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((c) => c / 255);
}

/** WCAG contrast ratio, 1 to 21. */
export function contrast(a: string, b: string): number {
  const luminance = (hex: string) => {
    const [r, g, bl] = channels(hex).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
    return 0.2126 * r + 0.7152 * g + 0.0722 * bl;
  };
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}
export const textOn = (hex: string) => (contrast(hex, "#FFFFFF") >= contrast(hex, "#000000") ? "#FFFFFF" : "#000000");

/** A color as words, so an image model pictures it instead of printing the code. */
export function colorWords(hex: string): string {
  if (!normalizeHex(hex)) return "";
  const [r, g, b] = channels(hex);
  const max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min;
  const l = (max + min) / 2;
  const s = d === 0 ? 0 : d / (1 - Math.abs(2 * l - 1));
  let h = 0;
  if (d > 0) {
    h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
    h = (h * 60 + 360) % 360;
  }
  if (l < 0.1) return "near-black";
  if (l > 0.95) return "white";
  if (s < 0.1) return l < 0.35 ? "dark charcoal gray" : l > 0.8 ? "light gray" : "gray";
  const warm = h < 70 || h >= 330;
  const hue =
    h < 15 || h >= 345 ? "red" : h < 40 ? "orange" : h < 65 ? "amber yellow" : h < 90 ? "lime" : h < 165 ? "green"
    : h < 195 ? "teal" : h < 255 ? "blue" : h < 285 ? "violet" : h < 320 ? "purple" : "pink";
  if (l > 0.86 && s < 0.6) return warm ? "soft cream" : `pale tint of ${hue}`;
  const tone = l < 0.28 ? "deep " : l > 0.72 ? "light " : s < 0.35 ? "muted " : "";
  if (l < 0.22 && warm) return "dark brown-black";
  if (h >= 8 && h < 38 && l < 0.45 && s > 0.25) return `${tone}brown`;
  if (h >= 8 && h < 25 && s > 0.35) return `${tone}terracotta orange`;
  return tone + hue;
}

const roleNames = ["primary", "secondary", "accent", "accent"];
export const colorRoles = (palette: string[], limit = 4) =>
  palette.slice(0, limit).map((hex, i) => `${roleNames[Math.min(i, 3)]} ${colorWords(hex)}`).join(", ");

// MARK: Wording built only from the person's answers

/** The brand as plain facts for a model. */
export function facts(brand: Brand): string {
  const lines = [
    brand.name && `Name: ${brand.name}`,
    brand.type && `Kind: ${brandTypes[brand.type]}`,
    brand.offering && `Offers: ${brand.offering}`,
    brand.audience && !brand.audienceUndecided && `Audience: ${brand.audience}`,
    brand.reach && `Reach: ${reaches[brand.reach]}${brand.reachDetail ? ` (${brand.reachDetail})` : ""}`,
    brand.differentiators.length && `Why people choose it: ${brand.differentiators.map((d) => differentiators[d]).join(", ")}`,
    brand.voices.length && `Voice: ${brand.voices.map((v) => voices[v].label).join(", ")}`,
    brand.palette.length && `colors: ${colorRoles(brand.palette)}`,
  ];
  return lines.filter(Boolean).join("\n");
}

/** A short sample introduction; adds no facts or promises. */
export function voiceExample(brand: Brand): string {
  const first = brand.voices[0];
  const name = brand.name.trim();
  let offering = brand.offering.trim();
  if (!first || !name || !offering) return "";
  if (!/[.!?]$/.test(offering)) offering += ".";
  const lead = {
    friendly: `Hi, we’re ${name}. ${offering}`,
    clear: `${name}: ${offering}`,
    playful: `Meet ${name}! ${offering}`,
    confident: `${name}. ${offering}`,
    thoughtful: `Here’s what we’re working on at ${name}. ${offering}`,
    refined: `${name}. ${offering}`,
  }[first];
  const parts = [lead];
  const audience = brand.audience.trim();
  if (audience && !brand.audienceUndecided) parts.push(`It’s for ${audience}.`);
  if (brand.voices[1]) {
    parts.push({
      friendly: "We’re glad you’re here.", clear: "That’s the short version.", playful: "Come take a look.",
      confident: "That’s what we do.", thoughtful: "Here’s why it matters to us.", refined: "Every detail considered.",
    }[brand.voices[1]]);
  }
  return parts.join(" ");
}

/** A first read that comments only on what is there. */
export function assessment(brand: Brand): string[] {
  const lines: string[] = [];
  const name = brand.name.trim();
  if (name) {
    lines.push(
      name.length <= 12 && name.split(/\s+/).length <= 2
        ? `“${name}” is short and easy to say out loud. That makes it easier to remember.`
        : `“${name}” is on the longer side. Short names are easier to remember, so keep a short form in mind.`,
    );
  }
  lines.push(
    brand.type && brand.type !== "undecided"
      ? `I’m reading this as ${brandTypes[brand.type].replace(/^A/, "a")}. I’ll shape my questions to fit.`
      : "You’re still working out the type of brand. That’s fine, your audience answers will help me place it.",
  );
  const words = brand.offering.trim().split(/\s+/).filter(Boolean).length;
  if (words) {
    lines.push(
      words <= 5 ? "Your description is very short. One more detail about who it helps would make it much clearer."
      : words <= 30 ? "Your description is clear and the right length. People can grasp it in one read."
      : "Your description runs long. Try to get it down to one clear sentence.",
    );
  }
  return lines;
}

// MARK: Spoken intake

export const intakeFields = ["name", "type", "offering", "audience", "reach", "differentiators"] as const;
export type IntakeField = (typeof intakeFields)[number];
export type Extraction = Partial<Pick<Brand, IntakeField>> & { evidence: Partial<Record<IntakeField, string>> };

const text = (value: unknown, max = 600) => (typeof value === "string" ? value.trim().slice(0, max) : "");
const isKey = <T extends object>(table: T, key: unknown): key is keyof T =>
  typeof key === "string" && Object.hasOwn(table, key);

/** Reads the first JSON object in a model reply. Invented enum values are dropped. */
export function parseExtraction(reply: string): Extraction | null {
  let root: Record<string, unknown>;
  try {
    root = JSON.parse(reply.slice(reply.indexOf("{"), reply.lastIndexOf("}") + 1));
  } catch {
    return null;
  }
  const out: Extraction = { evidence: {} };
  if (text(root.name)) out.name = text(root.name, 80);
  if (text(root.offering)) out.offering = text(root.offering);
  if (text(root.audience)) out.audience = text(root.audience);
  if (isKey(brandTypes, root.type) && root.type !== "undecided") out.type = root.type;
  if (isKey(reaches, root.reach)) out.reach = root.reach;
  const reasons = (Array.isArray(root.differentiators) ? root.differentiators : []).filter(
    (d): d is Differentiator => isKey(differentiators, d) && d !== "undecided",
  );
  if (reasons.length) out.differentiators = reasons;
  const evidence = (root.evidence ?? {}) as Record<string, unknown>;
  for (const field of intakeFields) if (text(evidence[field])) out.evidence[field] = text(evidence[field], 200);
  return out;
}

export function isFilled(brand: Brand, field: IntakeField): boolean {
  if (field === "audience") return Boolean(brand.audience.trim()) || brand.audienceUndecided;
  const value = brand[field];
  return Array.isArray(value) ? value.length > 0 : Boolean(value?.trim());
}

/** Fills only what is still empty, so a hand edit is never overwritten. */
export function merge(brand: Brand, extraction: Extraction, only?: IntakeField): Brand {
  const next = { ...brand };
  for (const field of intakeFields) {
    if ((only && field !== only) || isFilled(brand, field) || extraction[field] === undefined) continue;
    Object.assign(next, { [field]: extraction[field] });
  }
  return next;
}
