"use client";

import { useEffect, useMemo, useState } from "react";
import { pairingById } from "@/lib/fonts";
import { loadFont } from "./brand-fonts";

/** The brand's chosen families, for drawing outside a component. */
export function brandFamilies(pairingId: string | null) {
  const pairing = pairingById(pairingId);
  return {
    names: pairing ? [pairing.heading, pairing.body] : [],
    fonts: {
      heading: pairing ? `'${pairing.heading}', sans-serif` : "sans-serif",
      body: pairing ? `'${pairing.body}', sans-serif` : "sans-serif",
    },
  };
}

/**
 * The brand's fonts for drawing on a canvas, and a number that changes once they've loaded.
 * Everything depends on the family names, never on the pairing object, which is new on
 * every render: depending on it redraws without end and freezes the page.
 */
export function useEditorFonts(pairingId: string | null) {
  const pairing = pairingById(pairingId);
  const heading = pairing?.heading, body = pairing?.body;
  const [loaded, setLoaded] = useState(0);
  const fonts = useMemo(() => ({
    heading: heading ? `'${heading}', sans-serif` : "sans-serif",
    body: body ? `'${body}', sans-serif` : "sans-serif",
  }), [heading, body]);
  useEffect(() => {
    if (!heading || !body) return;
    let live = true;
    void Promise.allSettled([loadFont(heading), loadFont(body)]).then(() => live && setLoaded((n) => n + 1));
    return () => { live = false; };
  }, [heading, body]);
  return { fonts, loaded };
}
