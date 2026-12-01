import test from "node:test";
import assert from "node:assert/strict";
import { newReel, parseReels, reelFromScript, reelFrames, sceneStarts, fps, maxScenes } from "./reel.ts";
import { emptyBrand } from "./brand.ts";

const brand = { ...emptyBrand, name: "Sunday Studio", offering: "Weekend pottery classes", palette: ["#426e49", "#e8e5dc"] };

test("a new video starts from the brand's own words and colours", () => {
  const reel = newReel(brand, "bold");
  assert.equal(reel.ratio, "vertical");
  assert.equal(reel.background.toLowerCase(), "#426e49");
  assert.equal(reel.scenes[0].title, "Sunday Studio");
  assert.equal(reel.scenes[1].title, "Weekend pottery classes");
});

test("scenes follow one another and add up to the video's length", () => {
  const reel = newReel(brand, "photo");
  reel.scenes = [{ ...reel.scenes[0], seconds: 2 }, { ...reel.scenes[1], seconds: 3 }];
  assert.deepEqual(sceneStarts(reel), [0, 2 * fps]);
  assert.equal(reelFrames(reel), 5 * fps);
});

test("saved videos are checked, and damaged ones are dropped or repaired", () => {
  assert.deepEqual(parseReels(null), []);
  assert.deepEqual(parseReels([{ id: "x" }, 5, { id: "y", scenes: [] }]), []);
  const good = newReel(brand, "bold");
  const [fixed] = parseReels([{ ...good, ratio: "round", background: "red", scenes: [
    { id: "s", title: "t".repeat(200), caption: 4, image: "https://example.com/a.png", seconds: 99 },
    ...Array.from({ length: 12 }, (_, i) => ({ id: `n${i}`, title: "n", caption: "", image: null, seconds: 2 })),
  ] }]);
  assert.equal(fixed.ratio, "vertical");
  assert.equal(fixed.background, "#121212");
  assert.equal(fixed.scenes.length, maxScenes);
  assert.deepEqual({ ...fixed.scenes[0], title: fixed.scenes[0].title.length }, { id: "s", title: 80, caption: "", image: null, seconds: 20, voiceover: "", audio: null });
  assert.deepEqual(parseReels([good]), [good]);
});

test("Rhea's script becomes scenes, using only the words meant for the screen", () => {
  const script = {
    title: "Open weekend", duration: 8, voiceover: "", look: "",
    frames: [
      { at: 0, visual: "hands on clay", line: "Caption: Try pottery" },
      { at: 3, visual: "shelves", line: "" },
      { at: 4, visual: "a finished mug", line: '"Come this weekend"' },
    ],
  };
  const reel = reelFromScript(brand, script, { id: "p1", name: "Open weekend", ratio: "landscape" });
  assert.equal(reel.id, "p1");
  assert.equal(reel.ratio, "landscape");
  assert.deepEqual(reel.scenes.map((s) => [s.title, s.seconds]), [["Try pottery", 4], ["Come this weekend", 4]]);
});

test("without a usable script the brand's own words are used", () => {
  const silent = { title: "t", duration: 8, voiceover: "", look: "", frames: [{ at: 0, visual: "v", line: "" }] };
  for (const script of [null, silent]) {
    const reel = reelFromScript(brand, script, { id: "p2", name: "My clip", ratio: "vertical" });
    assert.equal(reel.name, "My clip");
    assert.equal(reel.scenes[0].title, "Sunday Studio");
  }
});
