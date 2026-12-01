"use client";

import { useEffect, useRef } from "react";
import { Icon } from "./icons";
import { Loader } from "./loader";

/**
 * The composer's one action: a microphone while the box is empty, and Send once
 * there are words in it. While recording, a halo follows the voice.
 */
export function VoiceButton({ stage, level, send, sending, disabled, onSpeak }: {
  stage: "idle" | "listening" | "working"; level: { readonly current: number };
  /** There are words to send. */ send: boolean; sending: boolean; /** Sending isn't possible yet. */ disabled: boolean; onSpeak: () => void;
}) {
  const halo = useRef<HTMLSpanElement>(null);
  const listening = stage === "listening";
  const submits = stage === "idle" && (send || sending);

  useEffect(() => {
    if (!listening || !window.matchMedia("(prefers-reduced-motion: no-preference)").matches) return;
    const node = halo.current;
    let frame = requestAnimationFrame(function follow() {
      if (node) node.style.transform = `scale(${1 + level.current * 0.5})`;
      frame = requestAnimationFrame(follow);
    });
    return () => {
      cancelAnimationFrame(frame);
      if (node) node.style.transform = "";
    };
  }, [listening, level]);

  const label = submits ? "Send" : listening ? "Stop recording" : "Speak your idea";

  return (
    <span className="relative grid shrink-0">
      {listening && <span ref={halo} aria-hidden className="pointer-events-none absolute -inset-1 rounded-full bg-burnt-orange opacity-35" />}
      {/* The key makes React swap buttons, so a tap on the microphone can never submit the form. */}
      <button key={submits ? "send" : "speak"} type={submits ? "submit" : "button"} onClick={submits ? undefined : onSpeak}
        disabled={stage === "working" || (submits && disabled)} aria-label={label} title={label === "Speak your idea" ? "Speak in Malayalam or English" : label}
        className="relative grid size-11 place-items-center rounded-full bg-burnt-orange text-white disabled:opacity-35">
        {stage === "working" || sending ? <Loader size={18} quiet /> : <Icon name={submits ? "up" : listening ? "stop" : "mic"} size={submits ? 17 : 20} />}
      </button>
    </span>
  );
}
