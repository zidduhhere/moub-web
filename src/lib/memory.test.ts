import assert from "node:assert/strict";
import { test } from "node:test";
import { capturePreference, emptyMemory, forget, memoryContext, remember } from "./memory.ts";

test("explicit remember and ordinary preferences are captured, creation requests are not", () => {
  assert.deepEqual(capturePreference("Remember that headlines should be short."), ["headlines should be short"]);
  assert.deepEqual(capturePreference("I prefer minimal layouts. Please avoid stock photos."), [
    "I prefer minimal layouts",
    "Please avoid stock photos",
  ]);
  assert.deepEqual(capturePreference("Create a poster for the bakery opening."), []);
});

test("lessons merge instead of duplicating and stay bounded", () => {
  let memory = remember(emptyMemory, "preference", "Use less text", "chat");
  memory = remember(memory, "preference", "use less text!", "revision");
  assert.equal(memory.entries.length, 1);
  assert.equal(memory.entries[0].uses, 2);
  for (let i = 0; i < 30; i++) memory = remember(memory, "experience", `Approved work ${i}`, "approval");
  assert.equal(memory.entries.length, 24);
});

test("corrections come before preferences in the model context", () => {
  let memory = remember(emptyMemory, "preference", "Likes warm colors", "chat");
  memory = remember(memory, "correction", "Make the headline bigger", "revision");
  const context = memoryContext(memory);
  assert.ok(context.indexOf("Make the headline bigger") < context.indexOf("Likes warm colors"));
  assert.match(context, /Correction:/);
});

test("creative context can leave approved-work examples out", () => {
  let memory = remember(emptyMemory, "preference", "Use less text", "chat");
  memory = remember(memory, "experience", "Approved a bake sale poster", "approval");
  const visual = memoryContext(memory, 8, ["correction", "preference"]);
  assert.match(visual, /Use less text/);
  assert.doesNotMatch(visual, /bake sale/);
});

test("a lesson can be forgotten", () => {
  const memory = remember(emptyMemory, "preference", "Never use gradients", "chat");
  assert.equal(forget(memory, memory.entries[0].id).entries.length, 0);
});
