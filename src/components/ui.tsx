"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Loader } from "./loader";

export const accents = [
  "var(--color-burnt-orange)",
  "var(--color-lavender)",
  "var(--color-ochre)",
  "var(--color-blue)",
  "var(--color-warm-yellow)",
  "var(--color-muted-green)",
];

/** The large forward action. Color floods in; a press shows the loader for a beat. */
export function ActionButton({
  children,
  onClick,
  type = "button",
  busy = false,
  disabled = false,
}: {
  children: React.ReactNode;
  onClick?: () => void;
  type?: "button" | "submit";
  busy?: boolean;
  disabled?: boolean;
}) {
  const [running, setRunning] = useState(false);
  const timer = useRef<number>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  const loading = busy || running;

  function press() {
    if (!onClick || running) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return onClick();
    setRunning(true);
    timer.current = window.setTimeout(() => {
      setRunning(false);
      onClick();
    }, 520);
  }

  return (
    <button
      type={type}
      onClick={press}
      disabled={busy || disabled}
      aria-busy={loading}
      data-active={loading}
      className="fill-button h-14 w-full max-w-[380px] shrink-0 rounded-full text-base font-medium disabled:opacity-45"
    >
      {loading ? <span className="flex justify-center"><Loader size={28} quiet /></span> : children}
    </button>
  );
}

export function QuietButton(props: React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      type="button"
      {...props}
      className={`min-h-11 px-2 text-sm font-medium text-ink-muted hover:text-ink ${props.className ?? ""}`}
    />
  );
}

export function ErrorLine({ children }: { children: React.ReactNode }) {
  return (
    <p role="alert" className="flex items-center gap-1.5 text-sm text-error">
      <span aria-hidden className="grid size-4 shrink-0 place-items-center rounded-full border border-current text-[10px]">!</span>
      {children}
    </p>
  );
}

export function TextField({
  label,
  error,
  ...input
}: React.InputHTMLAttributes<HTMLInputElement> & { label: string; error: string | null }) {
  const id = useId();
  return (
    <div className="flex w-full max-w-[380px] flex-col gap-1.5 text-left">
      <label htmlFor={id} className="text-sm font-medium text-ink-muted">{label}</label>
      <input
        id={id}
        {...input}
        aria-invalid={Boolean(error)}
        className={`field h-14 rounded-full px-7 ${error ? "border-error!" : ""}`}
      />
      {error && <div className="pl-1"><ErrorLine>{error}</ErrorLine></div>}
    </div>
  );
}

/** A full-width capsule choice; selection shows a checkmark, not color alone. */
export function ChoiceRow({
  title,
  detail,
  selected,
  accent,
  onSelect,
  multi = false,
  dimmed = false,
  name = "choice",
}: {
  title: string;
  detail?: string;
  selected: boolean;
  accent: string;
  onSelect: () => void;
  multi?: boolean;
  dimmed?: boolean;
  name?: string;
}) {
  return (
    <label
      style={selected ? { background: accent } : undefined}
      className={`flex min-h-12 cursor-pointer items-center gap-3.5 rounded-full border px-4.5 py-2 text-left text-[15px] font-medium ${dimmed ? "opacity-50" : ""} transition-colors duration-300 has-focus-visible:outline-2 has-focus-visible:outline-ink motion-reduce:transition-none ${selected ? "border-transparent text-background" : "border-hairline bg-elevated hover:border-hairline-strong hover:bg-elevated-hover"}`}
    >
      <input type={multi ? "checkbox" : "radio"} name={name} className="sr-only" checked={selected} onChange={onSelect} />
      <span aria-hidden className={`grid size-4.5 shrink-0 place-items-center ${multi ? "rounded-[5px]" : "rounded-full"} ${selected ? "bg-background/90" : "border-[1.5px] border-hairline-strong"}`}>
        {selected && (
          <svg width="10" height="10" viewBox="0 0 10 10" fill="none" stroke={accent} strokeWidth="2">
            <path d="M1.5 5.5 4 8l4.5-6" />
          </svg>
        )}
      </span>
      <span>
        {title}
        {detail && <span className={`ml-2 text-xs font-normal ${selected ? "text-background/70" : "text-ink-muted"}`}>{detail}</span>}
      </span>
    </label>
  );
}

/** One pill per screen: finished are cream dots, the current one stretches into a bar. */
export function ProgressRail({ current, count, label }: { current: number; count: number; label: string }) {
  return (
    <div role="img" aria-label={`${label}, step ${current + 1} of ${count}`} className="flex items-center gap-[5px]">
      {Array.from({ length: count }, (_, i) => (
        <span
          key={i}
          className={`h-[7px] rounded-full transition-all duration-500 motion-reduce:transition-none ${i === current ? "w-[30px]" : "w-[7px]"} ${i < current ? "bg-ink/75" : "bg-hairline-strong"}`}
          style={i === current ? { background: accents[i % accents.length] } : undefined}
        />
      ))}
    </div>
  );
}

export function TextArea({
  label,
  error,
  ...input
}: React.TextareaHTMLAttributes<HTMLTextAreaElement> & { label: string; error: string | null }) {
  const id = useId();
  return (
    <div className="flex w-full max-w-[460px] flex-col gap-1.5 text-left">
      <label htmlFor={id} className="text-sm font-medium text-ink-muted">{label}</label>
      <textarea
        id={id}
        rows={3}
        maxLength={600}
        {...input}
        aria-invalid={Boolean(error)}
        className={`field resize-none rounded-[22px] px-6 py-4 ${error ? "border-error!" : ""}`}
      />
      {error && <div className="pl-1"><ErrorLine>{error}</ErrorLine></div>}
    </div>
  );
}

export function Note({ children }: { children: React.ReactNode }) {
  return <p className="text-sm text-ink-muted">{children}</p>;
}

/** A selectable card, for suggestions with more than one line. */
export function Card({
  selected,
  onClick,
  children,
  className = "",
}: {
  selected: boolean;
  onClick: () => void;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={selected}
      className={`relative w-full rounded-[22px] border-2 bg-elevated p-4 text-left transition-colors hover:bg-elevated-hover ${selected ? "border-burnt-orange" : "border-transparent"} ${className}`}
    >
      {children}
      {selected && (
        <span aria-hidden className="absolute top-3 right-3 grid size-5 place-items-center rounded-full bg-burnt-orange text-xs text-background">✓</span>
      )}
    </button>
  );
}
