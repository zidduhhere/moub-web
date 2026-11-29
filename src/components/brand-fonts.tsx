"use client";

import { useEffect, useState } from "react";
import { pairingById } from "@/lib/fonts";

const loads = new Map<string, Promise<void>>();

/** Adds a family's stylesheet once and waits until its letters are ready to draw. */
export function loadFont(name: string): Promise<void> {
  let load = loads.get(name);
  if (!load) {
    load = new Promise<void>((resolve, reject) => {
      const link = document.createElement("link");
      link.rel = "stylesheet";
      link.href = `https://fonts.googleapis.com/css2?family=${name.replaceAll(" ", "+")}:wght@400;700&display=swap`;
      link.onload = () => resolve();
      link.onerror = () => {
        link.remove();
        loads.delete(name);
        reject(new Error(`Couldn't load ${name}`));
      };
      document.head.append(link);
    }).then(async () => {
      await Promise.all([400, 700].map((weight) => document.fonts.load(`${weight} 40px '${name}'`)));
    });
    loads.set(name, load);
  }
  return load;
}

export function useFont(name: string | undefined) {
  const [done, setDone] = useState<{ name: string; ok: boolean }>();
  useEffect(() => {
    if (!name) return;
    let live = true;
    loadFont(name).then(
      () => live && setDone({ name, ok: true }),
      () => live && setDone({ name, ok: false }),
    );
    return () => { live = false; };
  }, [name]);
  return done && done.name === name ? (done.ok ? "ready" : "failed") : "loading";
}

/** Loads the brand's chosen pairing wherever it's shown, including the PDF. */
export function BrandFonts({ pairing }: { pairing: string | null }) {
  const chosen = pairingById(pairing);
  useFont(chosen?.heading);
  useFont(chosen?.body);
  return null;
}

export const family = (name: string | undefined) => (name ? `'${name}', var(--font-sans)` : "var(--font-sans)");
