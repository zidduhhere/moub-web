"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { Brand } from "@/lib/brand";
import { cropRatios, initialEdits, isEdited, type CropRatio, type Edits, type Layer } from "@/lib/editor";
import { render, turn, type Boxes } from "./editor-canvas";
import { useEditorFonts } from "./editor-fonts";
import { Icon } from "./icons";
import { useKeys } from "./keys";
import { Loader } from "./loader";
import { usePicture } from "./picture";
import { BackButton } from "./scaffold";
import { ErrorLine } from "./ui";
import { imageKey, type Project, type Workspace } from "./workspace-store";

const tools = ["Crop", "Adjust", "Colors", "Text", "Logo"] as const;
type Tool = (typeof tools)[number];
const button = "min-h-11 rounded-full border border-hairline-strong px-4 text-sm font-medium hover:bg-elevated disabled:opacity-40";
const toggle = (on: boolean) => `min-h-11 rounded-full px-4 text-sm font-medium ${on ? "bg-ink text-background" : "border border-hairline text-ink-muted hover:bg-ink/7"}`;

function useImage(url: string | null | undefined) {
  const [loaded, setLoaded] = useState<{ url: string; image: HTMLImageElement }>();
  useEffect(() => {
    if (!url) return;
    let live = true;
    const image = new window.Image();
    image.src = url;
    image.decode().then(() => live && setLoaded({ url, image }), () => {});
    return () => { live = false; };
  }, [url]);
  return loaded && loaded.url === url ? loaded.image : null;
}

function Slider({ label, value, min, max, step = 1, onChange }: {
  label: string; value: number; min: number; max: number; step?: number; onChange: (value: number) => void;
}) {
  return (
    <label className="flex items-center gap-3 text-sm">
      <span className="w-24 shrink-0 text-ink-muted">{label}</span>
      <input type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))}
        className="min-h-11 min-w-0 flex-1 accent-burnt-orange" />
    </label>
  );
}

/** Brand colours first, then white, black and any colour of your own. */
export function Swatches({ label, colors, value, onPick }: { label: string; colors: string[]; value: string | null; onPick: (color: string) => void }) {
  const all = [...new Set([...colors, "#FFFFFF", "#000000"].map((c) => c.toUpperCase()))];
  return (
    <div role="group" aria-label={label} className="flex flex-wrap items-center gap-2">
      {all.map((color) => (
        <button key={color} type="button" aria-label={color} aria-pressed={value?.toUpperCase() === color} onClick={() => onPick(color)}
          className={`size-10 rounded-full border-2 ${value?.toUpperCase() === color ? "border-ink" : "border-hairline-strong"}`} style={{ background: color }} />
      ))}
      <label className="flex items-center gap-2 text-xs text-ink-muted">
        <input type="color" aria-label={`${label}: your own`} value={value ?? "#cc6039"} onChange={(e) => onPick(e.target.value)} className="swatch size-10" />
        Your own
      </label>
    </div>
  );
}

type Props = { project: Project; workspace: Workspace; brand: Brand; onClose: () => void };

/** Edits the selected version. A new version (a save, or Iris's change) starts a clean slate. */
export function PhotoEditor(props: Props) {
  return (
    // Covers the whole app, sidebar included, so the back button belongs at the far left.
    <div className="fixed inset-0 z-40 overflow-y-auto bg-background [--page-left:0px]">
      <Editor key={props.project.selected} {...props} />
    </div>
  );
}

