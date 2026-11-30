"use client";

import { useRouter } from "next/navigation";
import { createContext, useContext, useRef, useState } from "react";
import type { KeyName, KeyStatus } from "@/lib/server/keys";
import { api, reason } from "./api";
import { ActionButton, ErrorLine, QuietButton, TextField } from "./ui";

type Keys = { ai: boolean; speech: boolean; video: boolean; ask: () => void; askToSpeak: (then: () => void) => void };
const KeysContext = createContext<Keys>({ ai: false, speech: false, video: false, ask: () => {}, askToSpeak: () => {} });
export const useKeys = () => useContext(KeysContext);

const services: { name: KeyName; label: string; unlocks: string; link: string }[] = [
  { name: "openrouter", label: "OpenRouter key", unlocks: "Chat, posters, logos, colors, taglines and reading your description.", link: "https://openrouter.ai/keys" },
  { name: "sarvam", label: "Sarvam key", unlocks: "Speaking in Malayalam or English. Needs the OpenRouter key too.", link: "https://dashboard.sarvam.ai" },
  { name: "gemini", label: "Google Gemini key", unlocks: "Rhea’s short videos. Needs the OpenRouter key too.", link: "https://aistudio.google.com/apikey" },
];

/** Knows which services are connected and asks for their keys when needed. */
export function KeysProvider({ status, children }: { status: KeyStatus; children: React.ReactNode }) {
  const dialog = useRef<HTMLDialogElement>(null);
  // `then` is set when the dialog stands between the person and talking to Wispr.
  const [opened, setOpened] = useState<{ count: number; then?: () => void }>({ count: 0 });
  const ai = status.openrouter.source !== null;
  const speech = ai && status.sarvam.source !== null;
  const open = (then?: () => void) => {
    setOpened(({ count }) => ({ count: count + 1, then }));
    dialog.current?.showModal();
  };
  const value = {
    ai,
    speech,
    video: ai && status.gemini.source !== null,
    ask: () => open(),
    askToSpeak: (then: () => void) => (speech ? then() : open(then)),
  };

  return (
    <KeysContext value={value}>
      {children}
      <dialog ref={dialog} aria-labelledby="keys-title"
        className="m-auto max-h-[90dvh] w-[min(460px,calc(100%-2rem))] rounded-[28px] border border-hairline bg-panel p-6 text-ink backdrop:bg-black/70 print:hidden">
        <KeysForm key={opened.count} status={status} then={opened.then} close={() => dialog.current?.close()} />
      </dialog>
    </KeysContext>
  );
}

function KeysForm({ status, then, close }: { status: KeyStatus; then?: () => void; close: () => void }) {
  const router = useRouter();
  const [typed, setTyped] = useState<Record<KeyName, string>>({ openrouter: "", sarvam: "", gemini: "" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function save(changes: Partial<Record<KeyName, string>>, done?: (saved: KeyStatus) => void) {
    setBusy(true);
    setError(null);
    try {
      const result = await api<{ status: KeyStatus }>("/api/keys", changes);
      setTyped({ openrouter: "", sarvam: "", gemini: "" });
      router.refresh();
      done?.(result.status);
    } catch (e) {
      setError(reason(e));
    }
    setBusy(false);
  }

  const changes = Object.fromEntries(Object.entries(typed).filter(([, v]) => v.trim()));

  return (
    <form
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        if (!Object.keys(changes).length) return;
        void save(changes, (saved) => {
          // Stay open while talking still lacks a key.
          if (then && !(saved.openrouter.source && saved.sarvam.source)) return;
          close();
          then?.();
        });
      }}
      className="flex flex-col gap-5"
    >
      <div className="flex items-start justify-between gap-3">
        <h2 id="keys-title" className="text-[22px] font-medium">{then ? "Add your Sarvam key" : "API keys"}</h2>
        <QuietButton onClick={close} className="-mt-2">Close</QuietButton>
      </div>
      <p className="-mt-3 text-sm text-ink-muted">
        {then && `To talk to Wispr, add ${status.openrouter.source ? "your Sarvam key" : "your Sarvam and OpenRouter keys"}. `}
        moub uses your own accounts for AI. Keys are kept by this moub server and are never shown again.
      </p>
      {services.filter(({ name }) => !then || name === "sarvam" || !status.openrouter.source).sort((a) => (then && a.name === "sarvam" ? -1 : 0)).map(({ name, label, unlocks, link }) => {
        const { source, ending } = status[name];
        return (
          <div key={name} className="flex flex-col gap-1.5">
            <TextField label={label} type="password" autoFocus={Boolean(then) && name === "sarvam"} autoComplete="off" spellCheck={false} error={null} value={typed[name]}
              placeholder={source ? `Connected, ends in ${ending}. Paste to replace.` : "Paste your key"}
              onChange={(e) => setTyped({ ...typed, [name]: e.target.value })} />
            <p className="text-xs text-ink-muted">
              {unlocks} <a href={link} target="_blank" rel="noreferrer" className="underline">Get a key</a>
            </p>
            {source === "env" && <p className="text-xs text-ink-muted">Currently set in .env.</p>}
            {source === "app" && (
              <QuietButton disabled={busy} onClick={() => void save({ [name]: "" })} className="self-start text-xs underline">
                Remove saved key
              </QuietButton>
            )}
          </div>
        );
      })}
      {error && <ErrorLine>{error}</ErrorLine>}
      <div className="flex justify-center">
        <ActionButton type="submit" busy={busy} disabled={!Object.keys(changes).length}>Save keys</ActionButton>
      </div>
    </form>
  );
}

/** Shown where a feature needs a key that isn't there yet. */
export function KeyPrompt({ children }: { children: React.ReactNode }) {
  const { ask } = useKeys();
  return (
    <div className="flex w-full max-w-[460px] flex-col items-center gap-2 rounded-[22px] border border-hairline bg-panel p-4 text-center">
      <p className="text-sm text-ink-muted">{children}</p>
      <button type="button" onClick={ask} className="min-h-11 rounded-full border border-hairline-strong px-5 text-sm font-medium hover:bg-elevated">
        Add API key
      </button>
    </div>
  );
}
