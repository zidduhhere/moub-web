"use client";

import { brandTypes, contrast, differentiators, reaches, textOn, voiceExample, voices } from "@/lib/brand";
import { pairingById } from "@/lib/fonts";
import type { Step } from "@/lib/onboarding";
import { useRef } from "react";
import { family } from "./brand-fonts";
import { LogoPlacements, ShowcaseHero, SwatchDeck, TypeProof, useShowcaseMotion, VoiceQuote } from "./brand-showcase";
import { BackButton } from "./scaffold";
import type { StepProps } from "./steps";
import { ActionButton, QuietButton } from "./ui";

/** The brand board: review before saving, then the saved kit with its PDF. */
export function BrandKit({ state, dispatch, saved, onRestart }: StepProps & { saved: boolean; onRestart?: () => void }) {
  const { brand } = state;
  const root = useRef<HTMLElement>(null);
  useShowcaseMotion(root);
  const sample = brand.voiceSample || voiceExample(brand);
  const list = (items: string[]) => items.join(", ");

  const tile = (title: string, step: Step, children: React.ReactNode, wide = false) => (
    <section className={`flex min-w-0 flex-col gap-2 rounded-[28px] bg-panel p-5 ${wide ? "sm:col-span-2" : ""}`}>
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-sm font-medium text-ink-muted">{title}</h2>
        <QuietButton onClick={() => dispatch({ type: "edit", step })} aria-label={`Edit ${title}`} className="-my-2">Edit</QuietButton>
      </div>
      {children}
    </section>
  );

  return (
    <>
      <main ref={root} className={`mx-auto flex w-full max-w-[900px] flex-col gap-5 px-4 pb-10 print:hidden ${saved ? "" : "min-h-dvh"}`}>
        <div className={`relative flex shrink-0 items-center justify-center ${saved ? "h-4" : "h-20"}`}>
          {!saved && <BackButton onClick={() => dispatch({ type: "back" })} />}
        </div>
        <header>
          <h1 className="text-[26px] font-medium">{saved ? "Brand kit" : "Here’s your brand board."}</h1>
          <p className="text-sm text-ink-muted">{saved ? "It’s kept on this device." : "Wispr pulled it together. Edit anything that’s off."}</p>
        </header>

        <ShowcaseHero brand={brand} />

        <SwatchDeck brand={brand} />

        <div className="kit-reveal grid gap-4 sm:grid-cols-2">
          {tile("Name and idea", "offering", <p className="break-words">{brand.offering}</p>, true)}
          {tile("Brand name", "name", <p className="break-words">{brand.name}</p>)}
          {tile("Kind of brand", "type", <p>{brand.type ? brandTypes[brand.type] : "Not set"}</p>)}
          {tile("Audience", "audience", <p className="break-words">{brand.audienceUndecided || !brand.audience ? "Not sure yet" : brand.audience}</p>)}
          {brand.reach && tile("Reach", "reach", <p className="break-words">{reaches[brand.reach]}{brand.reachDetail && `: ${brand.reachDetail}`}</p>)}
          {tile("Why people choose you", "differentiator", <p>{list(brand.differentiators.map((d) => differentiators[d])) || "Not set"}</p>)}
          {tile("Voice", "voice", <p className="font-medium">{list(brand.voices.map((v) => voices[v].label)) || "Not set"}</p>)}
          {tile("Tagline", "tagline", <p className="break-words">{brand.tagline || "None yet"}</p>)}
        </div>

        <VoiceQuote brand={brand} sample={sample} />

        <TypeProof brand={brand} />

        <div className="grid gap-4 lg:grid-cols-2">
          <LogoPlacements brand={brand} />
          <div className="kit-reveal flex flex-col gap-3 rounded-[28px] bg-panel p-5">
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-sm font-medium text-ink-muted">Logo and colors</h2>
              <div className="flex gap-3">
                <QuietButton onClick={() => dispatch({ type: "edit", step: "logo" })}>Edit logo</QuietButton>
                <QuietButton onClick={() => dispatch({ type: "edit", step: "palette" })}>Edit colors</QuietButton>
                <QuietButton onClick={() => dispatch({ type: "edit", step: "typography" })}>Edit fonts</QuietButton>
              </div>
            </div>
            <p className="text-sm text-ink-muted">{brand.logo ? "Your logo is set." : "No logo yet — your name stands in."} Swatches, type and placements above are live: proof your own words, copy colors, flip placements.</p>
            {brand.rationale.palette && <p className="text-sm break-words text-ink-muted">Colors: {brand.rationale.palette}</p>}
            {brand.rationale.typography && <p className="text-sm break-words text-ink-muted">Type: {brand.rationale.typography}</p>}
            {brand.rationale.tagline && <p className="text-sm break-words text-ink-muted">Tagline: {brand.rationale.tagline}</p>}
          </div>
        </div>

        <div className="mt-4 flex flex-col items-center gap-2">
          {saved ? (
            <>
              <ActionButton onClick={() => window.print()}>Download PDF</ActionButton>
              <p className="text-xs text-ink-muted">Choose “Save as PDF” in the print window.</p>
              <QuietButton onClick={() => window.confirm("Delete this brand and its projects, and start again?") && onRestart?.()}>Start a new brand</QuietButton>
            </>
          ) : (
            <ActionButton onClick={() => dispatch({ type: "continue" })}>Save brand</ActionButton>
          )}
        </div>
      </main>
      {saved && <PrintKit state={state} />}
    </>
  );
}

