"use client";

import { useState } from "react";
import type { Plan } from "@/lib/chat";
import { clampQuantity, outputs, presetFor, presets } from "@/lib/creative";
import { pipelines } from "@/lib/pipelines";
import { team } from "@/lib/team";
import { Icon } from "./icons";
import { useKeys } from "./keys";
import { TeamBadge } from "./team-badge";
import { QuietButton, TextArea, TextField } from "./ui";
import type { Workspace } from "./workspace-store";

const picker = "min-h-11 max-w-full rounded-full border border-hairline-strong bg-elevated px-3 text-[13px] text-ink hover:bg-elevated-hover disabled:opacity-45";
const chip = "flex min-h-9 items-center gap-2 rounded-full bg-white/6 px-3.5 text-[13px]";
const count = (n: number, noun: string) => `${n} ${noun}${n === 1 ? "" : "s"}`;

/** The canvas drawn to its real proportions, so the size reads at a glance. */
function Canvas({ width, height }: { width: number; height: number }) {
  const scale = 18 / Math.max(width, height);
  return <span aria-hidden className="shrink-0 rounded-[3px] border-[1.5px] border-ink" style={{ width: width * scale, height: height * scale }} />;
}

/** What's about to be made. Nothing is spent until Generate. */
export function PlanCard({ id, plan, live, workspace }: { id: string; plan: Plan; live: boolean; workspace: Workspace }) {
  const { ai, ask, status } = useKeys();
  const [draft, setDraft] = useState<Plan | null>(null);
  const [change, setChange] = useState("");
  const [whole, setWhole] = useState(false);
  const preset = presetFor(plan.output, plan.presetId);
  const agent = team.find((m) => m.id === pipelines[plan.output]?.agent) ?? team[0];
  const campaign = plan.output === "campaign";
  const video = plan.output === "video";
  // Milo always plans at least two posts.
  const quantity = campaign ? Math.max(2, plan.quantity) : plan.quantity;
  const long = plan.brief.length > 180;
  const fallback = video && status.gemini.source === null;
  const sound = status.sarvam.source !== null ? "with a Sarvam voiceover" : "no sound";
  const cost = campaign
    ? "The plan now. Each post uses one image only when you make it."
    : fallback
      ? `Uses one short script from your OpenRouter account${status.sarvam.source !== null ? " and a voiceover from your Sarvam account" : ""}. Rendering is free.`
    : video
      ? "Uses one script and one video from your own accounts."
      : `Uses ${count(quantity, "image")} from your OpenRouter account.`;

  return (
    <section aria-label={`Plan: ${plan.name}`} className="w-full max-w-[640px] overflow-hidden rounded-[28px] border border-hairline bg-panel">
      <header className="flex items-center gap-3 p-5 pb-0">
        <TeamBadge member={agent} size={40} />
        <div className="min-w-0 flex-1">
          <h3 className="text-[17px] leading-snug font-medium break-words">{plan.name}</h3>
          <p className="text-xs text-ink-muted">
            {live ? `${agent.name} is ready to make this` : "Earlier plan"}
            {plan.revision > 0 && `, draft ${plan.revision + 1}`}
          </p>
        </div>
      </header>

      <ul aria-label="Format" className="flex flex-wrap items-center gap-2 px-5 pt-5">
        <li className={chip}>{outputs[plan.output]}</li>
        {!campaign && (
          <li className={live ? "flex items-center gap-2" : chip}>
            <Canvas width={preset.width} height={preset.height} />
            {live ? (
              <select aria-label="Aspect ratio" className={picker} value={preset.id} disabled={workspace.thinking}
                onChange={(e) => workspace.editPlan(id, { ...plan, presetId: e.target.value })}>
                {presets[plan.output].map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}
              </select>
            ) : preset.label}
          </li>
        )}
        {!video && (
          <li className={live ? undefined : chip}>
            {live ? (
              <select aria-label={campaign ? "Posts" : "Variations"} className={picker} value={quantity} disabled={workspace.thinking}
                onChange={(e) => workspace.editPlan(id, { ...plan, quantity: clampQuantity(e.target.value) })}>
                {(campaign ? [2, 3, 4] : [1, 2, 3, 4]).map((n) => <option key={n} value={n}>{count(n, campaign ? "post" : "variation")}</option>)}
              </select>
            ) : count(quantity, campaign ? "post" : "variation")}
          </li>
        )}
      </ul>

      {draft ? (
        <div className="flex flex-col gap-3 p-5">
          <TextField label="Title" value={draft.name} error={null} maxLength={80} onChange={(e) => setDraft({ ...draft, name: e.target.value })} />
          <TextArea label="Brief" rows={6} maxLength={2000} value={draft.brief} error={null} onChange={(e) => setDraft({ ...draft, brief: e.target.value })} />
          <div className="flex gap-2">
            <button type="button" disabled={!draft.name.trim() || !draft.brief.trim()}
              onClick={() => { workspace.editPlan(id, { ...plan, name: draft.name, brief: draft.brief }); setDraft(null); }}
              className="min-h-11 rounded-full bg-ink px-6 text-sm font-medium text-background disabled:opacity-45">Done</button>
            <QuietButton onClick={() => setDraft(null)}>Cancel</QuietButton>
          </div>
        </div>
      ) : (
        <div className="flex flex-col items-start gap-1 p-5">
          <p className={`max-w-[62ch] text-sm leading-relaxed break-words whitespace-pre-wrap text-ink-muted ${long && !whole ? "line-clamp-3" : ""}`}>{plan.brief}</p>
          {long && (
            <button type="button" aria-expanded={whole} onClick={() => setWhole(!whole)} className="min-h-8 text-[13px] font-medium underline">
              {whole ? "Show less" : "Read the full brief"}
            </button>
          )}
        </div>
      )}

      {live && fallback && (
        <p role="status" className="mx-5 mb-5 rounded-2xl bg-warm-yellow/10 px-4 py-3 text-[13px] leading-relaxed text-warm-yellow">
          Gemini isn’t available, so this will be made with Remotion in your browser: moving text on your brand colors, {sound}. You can edit it afterwards.{" "}
          <button type="button" onClick={ask} className="underline">Add a Gemini key</button>
        </p>
      )}

      {live && !draft && (
        <footer className="flex flex-col gap-3 border-t border-hairline bg-white/[0.02] p-5">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
            <button type="button" disabled={workspace.thinking} onClick={() => (ai ? void workspace.approve(id) : ask())}
              className="min-h-11 rounded-full bg-burnt-orange px-7 text-sm font-medium text-white disabled:opacity-45">Generate</button>
            <button type="button" onClick={() => setDraft(plan)} className="min-h-11 rounded-full border border-hairline-strong px-5 text-sm font-medium hover:bg-elevated">Edit text</button>
            <p className="min-w-[200px] flex-1 text-xs text-ink-muted sm:text-right">{cost}</p>
          </div>
          <form className="field flex min-h-12 items-center rounded-full pr-1 pl-4"
            onSubmit={(e) => { e.preventDefault(); if (!change.trim() || workspace.thinking) return; workspace.send(change, { revising: id }); setChange(""); }}>
            <input aria-label="Ask for a change" placeholder="Ask for a change…" value={change} maxLength={500} onChange={(e) => setChange(e.target.value)}
              className="min-w-0 flex-1 bg-transparent text-base outline-none placeholder:text-ink-muted/60 md:text-sm" />
            <button type="submit" aria-label="Send change" disabled={!change.trim() || workspace.thinking}
              className="grid size-10 shrink-0 place-items-center rounded-full bg-ink text-background disabled:opacity-25">
              <Icon name="up" size={16} />
            </button>
          </form>
        </footer>
      )}
    </section>
  );
}
