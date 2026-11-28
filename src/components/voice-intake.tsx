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
      className={`grid shrink-0 place-items-center rounded-full border-[2.5px] disabled:opacity-40 ${listening ? "border-burnt-orange text-burnt-orange motion-safe:animate-pulse" : "border-ink"}`}>
      <svg width={size * 0.4} height={size * 0.4} viewBox="0 0 24 24" fill="currentColor" aria-hidden>
        {listening ? <rect x="6" y="6" width="12" height="12" rx="2" /> : (
          <path d="M12 15a4 4 0 0 0 4-4V6a4 4 0 1 0-8 0v5a4 4 0 0 0 4 4Zm7-4h-2a5 5 0 0 1-10 0H5a7 7 0 0 0 6 6.9V21h2v-3.1A7 7 0 0 0 19 11Z" />
        )}
      </svg>
    </button>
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
      <div className="relative flex h-20 shrink-0 items-center">
        <BackButton label="Close" onClick={() => dispatch({ type: "back" })} />
      </div>
      <div className="enter mx-auto flex w-full max-w-[560px] flex-1 flex-col items-center justify-center gap-5 px-5 pb-16 text-center">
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
    !isFilled(brand, field) ? <Note>I didn’t catch this one.</Note> : evidence[field] ? <Note>You said: “{evidence[field]}”</Note> : null;
  const fields = [
    { field: "name", label: "Brand name" },
    { field: "offering", label: "What you offer" },
    { field: "audience", label: "Who it’s for" },
  ] as const;

  return (
    <Question title="Here’s what I heard" helper="Fix anything that’s off. I’ll ask about the rest next."
      continueTitle="Looks right" skipTitle="Start over"
      onSkip={() => {
        set(Object.fromEntries(intakeFields.map((f) => [f, f === "differentiators" ? [] : f === "type" || f === "reach" ? null : ""])));
        dispatch({ type: "back" });
      }}
      onSubmit={() => dispatch({ type: "continue" })}>
      {fields.map(({ field, label }) => (
        <div key={field} className="flex w-full flex-col items-center gap-1">
          <TextField label={label} placeholder="Not heard yet" value={brand[field]} error={null} onChange={(e) => set({ [field]: e.target.value })} />
          {quote(field)}
        </div>
      ))}
      <fieldset className="mt-2 flex w-full flex-col gap-2">
        <legend className="mb-2 text-sm font-medium text-ink-muted">Kind of brand</legend>
        {(Object.keys(brandTypes) as (keyof typeof brandTypes)[]).filter((t) => t !== "undecided").map((t, i) => (
          <ChoiceRow key={t} title={brandTypes[t]} accent={accents[i % accents.length]} selected={brand.type === t} onSelect={() => set({ type: t })} />
        ))}
        {quote("type")}
      </fieldset>
      {brand.reach && <Note>Where you work: {reaches[brand.reach]}</Note>}
      {brand.differentiators.length > 0 && <Note>Why people choose you: {brand.differentiators.map((d) => differentiators[d]).join(", ")}</Note>}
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
