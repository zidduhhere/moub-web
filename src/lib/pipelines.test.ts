import test from "node:test";
import assert from "node:assert/strict";
import { postMade, postName, parseCampaign, parseScript } from "./pipelines.ts";
import { memoryContext, remember, emptyMemory, type MemoryScope } from "./memory.ts";

test("a campaign keeps only well-formed posts and sensible days and channels", () => {
  const plan = parseCampaign({
    summary: "Build up, push, close.",
    posts: [
      { day: 1, channel: "Instagram", title: "Teaser", brief: "Close-up of the product, warm light", caption: "Something is coming." },
      { day: 99, channel: "tiktok", title: "Main", brief: "Bold poster with the offer", caption: "It’s here." },
      { day: 3, channel: "print", title: "", brief: "no title so dropped", caption: "" },
      { day: 4, channel: "email", title: "No brief" },
    ],
  });
  assert.ok(plan);
  assert.equal(plan.posts.length, 2);
  assert.equal(plan.posts[0].channel, "instagram");
  assert.equal(plan.posts[1].day, 2); // out-of-range day falls back to position
  assert.equal(plan.posts[1].channel, "instagram"); // unknown channel falls back
  assert.equal(parseCampaign({ posts: [] }), null);
  assert.equal(parseCampaign(null), null);
});

test("a script needs usable frames and falls back to a default duration", () => {
  const script = parseScript({
    title: "Launch", duration: 600, voiceover: "Meet the brew.",
    frames: [
      { at: 0, visual: "steam over a cup", line: "Meet the brew." },
      { at: 2, visual: "", line: "dropped, no visual" },
    ],
    look: "warm film grain",
  });
  assert.ok(script);
  assert.equal(script.frames.length, 1);
  assert.equal(script.duration, 8); // out-of-range durations fall back to the default
  assert.equal(parseScript({ frames: [] }), null);
});

test("scoped memory reaches its own pipeline and unscoped lessons reach everywhere", () => {
  let memory = emptyMemory;
  memory = remember(memory, "correction", "Never use stock photo handshakes", "revision", "visual" as MemoryScope);
  memory = remember(memory, "preference", "Keep captions under ten words", "chat", "copy" as MemoryScope);
  memory = remember(memory, "preference", "I prefer warm colors", "chat");
  const visual = memoryContext(memory, 8, ["correction", "preference"], "visual");
  const copy = memoryContext(memory, 8, ["correction", "preference"], "copy");
  assert.ok(visual.includes("stock photo handshakes"));
  assert.ok(!visual.includes("captions under ten words"));
  assert.ok(copy.includes("captions under ten words"));
  assert.ok(!copy.includes("stock photo handshakes"));
  assert.ok(visual.includes("warm colors") && copy.includes("warm colors"));
});

test("a campaign post stays marked as made, however long or punctuated the names", () => {
  const campaign = "Diwali: Launch of the whole festive jewellery collection for women";
  const title = "A look inside the collection";
  const name = postName(campaign, title);
  assert.equal(name.length, 80);
  // Saved before posts were numbered: matched by the name it was given.
  assert.equal(postMade([{ name }], campaign, title, 0), true);
  assert.equal(postMade([{ name }], campaign, "Last call", 1), false);
  assert.equal(postMade([{ name: postName("Diwali: Sale", "Day one") }], "Diwali: Sale", "Day one", 0), true);
  // Numbered posts match by place, even when truncation makes two names alike.
  assert.equal(postMade([{ name, post: 0 }], campaign, title, 0), true);
  assert.equal(postMade([{ name, post: 0 }], campaign, title, 1), false);
  assert.equal(postMade([], campaign, title, 0), false);
});
