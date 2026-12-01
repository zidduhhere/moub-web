"use client";

import { ActionButton, ProgressRail, QuietButton } from "./ui";

/** Pinned to the page's top-left corner. `--page-left` is the width of anything docked there. */
export function BackButton({ onClick, label = "Back" }: { onClick: () => void; label?: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      className="fixed top-[18px] left-[calc(var(--page-left,0px)+1.25rem)] z-30 grid size-11 place-items-center rounded-full border border-hairline-strong bg-elevated/85 backdrop-blur hover:bg-elevated-hover print:hidden"
    >
      <svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
        <path d={label === "Close" ? "M3 3l8 8M11 3l-8 8" : "M9 2 4 7l5 5"} />
      </svg>
    </button>
  );
}

/** One centered question, the answer beneath it, and one large action. */
export function Question({
  rail,
  lead,
  title,
  helper,
  onSubmit,
  onBack,
  onSkip,
  skipTitle,
  continueTitle = "Continue",
  disabled,
  wide,
  children,
}: {
  rail?: { current: number; count: number; label: string };
  /** Shown above the title, for screens where an agent speaks first. */
  lead?: React.ReactNode;
  title: string;
  helper?: string;
  onSubmit: () => void;
  onBack?: () => void;
  onSkip?: () => void;
  skipTitle?: string;
  continueTitle?: string;
  disabled?: boolean;
  wide?: boolean;
  children?: React.ReactNode;
}) {
  return (
    <main className="flex min-h-dvh flex-col">
      <div className="relative flex h-20 shrink-0 items-center justify-center">
        {onBack && <BackButton onClick={onBack} />}
        {rail && <ProgressRail {...rail} />}
      </div>
      <form
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          if (!disabled) onSubmit();
        }}
        className={`enter mx-auto flex w-full flex-1 flex-col items-center justify-center px-5 py-6 text-center ${wide ? "max-w-[860px]" : "max-w-[560px]"}`}
      >
        {lead && <div className="mb-4">{lead}</div>}
        <h1 className="text-[30px] leading-tight font-medium text-balance sm:text-[46px]">{title}</h1>
        {helper && <p className="mt-4 max-w-[480px] text-sm text-ink-muted">{helper}</p>}
        <div className="mt-9 flex w-full flex-col items-center gap-3">{children}</div>
        <div className="mt-10 flex w-full flex-col items-center gap-2">
          <ActionButton type="submit" disabled={disabled}>{continueTitle}</ActionButton>
          {skipTitle && <QuietButton onClick={onSkip}>{skipTitle}</QuietButton>}
        </div>
      </form>
    </main>
  );
}
