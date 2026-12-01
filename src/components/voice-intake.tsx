"use client";

import { useEffect, useRef, useState } from "react";
import { brandTypes, intakeFields, isFilled, reaches, typeCopy, differentiators, type Extraction, type IntakeField } from "@/lib/brand";
import { missing } from "@/lib/onboarding";
import { api, reason } from "./api";
import { KeyPrompt, useKeys } from "./keys";
import { useRecorder } from "./recorder";
import { BackButton, Question } from "./scaffold";
import type { StepProps } from "./steps";
import { accents, ActionButton, ChoiceRow, ErrorLine, Note, QuietButton, TextArea, TextField } from "./ui";

function MicButton({ listening, size = 80, disabled, onClick }: { listening: boolean; size?: number; disabled?: boolean; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} disabled={disabled}
      aria-label={listening ? "Stop recording" : "Start talking"}
      style={{ width: size, height: size }}
      className={`grid shrink-0 place-items-center rounded-full border-[2.5px] transition-[color,border-color,box-shadow] duration-500 disabled:opacity-40 motion-safe:transition-transform motion-safe:active:scale-95 ${
        listening
          ? "border-burnt-orange text-burnt-orange shadow-[0_0_32px_rgb(204_96_57/0.30)]"
          : "border-ink"
      }`}>
      <svg width={size * 0.4} height={size * 0.4} viewBox="0 0 24 24" fill="currentColor" aria-hidden>
        {listening ? <rect x="6" y="6" width="12" height="12" rx="2" /> : (
          <path d="M12 15a4 4 0 0 0 4-4V6a4 4 0 1 0-8 0v5a4 4 0 0 0 4 4Zm7-4h-2a5 5 0 0 1-10 0H5a7 7 0 0 0 6 6.9V21h2v-3.1A7 7 0 0 0 19 11Z" />
        )}
      </svg>
    </button>
  );
}

/**
 * The pillowtalk animation, ported from the native app's PillowtalkCapsules:
 * concentric frames hugging the screen edge that ripple inward. They swell
 * with your voice while you speak (burnt orange) and breathe gently while
 * the pipeline thinks (blue). Drawn with one rAF loop writing straight to
 * the ring elements, so the voice level never triggers a React render.
 * With reduced motion the frames freeze on a single calm frame.
 */
function Pillowtalk({ listening, working, level }: { listening: boolean; working: boolean; level: { readonly current: number } }) {
  const host = useRef<HTMLDivElement>(null);
  const live = useRef({ listening, working });
  useEffect(() => {
    live.current = { listening, working };
  }, [listening, working]);

  useEffect(() => {
    const node = host.current;
    if (!node) return;
    const rings = Array.from(node.children) as HTMLElement[];
    const count = rings.length;
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const blue = [71, 116, 227];
    const orange = [204, 96, 57];
    let tint = [...(live.current.listening ? orange : blue)];
    // Crossfades energy between the voice level and the idle breath, so
    // starting and stopping the recording never snaps.
    let blend = live.current.listening ? 1 : 0;
    let frame = 0;

    const draw = (time: number) => {
      const t = time / 1000;
      const reduced = media.matches;
      const reach = Math.min(node.clientWidth, node.clientHeight) * 0.42;
      const { listening, working } = live.current;
      const target = listening ? orange : blue;
      tint = tint.map((c, i) => c + (target[i] - c) * 0.07);
      blend += ((listening ? 1 : 0) - blend) * 0.07;
      const breath = working ? (0.5 + 0.5 * Math.sin(t * 2.4)) * 0.6 : 0.15 + 0.1 * Math.sin(t * 0.8);
      const energy = reduced ? 0.3 : blend * level.current + (1 - blend) * breath;
      const [r, g, b] = tint.map(Math.round);
      for (let i = 0; i < count; i++) {
        const f = i / (count - 1); // 0 = outer edge
        // A wave travelling inward; louder voice, taller wave.
        const wave = reduced ? 0.5 : 0.5 + 0.5 * Math.sin(t * 2.0 - f * 3.2);
        const glow = Math.min(1, energy * (0.55 + 0.9 * wave));
        // Frames breathe outward toward the screen edge with the voice.
        const inset = Math.max(0, f * reach - energy * 14 * (1 - f));
        const ring = rings[i];
        ring.style.inset = `${inset.toFixed(1)}px`;
        ring.style.borderRadius = `${(26 + f * reach * 0.5).toFixed(1)}px`;
        ring.style.backgroundColor = `rgb(${r} ${g} ${b} / ${((0.025 + 0.05 * glow) * (1 - f * 0.4)).toFixed(4)})`;
        ring.style.border = `${(1.5 + 3 * glow * (1 - f)).toFixed(2)}px solid rgb(${r} ${g} ${b} / ${(0.1 + 0.45 * glow * (1 - f * 0.55)).toFixed(4)})`;
      }
    };

    const tick = (time: number) => {
      draw(time);
      frame = requestAnimationFrame(tick);
    };
    const sync = () => {
      cancelAnimationFrame(frame);
      if (media.matches) draw(performance.now());
      else frame = requestAnimationFrame(tick);
    };
    media.addEventListener("change", sync);
    sync();
    return () => {
      cancelAnimationFrame(frame);
      media.removeEventListener("change", sync);
    };
  }, [level]);

  return (
    <div ref={host} aria-hidden className="pointer-events-none fixed inset-0 overflow-hidden blur-[0.6px]">
      {Array.from({ length: 8 }, (_, i) => (
        <div key={i} className="absolute" />
      ))}
    </div>
  );
}

