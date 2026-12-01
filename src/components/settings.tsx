"use client";

import { useState } from "react";
import { keyNames, type KeyName, type Keys } from "@/lib/keys";
import { api, reason } from "./api";
import { useKeys } from "./keys";
import { Loader } from "./loader";
import { ProviderLogo } from "./provider-logo";
import { ErrorLine } from "./ui";

const services: Record<KeyName, { provider: string; use: string; link: string; /** Shown when a key alone isn't enough today. */ warning?: string }> = {
  openrouter: { provider: "OpenRouter", use: "Required. Chat, images and brand design.", link: "https://openrouter.ai/keys" },
  sarvam: { provider: "Sarvam", use: "For speaking in Malayalam or English.", link: "https://dashboard.sarvam.ai" },
  gemini: { provider: "Google Gemini", use: "For Rhea’s videos.", link: "https://aistudio.google.com/apikey",
    warning: "Videos can’t be made right now: Google has retired the video model moub uses." },
};

const empty = { openrouter: "", sarvam: "", gemini: "" };

/** The settings page: each service's key and one button that saves them in this browser. */
export function Settings({ onSaved }: { onSaved?: () => void }) {
  const { status, save, remove } = useKeys();
  const [typed, setTyped] = useState<Record<KeyName, string>>(empty);
  const [errors, setErrors] = useState<Keys>({});
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(false);
  const filled = keyNames.filter((name) => typed[name].trim());

  /** Checks every typed key with its service, then saves the ones that are accepted. */
  async function submit() {
    setBusy(true);
    setErrors({});
    setSaved(false);
    const good: Keys = {};
    const bad: Keys = {};
    await Promise.all(filled.map(async (name) => {
      const key = typed[name].trim();
      try {
        await api("/api/keys", { [name]: key });
        good[name] = key;
      } catch (e) {
        bad[name] = reason(e);
      }
    }));
    try {
      if (Object.keys(good).length) save(good);
      // A rejected key stays in its field, to be corrected.
      setTyped((t) => ({ ...t, ...Object.fromEntries(Object.keys(good).map((name) => [name, ""])) }));
      setSaved(!Object.keys(bad).length);
      setErrors(bad);
      if (!Object.keys(bad).length) onSaved?.();
    } catch (e) {
      setErrors({ ...bad, [filled[0]]: reason(e) });
    }
    setBusy(false);
  }

  return (
    <form noValidate onSubmit={(e) => { e.preventDefault(); if (filled.length && !busy) void submit(); }}
      className="mx-auto flex w-full max-w-[640px] flex-col gap-4 px-4 py-6">
      <h1 className="text-[26px] leading-tight font-medium">Settings</h1>
      <ul className="divide-y divide-hairline rounded-[28px] border border-hairline bg-panel px-5">
        {keyNames.map((name) => {
          const { provider, use, link, warning } = services[name];
          const { source, ending } = status[name];
          return (
            <li key={name} data-provider={name} className="flex flex-col gap-3 py-5">
              <div className="flex items-center gap-3">
                <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-black/50"><ProviderLogo name={name} size={24} /></span>
                <div className="min-w-0 flex-1">
                  <label htmlFor={`key-${name}`} className="text-[15px] font-medium">{provider} API key</label>
                  <p className="text-xs text-ink-muted">{use}</p>
                </div>
                {source && (
                  <p className="flex shrink-0 items-center gap-1.5 text-xs text-ink-muted">
                    <span className="size-1.5 rounded-full bg-muted-green" />{source === "env" ? "Set in .env" : "Saved"}
                  </p>
                )}
              </div>
              <input id={`key-${name}`} type="password" autoComplete="off" spellCheck={false} aria-invalid={Boolean(errors[name])}
                value={typed[name]} placeholder={source ? `Ends in ${ending}. Paste to replace.` : "Paste your key"}
                onChange={(e) => { setTyped({ ...typed, [name]: e.target.value }); setSaved(false); }}
                className={`field min-h-12 w-full rounded-full px-5 ${errors[name] ? "border-error!" : ""}`} />
              {errors[name] && <ErrorLine>{errors[name]}</ErrorLine>}
              {warning && <p className="text-xs text-warm-yellow">{warning}</p>}
              <div className="flex items-center justify-between gap-3 text-xs text-ink-muted">
                <a href={link} target="_blank" rel="noreferrer" className="underline">Get a key</a>
                {source === "browser" && <button type="button" disabled={busy} onClick={() => remove(name)} className="underline hover:text-ink">Remove</button>}
              </div>
            </li>
          );
        })}
      </ul>
      <button type="submit" disabled={!filled.length || busy} aria-busy={busy}
        className="fill-button grid h-14 w-full place-items-center rounded-full text-base font-medium disabled:opacity-45">
        {busy ? <Loader size={28} quiet /> : "Save"}
      </button>
      <p aria-live="polite" className="text-center text-xs text-ink-muted">
        {saved ? "Saved in this browser." : "Keys are saved in this browser’s local storage and removed when you sign out."}
      </p>
    </form>
  );
}
