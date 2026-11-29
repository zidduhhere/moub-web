"use client";

import { useEffect, useRef, useState } from "react";
import { normalizeHex, palettes, suggestions, textOn, voiceExample, voices, type Palette } from "@/lib/brand";
import { pairingById, pairingId, pairingIdeas, type Pairing } from "@/lib/fonts";
import { team } from "@/lib/team";
import { api, reason } from "./api";
import { family, useFont } from "./brand-fonts";
import { FontBrowser } from "./font-browser";
import { KeyPrompt, useKeys } from "./keys";
import { resize } from "./pictures";
import { Loader } from "./loader";
import { Question } from "./scaffold";
import { nav, type StepProps } from "./steps";
import { TeamBadge } from "./team-badge";
import { TypeSpecimen } from "./type-specimen";
import { Card, ErrorLine, Note, QuietButton, TextField } from "./ui";

export function VoicePreview(props: StepProps) {
  const { state, dispatch } = props;
  const { ai } = useKeys();
  const saved = state.brand.voiceSample;
  const [busy, setBusy] = useState(ai && !saved);
  const [failed, setFailed] = useState(false);
  const text = saved || voiceExample(state.brand);

  useEffect(() => {
    if (!ai || saved) return;
    const stop = new AbortController();
    api<{ text: string }>("/api/suggest", { kind: "voicePreview", brand: { ...state.brand, logo: null } }, stop.signal)
      .then((r) => dispatch({ type: "brand", patch: { voiceSample: r.text } }))
      .catch(() => !stop.signal.aborted && setFailed(true))
      .finally(() => !stop.signal.aborted && setBusy(false));
    return () => stop.abort();
    // Written once per visit, from the answers as they were on arrival.
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <Question {...nav(props)} wide title="Does this sound like your brand?" continueTitle="This feels right"
      skipTitle="Adjust the tone" onSkip={() => dispatch({ type: "back" })} disabled={busy}
      onSubmit={() => { dispatch({ type: "brand", patch: { voiceSample: text } }); dispatch({ type: "continue" }); }}>
      <div className="w-full rounded-[28px] border border-hairline bg-elevated p-7 text-left">
        {busy ? (
          <div className="flex flex-col items-center gap-3 py-4"><Loader size={64} /><Note>Wispr is writing…</Note></div>
        ) : (
          <>
            <p className="mb-3 text-sm font-medium text-ink-muted">Example wording</p>
            <p className="text-2xl leading-snug font-medium break-words sm:text-[30px]">{text || "Nothing to show yet."}</p>
          </>
        )}
      </div>
      {failed && <Note>Wispr couldn’t write a preview just now, so this is built from your answers.</Note>}
      {!ai && <KeyPrompt>Add an OpenRouter key and Wispr will write this for you.</KeyPrompt>}
    </Question>
  );
}

export function Typography(props: StepProps) {
  const { state, dispatch } = props;
  const { brand } = state;
  const ideas = pairingIdeas(brand.voices);
  const current = pairingById(brand.fontPairing) ?? ideas[0];
  const [browsing, setBrowsing] = useState(false);
  const failed = useFont(current.heading) === "failed";
  const name = brand.name.trim() || "Your brand";

  const select = (id: string) =>
    dispatch({ type: "brand", patch: { fontPairing: id, rationale: { ...brand.rationale, typography: pairingById(id)?.reason } } });

  // The best match is on the guidelines from the start. It also replaces ids from the first web version.
  useEffect(() => {
    if (!brand.fontPairing?.startsWith("gf:")) select(ideas[0].id);
    // Only on arrival, so "Decide later" can clear it on the way out.
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <Question {...nav(props)} wide
      lead={<TeamBadge member={team[0]} size={56} />}
      title={brand.voices.length ? `I picked these for a ${brand.voices.map((v) => voices[v].label.toLowerCase()).join(" and ")} brand like ${name}.` : `Here are some typefaces I think could suit ${name}.`}
      helper="Pick a pairing to see it on the guidelines, or browse the full list. You can change it later."
      skipTitle="Decide later"
      onSkip={() => { dispatch({ type: "brand", patch: { fontPairing: null, rationale: { ...brand.rationale, typography: undefined } } }); dispatch({ type: "skip" }); }}
      disabled={!brand.fontPairing}>
      <TypeSpecimen name={current.heading} text={name} />
      <div className="flex max-w-[560px] flex-col gap-1.5">
        <p className="text-lg break-words" style={{ fontFamily: family(current.body) }}>{brand.offering || "A short line about what you make or offer."}</p>
        <p className="text-xs text-ink-muted">{current.reason}</p>
      </div>
      <div className="grid w-full grid-cols-2 gap-3 sm:grid-cols-3">
        {ideas.map((idea) => <PairingChip key={idea.id} idea={idea} chosen={current.id === idea.id} onClick={() => select(idea.id)} />)}
      </div>
      {failed && <Note>Couldn’t reach Google Fonts, so these show in a font already on your device.</Note>}
      <button type="button" onClick={() => setBrowsing(true)} className="min-h-12 rounded-full border border-hairline-strong px-6 text-sm font-medium hover:bg-elevated">
        Aa&ensp;Browse all fonts
      </button>
      {browsing && (
        <FontBrowser heading={current.heading} body={current.body} onClose={() => setBrowsing(false)}
          onPick={(h, b) => select(pairingId(h, b))} />
      )}
    </Question>
  );
}

function PairingChip({ idea, chosen, onClick }: { idea: Pairing; chosen: boolean; onClick: () => void }) {
  useFont(idea.heading);
  return (
    <button type="button" aria-pressed={chosen} aria-label={`${idea.heading} with ${idea.body}`} onClick={onClick}
      className={`flex min-w-0 flex-col items-center gap-0.5 rounded-[22px] px-3 py-3.5 transition-colors ${chosen ? "bg-ink text-background" : "bg-elevated hover:bg-elevated-hover"}`}>
      <span className="text-[28px]" style={{ fontFamily: family(idea.heading) }}>Aa</span>
      <span className="w-full truncate text-xs">{idea.name}</span>
    </button>
  );
}

export function Colors(props: StepProps) {
  const { state, dispatch } = props;
  const { ai } = useKeys();
  const { brand } = state;
  const [ideas, setIdeas] = useState<Palette[]>(() => suggestions(palettes, brand.voices));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const seen = useRef<string[]>([]);
  const heading = family(pairingById(brand.fontPairing)?.heading);
  const same = (a: string[]) => a.join() === brand.palette.join();
  const custom = brand.palette.length && !ideas.some((i) => same(i.colors));

  async function more() {
    setBusy(true);
    setError(null);
    seen.current.push(...ideas.map((i) => i.name));
    try {
      const result = await api<{ palettes: Palette[] }>("/api/suggest", { kind: "palettes", brand: { ...brand, logo: null, palette: [] }, avoid: seen.current });
      setIdeas(result.palettes);
    } catch (e) {
      setError(reason(e));
    }
    setBusy(false);
  }

  const choose = (colors: string[], why?: string) =>
    dispatch({ type: "brand", patch: { palette: colors, rationale: { ...brand.rationale, palette: why } } });

  // Own colors: up to five, first is the primary.
  function edit(index: number, value: string | null) {
    const next = [...brand.palette];
    if (value === null) next.splice(index, 1);
    else next[index] = normalizeHex(value) ?? next[index];
    choose(next);
  }

  return (
    <Question {...nav(props)} wide title={`Colors for ${brand.name}.`} helper="Pick a palette, or set your own colors." skipTitle="Decide later"
      disabled={!brand.palette.length}>
      <div className="grid w-full gap-3 sm:grid-cols-3">
        {ideas.map((idea) => (
          <Card key={idea.name} selected={same(idea.colors)} onClick={() => choose(idea.colors, idea.reason)} className="overflow-hidden">
            <div className="mb-3 flex h-24 flex-col justify-end rounded-2xl p-3" style={{ background: idea.colors[0], color: textOn(idea.colors[0]) }}>
              <p className="truncate text-xl font-bold" style={{ fontFamily: heading }}>{brand.name}</p>
            </div>
            <div className="mb-3 flex gap-1.5">
              {idea.colors.map((c, i) => <span key={i} title={c} className="h-6 flex-1 rounded-full border border-hairline-strong" style={{ background: c }} />)}
            </div>
            <p className="text-sm font-medium">{idea.name}</p>
            <p className="mt-1 text-xs text-ink-muted">{idea.reason}</p>
          </Card>
        ))}
      </div>
      {!ai ? <KeyPrompt>Add an OpenRouter key for color ideas made for your brand.</KeyPrompt>
        : busy ? <Loader size={32} /> : <QuietButton onClick={() => void more()}>More ideas from Wispr</QuietButton>}
      {error && <ErrorLine>{error}</ErrorLine>}
      <div className={`flex w-full flex-wrap items-center justify-center gap-3 rounded-[22px] border-2 bg-elevated p-4 ${custom ? "border-burnt-orange" : "border-transparent"}`}>
        <span className="w-full text-sm font-medium text-ink-muted">Your colors</span>
        {brand.palette.map((c, i) => (
          <span key={i} className="flex flex-col items-center gap-1">
            <input type="color" value={c.toLowerCase()} aria-label={`Color ${i + 1}`} onChange={(e) => edit(i, e.target.value)} className="swatch size-12" />
            <button type="button" onClick={() => edit(i, null)} className="min-h-6 text-xs text-ink-muted">Remove</button>
          </span>
        ))}
        {brand.palette.length < 5 && (
          <button type="button" onClick={() => choose([...brand.palette, "#CC6039"])} aria-label="Add a color"
            className="grid size-12 place-items-center self-start rounded-full border border-dashed border-hairline-strong text-xl">+</button>
        )}
      </div>
    </Question>
  );
}

const styles = { symbol: "Symbol", wordmark: "Wordmark", monogram: "Monogram", emblem: "Emblem" };

export function LogoStep(props: StepProps) {
  const { state, dispatch } = props;
  const { ai } = useKeys();
  const { brand } = state;
  const [style, setStyle] = useState<keyof typeof styles>("symbol");
  const [direction, setDirection] = useState("");
  const [concepts, setConcepts] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const job = useRef<AbortController>(null);
  useEffect(() => () => job.current?.abort(), []);

  async function create(refining: boolean) {
    const stop = (job.current = new AbortController());
    setBusy(true);
    setError(null);
    try {
      const result = await api<{ images: string[] }>("/api/logo",
        { brand: { ...brand, logo: null }, style, [refining ? "refine" : "direction"]: direction }, stop.signal);
      setConcepts(result.images.map((b64) => `data:image/png;base64,${b64}`));
      setDirection("");
    } catch (e) {
      if (!stop.signal.aborted) setError(reason(e));
    }
    setBusy(false);
  }

  async function pick(source: string) {
    try {
      dispatch({ type: "brand", patch: { logo: await resize(source, 768) } });
      setError(null);
    } catch {
      setError("We couldn’t open that image. Try another one.");
    }
  }

  function upload(file: File | undefined) {
    if (!file) return;
    if (file.size > 10_000_000) return setError("That file is over 10 MB. Try a smaller image.");
    const reader = new FileReader();
    reader.onload = () => void pick(String(reader.result));
    reader.readAsDataURL(file);
  }

  if (busy) {
    return (
      <main role="status" className="flex min-h-dvh flex-col items-center justify-center gap-5 px-6 text-center">
        <Loader size={110} />
        <p className="text-[30px] font-medium">Drawing your logo…</p>
        <Note>Good logos take about a minute.</Note>
        <QuietButton onClick={() => job.current?.abort()}>Stop and go back</QuietButton>
      </main>
    );
  }

  return (
    <Question {...nav(props)} wide title="Let’s make you a logo."
      helper="I’ll draw a few concepts from what you’ve told me. Pick one, or ask me to change it."
      skipTitle={brand.logo ? undefined : "I’ll add one later"} continueTitle="Use this logo" disabled={!brand.logo}>
      {brand.logo && (
        <div className="flex flex-col items-center gap-1">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={brand.logo} alt="Your logo" className="size-36 rounded-[22px] bg-white object-contain p-3" />
          <QuietButton onClick={() => dispatch({ type: "brand", patch: { logo: null } })}>Remove</QuietButton>
        </div>
      )}
      {ai ? (
        <>
          <div role="group" aria-label="Logo style" className="flex w-full gap-2">
            {(Object.keys(styles) as (keyof typeof styles)[]).map((s) => (
              <button key={s} type="button" aria-pressed={style === s} onClick={() => setStyle(s)}
                className={`min-h-12 flex-1 rounded-full text-sm font-medium ${style === s ? "bg-burnt-orange text-background" : "bg-elevated"}`}>
                {styles[s]}
              </button>
            ))}
          </div>
          {concepts.length > 0 && (
            <>
              <div className="grid w-full grid-cols-3 gap-3">
                {concepts.map((c, i) => (
                  <button key={i} type="button" onClick={() => void pick(c)} aria-label={`Logo concept ${i + 1}`}
                    className="aspect-square rounded-[18px] bg-white p-3 hover:outline-3 hover:outline-burnt-orange">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={c} alt="" className="size-full object-contain" />
                  </button>
                ))}
              </div>
              <Note>Tap a concept to use it. An AI image model made these; similarity to existing logos isn’t checked.</Note>
            </>
          )}
          <TextField label={concepts.length ? "Change something" : "Anything specific?"} maxLength={300} value={direction} error={null}
            placeholder={concepts.length ? "e.g. simpler, rounder" : "e.g. a leaf, very minimal"} onChange={(e) => setDirection(e.target.value)} />
          <button type="button" onClick={() => void create(concepts.length > 0)}
            className="min-h-12 rounded-full border border-hairline-strong px-6 font-medium hover:bg-elevated">
            {concepts.length ? "Make new concepts" : "Create logos"}
          </button>
        </>
      ) : (
        <KeyPrompt>Add an OpenRouter key to create logos, or upload your own below.</KeyPrompt>
      )}
      <label className="grid min-h-11 cursor-pointer place-items-center text-sm font-medium text-ink-muted underline has-focus-visible:outline-2">
        Upload your own logo
        <input type="file" accept="image/png,image/jpeg,image/webp,image/svg+xml" className="sr-only" onChange={(e) => upload(e.target.files?.[0])} />
      </label>
      {error && <ErrorLine>{error}</ErrorLine>}
    </Question>
  );
}

type Idea = { line: string; why: string };

export function Tagline(props: StepProps) {
  const { state, dispatch } = props;
  const { ai } = useKeys();
  const { brand } = state;
  const [ideas, setIdeas] = useState<Idea[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function write(signal?: AbortSignal) {
    setBusy(true);
    setError(null);
    try {
      const result = await api<{ taglines: Idea[] }>("/api/suggest",
        { kind: "taglines", brand: { ...brand, logo: null }, avoid: ideas.map((i) => i.line) }, signal);
      setIdeas(result.taglines);
    } catch (e) {
      if (signal?.aborted) return;
      setError(reason(e));
    }
    setBusy(false);
  }

  useEffect(() => {
    if (!ai) return;
    const stop = new AbortController();
    const start = window.setTimeout(() => void write(stop.signal));
    return () => { window.clearTimeout(start); stop.abort(); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const choose = (line: string, why?: string) =>
    dispatch({ type: "brand", patch: { tagline: line, rationale: { ...brand.rationale, tagline: why } } });

  return (
    <Question {...nav(props)} title={`Taglines for ${brand.name}.`}
      helper={ai ? "I wrote these from what you told me. Pick one, edit it, or write your own." : "Write your own, or let Wispr suggest some."}
      skipTitle="Skip for now" onSkip={() => { choose(""); dispatch({ type: "skip" }); }} disabled={!brand.tagline.trim()}>
      {!ai && <KeyPrompt>Add an OpenRouter key for tagline ideas.</KeyPrompt>}
      {busy && <div className="flex flex-col items-center gap-3 py-4"><Loader size={48} /><Note>Wispr is writing…</Note></div>}
      {!busy && ideas.map((idea) => (
        <Card key={idea.line} selected={brand.tagline === idea.line} onClick={() => choose(idea.line, idea.why)}>
          <p className="pr-8 text-base font-medium">{idea.line}</p>
          <p className="mt-1 text-xs text-ink-muted">{idea.why}</p>
        </Card>
      ))}
      <TextField label="Your tagline" placeholder="Or write your own" maxLength={80} value={brand.tagline} error={null}
        onChange={(e) => choose(e.target.value)} />
      {ai && !busy && <QuietButton onClick={() => void write()}>{ideas.length ? "More options" : "Write taglines"}</QuietButton>}
      {error && <ErrorLine>{error}</ErrorLine>}
    </Question>
  );
}
