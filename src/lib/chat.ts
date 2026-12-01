// The Home chat, from the app's ChatOrchestrator. Pure: applying a model reply
// and keeping the transcript the model sees.
import { clampQuantity, outputs, presetFor, type Output } from "./creative.ts";

export type Plan = { name: string; brief: string; output: Output; presetId: string; quantity: number; revision: number };

export type ChatMessage =
  | { id: string; role: "user" | "assistant" | "notice"; text: string; suggestions?: string[] }
  | { id: string; role: "plan"; plan: Plan }
  | { id: string; role: "creation"; plan: Plan; projectId: string };

export type ToolCall = { id: string; type: "function"; function: { name: string; arguments: string } };
export type ModelMessage =
  | { role: "user"; content: string }
  | { role: "assistant"; content: string; tool_calls?: ToolCall[]; reasoning_details?: unknown[] }
  | { role: "tool"; tool_call_id: string; content: string };

export type Chat = { messages: ChatMessage[]; history: ModelMessage[]; /** Plan card being rewritten. */ revising: string | null };
export const emptyChat: Chat = { messages: [], history: [], revising: null };

const str = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");

export const userTurn = (chat: Chat, text: string): Chat => ({
  ...chat,
  messages: [...chat.messages, { id: crypto.randomUUID(), role: "user", text }],
  history: [...chat.history, { role: "user", content: text }],
});

/** A note only the model reads, e.g. that a plan was approved. */
export const note = (chat: Chat, text: string): Chat => ({
  ...chat,
  history: [...chat.history, { role: "user", content: `[${text}]` }],
});

/**
 * Shows what the model said and did. `retry` is true when a tool call was
 * unusable, so the model should be asked again.
 */
export function applyReply(chat: Chat, reply: Extract<ModelMessage, { role: "assistant" }>): { chat: Chat; retry: boolean } {
  let { messages, revising } = chat;
  const history: ModelMessage[] = [...chat.history, reply];
  let retry = false;
  const say = (text: string, suggestions?: string[]) =>
    (messages = [...messages, { id: crypto.randomUUID(), role: "assistant", text, suggestions }]);
  if (reply.content.trim()) say(reply.content.trim());

  for (const call of reply.tool_calls ?? []) {
    let args: Record<string, unknown> = {};
    try {
      args = JSON.parse(call.function.arguments) ?? {};
    } catch {}
    let result: string;
    const question = str(args.question, 400);
    if (call.function.name === "ask" && question) {
      const chips = (Array.isArray(args.suggestions) ? args.suggestions : []).map((s) => str(s, 60)).filter(Boolean);
      say(question, chips.slice(0, 4));
      result = "Question shown to the person. End your turn and wait for their reply.";
    } else if (
      call.function.name === "create" && str(args.name, 80) && str(args.brief, 2000) &&
      typeof args.output === "string" && Object.hasOwn(outputs, args.output)
    ) {
      const output = args.output as Output;
      const old = messages.find((m) => m.id === revising && m.role === "plan") as Extract<ChatMessage, { role: "plan" }> | undefined;
      const plan: Plan = {
        name: str(args.name, 80),
        brief: str(args.brief, 2000),
        output,
        presetId: presetFor(output, str(args.preset_id, 40)).id,
        quantity: clampQuantity(args.quantity ?? old?.plan.quantity ?? 2),
        revision: old ? old.plan.revision + 1 : 0,
      };
      messages = old
        ? messages.map((m) => (m.id === old.id ? { ...old, plan } : m))
        : [...messages, { id: crypto.randomUUID(), role: "plan", plan }];
      revising = null;
      result = "Plan shown to the person with Generate and Change buttons. Nothing is made until they press Generate. End your turn and wait.";
    } else {
      retry = true;
      result = call.function.name === "create"
        ? "error: name, brief and output (poster, social, campaign or video) are required."
        : "error: use ask with a question, or create.";
    }
    history.push({ role: "tool", tool_call_id: call.id, content: result });
  }
  return { chat: { messages, history, revising }, retry };
}

/** The recent part of the history, starting at a person's message so tool replies keep their calls. */
export function recent(history: ModelMessage[], limit = 30): ModelMessage[] {
  if (history.length <= limit) return history;
  const from = history.findIndex((m, i) => i >= history.length - limit && m.role === "user");
  return from < 0 ? history.slice(history.findLastIndex((m) => m.role === "user")) : history.slice(from);
}