function Editor({ project: p, workspace, brand, onClose }: Props) {
  const { ai, ask } = useKeys();
  const version = p.versions.find((v) => v.id === p.selected);
  const picture = usePicture(version ? imageKey(workspace.userId, p.id, version.id) : null);
  const image = useImage(picture?.url);
  const logo = useImage(brand.logo);
  const [edits, setEdits] = useState<Edits>(initialEdits);
  const [tool, setTool] = useState<Tool>("Crop");
  const [selected, setSelected] = useState<string | null>(null);
  const [change, setChange] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const boxes = useRef<Boxes>([]);
  const drag = useRef<{ x: number; y: number }>(null);
  const busy = p.status === "generating" || saving;
  const dirty = isEdited(edits);

  const { fonts, loaded: fontsReady } = useEditorFonts(brand.fontPairing);

  const source = useMemo(() => (image ? turn(image, edits.turns, edits.flip) : null), [image, edits.turns, edits.flip]);
  useEffect(() => {
    if (!source) return;
    const frame = requestAnimationFrame(() => {
      const node = canvas.current;
      if (!node) return;
      boxes.current = render(node, source, edits, { logo, fonts, limit: 1100 });
      const box = (tool === "Text" || tool === "Logo") && boxes.current.find((b) => b.id === selected);
      if (!box) return;
      const context = node.getContext("2d")!;
      context.setLineDash([8, 6]);
      context.lineWidth = Math.max(2, node.width / 400);
      context.strokeStyle = "#e8e5dc";
      context.strokeRect(box.left * node.width, box.top * node.height, box.width * node.width, box.height * node.height);
    });
    return () => cancelAnimationFrame(frame);
  }, [source, edits, logo, fonts, fontsReady, selected, tool]);

  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  const set = (patch: Partial<Edits>) => setEdits((e) => ({ ...e, ...patch }));
  const patchLayer = (id: string, patch: Partial<Layer>) =>
    setEdits((e) => ({ ...e, layers: e.layers.map((l) => (l.id === id ? ({ ...l, ...patch } as Layer) : l)) }));
  const removeLayer = (id: string) => setEdits((e) => ({ ...e, layers: e.layers.filter((l) => l.id !== id) }));
  const texts = edits.layers.filter((l) => l.type === "text");
  const text = texts.find((l) => l.id === selected);
  const mark = edits.layers.find((l) => l.type === "logo");

  function addText() {
    const id = crypto.randomUUID();
    set({ layers: [...edits.layers, { id, type: "text", text: "Your text", x: 0.5, y: 0.5, size: 0.08, color: "#FFFFFF", font: "heading" }] });
    setSelected(id);
  }

  function addLogo() {
    const id = crypto.randomUUID();
    set({ layers: [...edits.layers, { id, type: "logo", x: 0.2, y: 0.14, size: 0.22 }] });
    setSelected(id);
  }

  /** Moves the crop, or the chosen text or logo, by a share of the picture's width and height. */
  function move(dx: number, dy: number) {
    const clamp = (n: number) => Math.min(1, Math.max(0, n));
    setEdits((e) => {
      if (tool === "Crop") return { ...e, panX: clamp(e.panX - dx), panY: clamp(e.panY - dy) };
      return { ...e, layers: e.layers.map((l) => (l.id === selected ? { ...l, x: clamp(l.x + dx), y: clamp(l.y + dy) } : l)) };
    });
  }

  /** The picture as it looks now, as a file. */
  async function flatten() {
    const out = document.createElement("canvas");
    render(out, source!, edits, { logo, fonts });
    const blob = await new Promise<Blob | null>((resolve) => out.toBlob(resolve, "image/png"));
    if (!blob) throw new Error("This browser couldn’t save the picture.");
    return blob;
  }

  async function save() {
    setSaving(true);
    setError(null);
    try {
      await workspace.saveEdit(p.id, await flatten());
      onClose();
    } catch {
      setError("I couldn’t save that. Free some space on this device and try again.");
      setSaving(false);
    }
  }

  async function askIris() {
    const request = change.trim();
    if (!request || busy || !source) return;
    if (!ai) return ask();
    setError(null);
    try {
      // Iris works from what you see, so unsaved edits become a version first.
      if (dirty) {
        setSaving(true);
        await workspace.saveEdit(p.id, await flatten());
      }
      void workspace.revise(p.id, request);
      setChange("");
    } catch {
      setError("I couldn’t save your edits, so nothing was sent.");
    }
    setSaving(false);
  }

  function leave() {
    if (!dirty || window.confirm("Leave without saving your edits?")) onClose();
  }

  return (
    <div className="mx-auto flex min-h-full w-full max-w-[760px] flex-col gap-4 px-4 pb-8">
      <BackButton onClick={leave} />
      <header className="flex h-20 shrink-0 items-center justify-center">
        <h1 className="text-[17px] font-medium">Edit photo</h1>
        <div className="absolute right-4 flex gap-1 md:right-5">
          <button type="button" disabled={!dirty || busy} onClick={() => { setEdits(initialEdits); setSelected(null); }}
            className="min-h-11 px-3 text-sm font-medium text-ink-muted disabled:opacity-40">Reset</button>
          <button type="button" disabled={!dirty || busy || !source} onClick={() => void save()}
            className="min-h-11 rounded-full bg-ink px-5 text-sm font-medium text-background disabled:opacity-40">Save</button>
        </div>
      </header>

      <div className="relative grid min-h-64 place-items-center">
        {source ? (
          <canvas ref={canvas} tabIndex={0} aria-label="Your picture. Drag, or use the arrow keys, to move the crop or the chosen text or logo."
            className="max-h-[52dvh] max-w-full touch-none rounded-[18px]"
            onPointerDown={(e) => {
              const rect = e.currentTarget.getBoundingClientRect();
              const x = (e.clientX - rect.left) / rect.width, y = (e.clientY - rect.top) / rect.height;
              if (tool === "Text" || tool === "Logo") {
                // The topmost layer under the pointer is picked up.
                const hit = boxes.current.findLast((b) => x >= b.left && x <= b.left + b.width && y >= b.top && y <= b.top + b.height);
                if (!hit) return;
                setSelected(hit.id);
                setTool(edits.layers.find((l) => l.id === hit.id)?.type === "logo" ? "Logo" : "Text");
              } else if (tool !== "Crop") return;
              drag.current = { x, y };
              e.currentTarget.setPointerCapture(e.pointerId);
            }}
            onPointerMove={(e) => {
              if (!drag.current || busy) return;
              const rect = e.currentTarget.getBoundingClientRect();
              const x = (e.clientX - rect.left) / rect.width, y = (e.clientY - rect.top) / rect.height;
              move(x - drag.current.x, y - drag.current.y);
              drag.current = { x, y };
            }}
            onPointerUp={() => (drag.current = null)}
            onPointerCancel={() => (drag.current = null)}
            onKeyDown={(e) => {
              const step = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
              if (!step || busy) return;
              e.preventDefault();
              move(step[0] * 0.02, step[1] * 0.02);
            }} />
        ) : (
          <p className="text-sm text-ink-muted">{picture && !picture.url ? "That picture is no longer on this device." : "Loading…"}</p>
        )}
        {busy && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 rounded-[18px] bg-black/60">
            <Loader size={56} />
            <p aria-live="polite" className="text-sm">{p.status === "generating" ? p.progress || "Iris is working…" : "Saving…"}</p>
            {p.status === "generating" && <button type="button" onClick={() => workspace.stop(p.id)} className={button}>Stop</button>}
          </div>
        )}
      </div>
      {(error || p.error) && <ErrorLine>{error ?? p.error}</ErrorLine>}

      <fieldset disabled={busy || !source} className="flex flex-col gap-3 disabled:opacity-50">
        <legend className="sr-only">Editing tools</legend>
        <div role="group" aria-label="Tool" className="flex flex-wrap justify-center gap-1.5">
          {tools.map((t) => <button key={t} type="button" aria-pressed={tool === t} onClick={() => setTool(t)} className={toggle(tool === t)}>{t}</button>)}
        </div>
        <div className="flex flex-col gap-3 rounded-[28px] border border-hairline bg-panel p-4">
          {tool === "Crop" && (
            <>
              <div role="group" aria-label="Shape" className="flex flex-wrap gap-1.5">
                {(Object.keys(cropRatios) as CropRatio[]).map((r) => (
                  <button key={r} type="button" aria-pressed={edits.ratio === r} onClick={() => set({ ratio: r, panX: 0.5, panY: 0.5 })} className={toggle(edits.ratio === r)}>
                    {r === "original" ? "Original" : r}
                  </button>
                ))}
              </div>
              <Slider label="Zoom" value={edits.zoom} min={1} max={3} step={0.05} onChange={(zoom) => set({ zoom })} />
              <div className="flex flex-wrap items-center gap-2">
                <button type="button" onClick={() => set({ turns: (edits.turns + 1) % 4 })} className={button}>Rotate</button>
                <button type="button" aria-pressed={edits.flip} onClick={() => set({ flip: !edits.flip })} className={button}>Flip</button>
                <p className="text-xs text-ink-muted">Drag the picture to position it.</p>
              </div>
            </>
          )}
          {tool === "Adjust" && (
            <>
              <Slider label="Brightness" value={edits.brightness} min={50} max={150} onChange={(brightness) => set({ brightness })} />
              <Slider label="Contrast" value={edits.contrast} min={50} max={150} onChange={(contrast) => set({ contrast })} />
            </>
          )}
          {tool === "Colors" && (
            <>
              <Slider label="Saturation" value={edits.saturation} min={0} max={200} onChange={(saturation) => set({ saturation })} />
              <Slider label="Hue" value={edits.hue} min={-180} max={180} onChange={(hue) => set({ hue })} />
              <Slider label="Warmth" value={edits.warmth} min={-100} max={100} onChange={(warmth) => set({ warmth })} />
              <p className="text-sm font-medium">Tint</p>
              <Swatches label="Tint color" colors={brand.palette} value={edits.tint} onPick={(tint) => set({ tint })} />
              {edits.tint && (
                <>
                  <Slider label="Strength" value={edits.tintStrength} min={0} max={100} onChange={(tintStrength) => set({ tintStrength })} />
                  <button type="button" onClick={() => set({ tint: null })} className={`${button} self-start`}>Remove tint</button>
                </>
              )}
              <p className="text-xs text-ink-muted">These change the whole picture. To recolor one thing, ask Iris below.</p>
            </>
          )}
          {tool === "Text" && (
            <>
              <div className="flex flex-wrap gap-1.5">
                {texts.map((l) => (
                  <button key={l.id} type="button" aria-pressed={l.id === selected} onClick={() => setSelected(l.id)} className={`${toggle(l.id === selected)} max-w-40 truncate`}>
                    {l.type === "text" && (l.text.trim() || "Empty")}
                  </button>
                ))}
                <button type="button" disabled={edits.layers.length >= 8} onClick={addText} className={button}>Add text</button>
              </div>
              {text?.type === "text" && (
                <>
                  <textarea aria-label="Words" rows={2} maxLength={200} value={text.text} onChange={(e) => patchLayer(text.id, { text: e.target.value })}
                    className="field field-sizing-content w-full resize-none rounded-[22px] px-5 py-3" />
                  <Slider label="Size" value={text.size} min={0.025} max={0.25} step={0.005} onChange={(size) => patchLayer(text.id, { size })} />
                  <div role="group" aria-label="Font" className="flex flex-wrap gap-1.5">
                    {(["heading", "body"] as const).map((font) => (
                      <button key={font} type="button" aria-pressed={text.font === font} onClick={() => patchLayer(text.id, { font })} className={toggle(text.font === font)}>
                        {font === "heading" ? "Heading font" : "Body font"}
                      </button>
                    ))}
                  </div>
                  <Swatches label="Text color" colors={brand.palette} value={text.color} onPick={(color) => patchLayer(text.id, { color })} />
                  <button type="button" onClick={() => removeLayer(text.id)} className={`${button} self-start text-error`}>Remove text</button>
                </>
              )}
              <p className="text-xs text-ink-muted">Drag text to move it. Words already in the picture can’t be retyped here; ask Iris below.</p>
            </>
          )}
          {tool === "Logo" && (
            !brand.logo ? <p className="text-sm text-ink-muted">Your brand kit has no logo yet.</p> : !mark ? (
              <button type="button" onClick={addLogo} className={`${button} self-start`}>Add your logo</button>
            ) : (
              <>
                <Slider label="Size" value={mark.size} min={0.05} max={0.8} step={0.01} onChange={(size) => { setSelected(mark.id); patchLayer(mark.id, { size }); }} />
                <div className="flex flex-wrap items-center gap-2">
                  <button type="button" onClick={() => removeLayer(mark.id)} className={`${button} text-error`}>Remove logo</button>
                  <p className="text-xs text-ink-muted">Drag the logo to move it.</p>
                </div>
              </>
            )
          )}
        </div>
      </fieldset>

      <form className="flex flex-col gap-2" onSubmit={(e) => { e.preventDefault(); void askIris(); }}>
        <div className="field flex min-h-14 items-center rounded-full pr-1.5 pl-5">
          <input aria-label="Ask Iris for a change" placeholder="Ask Iris for a change…" value={change} maxLength={500} disabled={busy}
            onChange={(e) => setChange(e.target.value)} className="min-w-0 flex-1 bg-transparent text-base outline-none placeholder:text-ink-muted/60" />
          <button type="submit" aria-label="Send to Iris" disabled={!change.trim() || busy || !source}
            className="grid size-11 shrink-0 place-items-center rounded-full bg-burnt-orange text-white disabled:opacity-35">
            <Icon name="up" size={17} />
          </button>
        </div>
        <p className="text-center text-xs text-ink-muted">
          Uses 1 image from your OpenRouter account.{dirty && " Your edits are saved as a version first."} Iris redraws the picture, so added text may change slightly.
        </p>
      </form>
    </div>
  );
}
