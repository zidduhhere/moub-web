import test from "node:test";
import assert from "node:assert/strict";
import { emptyBrand } from "./brand.ts";
import { newReel, parseReels } from "./reel.ts";
import { fitSeconds, freshAudio, narration, spoken, wavSeconds } from "./voice.ts";

/** A silent 16-bit mono WAV of the given length. */
function wav(seconds: number, rate = 8000) {
  const bytes = new Uint8Array(44 + rate * 2 * seconds);
  const view = new DataView(bytes.buffer);
  const tag = (at: number, text: string) => [...text].forEach((c, i) => view.setUint8(at + i, c.charCodeAt(0)));
  tag(0, "RIFF"); tag(8, "WAVE"); tag(12, "fmt "); tag(36, "data");
  view.setUint32(16, 16, true); view.setUint32(24, rate, true); view.setUint32(28, rate * 2, true); view.setUint32(40, rate * 2 * seconds, true);
  return Buffer.from(bytes).toString("base64");
}

const brand = { ...emptyBrand, name: "Sunday Studio" };
const voice = { language: "en-IN", speaker: "priya" } as const;

test("a recording's length is read from the file, and rubbish has none", () => {
  assert.equal(wavSeconds(wav(2)), 2);
  assert.equal(wavSeconds("not audio"), 0);
});

test("the voice reads its own words, or the words on screen", () => {
  const scene = newReel(brand, "bold").scenes[0];
  assert.equal(narration({ ...scene, title: "Weekend sale", caption: "Come and see us", voiceover: "" }), "Weekend sale. Come and see us");
  assert.equal(narration({ ...scene, title: "Sale!", caption: "Today", voiceover: "" }), "Sale! Today");
  assert.equal(narration({ ...scene, voiceover: "  Say this instead " }), "Say this instead");
});

test("audio counts only while it matches the words and the voice", () => {
  const scene = { ...newReel(brand, "bold").scenes[0], title: "Hello", caption: "", voiceover: "" };
  const made = { ...scene, audio: { data: "data:audio/wav;base64,AAAA", seconds: 2, said: spoken(voice, narration(scene)) } };
  assert.ok(freshAudio(made, voice));
  assert.equal(freshAudio({ ...made, title: "Goodbye" }, voice), null);
  assert.equal(freshAudio(made, { ...voice, speaker: "ritu" }), null);
  assert.equal(freshAudio(made, null), null);
});

test("a scene lasts at least as long as its narration", () => {
  assert.equal(fitSeconds(3, 1.2), 3);
  assert.equal(fitSeconds(3, 4.1), 4.5);
  assert.equal(fitSeconds(3, 60), 20);
});

test("older videos load without a voice, and saved narration survives", () => {
  const reel = newReel(brand, "bold");
  const old = JSON.parse(JSON.stringify(reel));
  delete old.voice;
  old.scenes.forEach((s: Record<string, unknown>) => { delete s.voiceover; delete s.audio; });
  const [loaded] = parseReels([old]);
  assert.equal(loaded.voice, null);
  assert.equal(loaded.scenes[0].audio, null);
  const spokenReel = { ...reel, voice, scenes: [{ ...reel.scenes[0], voiceover: "Hi", audio: { data: "data:audio/wav;base64,AAAA", seconds: 1, said: "x" } }] };
  assert.deepEqual(parseReels([spokenReel]), [spokenReel]);
});
