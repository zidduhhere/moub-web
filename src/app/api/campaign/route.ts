import { facts } from "@/lib/brand";
import { parseCampaign } from "@/lib/pipelines";
import { chat, clip, guarded, Problem, readBrand, readJson } from "@/lib/server/ai";
import { campaignPrompt } from "@/lib/server/skills";

/** The first JSON object in a model reply, or null. */
function jsonObject(reply: string): unknown {
  try {
    return JSON.parse(reply.slice(reply.indexOf("{"), reply.lastIndexOf("}") + 1));
  } catch {
    return null;
  }
}

/** Milo plans one campaign as structured JSON. */
export function POST(request: Request) {
  return guarded(request, "application/json", async () => {
    const body = await readJson(request);
    const brand = readBrand(body.brand);
    const brief = clip(body.brief, 2000);
    const posts = Math.min(4, Math.max(2, Math.round(Number(body.posts)) || 3));
    if (!brand.name || !brief) throw new Problem("Describe the campaign first.", 400);
    const memory = clip(body.memory, 1200);
    const user = [
      `Brand:\n${facts({ ...brand, palette: [] })}`,
      `Campaign goal and brief: ${brief}`,
      `Number of posts: ${posts}`,
      memory && `Lessons learned from this person's earlier feedback (preferences and corrections, not facts; follow when relevant):\n${memory}`,
    ].filter(Boolean).join("\n\n");
    // One retry: a malformed plan is asked for once more.
    for (let attempt = 0; attempt < 2; attempt++) {
      const plan = parseCampaign(jsonObject(await chat(campaignPrompt, user, { maxTokens: 4096 })));
      if (plan) return { plan };
    }
    throw new Problem("Milo couldn’t shape that campaign. Try again.");
  });
}
