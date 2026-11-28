"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { team } from "@/lib/team";
import { TeamBadge } from "./team-badge";
import { QuietButton } from "./ui";

/** One character per page. Next, swipe, arrow keys or dots move; Skip leaves from any page. */
export function TeamShowcase({ onDone }: { onDone: () => void }) {
  const [{ index, forward }, setPage] = useState({ index: 0, forward: true });
  const touch = useRef<{ x: number; y: number }>(null);
  const member = team[index];
  const last = index === team.length - 1;

  const go = (to: number) =>
    setPage((page) =>
      to < 0 || to >= team.length || to === page.index ? page : { index: to, forward: to > page.index },
    );

  useEffect(() => {
    function key(event: KeyboardEvent) {
      const step = event.key === "ArrowRight" ? 1 : event.key === "ArrowLeft" ? -1 : 0;
      if (!step) return;
      setPage((page) => {
        const to = page.index + step;
        return to < 0 || to >= team.length ? page : { index: to, forward: step > 0 };
      });
    }
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, []);

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-[980px] flex-col items-center gap-6 px-6 py-4">
      <div className="flex w-full justify-end">
        <QuietButton onClick={onDone} className="text-[15px]">Skip</QuietButton>
      </div>

      <div
        className="flex w-full flex-1 touch-pan-y overflow-hidden"
        onTouchStart={(e) => (touch.current = { x: e.touches[0].clientX, y: e.touches[0].clientY })}
        onTouchEnd={(e) => {
          if (!touch.current) return;
          const x = e.changedTouches[0].clientX - touch.current.x;
          const y = e.changedTouches[0].clientY - touch.current.y;
          touch.current = null;
          if (Math.abs(x) > 30 && Math.abs(x) > Math.abs(y)) go(index + (x < 0 ? 1 : -1));
        }}
      >
        <section
          key={member.id}
          aria-live="polite"
          aria-label={`${member.name}, page ${index + 1} of ${team.length}`}
          className={`flex w-full flex-col gap-6 md:max-h-[520px] md:flex-row md:items-center md:gap-12 md:self-center ${forward ? "slide-from-right" : "slide-from-left"}`}
        >
          <div
            className="relative grid min-h-64 w-full flex-1 place-items-center rounded-[40px] md:h-[min(520px,60dvh)]"
            style={{ background: `color-mix(in srgb, ${member.tint} 18%, transparent)` }}
          >
            {member.art ? (
              <Image src={member.art} alt="" fill sizes="(min-width: 768px) 560px, 100vw" className="object-contain p-6" />
            ) : (
              <TeamBadge member={member} size={140} />
            )}
          </div>
          <div className="flex flex-col gap-2 md:w-[380px] md:shrink-0">
            <h1 className="text-[46px] leading-tight font-medium">{member.name}</h1>
            <p className="text-[15px] font-medium">{member.role}</p>
            {/* Two lines on every page, so the art doesn't resize between pages. */}
            <p className="min-h-[2lh] text-[22px] leading-snug font-medium text-ink-muted">{member.sentence}</p>
          </div>
        </section>
      </div>

      <div className="flex">
        {team.map((m, i) => (
          <button
            key={m.id}
            type="button"
            onClick={() => go(i)}
            aria-label={`${m.name}, page ${i + 1}`}
            aria-current={i === index}
            className="grid h-7 min-w-6 place-items-center px-0.5"
          >
            <span className={`h-2 rounded-full transition-all motion-reduce:transition-none ${i === index ? "w-[22px] bg-ink" : "w-2 bg-hairline-strong"}`} />
          </button>
        ))}
      </div>

      <button
        type="button"
        onClick={() => (last ? onDone() : go(index + 1))}
        className="fill-button h-14 w-full max-w-[380px] shrink-0 rounded-full text-base font-medium"
      >
        {last ? "Continue" : "Next"}
      </button>
    </main>
  );
}
