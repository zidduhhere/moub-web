"use client";

import { useEffect, useState } from "react";
import {
  assessment, brandTypes, differentiators, reaches, reachFields, typeCopy, voiceLimit, voices,
  type BrandType, type Differentiator, type Reach, type Voice,
} from "@/lib/brand";
import { Loader } from "./loader";
import { Question } from "./scaffold";
import { nav, type StepProps } from "./steps";
import { accents, ActionButton, ChoiceRow, ErrorLine, Note, TextArea, TextField } from "./ui";

const keys = <T extends object>(table: T) => Object.keys(table) as (keyof T)[];
const accent = (i: number) => accents[i % accents.length];

export function BrandQuestion(props: StepProps) {
  const { state, dispatch } = props;
  const { brand, error } = state;
  const type = brand.type ?? "undecided";
  const set = (patch: Partial<typeof brand>) => dispatch({ type: "brand", patch });
  const [limited, setLimited] = useState(false);

  switch (state.step) {
    case "name":
      return (
        <Question {...nav(props)} title="What’s your brand called?" helper="A working name is fine. You can change it later.">
          <TextField label="Brand name" placeholder="e.g. Sunday Studio" value={brand.name} error={error} maxLength={80}
            autoFocus enterKeyHint="next" onChange={(e) => set({ name: e.target.value })} />
        </Question>
      );
    case "type":
      return (
        <Question {...nav(props)} title="What kind of brand are you building?" helper="Choose the closest fit. You can change it later.">
          <fieldset className="flex w-full flex-col gap-2">
            <legend className="sr-only">Kind of brand</legend>
            {keys(brandTypes).map((t: BrandType, i) => (
              <ChoiceRow key={t} title={brandTypes[t]} accent={accent(i)} selected={brand.type === t} onSelect={() => set({ type: t })} />
            ))}
            {error && <ErrorLine>{error}</ErrorLine>}
          </fieldset>
        </Question>
      );
    case "offering":
      return (
        <Question {...nav(props)} title={typeCopy[type].offering} helper="Plain language works best.">
          <TextArea label="Your brand in a sentence" placeholder={typeCopy[type].example} value={brand.offering} error={error}
            autoFocus onChange={(e) => set({ offering: e.target.value })} />
        </Question>
      );
    case "audience":
      return (
        <Question {...nav(props)} title={typeCopy[type].audience} helper="Describe the people who would find this useful."
          skipTitle="Not sure yet"
          onSkip={() => { set({ audienceUndecided: true }); dispatch({ type: "skip" }); }}>
          <TextField label="Your audience" placeholder="e.g. Students starting their first creative project" value={brand.audience}
            error={null} maxLength={600} autoFocus enterKeyHint="next"
            onChange={(e) => set({ audience: e.target.value, audienceUndecided: false })} />
          {brand.audienceUndecided && <Note>Marked as not sure yet. Type an answer to change that.</Note>}
        </Question>
      );
    case "reach": {
      const field = brand.reach ? reachFields[brand.reach] : null;
      return (
        <Question {...nav(props)} title="Where do you serve people?" helper="This helps keep suggestions relevant to your reach." skipTitle="Skip for now">
          <fieldset className="flex w-full flex-col gap-2">
            <legend className="sr-only">Where you serve people</legend>
            {keys(reaches).map((r: Reach, i) => (
              <ChoiceRow key={r} title={reaches[r]} accent={accent(i + 2)} selected={brand.reach === r}
                onSelect={() => set({ reach: r, reachDetail: brand.reach === r ? brand.reachDetail : "" })} />
            ))}
          </fieldset>
          {field && (
            <TextField label={field.label} placeholder={field.example} value={brand.reachDetail} error={null} maxLength={120}
              onChange={(e) => set({ reachDetail: e.target.value })} />
          )}
        </Question>
      );
    }
    case "differentiator":
      return (
        <Question {...nav(props)} title="Why might someone choose your brand?" helper="Choose all that apply." skipTitle="Skip for now">
          <fieldset className="flex w-full flex-col gap-2">
            <legend className="sr-only">Reasons</legend>
            {keys(differentiators).map((d: Differentiator, i) => (
              <ChoiceRow key={d} multi title={differentiators[d]} accent={accent(i + 4)} selected={brand.differentiators.includes(d)}
                onSelect={() => {
                  const chosen = brand.differentiators;
                  // "Still working this out" stands alone.
                  set({
                    differentiators: chosen.includes(d) ? chosen.filter((x) => x !== d)
                      : d === "undecided" ? [d] : [...chosen.filter((x) => x !== "undecided"), d],
                  });
                }} />
            ))}
          </fieldset>
        </Question>
      );
    case "voice": {
      const full = brand.voices.length >= voiceLimit;
      return (
        <Question {...nav(props)} title="How should your brand sound?" helper="Choose up to two." skipTitle="Not sure yet"
          onSkip={() => { set({ voices: [], voiceSample: "" }); dispatch({ type: "skip" }); }}>
          <fieldset className="flex w-full flex-col gap-2">
            <legend className="sr-only">Voice</legend>
            {keys(voices).map((v: Voice, i) => {
              const selected = brand.voices.includes(v);
              return (
                <ChoiceRow key={v} multi title={voices[v].label} detail={voices[v].detail} accent={accent(i)} selected={selected}
                  dimmed={full && !selected}
                  onSelect={() => { setLimited(full && !selected); dispatch({ type: "toggleVoice", voice: v }); }} />
              );
            })}
          </fieldset>
          {limited && full && <Note>Choose up to two. Deselect one to try another.</Note>}
        </Question>
      );
    }
    default:
      return null;
  }
}

/** Wispr's first read, one sentence at a time. */
export function Analyzing({ state, dispatch }: StepProps) {
  const lines = assessment(state.brand);
  const [shown, setShown] = useState(0);
  const finished = shown >= lines.length - 1;

  useEffect(() => {
    if (finished) return;
    const timer = window.setTimeout(() => setShown((n) => n + 1), 2200);
    return () => window.clearTimeout(timer);
  }, [shown, finished]);

  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-6 px-6 py-8 text-center">
      <Loader size={96} />
      <h1 className="text-sm font-medium text-ink-muted">{finished ? "Wispr’s first read" : "Wispr is reading your brand…"}</h1>
      <p key={shown} aria-live="polite" className="enter flex min-h-[6lh] max-w-[760px] items-center text-[26px] leading-tight font-medium text-balance sm:text-[40px]">
        {lines[shown]}
      </p>
      <div className={`flex w-full flex-col items-center ${finished ? "" : "invisible"}`}>
        <ActionButton onClick={() => dispatch({ type: "continue" })}>Continue</ActionButton>
      </div>
    </main>
  );
}
