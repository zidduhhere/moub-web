"use client";

import { useImperativeHandle, useLayoutEffect, useRef } from "react";
import gsap from "gsap";
import { Flip } from "gsap/Flip";
import { outputs, presetFor } from "@/lib/creative";
import { pipelines } from "@/lib/pipelines";
import { team } from "@/lib/team";
import { Loader } from "./loader";
import { usePicture } from "./picture";
import { TeamBadge } from "./team-badge";
import { imageKey, type Project } from "./workspace-store";

const status = { generating: "Generating", ready: "Ready to review", partial: "Partly done", failed: "Failed" };
const dot = { generating: "bg-blue", ready: "bg-muted-green", partial: "bg-warm-yellow", failed: "bg-error" };

export function StatusPill({ status: s }: { status: Project["status"] }) {
  return <span className="flex items-center gap-1.5 text-xs text-ink-muted"><span className={`size-1.5 rounded-full ${dot[s]}`} />{status[s]}</span>;
}

function ago(time: number) {
  const format = new Intl.RelativeTimeFormat("en", { numeric: "auto" });
  const minutes = Math.round((time - Date.now()) / 60_000);
  if (minutes > -60) return format.format(minutes, "minute");
  if (minutes > -1440) return format.format(Math.round(minutes / 60), "hour");
  return format.format(Math.round(minutes / 1440), "day");
}

const count = (n: number, noun: string) => `${n} ${noun}${n === 1 ? "" : "s"}`;
const motionWelcome = () => window.matchMedia("(prefers-reduced-motion: no-preference)").matches;

/** What the project holds so far, in one short phrase. */
function amount(p: Project, made: number) {
  if (p.output === "campaign") return p.campaign ? `${made} of ${count(p.campaign.posts.length, "post")} made` : `${count(p.quantity, "post")} planned`;
  if (p.output === "video") return p.script ? `${p.script.duration} seconds` : "Short video";
  // Variations are lettered; edits and revisions don't fill a variation's place.
  const drawn = p.versions.filter((v) => v.label.length === 1).length;
  return drawn < p.quantity ? `${drawn} of ${count(p.quantity, "variation")}` : count(p.versions.length, "version");
}

// MARK: Previews

function Empty({ project: p }: { project: Project }) {
  return (
    <span className="flex h-full flex-col items-center justify-center gap-3 px-6 text-center text-xs text-ink-muted">
      {p.status === "generating" && <Loader size={48} />}
      {p.status === "generating" ? p.progress || "Getting ready…" : "Nothing made yet"}
    </span>
  );
}

function Thumbnail({ storageKey, selected }: { storageKey: string; selected: boolean }) {
  const picture = usePicture(storageKey);
  return (
    <span className={`block size-9 overflow-hidden rounded-lg border bg-elevated ${selected ? "border-ink" : "border-hairline-strong"}`}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {picture?.url && <img src={picture.url} alt="" className="size-full object-cover" />}
    </span>
  );
}

/** The artwork, lit by a blurred copy of itself so every card takes on its own colors. */
function Artwork({ project: p, userId, compact = false }: { project: Project; userId: string; compact?: boolean }) {
  const picture = usePicture(p.selected ? imageKey(userId, p.id, p.selected) : null);
  if (!p.selected) return <Empty project={p} />;
  if (!picture?.url) {
    return <span className="grid h-full place-items-center text-xs text-ink-muted">{picture ? "Not on this device" : "Loading…"}</span>;
  }
  const video = p.output === "video";
  return (
    <>
      {!video && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={picture.url} alt="" aria-hidden className="absolute inset-0 size-full scale-125 object-cover opacity-45 blur-2xl" />
      )}
      <span className={`card-art absolute inset-0 flex items-center justify-center p-3 ${!compact && p.versions.length > 1 ? "pb-14" : ""}`}>
        {video ? (
          <video src={`${picture.url}#t=0.1`} muted playsInline preload="metadata" aria-hidden className="max-h-full max-w-full rounded-xl shadow-2xl shadow-black/60" />
        ) : (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={picture.url} alt="" className="max-h-full max-w-full rounded-xl object-contain shadow-2xl shadow-black/60" />
        )}
      </span>
      {!compact && p.versions.length > 1 && (
        <span className="absolute right-3 bottom-3 flex gap-1.5">
          {p.versions.slice(-4).map((v) => <Thumbnail key={v.id} storageKey={imageKey(userId, p.id, v.id)} selected={v.id === p.selected} />)}
        </span>
      )}
    </>
  );
}