/** The PDF: A4 landscape, one idea per page, as in the app's BrandKitPDF. */
function PrintKit({ state }: Pick<StepProps, "state">) {
  const { brand } = state;
  const pairing = pairingById(brand.fontPairing);
  const heading = family(pairing?.heading);
  const body = family(pairing?.body);
  const primary = brand.palette[0] ?? "#1A1A1A";

  const mark = (color: string) => brand.logo
    // eslint-disable-next-line @next/next/no-img-element
    ? <img src={brand.logo} alt="" className="h-[34mm] object-contain" />
    : <span className="text-[34pt] font-bold break-words" style={{ fontFamily: heading, color }}>{brand.name}</span>;

  const page = (number: number, title: string, children: React.ReactNode, note?: string) => (
    <section className="sheet flex flex-col bg-[#faf8f4] px-[16mm] py-[14mm] text-[#1c1c1c]">
      <div className="flex items-baseline justify-between">
        <h2 className="text-[26pt] font-bold" style={{ fontFamily: heading }}>{title}</h2>
        <span className="h-1 w-12" style={{ background: primary }} />
      </div>
      {note && <p className="mt-2 text-[10pt] text-[#6b6b66]">{note}</p>}
      <div className="mt-[8mm] min-h-0 flex-1">{children}</div>
      <div className="flex justify-between text-[8pt] text-[#6b6b66]"><span>{brand.name} · Brand kit</span><span>made with moub · {number}</span></div>
    </section>
  );

  return (
    <div className="hidden print:block">
      <section className="sheet relative flex flex-col items-center justify-center gap-6 px-[20mm] text-center" style={{ background: primary, color: textOn(primary) }}>
        {brand.logo && <span className="rounded-3xl bg-white p-4">{mark("#000")}</span>}
        <p className="text-[48pt] leading-tight font-bold break-words" style={{ fontFamily: heading }}>{brand.name}</p>
        {brand.tagline && <p className="text-[18pt]" style={{ fontFamily: body }}>{brand.tagline}</p>}
        <p className="absolute bottom-[12mm] left-[16mm] text-[10pt]">Brand kit</p>
      </section>

      {page(2, "Logo",
        <div className="grid h-full grid-cols-3 gap-4">
          {([["On light", "#FFFFFF", "#000000"], ["On dark", "#141414", "#FFFFFF"], ["On brand color", primary, textOn(primary)]] as const).map(([label, fill, ink]) => (
            <figure key={label} className="flex min-w-0 flex-col gap-2">
              <div className="grid flex-1 place-items-center overflow-hidden rounded-2xl border border-black/10 p-4 text-center" style={{ background: fill }}>{mark(ink)}</div>
              <figcaption className="text-[9pt]">{label}</figcaption>
            </figure>
          ))}
        </div>,
        "Keep clear space around the logo equal to its height, and don’t place it on a color where it loses contrast.")}

      {page(3, "Color",
        brand.palette.length ? (
          <div className="flex h-[110mm] gap-3">
            {brand.palette.map((c, i) => (
              <div key={i} className="flex flex-1 flex-col justify-end rounded-2xl border border-black/10 p-4" style={{ background: c, color: textOn(c) }}>
                <p className="text-[11pt] font-bold">{["Primary", "Secondary", "Accent", "Accent", "Accent"][i]}</p>
                <p className="text-[10pt]">{c}</p>
                <p className="text-[8pt]">{contrast(c, textOn(c)).toFixed(1)}:1 with {textOn(c) === "#FFFFFF" ? "white" : "black"}</p>
              </div>
            ))}
          </div>
        ) : <p>No colors chosen yet.</p>, brand.rationale.palette)}

      {page(4, "Typography",
        pairing ? (
          <div className="grid grid-cols-2 gap-10">
            <div style={{ fontFamily: heading }}><p className="text-[80pt] leading-none font-bold">Aa</p><p className="mt-4 text-[14pt]">{pairing.heading} · headlines</p><p className="mt-6 text-[30pt] leading-tight font-bold break-words">{brand.tagline || brand.name}</p></div>
            <div style={{ fontFamily: body }}><p className="text-[80pt] leading-none">Aa</p><p className="mt-4 text-[14pt]">{pairing.body} · body text</p><p className="mt-6 text-[12pt] leading-relaxed break-words">{brand.offering}</p><p className="mt-4 text-[12pt]">ABCDEFGHIJKLMNOPQRSTUVWXYZ<br />abcdefghijklmnopqrstuvwxyz 0123456789</p></div>
          </div>
        ) : <p>No fonts chosen yet.</p>, brand.rationale.typography)}

      {page(5, "Voice",
        brand.voices.length ? (
          <div className="flex flex-col gap-6 text-[13pt]" style={{ fontFamily: body }}>
            <p className="text-[20pt] font-bold" style={{ fontFamily: heading }}>{brand.voices.map((v) => voices[v].label).join(" and ")}</p>
            <p><b>We say:</b> {brand.voices.map((v) => voices[v].weSay).join("; ")}</p>
            <p><b>We never say:</b> {brand.voices.map((v) => voices[v].weAvoid).join("; ")}</p>
            <p className="rounded-2xl bg-white p-5 text-[15pt] leading-relaxed break-words">“{brand.voiceSample || voiceExample(brand)}”</p>
          </div>
        ) : <p>Not set yet.</p>)}
    </div>
  );
}
