import test from "node:test";
import assert from "node:assert/strict";
import { adjustPixels, cropRect, initialEdits, isEdited, needsAdjusting } from "./editor.ts";

const px = (...rgb: number[]) => new Uint8ClampedArray([...rgb, 255]);
const run = (rgb: number[], change: object) => {
  const data = px(...rgb);
  adjustPixels(data, { ...initialEdits, ...change });
  return Array.from(data);
};

test("untouched settings leave the picture alone", () => {
  assert.equal(isEdited(initialEdits), false);
  assert.equal(needsAdjusting(initialEdits), false);
  assert.deepEqual(run([10, 120, 200], {}), [10, 120, 200, 255]);
  assert.deepEqual(run([10, 120, 200], { tint: "#ff0000", tintStrength: 0 }), [10, 120, 200, 255]);
  assert.equal(isEdited({ ...initialEdits, hue: 10 }), true);
});

test("each colour setting does what it says", () => {
  assert.deepEqual(run([100, 100, 100], { brightness: 150 }), [150, 150, 150, 255]);
  assert.deepEqual(run([178, 78, 128], { contrast: 200 }), [228, 28, 128, 255]);
  const [r, g, b] = run([200, 50, 50], { saturation: 0 });
  assert.ok(r === g && g === b);
  const warm = run([100, 100, 100], { warmth: 100 });
  assert.ok(warm[0] > 100 && warm[2] < 100);
  const turned = run([200, 50, 50], { hue: 120 });
  assert.ok(turned[1] > turned[0], "red turns towards green");
  // A tint recolours while keeping how light the pixel is.
  const tinted = run([128, 128, 128], { tint: "#0000ff", tintStrength: 100 });
  assert.ok(tinted[2] > tinted[0]);
  const light = (c: number[]) => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
  assert.ok(light(tinted) > 90);
});

test("a crop keeps the chosen shape, zooms in and stays inside the picture", () => {
  const edits = { ...initialEdits };
  assert.deepEqual(cropRect(1000, 1500, edits), { x: 0, y: 0, width: 1000, height: 1500 });
  assert.deepEqual(cropRect(1000, 1500, { ...edits, ratio: "1:1" }), { x: 0, y: 250, width: 1000, height: 1000 });
  assert.deepEqual(cropRect(1000, 1500, { ...edits, ratio: "1:1", panY: 1 }), { x: 0, y: 500, width: 1000, height: 1000 });
  assert.deepEqual(cropRect(1000, 1000, { ...edits, zoom: 2, panX: 0, panY: 0 }), { x: 0, y: 0, width: 500, height: 500 });
  const wide = cropRect(1000, 1500, { ...edits, ratio: "16:9" });
  assert.equal(wide.width, 1000);
  assert.ok(Math.abs(wide.width / wide.height - 16 / 9) < 0.01);
});
