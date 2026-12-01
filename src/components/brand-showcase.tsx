"use client";

import { useLayoutEffect, useRef, useState } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { contrast, textOn, type Brand } from "@/lib/brand";
import { pairingById } from "@/lib/fonts";
import { family } from "./brand-fonts";
import { TypeSpecimen } from "./type-specimen";

/** Runs the orchestrated entrance once, only when motion is welcome. */
export function useShowcaseMotion(root: React.RefObject<HTMLElement | null>) {
  useLayoutEffect(() => {
    if (!root.current || !window.matchMedia("(prefers-reduced-motion: no-preference)").matches) return;
    gsap.registerPlugin(ScrollTrigger);
    const ctx = gsap.context(() => {
      const entrance = gsap.timeline({ defaults: { ease: "power3.out" } });
      entrance
        .fromTo(".kit-hero", { clipPath: "inset(0 0 100% 0 round 28px)" }, { clipPath: "inset(0 0 0% 0 round 28px)", duration: 0.9, ease: "power4.inOut" })
        .fromTo(".kit-hero-ghost", { xPercent: 24, opacity: 0 }, { xPercent: 0, opacity: 0.14, duration: 1.1 }, "-=0.35")
        .fromTo(".kit-hero-letter", { yPercent: 110, rotate: 4 }, { yPercent: 0, rotate: 0, duration: 0.7, stagger: 0.035 }, "-=0.9")
        .fromTo(".kit-hero-logo", { scale: 0.6, opacity: 0 }, { scale: 1, opacity: 1, duration: 0.5, ease: "back.out(2)" }, "-=0.5")
        .fromTo(".kit-hero-tagline", { opacity: 0, y: 12 }, { opacity: 1, y: 0, duration: 0.5 }, "-=0.3");
      // Swatches deal onto the table like a hand of cards.
      entrance.fromTo(
        ".kit-swatch",
        { y: 90, rotate: (i) => (i % 2 ? 7 : -7), opacity: 0 },
        { y: 0, rotate: 0, opacity: 1, duration: 0.65, stagger: 0.09, ease: "back.out(1.4)" },
        "-=0.2",
      );
      // Everything quieter below waits until it scrolls into view.
      gsap.utils.toArray<HTMLElement>(".kit-reveal").forEach((element) => {
        gsap.fromTo(element, { opacity: 0, y: 26 }, {
          opacity: 1, y: 0, duration: 0.7, ease: "power3.out",
          scrollTrigger: { trigger: element, start: "top 88%" },
        });
      });
    }, root.current);
    return () => ctx.revert();
  }, [root]);
}

/** The specimen cover: the brand name set oversized on its own primary color, bleeding off the edge. */
export function ShowcaseHero({ brand }: { brand: Brand }) {
  const pairing = pairingById(brand.fontPairing);
  const heading = family(pairing?.heading);
  const body = family(pairing?.body);
  const primary = brand.palette[0] ?? "#CC6039";
  const ink = textOn(primary);
  // Words stay whole: letters animate inside unbreakable word shells.
  const words = (brand.name || "Your brand").split(" ").map((word) => Array.from(word));

  return (
    <section className="kit-hero relative flex min-h-[300px] flex-col justify-between overflow-hidden rounded-[28px] p-7 md:min-h-[340px]"
      style={{ background: primary, color: ink, clipPath: "inset(0 0 0% 0 round 28px)" }}>
      {/* The ghost: the same name again, huge and cropped at the cover's edge, like a specimen sheet. */}
      <span aria-hidden className="kit-hero-ghost pointer-events-none absolute top-1/2 -right-[8%] max-w-none -translate-y-1/2 text-[11rem] leading-none font-bold whitespace-nowrap md:text-[15rem]"
        style={{ fontFamily: heading, color: ink, opacity: 0.14 }}>
        {brand.name}
      </span>
      <div className="relative flex items-start justify-between gap-4">
        {brand.logo ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={brand.logo} alt={`${brand.name} logo`} className="kit-hero-logo size-20 rounded-2xl bg-white object-contain p-2 shadow-lg md:size-24" />
        ) : <span />}
      </div>
      <div className="relative">
        <h2 className="max-w-full text-[clamp(2.6rem,9vw,5.5rem)] leading-[0.95] font-bold break-words" style={{ fontFamily:heading }} aria-label={brand.name}>
          {words.map((word, w) => (
            <span key={w} aria-hidden className="inline-block whitespace-nowrap">
              {word.map((letter, i) => (
                <span key={i} className="inline-block overflow-hidden align-bottom">
                  <span className="kit-hero-letter inline-block will-change-transform">{letter}</span>
                </span>
              ))}
              {w < words.length - 1 ? "\u00A0" : ""}
            </span>
          ))}
        </h2>
        {brand.tagline && <p className="kit-hero-tagline mt-3 max-w-xl text-lg break-words opacity-95" style={{ fontFamily: body }}>{brand.tagline}</p>}
      </div>
    </section>
  );
}

const roles = ["Primary", "Surface", "Ink", "Accent", "Accent"];

