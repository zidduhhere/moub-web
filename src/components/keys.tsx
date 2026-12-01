"use client";

import { createContext, useContext, useRef, useState } from "react";
import { keyStatusFrom, type KeyName, type Keys, type KeyStatus } from "@/lib/keys";
import { loadKeys, storeKeys } from "./key-store";
import { BackButton } from "./scaffold";
import { Settings } from "./settings";

const nothing = { source: null, ending: "" };

type Context = {
  ai: boolean; speech: boolean; video: boolean; status: KeyStatus;
  save: (keys: Keys) => void; remove: (name: KeyName) => void;
  ask: () => void; askToSpeak: (then: () => void) => void;
};
const KeysContext = createContext<Context>({
  ai: false, speech: false, video: false, status: { openrouter: nothing, sarvam: nothing, gemini: nothing },
  save: () => {}, remove: () => {}, ask: () => {}, askToSpeak: () => {},
});
export const useKeys = () => useContext(KeysContext);

/** Knows which services are connected and opens Settings when a key is needed. */
export function KeysProvider({ status: server, children }: { status: KeyStatus; children: React.ReactNode }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [own, setOwn] = useState(loadKeys);
  // `then` is set when Settings stands between the person and talking to Wispr.
  const [opened, setOpened] = useState<{ then?: () => void } | null>(null);
  const status = keyStatusFrom(server, own);
  const ai = status.openrouter.source !== null;
  const speech = ai && status.sarvam.source !== null;

  function keep(next: Keys) {
    storeKeys(next);
    setOwn(next);
  }
  const open = (then?: () => void) => {
    setOpened({ then });
    dialog.current?.showModal();
  };
  /** Once talking is possible, carry straight on to it. */
  function saved() {
    const now = keyStatusFrom(server, loadKeys());
    if (!opened?.then || !now.openrouter.source || !now.sarvam.source) return;
    dialog.current?.close();
    opened.then();
  }

  const value: Context = {
    ai,
    speech,
    video: ai && status.gemini.source !== null,
    status,
    save: (keys) => keep({ ...loadKeys(), ...keys }),
    remove: (name) => {
      const next = loadKeys();
      delete next[name];
      keep(next);
    },
    ask: () => open(),
    askToSpeak: (then) => (speech ? then() : open(then)),
  };

  return (
    <KeysContext value={value}>
      {children}
      {/* Settings laid over the app, for screens without the sidebar. Work underneath carries on. */}
      <dialog ref={dialog} aria-label="Settings" onClose={() => setOpened(null)}
        className="m-0 h-dvh max-h-none w-screen max-w-none overflow-y-auto bg-background text-ink print:hidden">
        {opened && (
          <div className="pt-14">
            <BackButton onClick={() => dialog.current?.close()} />
            <Settings onSaved={saved} />
          </div>
        )}
      </dialog>
    </KeysContext>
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
