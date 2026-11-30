// What moub has learned about the person. Pure: stored in the browser, read by prompts.
export type MemoryKind = "preference" | "correction" | "experience";
export type MemorySource = "chat" | "plan edit" | "revision" | "approval";

export type MemoryScope = "visual" | "copy";

export type MemoryEntry = {
  id: string;
  kind: MemoryKind;
  text: string;
  source: MemorySource;
  createdAt: number;
  updatedAt: number;
  uses: number;
  /** Which pipeline family it guides. Unscoped lessons apply everywhere. */
  scope?: MemoryScope;
};

export type LearningMemory = { entries: MemoryEntry[] };
export const emptyMemory: LearningMemory = { entries: [] };

export const kindLabels: Record<MemoryKind, string> = {
  preference: "Preference",
  correction: "Correction",
  experience: "Approved work",
};

export const clean = (text: unknown, max = 180) =>
  (typeof text === "string" ? text.replace(/\s+/g, " ").trim().slice(0, max) : "");

const same = (text: string) => text.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
const makeId = () => globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`;

/** Adds a lesson, refreshing an existing one instead of duplicating it. */
export function remember(memory: LearningMemory, kind: MemoryKind, text: string, source: MemorySource, scope?: MemoryScope): LearningMemory {
  const lesson = clean(text);
  if (!lesson) return memory;
  const now = Date.now();
  const existing = memory.entries.find((entry) => entry.kind === kind && same(entry.text) === same(lesson));
  const entries = existing
    ? memory.entries.map((entry) => (entry.id === existing.id ? { ...entry, source, updatedAt: now, uses: entry.uses + 1 } : entry))
    : [{ id: makeId(), kind, text: lesson, source, createdAt: now, updatedAt: now, uses: 1, ...(scope && { scope }) }, ...memory.entries];
  return { entries: entries.slice(0, 24) };
}

export const forget = (memory: LearningMemory, id: string): LearningMemory => ({
  entries: memory.entries.filter((entry) => entry.id !== id),
});

function collect(text: string, expression: RegExp, found: string[]) {
  for (let match = expression.exec(text); match; match = expression.exec(text)) {
    const lesson = clean(match[1], 180);
    if (lesson && !found.some((item) => same(item) === same(lesson))) found.push(lesson);
  }
}

/** Explicit preferences in ordinary writing. It deliberately ignores ordinary creation requests. */
export function capturePreference(text: string): string[] {
  const input = clean(text, 900);
  const found: string[] = [];
  collect(input, /(?:^|[.!?]\s+)(?:please\s+)?remember(?:\s+that)?[:\s]+([^.!?]{4,180})/gi, found);
  collect(input, /(?:^|[.!?]\s+)((?:i|we)\s+(?:really\s+)?(?:prefer|like|love|hate|dislike|don['’]t\s+like|do\s+not\s+like)[^.!?]{3,160})/gi, found);
  collect(input, /(?:^|[.!?]\s+)((?:please\s+)?(?:always|never|avoid)\s+[^.!?]{3,160})/gi, found);
  return found.slice(0, 3);
}

const rank: Record<MemoryKind, number> = { correction: 0, preference: 1, experience: 2 };

/** The bounded block sent to a model: corrections first, then preferences, then examples of approved work. */
export function memoryContext(
  memory: LearningMemory,
  limit = 8,
  kinds: MemoryKind[] = ["correction", "preference", "experience"],
  scope?: MemoryScope,
): string {
  return [...memory.entries]
    .filter((entry) => kinds.includes(entry.kind) && (!entry.scope || !scope || entry.scope === scope))
    .sort((a, b) => rank[a.kind] - rank[b.kind] || b.updatedAt - a.updatedAt)
    .slice(0, limit)
    .map((entry) => `- ${kindLabels[entry.kind]}: ${entry.text}`)
    .join("\n");
}