/** A campaign has no picture of its own: its first posts show as a short timeline. */
function Timeline({ project: p }: { project: Project }) {
  if (!p.campaign) return <Empty project={p} />;
  const { posts } = p.campaign;
  return (
    <span className="card-art flex h-full flex-col justify-center gap-2 p-4">
      {posts.slice(0, 3).map((post, i) => (
        <span key={i} className="flex items-center gap-3 rounded-2xl bg-lavender/15 px-3 py-2.5">
          <span className="w-12 shrink-0 text-xs font-medium">Day {post.day}</span>
          <span className="min-w-0">
            <span className="block truncate text-[13px] font-medium">{post.title}</span>
            <span className="block text-xs text-ink-muted capitalize">{post.channel}</span>
          </span>
        </span>
      ))}
      {posts.length > 3 && <span className="text-center text-xs text-ink-muted">and {posts.length - 3} more</span>}
    </span>
  );
}

// MARK: Card

/** The artwork rises a little toward the pointer. Mouse only. */
function lift(event: React.PointerEvent<HTMLButtonElement>, up: boolean) {
  if (event.pointerType !== "mouse" || !motionWelcome()) return;
  const art = event.currentTarget.querySelector(".card-art");
  if (art) gsap.to(art, { y: up ? -6 : 0, scale: up ? 1.04 : 1, duration: 0.45, ease: "power3.out", overwrite: true });
}

function ProjectCard({ project: p, userId, made, onOpen }: {
  project: Project; userId: string; made: number; onOpen: (id: string) => void;
}) {
  const agent = team.find((m) => m.id === pipelines[p.output]?.agent) ?? team[0];
  const size = p.output === "campaign" ? null : presetFor(p.output, p.presetId).label;
  const note = p.status === "generating" ? p.progress : p.error;

  return (
    <button type="button" onClick={() => onOpen(p.id)} onPointerEnter={(e) => lift(e, true)} onPointerLeave={(e) => lift(e, false)}
      className="flex size-full min-w-0 flex-col overflow-hidden rounded-[28px] border border-hairline bg-panel text-left transition-colors hover:border-hairline-strong hover:bg-elevated">
      <span className="relative block h-60 w-full shrink-0 overflow-hidden bg-black/30">
        {p.output === "campaign" ? <Timeline project={p} /> : <Artwork project={p} userId={userId} />}
      </span>
      <span className="flex w-full flex-1 flex-col gap-3 p-4">
        <span className="flex flex-col gap-1">
          <span className="line-clamp-2 text-[17px] leading-snug font-medium break-words">{p.name}</span>
          <span className="line-clamp-2 text-[13px] leading-relaxed break-words text-ink-muted">{p.brief}</span>
        </span>
        <span className="mt-auto flex items-center gap-2.5">
          <TeamBadge member={agent} size={30} />
          <span className="min-w-0">
            <span className="block truncate text-[13px] font-medium">{outputs[p.output]} by {agent.name}</span>
            <span className="block truncate text-xs text-ink-muted">{size ? `${size}, ${amount(p, made).toLowerCase()}` : amount(p, made)}</span>
          </span>
        </span>
        {note && <span className={`line-clamp-2 text-xs ${p.status === "generating" ? "text-ink-muted" : "text-error"}`}>{note}</span>}
        <span className="flex items-center justify-between gap-3 border-t border-hairline pt-3">
          <StatusPill status={p.status} />
          <time dateTime={new Date(p.createdAt).toISOString()} title={new Date(p.createdAt).toLocaleString()} className="text-xs text-ink-muted">
            {ago(p.createdAt)}
          </time>
        </span>
      </span>
    </button>
  );
}

