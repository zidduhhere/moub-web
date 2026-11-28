"use client";

import Image from "next/image";
import { useState, useTransition } from "react";
import icon from "@/app/icon.png";
import { sendCode, verifyCode } from "@/app/auth-actions";
import { Loader } from "./loader";
import { ActionButton, ErrorLine, QuietButton } from "./ui";

const unreachable = "No connection. Check your network and try again.";

/** Email code sign-in: the app's liquid mesh hero beside a two-part ticket. */
export function SignIn({ onPrototypeEnter }: { onPrototypeEnter?: (email: string) => void }) {
  const prototype = Boolean(onPrototypeEnter);
  const [email, setEmail] = useState("");
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, start] = useTransition();
  const valid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());

  function send() {
    setError(null);
    if (onPrototypeEnter) {
      const address = email.trim();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(address)) return setError("Enter a valid email address.");
      return onPrototypeEnter(address);
    }
    start(async () => {
      const result = await sendCode(email).catch(() => ({ error: unreachable }));
      if (result) return setError(result.error);
      setCode("");
      setSentTo(email.trim());
    });
  }

  function verify(entered: string) {
    if (busy || !sentTo) return;
    setError(null);
    start(async () => {
      // Success redirects, so only a failure comes back.
      const result = await verifyCode(sentTo, entered);
      if (result) setError(result.error);
    });
  }

  return (
    <main className="flex min-h-dvh flex-col md:flex-row">
      <div className="flex h-[260px] shrink-0 p-4 md:h-auto md:flex-1">
        <div className="relative isolate grid flex-1 place-items-center overflow-hidden rounded-[28px]">
          <div aria-hidden className="mesh absolute inset-0 -z-10" />
          <p className="absolute top-6 left-7 text-3xl font-medium">moub</p>
          <p className="max-w-lg px-6 pt-8 text-center text-[26px] leading-tight font-medium text-balance md:text-[46px]">
            A whole marketing team for a business of one.
          </p>
        </div>
      </div>

      <div className="flex flex-1 items-center justify-center px-4 py-6">
        <form
          noValidate
          onSubmit={(e) => {
            e.preventDefault();
            if (sentTo) verify(code);
            else send();
          }}
          className="enter flex w-full max-w-[380px] flex-col"
          key={sentTo ? "code" : "email"}
        >
          <div className="rounded-[28px] bg-panel p-6">
            {sentTo ? (
              <>
                <h1 className="text-[22px] font-medium">Check your inbox</h1>
                <p className="mt-1.5 text-sm break-words text-ink-muted">
                  We sent a 6-digit code to <span className="text-ink">{sentTo}</span>
                </p>
                <CodeBoxes
                  code={code}
                  hasError={Boolean(error)}
                  onChange={(value) => {
                    setCode(value);
                    setError(null);
                    if (value.length === 6) verify(value);
                  }}
                />
              </>
            ) : (
              <>
                <Image src={icon} alt="" width={80} height={80} className="mb-4.5 rounded-[18px]" priority />
                <h1 className="text-[22px] font-medium">Sign in to moub</h1>
                <p className="mt-1.5 text-sm text-ink-muted">
                  {prototype ? "Enter your email to continue. This is a prototype, so no code is sent or checked." : "We’ll email you a sign-in code. No password needed."}
                </p>
                <label data-valid={valid} className={`field flood mt-5 flex h-14 items-center gap-4 rounded-full px-5.5 ${error ? "border-error!" : ""}`}>
                  <span className={`text-sm ${valid ? "text-background/60" : "text-ink-muted"}`}>Email</span>
                  <input
                    type="email"
                    inputMode="email"
                    autoComplete="email"
                    value={email}
                    onChange={(e) => {
                      setEmail(e.target.value);
                      setError(null);
                    }}
                    className="min-w-0 flex-1 bg-transparent text-right outline-none"
                  />
                </label>
              </>
            )}
            {error && <div className="mt-2"><ErrorLine>{error}</ErrorLine></div>}
          </div>

          {/* The notched gap between the ticket's two sections. */}
          <div aria-hidden className="relative h-7 overflow-hidden bg-panel">
            <span className="absolute inset-y-0 -left-4 w-14 rounded-full bg-background" />
            <span className="absolute inset-y-0 -right-4 w-14 rounded-full bg-background" />
            <span className="absolute inset-x-14 top-1/2 border-t-2 border-dotted border-hairline-strong" />
          </div>

          <div className="flex flex-col items-center gap-2 rounded-[28px] bg-panel p-6">
            <ActionButton type="submit" busy={busy}>
              {sentTo ? "Verify and continue" : prototype ? "Continue" : "Send code"}
            </ActionButton>
            {sentTo && (
              <div className="flex gap-4">
                <QuietButton onClick={send} disabled={busy}>Resend code</QuietButton>
                <QuietButton
                  disabled={busy}
                  onClick={() => {
                    setSentTo(null);
                    setError(null);
                  }}
                >
                  Use a different email
                </QuietButton>
              </div>
            )}
          </div>
        </form>
      </div>

      {busy && (
        <div className="fixed inset-0 grid place-items-center bg-background/70">
          <Loader size={72} />
        </div>
      )}
    </main>
  );
}

/** Six boxes driven by one hidden field, so typing, deleting and pasting all work. */
function CodeBoxes({ code, hasError, onChange }: { code: string; hasError: boolean; onChange: (value: string) => void }) {
  return (
    <label className="group relative mt-5 flex gap-2">
      <span className="sr-only">6-digit code</span>
      <input
        value={code}
        onChange={(e) => onChange(e.target.value.replace(/\D/g, "").slice(0, 6))}
        inputMode="numeric"
        autoComplete="one-time-code"
        autoFocus
        className="absolute inset-0 text-base opacity-0"
      />
      {Array.from({ length: 6 }, (_, i) => (
        <span
          key={i}
          aria-hidden
          className={`grid h-14 flex-1 place-items-center rounded-[14px] border-[1.5px] bg-elevated text-[22px] font-medium ${
            hasError
              ? "border-error"
              : i === Math.min(code.length, 5)
                ? "border-hairline-strong group-focus-within:border-burnt-orange"
                : code[i]
                  ? "border-hairline-strong"
                  : "border-transparent"
          }`}
        >
          {code[i]}
        </span>
      ))}
    </label>
  );
}
