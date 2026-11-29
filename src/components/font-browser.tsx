"use client";

import { useEffect, useRef, useState } from "react";
import { categories, curated, type Category, type Family } from "@/lib/fonts";
import { family, useFont } from "./brand-fonts";

const page = 30;

/** Every Google font, searchable: pick one for headlines and one for text. */
export function FontBrowser({ heading, body, onPick, onClose }: {
  heading?: string; body?: string; onPick: (heading: string, body: string) => void; onClose: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [all, setAll] = useState<{ families: Family[]; full: boolean }>();
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<Category | null>(null);
  const [count, setCount] = useState(page);

  useEffect(() => {
    if (!dialog.current?.open) dialog.current?.showModal();
    let live = true;
    fetch("/api/fonts")
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .catch(() => ({ families: curated, full: false }))
      .then((found) => live && setAll(found));
    return () => { live = false; };
  }, []);

  const search = query.trim().toLowerCase();
  const shown = (all?.families ?? []).filter(
    (f) => (!category || f.category === category) && (!search || f.name.toLowerCase().includes(search)),
  );
  const narrow = (change: () => void) => {
    change();
    setCount(page);
  };

  const role = (label: string, name?: string) => (
    <div className="min-w-0 flex-1 rounded-[14px] bg-elevated p-3">
      <p className="text-xs text-ink-muted">{label}</p>
      <p className="truncate text-[17px]" style={{ fontFamily: family(name) }}>{name ?? "None yet"}</p>
    </div>
  );

  return (
    <dialog ref={dialog} onClose={onClose} aria-labelledby="fonts-title"
      className="m-auto h-[min(680px,92dvh)] max-h-none w-[min(560px,calc(100%-1.5rem))] rounded-[28px] border border-hairline bg-background p-0 text-left text-ink backdrop:bg-black/70">
      <div className="flex h-full flex-col">
        <div className="flex items-center justify-between p-5 pb-3">
          <h2 id="fonts-title" className="text-[22px] font-medium">All fonts</h2>
          <button type="button" onClick={() => dialog.current?.close()} aria-label="Done"
            className="grid size-11 place-items-center rounded-full bg-burnt-orange text-white">✓</button>
        </div>
        <div className="px-5">
          {/* Enter here must not submit the question behind the dialog. */}
          <input type="search" autoFocus aria-label="Search fonts" placeholder="Search fonts" value={query}
            onChange={(e) => narrow(() => setQuery(e.target.value))} onKeyDown={(e) => e.key === "Enter" && e.preventDefault()}
            className="field min-h-11 w-full rounded-full px-4" />
        </div>
        <div role="group" aria-label="Category" className="flex shrink-0 gap-2 overflow-x-auto px-5 py-3">
          {[null, ...categories].map((c) => (
            <button key={c ?? "all"} type="button" aria-pressed={category === c} onClick={() => narrow(() => setCategory(c))}
              className={`min-h-9 shrink-0 rounded-full px-4 text-sm font-medium ${category === c ? "bg-burnt-orange text-background" : "bg-elevated"}`}>
              {c ?? "All"}
            </button>
          ))}
        </div>
        <div className="flex gap-3 px-5 pb-3">{role("Headlines", heading)}{role("Text", body)}</div>
        <p aria-live="polite" className="px-5 pb-2 text-xs text-ink-muted">
          {!all ? "Loading fonts…" : `${shown.length.toLocaleString()} font${shown.length === 1 ? "" : "s"}${all.full ? "" : ". Couldn’t reach the full catalogue, so this is a shorter list."}`}
        </p>
        <ul key={`${category}-${search}`} className="min-h-0 flex-1 overflow-y-auto border-t border-hairline px-5">
          {shown.slice(0, count).map((f) => (
            <Row key={f.name} font={f} heading={heading} body={body} onPick={onPick} />
          ))}
          {shown.length > count && <More key={count} onVisible={() => setCount((n) => n + page)} />}
        </ul>
      </div>
    </dialog>
  );
}

/** True once the element has scrolled near the screen. */
function useSeen<T extends Element>() {
  const ref = useRef<T>(null);
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    const observer = new IntersectionObserver(([entry]) => entry.isIntersecting && setSeen(true), { rootMargin: "200px" });
    observer.observe(ref.current!);
    return () => observer.disconnect();
  }, []);
  return [ref, seen] as const;
}

function Row({ font, heading, body, onPick }: {
  font: Family; heading?: string; body?: string; onPick: (heading: string, body: string) => void;
}) {
  const [ref, seen] = useSeen<HTMLLIElement>();
  const status = useFont(seen ? font.name : undefined);
  const use = (label: string, selected: boolean, h: string, b: string) => (
    <button type="button" aria-pressed={selected} aria-label={`Use ${font.name} for ${label.toLowerCase()}`} onClick={() => onPick(h, b)}
      className={`min-h-9 rounded-full px-3 text-xs font-medium ${selected ? "bg-burnt-orange text-background" : "bg-elevated"}`}>
      {label}
    </button>
  );
  return (
    <li ref={ref} className="flex flex-wrap items-center gap-x-3 gap-y-2 border-b border-hairline py-3">
      <div className="min-w-0 flex-1 basis-48">
        <p className={`truncate text-[22px] leading-snug ${status === "ready" ? "" : "text-ink-muted"}`}
          style={{ fontFamily: status === "ready" ? family(font.name) : undefined }}>Quiet minds make loud brands</p>
        <p className="truncate text-xs">
          {font.name} <span className="text-ink-muted">{font.category}{status === "failed" && " · couldn’t load"}</span>
        </p>
      </div>
      <div className="flex gap-2">
        {use("Headlines", heading === font.name, font.name, body ?? "Inter")}
        {use("Text", body === font.name, heading ?? "Inter", font.name)}
      </div>
    </li>
  );
}

function More({ onVisible }: { onVisible: () => void }) {
  const [ref, seen] = useSeen<HTMLLIElement>();
  const latest = useRef(onVisible);
  useEffect(() => { latest.current = onVisible; });
  useEffect(() => { if (seen) latest.current(); }, [seen]);
  return <li ref={ref} className="py-4 text-center text-xs text-ink-muted">Loading more…</li>;
}