/** A campaign at a glance: how many posts, laid out on their days. */
function Days({ project: p }: { project: Project }) {
  if (!p.campaign) return <Empty project={p} />;
  const { posts } = p.campaign;
  return (
    <span className="card-art flex h-full flex-col items-center justify-center gap-3 bg-lavender/10 px-5">
      <span className="text-[15px] font-medium">{count(posts.length, "post")}</span>
      <span aria-hidden className="relative flex w-full max-w-40 items-center justify-between">
        <span className="absolute inset-x-0 h-px bg-lavender/60" />
        {posts.map((post, i) => <span key={i} className="relative size-3 rounded-full bg-lavender" />)}
      </span>
      <span className="text-xs text-ink-muted">Over {count(Math.max(...posts.map((post) => post.day)), "day")}</span>
    </span>
  );
}

/** For the new chat screen: the work, its name, and a status only when something needs saying. */
function RecentCard({ project: p, userId, onOpen }: { project: Project; userId: string; onOpen: (id: string) => void }) {
  return (
    <button type="button" onClick={() => onOpen(p.id)} onPointerEnter={(e) => lift(e, true)} onPointerLeave={(e) => lift(e, false)}
      className="flex size-full min-w-0 flex-col overflow-hidden rounded-[22px] border border-hairline bg-panel text-left transition-colors hover:border-hairline-strong hover:bg-elevated">
      <span className="relative block aspect-[4/3] w-full shrink-0 overflow-hidden bg-black/30">
        {p.output === "campaign" ? <Days project={p} /> : <Artwork project={p} userId={userId} compact />}
      </span>
      <span className="flex w-full flex-col gap-1 px-3.5 py-3">
        <span className="truncate text-sm font-medium">{p.name}</span>
        {p.status === "ready"
          ? <span className="truncate text-xs text-ink-muted">{outputs[p.output]}</span>
          : <StatusPill status={p.status} />}
      </span>
    </button>
  );
}

// MARK: Grid

export type CardGridHandle = {
  /** Call just before the shown cards change, so they can glide to their new places. */
  hold: () => void;
};

/** Cards deal in once when the grid appears, then reflow smoothly as the list changes. */
export function CardGrid({ projects, all, userId, onOpen, ref, recent = false }: {
  /** The smaller cards of the new chat screen. */ recent?: boolean;
  projects: Project[]; /** Every project, to count a campaign's finished posts. */ all: Project[];
  userId: string; onOpen: (id: string) => void; ref?: React.Ref<CardGridHandle>;
}) {
  const list = useRef<HTMLUListElement>(null);
  const held = useRef<Flip.FlipState | null>(null);

  useImperativeHandle(ref, () => ({
    hold() {
      if (!list.current || !motionWelcome()) return;
      gsap.registerPlugin(Flip);
      held.current = Flip.getState(list.current.children);
    },
  }), []);

  useLayoutEffect(() => {
    if (!list.current?.children.length || !motionWelcome()) return;
    const cards = list.current.children;
    const context = gsap.context(() => {
      gsap.fromTo(cards, { y: 48, opacity: 0, scale: 0.95 },
        { y: 0, opacity: 1, scale: 1, duration: 0.65, stagger: 0.08, ease: "back.out(1.3)", clearProps: "all" });
    }, list.current);
    return () => context.revert();
  }, []);

  // Runs after every render, but only moves anything when positions were held.
  useLayoutEffect(() => {
    const state = held.current;
    if (!state || !list.current) return;
    held.current = null;
    gsap.killTweensOf(list.current.children);
    gsap.set(list.current.children, { clearProps: "all" });
    Flip.from(state, {
      targets: list.current.children, duration: 0.5, ease: "power3.inOut",
      onEnter: (entered) => gsap.fromTo(entered, { opacity: 0, scale: 0.92 }, { opacity: 1, scale: 1, duration: 0.4, ease: "power2.out", clearProps: "all" }),
    });
  });

  return (
    <ul ref={list} className={recent ? "grid grid-cols-2 gap-3 sm:grid-cols-3" : "grid grid-cols-[repeat(auto-fill,minmax(min(100%,260px),1fr))] gap-4"}>
      {projects.map((p) => (
        <li key={p.id} data-flip-id={p.id} className="min-w-0">
          {recent ? <RecentCard project={p} userId={userId} onOpen={onOpen} />
            : <ProjectCard project={p} userId={userId} onOpen={onOpen} made={all.filter((x) => x.parentId === p.id).length} />}
        </li>
      ))}
    </ul>
  );
}
