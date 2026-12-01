import test from "node:test";
import assert from "node:assert/strict";
import { keyStatusFrom, parseKeys, requestKeyHeaders } from "./keys.ts";

const all = { openrouter: "sk-or-abc1234", sarvam: "sk_sarvam5678", gemini: "gm-9999" };

test("saved keys keep only well-formed values", () => {
  assert.deepEqual(parseKeys(null), {});
  assert.deepEqual(parseKeys("not json"), {});
  assert.deepEqual(parseKeys(JSON.stringify({ openrouter: "  sk-or-abc1234 ", sarvam: "has space", gemini: 5, other: "x" })), { openrouter: "sk-or-abc1234" });
});

test("each route is sent only the keys it uses", () => {
  assert.deepEqual(requestKeyHeaders("/api/chat", all), { "x-moub-openrouter-key": all.openrouter });
  assert.deepEqual(requestKeyHeaders("/api/transcribe", all), { "x-moub-sarvam-key": all.sarvam });
  assert.deepEqual(Object.keys(requestKeyHeaders("/api/video", all)), ["x-moub-openrouter-key", "x-moub-gemini-key"]);
  assert.deepEqual(requestKeyHeaders("/api/keys", all), {});
  assert.deepEqual(requestKeyHeaders("/api/chat", {}), {});
});

test("a browser key takes the place of the server's", () => {
  const status = keyStatusFrom(
    { openrouter: { source: "env", ending: "envA" }, sarvam: { source: "env", ending: "envB" }, gemini: { source: null, ending: "" } },
    { openrouter: all.openrouter },
  );
  assert.deepEqual(status.openrouter, { source: "browser", ending: "1234" });
  assert.deepEqual(status.sarvam, { source: "env", ending: "envB" });
  assert.deepEqual(status.gemini, { source: null, ending: "" });
});
