// Validation and migration for browser-saved workspace data. IndexedDB is
// durable across app versions, so everything read back is treated as untrusted.
import { clampQuantity, outputs, presetFor, type Output } from "./creative.ts";
import { emptyChat, type Chat, type ChatMessage, type ModelMessage, type Plan } from "./chat.ts";
import { clean as lessonText, emptyMemory, type LearningMemory, type MemoryEntry } from "./memory.ts";
import { parseCampaign, parseScript, type CampaignPlan, type VideoScript } from "./pipelines.ts";

export type Photo = { name: string; data: string };
export type Version = { id: string; createdAt: number; label: string };
export type Project = Omit<Plan, "revision"> & {
  id: string;
  createdAt: number;
  status: "generating" | "ready" | "partial" | "failed";
  progress: string;
  error: string | null;
  versions: Version[];
  selected: string | null;
  campaign?: CampaignPlan;
  script?: VideoScript;
  parentId?: string;
  post?: number;
};
export type WorkspaceData = { projects: Project[]; chat: Chat; memory: LearningMemory };

const text = (value: unknown, max: number) => (typeof value === "string" ? value.trim().slice(0, max) : "");
const object = (value: unknown) => (value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : null);
const time = (value: unknown, fallback: number) => {
  const n = Number(value);
  return Number.isFinite(n) && n > 0 ? n : fallback;
};
const makeId = () => globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`;
const statuses = ["generating", "ready", "partial", "failed"] as const;

function versions(input: unknown, now: number): Version[] {
  const used = new Set<string>();
  return (Array.isArray(input) ? input : []).flatMap((raw, index) => {
    const value = object(raw);
    const id = text(value?.id, 80);
    if (!id || used.has(id)) return [];
    used.add(id);
    return [{ id, createdAt: time(value?.createdAt, now), label: text(value?.label, 24) || `${index + 1}` }];
  });
}

function project(raw: unknown, now: number): Project | null {
  const value = object(raw);
  if (!value) return null;
  const output = text(value.output, 20);
  if (!Object.hasOwn(outputs, output)) return null;
  const made = versions(value.versions, now);
  const selected = text(value.selected, 80);
  const campaign = parseCampaign(value.campaign);
  const script = parseScript(value.script);
  const post = Math.round(Number(value.post));
  return {
    id: text(value.id, 80) || makeId(),
    createdAt: time(value.createdAt, now),
    status: statuses.includes(value.status as Project["status"]) ? value.status as Project["status"] : made.length ? "ready" : "failed",
    progress: text(value.progress, 300),
    error: typeof value.error === "string" ? value.error.slice(0, 500) : null,
    versions: made,
    selected: made.some((v) => v.id === selected) ? selected : made.at(-1)?.id ?? null,
    name: text(value.name, 80) || "Untitled project",
    brief: text(value.brief, 2000),
    output: output as Output,
    presetId: presetFor(output as Output, text(value.presetId, 40)).id,
    quantity: clampQuantity(value.quantity),
    ...(campaign && { campaign }),
    ...(script && { script }),
    ...(text(value.parentId, 80) && { parentId: text(value.parentId, 80) }),
    ...(Number.isFinite(post) && post >= 0 && post < 8 && { post }),
  };
}

function plan(raw: unknown): Plan | null {
  const value = object(raw);
  if (!value) return null;
  const output = text(value.output, 20);
  if (!Object.hasOwn(outputs, output)) return null;
  const name = text(value.name, 80);
  const brief = text(value.brief, 2000);
  if (!name || !brief) return null;
  return {
    name, brief, output: output as Output,
    presetId: presetFor(output as Output, text(value.presetId, 40)).id,
    quantity: clampQuantity(value.quantity),
    revision: Math.max(0, Math.round(Number(value.revision)) || 0),
  };
}

function chatMessage(raw: unknown): ChatMessage | null {
  const value = object(raw);
  if (!value) return null;
  const id = text(value.id, 80) || makeId();
  if (value.role === "user" || value.role === "assistant" || value.role === "notice") {
    const body = text(value.text, 4000);
    if (!body) return null;
    const suggestions = (Array.isArray(value.suggestions) ? value.suggestions : []).map((s) => text(s, 60)).filter(Boolean).slice(0, 4);
    return { id, role: value.role, text: body, ...(suggestions.length && { suggestions }) };
  }
  if (value.role === "plan") {
    const card = plan(value.plan);
    return card ? { id, role: "plan", plan: card } : null;
  }
  if (value.role === "creation") {
    const card = plan(value.plan);
    const projectId = text(value.projectId, 80);
    return card && projectId ? { id, role: "creation", plan: card, projectId } : null;
  }
  return null;
}

function modelMessage(raw: unknown): ModelMessage | null {
  const value = object(raw);
  if (!value) return null;
  if (value.role === "user") {
    const content = text(value.content, 8000);
    return content ? { role: "user", content } : null;
  }
  if (value.role === "assistant") {
    const content = typeof value.content === "string" ? value.content.slice(0, 8000) : "";
    const calls = (Array.isArray(value.tool_calls) ? value.tool_calls : []).flatMap((rawCall) => {
      const call = object(rawCall);
      const fn = object(call?.function);
      const id = text(call?.id, 80);
      const name = text(fn?.name, 40);
      const args = typeof fn?.arguments === "string" ? fn.arguments.slice(0, 4000) : "";
      return id && name && call?.type === "function" ? [{ id, type: "function" as const, function: { name, arguments: args } }] : [];
    });
    const reasoning = Array.isArray(value.reasoning_details) ? value.reasoning_details : undefined;
    return content || calls.length ? { role: "assistant", content, ...(calls.length && { tool_calls: calls }), ...(reasoning && { reasoning_details: reasoning }) } : null;
  }
  if (value.role === "tool") {
    const id = text(value.tool_call_id, 80);
    const content = text(value.content, 4000);
    return id && content ? { role: "tool", tool_call_id: id, content } : null;
  }
  return null;
}

function memoryEntry(raw: unknown, now: number): MemoryEntry | null {
  const value = object(raw);
  if (!value) return null;
  const kinds = ["preference", "correction", "experience"];
  const sources = ["chat", "plan edit", "revision", "approval"];
  if (!kinds.includes(value.kind as string) || !sources.includes(value.source as string)) return null;
  const body = lessonText(value.text);
  if (!body) return null;
  return {
    id: text(value.id, 80) || makeId(),
    kind: value.kind as MemoryEntry["kind"],
    source: value.source as MemoryEntry["source"],
    text: body,
    createdAt: time(value.createdAt, now),
    updatedAt: time(value.updatedAt, now),
    uses: Math.max(1, Math.round(Number(value.uses)) || 1),
    ...(value.scope === "visual" || value.scope === "copy" ? { scope: value.scope } : {}),
  };
}

/** Returns a workspace whose arrays and nested cards are always safe to render. */
export function normalizeWorkspaceData(input: unknown, now = Date.now()): WorkspaceData {
  const saved = object(input);
  const ids = new Set<string>();
  const projects = (Array.isArray(saved?.projects) ? saved.projects : []).flatMap((raw) => {
    const fixed = project(raw, now);
    if (!fixed || ids.has(fixed.id)) return [];
    ids.add(fixed.id);
    return [fixed];
  });
  const chat = object(saved?.chat);
  const memory = object(saved?.memory);
  return {
    projects,
    chat: chat ? {
      messages: (Array.isArray(chat.messages) ? chat.messages : []).flatMap((m) => chatMessage(m) ?? []),
      history: (Array.isArray(chat.history) ? chat.history : []).flatMap((m) => modelMessage(m) ?? []),
      revising: typeof chat.revising === "string" ? chat.revising : null,
    } : emptyChat,
    memory: memory ? { entries: (Array.isArray(memory.entries) ? memory.entries : []).flatMap((m) => memoryEntry(m, now) ?? []).slice(0, 24) } : emptyMemory,
  };
}
