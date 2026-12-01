// The photo editor's settings and the arithmetic behind them. Pure, so it tests without a browser.
// Colour changes are worked out here rather than with canvas filters, which Safari lacks.

export const cropRatios = { original: null, "1:1": 1, "4:5": 4 / 5, "3:4": 3 / 4, "9:16": 9 / 16, "16:9": 16 / 9 } as const;
export type CropRatio = keyof typeof cropRatios;

/** Positions and sizes are fractions of the finished picture; text size is a fraction of its width. */
export type Layer = { id: string; x: number; y: number; size: number } & (
  | { type: "text"; text: string; color: string; font: "heading" | "body" }
  | { type: "logo" }
);

export type Edits = {
  ratio: CropRatio;
  zoom: number;
  /** Where the crop sits, from 0 (left or top) to 1. */
  panX: number;
  panY: number;
  /** Quarter turns clockwise. */
  turns: number;
  flip: boolean;
  /** 100 is unchanged. */
  brightness: number;
  contrast: number;
  saturation: number;
  /** Degrees around the colour wheel. */
  hue: number;
  /** From -100 (cooler) to 100 (warmer). */
  warmth: number;
  tint: string | null;
  tintStrength: number;
  layers: Layer[];
};

export const initialEdits: Edits = {
  ratio: "original", zoom: 1, panX: 0.5, panY: 0.5, turns: 0, flip: false,
  brightness: 100, contrast: 100, saturation: 100, hue: 0, warmth: 0, tint: null, tintStrength: 40, layers: [],
};

export const needsAdjusting = (e: Edits) =>
  e.brightness !== 100 || e.contrast !== 100 || e.saturation !== 100 || e.hue !== 0 || e.warmth !== 0 || (e.tint !== null && e.tintStrength > 0);

export const isEdited = (e: Edits) =>
  needsAdjusting(e) || e.ratio !== "original" || e.zoom !== 1 || e.turns % 4 !== 0 || e.flip || e.layers.length > 0;

/** The part of a (turned) picture that's kept. */
export function cropRect(width: number, height: number, e: Pick<Edits, "ratio" | "zoom" | "panX" | "panY">) {
  const shape = cropRatios[e.ratio] ?? width / height;
  const w = Math.min(width, height * shape) / e.zoom;
  const h = w / shape;
  return {
    x: Math.round((width - w) * e.panX), y: Math.round((height - h) * e.panY),
    width: Math.round(w), height: Math.round(h),
  };
}

const light = (r: number, g: number, b: number) => 0.2126 * r + 0.7152 * g + 0.0722 * b;

/** Applies the colour settings to RGBA pixels in place. */
export function adjustPixels(data: Uint8ClampedArray, e: Edits) {
  if (!needsAdjusting(e)) return;
  const brightness = e.brightness / 100, contrast = e.contrast / 100, saturation = e.saturation / 100;
  const angle = (e.hue * Math.PI) / 180, c = Math.cos(angle), s = Math.sin(angle);
  // The same hue rotation CSS uses.
  const m = [
    0.213 + c * 0.787 - s * 0.213, 0.715 - c * 0.715 - s * 0.715, 0.072 - c * 0.072 + s * 0.928,
    0.213 - c * 0.213 + s * 0.143, 0.715 + c * 0.285 + s * 0.14, 0.072 - c * 0.072 - s * 0.283,
    0.213 - c * 0.213 - s * 0.787, 0.715 - c * 0.715 + s * 0.715, 0.072 + c * 0.928 + s * 0.072,
  ];
  const warm = e.warmth * 0.4;
  const strength = e.tint ? e.tintStrength / 100 : 0;
  const [tr, tg, tb] = [1, 3, 5].map((at) => parseInt((e.tint ?? "#000000").slice(at, at + 2), 16));
  const tintLight = light(tr, tg, tb);

  for (let i = 0; i < data.length; i += 4) {
    let r = (data[i] * brightness - 128) * contrast + 128;
    let g = (data[i + 1] * brightness - 128) * contrast + 128;
    let b = (data[i + 2] * brightness - 128) * contrast + 128;
    if (e.hue) [r, g, b] = [m[0] * r + m[1] * g + m[2] * b, m[3] * r + m[4] * g + m[5] * b, m[6] * r + m[7] * g + m[8] * b];
    if (saturation !== 1) {
      const grey = light(r, g, b);
      r = grey + (r - grey) * saturation;
      g = grey + (g - grey) * saturation;
      b = grey + (b - grey) * saturation;
    }
    r += warm;
    b -= warm;
    if (strength) {
      const shift = light(r, g, b) - tintLight;
      r += (tr + shift - r) * strength;
      g += (tg + shift - g) * strength;
      b += (tb + shift - b) * strength;
    }
    data[i] = r;
    data[i + 1] = g;
    data[i + 2] = b;
  }
}
