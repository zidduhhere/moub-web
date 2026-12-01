import assert from "node:assert/strict";
import { test } from "node:test";
import { colorWords, merge, emptyBrand, parseExtraction, suggestions, palettes } from "./brand.ts";
import { initialState, missing, parseState, reduce, type Action, type State } from "./onboarding.ts";

const run = (state: State, ...actions: Action[]) => actions.reduce(reduce, state);
const go: Action = { type: "continue" };
const skip: Action = { type: "skip" };
const patch = (p: Partial<State["brand"]>): Action => ({ type: "brand", patch: p });

const named = run(initialState, { type: "name", value: "  Maya " }, go);
const atWelcome = run(named, { type: "role", value: "founder" }, go);
const atAnalyzing = run(atWelcome, go, patch({ name: " Chai Co " }), go, patch({ type: "product" }), go,
  patch({ offering: "Spiced tea" }), go);

test("a blank name does not advance and says why", () => {
  const next = run(initialState, { type: "name", value: "   " }, go);
  assert.equal(next.step, "callName");
  assert.equal(next.error, "Tell us what to call you to continue.");
});

test("name and role lead straight to welcome", () => {
  assert.equal(named.name, "Maya");
  assert.equal(run(named, go).error, "Choose one to continue.");
  assert.equal(atWelcome.step, "welcome");
});

test("back keeps the answers and stops at the first screen", () => {
  assert.equal(run(named, { type: "back" }).name, "Maya");
  assert.deepEqual(run(initialState, { type: "back" }), initialState);
});

test("brand name, type and description are required", () => {
  assert.equal(run(atWelcome, go, go).error, "Enter a brand name to continue.");
  assert.equal(atAnalyzing.step, "analyzing");
  assert.equal(atAnalyzing.brand.name, "Chai Co");
});

test("only service and place brands are asked about reach", () => {
  assert.equal(run(atAnalyzing, go, go).step, "differentiator");
  assert.equal(run(atAnalyzing, patch({ type: "place" }), go, go).step, "reach");
});

test("the voice preview only follows a chosen voice, and two is the limit", () => {
  const atVoice = run(atAnalyzing, go, skip, skip);
  assert.equal(atVoice.step, "voice");
  assert.equal(run(atVoice, skip).step, "typography");
  const picked = run(atVoice, { type: "toggleVoice", voice: "clear" }, { type: "toggleVoice", voice: "playful" },
    { type: "toggleVoice", voice: "refined" });
  assert.deepEqual(picked.brand.voices, ["clear", "playful"]);
  assert.equal(run(picked, go).step, "voicePreview");
});

const atReview = run(atAnalyzing, go, skip, skip, skip, skip, skip, skip, skip);

test("the design steps end at the brand board, then the saved kit", () => {
  assert.equal(atReview.step, "review");
  assert.equal(run(atReview, go).step, "complete");
});

test("editing from the board returns to it", () => {
  const edited = run(atReview, { type: "edit", step: "palette" }, go);
  assert.equal(edited.step, "review");
  assert.equal(edited.editing, false);
  assert.deepEqual(edited.history, atReview.history);
  const voice = run(atReview, { type: "edit", step: "voice" }, { type: "toggleVoice", voice: "clear" }, go);
  assert.equal(voice.step, "voicePreview");
  assert.equal(run(voice, go).step, "review");
  assert.deepEqual(run(voice, go).history, atReview.history);
});

test("changing the facts drops the confirmed voice wording", () => {
  const confirmed = run(atReview, patch({ voiceSample: "Hi" }));
  assert.equal(run(confirmed, patch({ palette: ["#000000"] })).brand.voiceSample, "Hi");
  assert.equal(run(confirmed, patch({ offering: "Coffee" })).brand.voiceSample, "");
});

test("a spoken description asks only for what is missing", () => {
  const heard = run(atWelcome, { type: "talk" },
    { type: "heard", extraction: { name: "Chai Co", type: "service", offering: "Tea catering", evidence: {} } });
  assert.equal(heard.step, "heard");
  const gaps = run(heard, go);
  assert.equal(gaps.step, "gaps");
  assert.deepEqual(missing(gaps), ["audience", "reach", "differentiators"]);
  const unclear = run(gaps, skip, { type: "answer", field: "reach", extraction: null, text: "hmm" });
  assert.match(unclear.error!, /didn’t catch/);
  const done = run(unclear, skip, skip);
  assert.equal(done.step, "analyzing");
  assert.equal(done.brand.audienceUndecided, true);
});

test("answered questions are not asked again after speaking", () => {
  const extraction = { name: "A", type: "product" as const, offering: "B", audience: "C", differentiators: ["price" as const], evidence: {} };
  const analyzing = run(atWelcome, { type: "talk" }, { type: "heard", extraction }, go);
  assert.equal(analyzing.step, "analyzing");
  assert.equal(run(analyzing, go).step, "voice");
});

test("extraction drops invented values and never overwrites an edit", () => {
  const ex = parseExtraction('```json\n{"name":"New","type":"spaceship","differentiators":["price","magic"]}\n```')!;
  assert.equal(ex.type, undefined);
  assert.deepEqual(ex.differentiators, ["price"]);
  assert.equal(merge({ ...emptyBrand, name: "Mine" }, ex).name, "Mine");
  assert.equal(parseExtraction("no json here"), null);
});

test("colors are named and suggestions follow the voice", () => {
  assert.equal(colorWords("#CC6039"), "terracotta orange");
  assert.equal(suggestions(palettes, ["refined"])[0].name, "Ink and paper");
});

test("saved progress is restored", () => {
  assert.deepEqual(parseState(JSON.stringify(atReview)), atReview);
});

test("stage 1 saves keep working, damaged ones start over", () => {
  const old = parseState('{"step":"welcome","name":"Maya","role":"founder"}');
  assert.equal(old.step, "welcome");
  assert.equal(old.brand.name, "");
  for (const raw of [null, "", "{", "null", '{"step":"nope"}', '{"step":"team","name":4}']) {
    assert.deepEqual(parseState(raw), initialState);
  }
});

test("progress saved on the removed team pages carries on from welcome", () => {
  const saved = parseState(JSON.stringify({ ...atWelcome, step: "team", history: ["callName", "role"] }));
  assert.equal(saved.step, "welcome");
  assert.equal(saved.name, "Maya");
  const later = parseState(JSON.stringify({ ...atWelcome, step: "name", history: ["callName", "role", "team", "welcome"] }));
  assert.deepEqual(later.history, ["callName", "role", "welcome"]);
});
