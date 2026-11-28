"use client";

import { useEffect, useRef } from "react";

const seen = "moub.notice.seen";

/** Shown once per browser session after signing in. */
export function PrototypeNotice() {
  const dialog = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    try {
      if (sessionStorage.getItem(seen)) return;
    } catch {}
    if (!dialog.current?.open) dialog.current?.showModal();
  }, []);

  return (
    <dialog ref={dialog} role="alertdialog" aria-labelledby="notice-title" aria-describedby="notice-text"
      onClose={() => {
        try {
          sessionStorage.setItem(seen, "yes");
        } catch {}
      }}
      className="m-auto w-[min(420px,calc(100%-2rem))] rounded-[28px] border border-hairline bg-panel p-6 text-ink backdrop:bg-black/70 print:hidden">
      <h2 id="notice-title" className="text-[22px] font-medium">This is a prototype</h2>
      <p id="notice-text" className="mt-3 text-sm leading-relaxed text-ink-muted">
        Your brand, chats and posters are stored only in this browser. They won’t carry over to another browser or
        device, and they’re lost if you clear browser data, use a private window or sign out.
      </p>
      <form method="dialog" className="mt-5 flex justify-center">
        <button autoFocus className="fill-button h-12 w-full rounded-full text-base font-medium">I understand</button>
      </form>
    </dialog>
  );
}