/** One long description, spoken (Malayalam or English) or typed. */
export function Rant({ dispatch, canSpeak }: StepProps & { canSpeak: boolean }) {
  const { ai } = useKeys();
  const [preferTyping, setTyping] = useState(false);
  const typing = preferTyping || !canSpeak;
  const [typed, setTyped] = useState("");
  const [reading, setReading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const open = useRef(true);
  useEffect(() => { open.current = true; return () => { open.current = false; }; }, []);

  async function read(text: string) {
    setReading(true);
    setError(null);
    try {
      const { extraction } = await api<{ extraction: Extraction }>("/api/intake", { text });
      if (open.current) dispatch({ type: "heard", extraction });
    } catch (e) {
      if (!open.current) return;
      // Keep the words in the box so nothing said is lost.
      setTyped(text);
      setTyping(true);
      setError(reason(e));
      setReading(false);
    }
  }

  const mic = useRecorder(read);
  const busy = reading || mic.stage === "working";
  const status = mic.stage === "listening" ? "Listening. Tap to finish." : mic.stage === "working" ? "Listening back…" : reading ? "Reading what you said…" : "Tap to talk";

  return (
    <main className="flex min-h-dvh flex-col">
      {/* The frames hug the screen edge behind everything else; typing hides them, as in the app. */}
      {!typing && <Pillowtalk listening={mic.stage === "listening"} working={busy} level={mic.level} />}
      <div className="relative flex h-20 shrink-0 items-center">
        <BackButton label="Close" onClick={() => dispatch({ type: "back" })} />
      </div>
      <div className="enter relative mx-auto flex w-full max-w-[560px] flex-1 flex-col items-center justify-center gap-5 px-5 pb-16 text-center">
        <h1 className="text-[30px] leading-tight font-medium text-balance sm:text-[46px]">Tell me about your business</h1>
        <p className="max-w-[420px] text-sm text-ink-muted">What you do, who it’s for, what makes it yours. Say as much as you like in Malayalam or English. I’ll ask about anything I miss.</p>
        {typing ? (
          <>
            <TextArea label="Your business" placeholder="Describe it in your own words…" rows={5} maxLength={6000} value={typed} error={null}
              autoFocus onChange={(e) => setTyped(e.target.value)} />
            <ActionButton busy={reading} disabled={!typed.trim()} onClick={() => void read(typed)}>Continue</ActionButton>
          </>
        ) : (
          <>
            <MicButton listening={mic.stage === "listening"} disabled={busy} onClick={mic.toggle} />
            <p aria-live="polite" className="text-sm text-ink-muted">{status}</p>
          </>
        )}
        {(error || mic.error) && <ErrorLine>{error ?? mic.error}</ErrorLine>}
        {canSpeak && (
          <QuietButton disabled={busy} onClick={() => { mic.cancel(); setTyping(!typing); setError(null); }}>
            {typing ? "Talk instead" : "Type it instead"}
          </QuietButton>
        )}
        {!canSpeak && (
          <KeyPrompt>{ai ? "Speaking needs a Sarvam key. Add it, or type for now." : "Wispr needs your API keys to read or hear your description."}</KeyPrompt>
        )}
      </div>
    </main>
  );
}

export function Heard({ state, dispatch }: StepProps) {
  const { brand, evidence } = state;
  const set = (patch: Partial<typeof brand>) => dispatch({ type: "brand", patch });
  const quote = (field: IntakeField) =>
    !isFilled(brand, field) ? (
      <p className="px-1 text-[13px] text-warm-yellow">I didn’t catch this one.</p>
    ) : evidence[field] ? (
      <p className="px-1 text-[13px] leading-relaxed break-words text-ink-muted">You said: “{evidence[field]}”</p>
    ) : null;
  const fields = [
    { field: "name", label: "Brand name", max: 80, rows: 1 },
    { field: "offering", label: "What you offer", max: 600, rows: 2 },
    { field: "audience", label: "Who it’s for", max: 600, rows: 2 },
  ] as const;
  const extras = [
    brand.reach && ["Where you work", reaches[brand.reach]],
    brand.differentiators.length > 0 && ["Why people choose you", brand.differentiators.map((d) => differentiators[d]).join(", ")],
  ].filter((x) => !!x);
  const card = "flex flex-col gap-2.5 rounded-[28px] border border-hairline bg-panel p-4 sm:p-5";

  return (
    <Question title="Here’s what I heard" helper="Fix anything that’s off. I’ll ask about the rest next."
      continueTitle="Looks right" skipTitle="Start over"
      onSkip={() => {
        set(Object.fromEntries(intakeFields.map((f) => [f, f === "differentiators" ? [] : f === "type" || f === "reach" ? null : ""])));
        dispatch({ type: "back" });
      }}
      onSubmit={() => dispatch({ type: "continue" })}>
      <div className="flex w-full flex-col gap-3 text-left">
        {fields.map(({ field, label, max, rows }) => (
          <div key={field} className={card}>
            <label htmlFor={`heard-${field}`} className="px-1 text-sm font-medium">{label}</label>
            {/* The field grows with its words, so nothing is cut off. */}
            <textarea id={`heard-${field}`} rows={rows} maxLength={max} placeholder="Not heard yet" value={brand[field]}
              onChange={(e) => set({ [field]: e.target.value.replace(/\n/g, " ") })}
              className="field field-sizing-content min-h-14 w-full resize-none rounded-[22px] px-5 py-3.5 leading-relaxed" />
            {quote(field)}
          </div>
        ))}
        <fieldset className="rounded-[28px] border border-hairline bg-panel p-4 sm:p-5">
          <legend className="sr-only">Kind of brand</legend>
          <div className="flex flex-col gap-2.5">
            <p aria-hidden className="px-1 text-sm font-medium">Kind of brand</p>
            <div className="grid gap-2 sm:grid-cols-2">
              {(Object.keys(brandTypes) as (keyof typeof brandTypes)[]).filter((t) => t !== "undecided").map((t, i) => (
                <ChoiceRow key={t} title={brandTypes[t]} accent={accents[i % accents.length]} selected={brand.type === t} onSelect={() => set({ type: t })} />
              ))}
            </div>
            {quote("type")}
          </div>
        </fieldset>
        {extras.length > 0 && (
          <dl className={card}>
            {extras.map(([term, value]) => (
              <div key={term} className="px-1">
                <dt className="text-xs text-ink-muted">{term}</dt>
                <dd className="text-sm break-words">{value}</dd>
              </div>
            ))}
          </dl>
        )}
      </div>
    </Question>
  );
}

/** One question for each thing still missing. */
export function Gaps(props: StepProps & { canSpeak: boolean }) {
  const field = missing(props.state)[0];
  // A new key per question drops the answer, the microphone and any request in flight.
  return field ? <Gap key={field} field={field} {...props} /> : null;
}

function Gap({ field, state, dispatch, canSpeak }: StepProps & { field: IntakeField; canSpeak: boolean }) {
  const [answer, setAnswer] = useState("");
  const [reading, setReading] = useState(false);
  const open = useRef(true);
  useEffect(() => { open.current = true; return () => { open.current = false; }; }, []);

  async function resolve(text: string) {
    if (!text.trim()) return;
    setAnswer(text);
    setReading(true);
    const result = await api<{ extraction: Extraction }>("/api/intake", { text, focus: field }).catch(() => null);
    if (!open.current) return;
    setReading(false);
    dispatch({ type: "answer", field, extraction: result?.extraction ?? null, text });
  }

  const mic = useRecorder(resolve);
  const busy = reading || mic.stage === "working";
  const copy = typeCopy[state.brand.type ?? "undecided"];
  const title = {
    name: "What’s your brand called?", type: "Which of these fits best?", offering: copy.offering, audience: copy.audience,
    reach: "Where do you work?", differentiators: "What makes people choose you?",
  }[field];
  const options = field === "type" ? Object.entries(brandTypes).filter(([k]) => k !== "undecided") : field === "reach" ? Object.entries(reaches) : [];

  return (
    <Question title={title}
      onBack={() => dispatch({ type: "back" })}
      skipTitle={field === "audience" ? "Not sure yet" : field === "reach" || field === "differentiators" ? "Skip" : undefined}
      onSkip={() => dispatch({ type: "skip" })}
      continueTitle="Next" disabled={busy || !answer.trim()}
      onSubmit={() => void resolve(answer)}>
      {options.length > 0 && (
        <fieldset disabled={busy} className="flex w-full flex-col gap-2">
          <legend className="sr-only">{title}</legend>
          {options.map(([value, label], i) => (
            <ChoiceRow key={value} title={label} accent={accents[i % accents.length]} selected={false}
              onSelect={() => { dispatch({ type: "brand", patch: { [field]: value } }); dispatch({ type: "continue" }); }} />
          ))}
        </fieldset>
      )}
      <div className="flex w-full max-w-[460px] items-end gap-3">
        <TextField label="Your answer" placeholder="Type here…" value={answer} error={null} onChange={(e) => setAnswer(e.target.value)} />
        {canSpeak && <MicButton size={56} listening={mic.stage === "listening"} disabled={busy} onClick={mic.toggle} />}
      </div>
      {busy && <Note>Reading your answer…</Note>}
      {(mic.error || state.error) && <ErrorLine>{mic.error ?? state.error}</ErrorLine>}
    </Question>
  );
}
