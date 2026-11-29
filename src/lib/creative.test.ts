import assert from "node:assert/strict";
import { test } from "node:test";
import { emptyBrand } from "./brand.ts";
import { applyReply, emptyChat, recent, userTurn, type ModelMessage, type ToolCall } from "./chat.ts";
import { pairingById, pairingId, pairingIdeas } from "./fonts.ts";
import { aspectRatio, imagePrompt, parseStyles, presetFor } from "./creative.ts";

const call = (name: string, args: object): ToolCall => ({
  id: name, type: "function", function: { name, arguments: JSON.stringify(args) },
});
const reply = (...tool_calls: ToolCall[]) => ({ role: "assistant" as const, content: "", tool_calls });

test("a preset from another output falls back to the default", () => {
  assert.equal(presetFor("social", "poster-a4").id, "social-portrait");
  assert.equal(aspectRatio(presetFor("poster", "poster-a4")), "2:3");
  assert.equal(aspectRatio(presetFor("social", "social-story")), "9:16");
});

test("known style tags become direction, unknown slashes stay", () => {
  const parsed = parseStyles("Onam sale /minimal, use code /onam26");
  assert.deepEqual(parsed.styles.map((s) => s.tag), ["minimal"]);
  assert.equal(parsed.brief, "Onam sale , use code /onam26");
});

test("the image prompt names colors in words and never as codes", () => {
  const brand = { ...emptyBrand, name: "Chai Co", palette: ["#CC6039"] };
  const prompt = imagePrompt({ brand, brief: "Open day", output: "poster", presetId: "poster-a4", variant: 0, hasLogo: true, photos: 0 });
  assert.match(prompt, /terracotta orange/);
  assert.doesNotMatch(prompt, /#CC6039/i);
  assert.match(prompt, /real logo/);
});

test("learned guidance reaches the image prompt without becoming a brand fact", () => {
  const prompt = imagePrompt({
    brand: { ...emptyBrand, name: "Chai Co" }, brief: "Open day", output: "social", presetId: "social-square",
    variant: 0, hasLogo: false, photos: 0, memory: "- Correction: Use less text",
  });
  assert.match(prompt, /Learned preferences and corrections/);
  assert.match(prompt, /current brief wins/);
});

test("a plan appears as a card and a change rewrites the same card", () => {
  const first = applyReply(userTurn(emptyChat, "poster please"), reply(call("create", { name: "A", brief: "B", output: "poster", quantity: 9 })));
  assert.equal(first.retry, false);
  const card = first.chat.messages.at(-1)!;
  assert.ok(card.role === "plan");
  assert.equal(card.plan.quantity, 4);
  const second = applyReply({ ...first.chat, revising: card.id }, reply(call("create", { name: "A2", brief: "B", output: "poster" })));
  const cards = second.chat.messages.filter((m) => m.role === "plan");
  assert.equal(cards.length, 1);
  assert.ok(cards[0].role === "plan" && cards[0].plan.revision === 1 && cards[0].plan.name === "A2");
});

test("questions carry chips; unusable calls ask for a retry and are answered", () => {
  const asked = applyReply(emptyChat, reply(call("ask", { question: "Which day?", suggestions: ["Sat", "Sun"] })));
  assert.deepEqual((asked.chat.messages[0] as { suggestions: string[] }).suggestions, ["Sat", "Sun"]);
  const bad = applyReply(emptyChat, reply(call("create", { name: "A", brief: "B", output: "hologram" })));
  assert.equal(bad.retry, true);
  assert.equal(bad.chat.history.at(-1)!.role, "tool");
});

test("trimmed history never starts with a tool reply", () => {
  const history: ModelMessage[] = Array.from({ length: 20 }, () => [
    { role: "user", content: "x" } as const, reply(call("ask", {})), { role: "tool", tool_call_id: "ask", content: "ok" } as const,
  ]).flat();
  const trimmed = recent(history, 10);
  assert.ok(trimmed.length <= 10);
  assert.equal(trimmed[0].role, "user");
});

test("font pairings follow the voice, and saved ids still resolve", () => {
  assert.equal(pairingIdeas(["playful"])[0].heading, "Fraunces");
  assert.equal(pairingById(pairingId("Space Mono", "Inter"))!.body, "Inter");
  assert.equal(pairingById("bright-geo")!.heading, "Jost");
  assert.equal(pairingById("gf:Bad'name|Inter"), null);
});
