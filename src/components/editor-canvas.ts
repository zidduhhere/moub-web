"use client";

import { adjustPixels, cropRect, needsAdjusting, type Edits } from "@/lib/editor";

export type Fonts = { heading: string; body: string };
/** Where each layer landed, as fractions of the picture. */
export type Boxes = { id: string; left: number; top: number; width: number; height: number }[];

/** The picture turned and mirrored as chosen. */
export function turn(image: HTMLImageElement, turns: number, flip: boolean): HTMLCanvasElement {
  const sideways = turns % 2 !== 0;
  const canvas = document.createElement("canvas");
  canvas.width = sideways ? image.naturalHeight : image.naturalWidth;
  canvas.height = sideways ? image.naturalWidth : image.naturalHeight;
  const context = canvas.getContext("2d")!;
  context.translate(canvas.width / 2, canvas.height / 2);
  if (flip) context.scale(-1, 1);
  context.rotate((turns * Math.PI) / 2);
  context.drawImage(image, -image.naturalWidth / 2, -image.naturalHeight / 2);
  return canvas;
}

/**
 * Draws the finished picture. The preview and the saved file both come from here,
 * so what's saved is what was seen; `limit` only makes the preview smaller.
 */
export function render(
  canvas: HTMLCanvasElement, source: HTMLCanvasElement, edits: Edits,
  { logo, fonts, limit = Infinity }: { logo: HTMLImageElement | null; fonts: Fonts; limit?: number },
): Boxes {
  const crop = cropRect(source.width, source.height, edits);
  const scale = Math.min(1, limit / Math.max(crop.width, crop.height));
  const width = (canvas.width = Math.max(1, Math.round(crop.width * scale)));
  const height = (canvas.height = Math.max(1, Math.round(crop.height * scale)));
  const context = canvas.getContext("2d", { willReadFrequently: true })!;
  context.drawImage(source, crop.x, crop.y, crop.width, crop.height, 0, 0, width, height);
  if (needsAdjusting(edits)) {
    const pixels = context.getImageData(0, 0, width, height);
    adjustPixels(pixels.data, edits);
    context.putImageData(pixels, 0, 0);
  }
  // Layers go on top, so colour changes never alter added words or the logo.
  return edits.layers.flatMap((layer) => {
    const x = layer.x * width, y = layer.y * height;
    let w: number, h: number;
    if (layer.type === "logo") {
      if (!logo) return [];
      w = layer.size * width;
      h = w * ((logo.naturalHeight || 1) / (logo.naturalWidth || 1));
      context.drawImage(logo, x - w / 2, y - h / 2, w, h);
    } else {
      const size = layer.size * width;
      context.font = `${layer.font === "heading" ? 700 : 400} ${size}px ${fonts[layer.font]}`;
      context.textAlign = "center";
      context.textBaseline = "middle";
      context.fillStyle = layer.color;
      const lines = layer.text.split("\n");
      w = Math.max(size, ...lines.map((line) => context.measureText(line).width));
      h = lines.length * size * 1.2;
      lines.forEach((line, i) => context.fillText(line, x, y - h / 2 + size * 1.2 * (i + 0.5)));
    }
    return [{ id: layer.id, left: (x - w / 2) / width, top: (y - h / 2) / height, width: w / width, height: h / height }];
  });
}
