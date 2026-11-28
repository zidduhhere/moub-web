// The team showcase, one page per character, in the app's order.

export type Member = {
  id: "wispr" | "milo" | "iris" | "rhea" | "nora" | "axel";
  name: string;
  role: string;
  sentence: string;
  tint: string;
  /** Character art under /public. Until it is set, the badge stands in. */
  art?: string;
};

export const team: Member[] = [
  { id: "wispr", name: "Wispr", role: "Your lead, Brand Director", tint: "#ebebeb",
    sentence: "I learn your brand with you and bring in the right teammate." },
  { id: "milo", name: "Milo", role: "Campaign Strategist", tint: "var(--color-lavender)",
    sentence: "I turn a goal into a campaign plan you approve." },
  { id: "iris", name: "Iris", role: "Visual Designer", tint: "var(--color-warm-yellow)",
    sentence: "I design posters and social posts in your brand." },
  { id: "rhea", name: "Rhea", role: "Video Producer", tint: "var(--color-muted-green)",
    sentence: "I turn an approved script into a short video." },
  { id: "nora", name: "Nora", role: "SEO Analyst", tint: "var(--color-blue)",
    sentence: "I read one page of your site and mark what to fix." },
  { id: "axel", name: "Axel", role: "Ads Specialist", tint: "var(--color-burnt-orange)",
    sentence: "I draft ads. I never launch anything." },
];