/** The palette as a hand of ink swatches: they deal in, spread apart for inspection, copy on tap. */
export function SwatchDeck({ brand }: { brand: Brand }) {
  const [copied, setCopied] = useState<string | null>(null);
  const flash = useRef<HTMLSpanElement>(null);
  if (!brand.palette.length) return null;

  function copy(hex: string, target: HTMLButtonElement) {
    void navigator.clipboard?.writeText(hex).catch(() => {});
    setCopied(hex);
    setTimeout(() => setCopied((was) => (was === hex ? null : was)), 1400);
    if (window.matchMedia("(prefers-reduced-motion: no-preference)").matches) {
      gsap.fromTo(target, { scale: 0.94 }, { scale: 1, duration: 0.45, ease: "elastic.out(1, 0.5)" });
    }
  }

  return (
    <section className="kit-reveal flex flex-col gap-3" aria-label="Brand colors">
      <div className="flex items-baseline justify-between px-1">
        <h2 className="text-sm font-medium text-ink-muted">Colors</h2>
        <span ref={flash} aria-live="polite" className="text-xs text-ink-muted">{copied ? `${copied} copied` : "Tap a swatch to copy it"}</span>
      </div>
      <ul className="flex gap-2.5">
        {brand.palette.map((hex, i) => (
          <li key={i} className="kit-swatch min-w-0 flex-1 transition-[flex-grow] duration-300 ease-out hover:flex-[1.8]">
            <button type="button" onClick={(e) => copy(hex, e.currentTarget)} aria-label={`Copy ${hex}`}
              className="flex h-40 w-full flex-col justify-end rounded-[20px] border border-hairline-strong p-3 text-left md:h-48"
              style={{ background: hex, color: textOn(hex) }}>
              <span className="text-xs font-medium opacity-80">{roles[Math.min(i, 4)]}</span>
              <span className="text-sm font-bold">{copied === hex ? "Copied" : hex}</span>
              <span className="text-[10px] opacity-70">{contrast(hex, textOn(hex)).toFixed(1)}:1</span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** The type proof: guidelines specimen you can set your own words in. */
export function TypeProof({ brand }: { brand: Brand }) {
  const pairing = pairingById(brand.fontPairing);
  const [text, setText] = useState(brand.name || "Aa");
  if (!pairing) return null;
  return (
    <section className="kit-reveal flex flex-col gap-3 rounded-[28px] bg-panel p-5">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-sm font-medium text-ink-muted">Typography · {pairing.heading} and {pairing.body}</h2>
      </div>
      <TypeSpecimen name={pairing.heading} text={text.trim() || "Aa"} />
      <input aria-label="Try your own words in the heading font" value={text} maxLength={24}
        onChange={(e) => setText(e.target.value)} placeholder="Type to proof your own words"
        className="field min-h-11 rounded-full px-4 text-sm" />
      <p className="text-sm leading-relaxed break-words" style={{ fontFamily: family(pairing.body) }}>
        {brand.offering || "Body text is set in the quieter companion face."}
      </p>
    </section>
  );
}

/** The logo sheet: light, dark and brand-color placements, flipped live. */
export function LogoPlacements({ brand }: { brand: Brand }) {
  const pairing = pairingById(brand.fontPairing);
  const [placement, setPlacement] = useState(0);
  const stage = useRef<HTMLDivElement>(null);
  const primary = brand.palette[0] ?? "#CC6039";
  const placements = [
    { label: "On light", fill: "#FAF8F4", ink: "#141414" },
    { label: "On dark", fill: "#141414", ink: "#FAF8F4" },
    { label: "On brand", fill: primary, ink: textOn(primary) },
  ];
  const current = placements[placement];

  function flip(to: number) {
    setPlacement(to);
    if (stage.current && window.matchMedia("(prefers-reduced-motion: no-preference)").matches) {
      gsap.fromTo(stage.current, { opacity: 0.4, scale: 0.985 }, { opacity: 1, scale: 1, duration: 0.4, ease: "power2.out" });
    }
  }

  return (
    <section className="kit-reveal flex flex-col gap-3 rounded-[28px] bg-panel p-5">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-sm font-medium text-ink-muted">{brand.logo ? "Logo placements" : "Your name stands in as the mark"}</h2>
        <div role="group" aria-label="Placement" className="flex gap-1">
          {placements.map((p, i) => (
            <button key={p.label} type="button" aria-pressed={i === placement} onClick={() => flip(i)}
              className={`min-h-9 rounded-full px-3 text-xs font-medium ${i === placement ? "bg-ink text-background" : "text-ink-muted hover:bg-ink/7"}`}>
              {p.label}
            </button>
          ))}
        </div>
      </div>
      <div ref={stage} className="grid min-h-44 place-items-center overflow-hidden rounded-[20px] border border-hairline p-6 transition-colors duration-300" style={{ background: current.fill }}>
        {brand.logo ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={brand.logo} alt={`${brand.name} logo ${current.label.toLowerCase()}`} className="max-h-32 object-contain" />
        ) : (
          <p className="text-3xl font-bold break-words" style={{ fontFamily: family(pairing?.heading), color: current.ink }}>{brand.name}</p>
        )}
      </div>
    </section>
  );
}

/** The tagline set large in the brand's own voice, as a pull quote. */
export function VoiceQuote({ brand, sample }: { brand: Brand; sample: string }) {
  const pairing = pairingById(brand.fontPairing);
  if (!sample) return null;
  return (
    <figure className="kit-reveal rounded-[28px] bg-panel p-6 md:p-7">
      <blockquote className="text-[clamp(1.3rem,3.5vw,1.9rem)] leading-snug break-words" style={{ fontFamily: family(pairing?.body) }}>
        “{sample}”
      </blockquote>
      <figcaption className="mt-3 text-xs text-ink-muted">How {brand.name} sounds · edit the voice to change it</figcaption>
    </figure>
  );
}
