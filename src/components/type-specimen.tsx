"use client";

import { useLayoutEffect, useRef, useState } from "react";
import { family, useFont } from "./brand-fonts";

/**
 * The word set large on guidelines, as in the app: ascender, x-height, baseline
 * and descender lines measured from the real font, over a 12-column grid.
 */
export function TypeSpecimen({ name, text }: { name: string; text: string }) {
  const box = useRef<HTMLDivElement>(null);
  const status = useFont(name);
  const [width, setWidth] = useState(0);

  useLayoutEffect(() => {
    const element = box.current!;
    const observer = new ResizeObserver(() => setWidth(element.clientWidth));
    observer.observe(element);
    setWidth(element.clientWidth);
    return () => observer.disconnect();
  }, []);

  return (
    <div ref={box} className="min-h-[150px] w-full">
      {/* Remounting when the font changes or arrives draws the guides again. */}
      {width > 0 && status !== "loading" && <Drawing key={`${name}-${status}`} name={name} text={text} width={width} />}
    </div>
  );
}

function Drawing({ name, text, width }: { name: string; text: string; width: number }) {
  const context = document.createElement("canvas").getContext("2d")!;
  const measure = (sample: string, size: number) => {
    context.font = `400 ${size}px ${family(name).replace("var(--font-sans)", "sans-serif")}`;
    return context.measureText(sample);
  };
  // As large as the width allows, up to the app's 130, leaving the right edge to the labels.
  const size = Math.max(24, Math.min(130, (100 * (width - 84)) / Math.max(1, measure(text, 100).width)));
  const ascender = measure("h", size).actualBoundingBoxAscent;
  const xHeight = measure("x", size).actualBoundingBoxAscent;
  const descender = measure("p", size).actualBoundingBoxDescent;
  const all = measure(text, size);
  const baseline = 26 + Math.max(ascender, all.actualBoundingBoxAscent);
  const guides = [
    ["Ascender", baseline - ascender],
    ["X-height", baseline - xHeight],
    ["Baseline", baseline],
    ["Descender", baseline + descender],
  ] as const;
  // Labels sit just above their line, pushed down where small type would stack them.
  let previous = -Infinity;
  const lines = guides.map(([label, y]) => ({ label, y, at: (previous = Math.max(y - 4, previous + 12)) }));
  const height = Math.max(baseline + Math.max(descender, all.actualBoundingBoxDescent) + 22, previous + 6);

  return (
    <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} role="img" aria-label={`${text} set in ${name}`} className="block">
      <g className="guide-grid" stroke="var(--color-burnt-orange)" strokeOpacity="0.45">
        {Array.from({ length: 13 }, (_, i) => {
          const x = Math.min(width - 0.5, Math.max(0.5, (width * i) / 12));
          return <line key={i} x1={x} x2={x} y1="0" y2={height} />;
        })}
      </g>
      {lines.map(({ label, y, at }) => (
        <g key={label} className="guide-line">
          <line x1="0" x2={width} y1={y} y2={y} stroke="var(--color-ink-muted)" strokeOpacity="0.45" />
          <text x={width - 6} y={at} textAnchor="end" fontSize="11" fontStyle="italic" fill="var(--color-ink-muted)">{label}</text>
        </g>
      ))}
      <text x="6" y={baseline} fontSize={size} fill="var(--color-ink)" style={{ fontFamily: family(name) }}>{text}</text>
    </svg>
  );
}
