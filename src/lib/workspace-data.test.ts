import test from "node:test";
import assert from "node:assert/strict";
import { normalizeWorkspaceData } from "./workspace-data.ts";

test("a legacy video project is repaired instead of crashing its page", () => {
  const data = normalizeWorkspaceData({
    projects: [{
      id: "video-one", createdAt: 100, status: "failed", progress: "", error: "stopped",
      name: "Launch video", brief: "A short launch video", output: "video", presetId: "video-vertical", quantity: 1,
      script: { title: "Broken old save", duration: 8 },
    }],
    chat: { messages: [], history: [], revising: null },
    memory: { entries: [] },
  }, 1000);

  assert.equal(data.projects.length, 1);
  assert.deepEqual(data.projects[0].versions, []);
  assert.equal(data.projects[0].selected, null);
  assert.equal(data.projects[0].script, undefined);
});

test("a malformed script keeps only usable frames and a stale selection falls back", () => {
  const data = normalizeWorkspaceData({
    projects: [{
      id: "video-one", createdAt: 100, status: "ready", progress: "", error: null,
      versions: [{ id: "a", createdAt: 90, label: "A" }], selected: "missing",
      name: "Launch video", brief: "A short launch video", output: "video", presetId: "video-horizontal", quantity: 1,
      script: { title: "Launch", duration: 8, voiceover: "", frames: [{ at: 0, visual: "Opening shot", line: "" }, { visual: "" }], look: "" },
    }],
  }, 1000);

  assert.equal(data.projects[0].selected, "a");
  assert.equal(data.projects[0].presetId, "video-vertical");
  assert.equal(data.projects[0].script?.frames.length, 1);
});

test("damaged projects, chat cards and memory entries are removed without losing the rest", () => {
  const data = normalizeWorkspaceData({
    projects: [
      { id: "bad", output: "hologram", name: "Bad", brief: "Bad" },
      { id: "good", createdAt: 100, status: "ready", progress: "", error: null, versions: [], selected: null,
        name: "Poster", brief: "A poster", output: "poster", presetId: "poster-a4", quantity: 2 },
    ],
    chat: {
      messages: [{ id: "m", role: "assistant", text: "Hello" }, { id: "broken", role: "plan", plan: { output: "hologram" } }],
      history: [{ role: "user", content: "Hi" }, { role: "tool" }], revising: 4,
    },
    memory: { entries: [{ id: "ok", kind: "preference", text: "Warm colors", source: "chat", createdAt: 1, updatedAt: 1, uses: 1 }, { kind: "unknown" }] },
  }, 1000);

  assert.deepEqual(data.projects.map((p) => p.id), ["good"]);
  assert.equal(data.chat.messages.length, 1);
  assert.deepEqual(data.chat.history, [{ role: "user", content: "Hi" }]);
  assert.equal(data.chat.revising, null);
  assert.equal(data.memory.entries.length, 1);
});
