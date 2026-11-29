import { recent, type ModelMessage, type ToolCall } from "@/lib/chat";
import { facts } from "@/lib/brand";
import { clip, complete, guarded, Problem, readBrand, readJson } from "@/lib/server/ai";
import { chatPrompt, chatTools } from "@/lib/server/skills";

/** Takes only well-formed turns from what the browser sent. */
function readHistory(input: unknown): ModelMessage[] {
  if (!Array.isArray(input)) return [];
  return input.flatMap((m): ModelMessage[] => {
    if (m?.role === "user") return [{ role: "user", content: clip(m.content, 4000) }];
    if (m?.role === "tool") return [{ role: "tool", tool_call_id: clip(m.tool_call_id, 200), content: clip(m.content, 2000) }];
    if (m?.role !== "assistant") return [];
    const calls: ToolCall[] = (Array.isArray(m.tool_calls) ? m.tool_calls : []).slice(0, 4);
    return [{
      role: "assistant",
      content: clip(m.content, 4000),
      ...(calls.length && { tool_calls: calls }),
      // The model needs its own reasoning back to continue a tool call.
      ...(Array.isArray(m.reasoning_details) && { reasoning_details: m.reasoning_details }),
    }];
  });
}

/** One turn of the conversation with Wispr. */
export function POST(request: Request) {
  return guarded(request, "application/json", async () => {
    const body = await readJson(request, 300_000);
    const history = recent(readHistory(body.history));
    if (!history.some((m) => m.role === "user")) throw new Problem("Say something first.", 400);
    const photos = Math.min(3, Number(body.photos) || 0);
    const learning = clip(body.memory, 1600);
    const context = [
      `\nBRAND\n${facts(readBrand(body.brand))}`,
      photos ? `The person attached ${photos} photo(s) to use in the creative.` : "No photo is attached.",
      body.choices ? `The person's composer choices (use them unless they say otherwise): ${clip(body.choices, 300)}` : "",
      body.plan ? `LIVE PLAN (includes the person's own edits): ${clip(JSON.stringify(body.plan), 3000)}` : "",
      learning ? `LEARNED FROM EARLIER WORK\n${learning}\nTreat these as preferences and corrections from this person, not brand facts. Use them when relevant; their newest direct instruction wins.` : "",
    ].join("\n");
    return { message: await complete(chatPrompt + context, history, chatTools) };
  });
}
