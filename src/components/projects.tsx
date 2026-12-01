"use client";

import { useRef, useState } from "react";
import { outputs, presetFor, type Output } from "@/lib/creative";
import { postMade } from "@/lib/pipelines";
import { editPath, reelPath, sectionPath } from "@/lib/routes";
import { KeyPrompt, useKeys } from "./keys";
import { Loader } from "./loader";
import { Picture, usePicture } from "./picture";
import { CardGrid, type CardGridHandle } from "./project-card";
import { reelOf } from "./reel-store";
import { BackButton } from "./scaffold";
import { ErrorLine, Note, QuietButton } from "./ui";
import { imageKey, type Project, type Workspace } from "./workspace-store";

const filters = [
  { id: "all", label: "All", includes: ["generating", "ready", "partial", "failed"] },
  { id: "ready", label: "Ready", includes: ["ready"] },
  { id: "working", label: "In progress", includes: ["generating"] },
  { id: "attention", label: "Needs attention", includes: ["partial", "failed"] },
] as const;

const sorts = {
  newest: { label: "Newest first", by: (a: Project, b: Project) => b.createdAt - a.createdAt },
  oldest: { label: "Oldest first", by: (a: Project, b: Project) => a.createdAt - b.createdAt },
  name: { label: "Name", by: (a: Project, b: Project) => a.name.localeCompare(b.name) },
};

export function ProjectGrid({ workspace, output, onOpen, onCreate }: {
  workspace: Workspace; output?: Output; onOpen: (id: string) => void; onCreate: () => void;
}) {
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<(typeof filters)[number]["id"]>("all");
  const [sort, setSort] = useState<keyof typeof sorts>("newest");
  const grid = useRef<CardGridHandle>(null);
  const all = workspace.data!.projects.filter((p) => !output || p.output === output);
  const matching = (f: (typeof filters)[number]) => all.filter((p) => (f.includes as readonly string[]).includes(p.status));
  // A filter that has emptied out (a run finished, say) falls back to everything.
  const chosen = filters.find((f) => f.id === filter && matching(f).length) ?? filters[0];
  const shown = matching(chosen)
    .filter((p) => `${p.name} ${p.brief}`.toLowerCase().includes(search.trim().toLowerCase()))
    .sort(sorts[sort].by);

  /** Notes where the cards are, then applies the change so they glide from there. */
  function rearrange(apply: () => void) {
    grid.current?.hold();
    apply();
  }

  return (
    <div className="mx-auto flex w-full max-w-[1100px] flex-col gap-4 px-4 py-6 md:px-8">
      {(!output || output === "video") && (
        <button type="button" onClick={() => window.history.pushState({ moub: true }, "", sectionPath("studio"))}
          className="min-h-11 self-end rounded-full border border-hairline-strong px-5 text-sm font-medium hover:bg-elevated">Video studio</button>
      )}
      <header className="flex items-baseline justify-between gap-3">
        <h1 className="text-[26px] leading-tight font-medium">{output ? outputs[output] : "All projects"}</h1>
        {all.length > 0 && (
          <p aria-live="polite" className="text-[13px] text-ink-muted">
            {shown.length === all.length ? `${all.length} project${all.length === 1 ? "" : "s"}` : `${shown.length} of ${all.length}`}
          </p>
        )}
      </header>
      {all.length > 0 && (
        <>
          <input type="search" aria-label="Search projects" placeholder="Search by title or brief" value={search}
            onChange={(e) => rearrange(() => setSearch(e.target.value))} className="field min-h-12 w-full rounded-full px-5" />
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div role="group" aria-label="Show" className="flex flex-wrap gap-1.5">
              {filters.map((f) => {
                const total = matching(f).length;
                if (!total) return null;
                const on = chosen.id === f.id;
                return (
                  <button key={f.id} type="button" aria-pressed={on} onClick={() => rearrange(() => setFilter(f.id))}
                    className={`min-h-10 rounded-full px-4 text-[13px] font-medium ${on ? "bg-ink text-background" : "border border-hairline text-ink-muted hover:bg-ink/7"}`}>
                    {f.label} <span className="opacity-60">{total}</span>
                  </button>
                );
              })}
            </div>
            <select aria-label="Sort" value={sort} onChange={(e) => rearrange(() => setSort(e.target.value as keyof typeof sorts))}
              className="field min-h-10 rounded-full px-3 text-[13px]!">
              {Object.entries(sorts).map(([id, s]) => <option key={id} value={id}>{s.label}</option>)}
            </select>
          </div>
        </>
      )}
      <CardGrid ref={grid} projects={shown} all={workspace.data!.projects} userId={workspace.userId} onOpen={onOpen} />
      {!shown.length && (
        <div className="flex flex-col items-center gap-2 py-20 text-center">
          <p className="text-[15px] font-medium">{all.length ? "No projects match" : "No projects yet"}</p>
          <Note>{all.length ? "Change the search or filter to see more." : "Describe what you want to create and it will show up here."}</Note>
          {!all.length && <button type="button" onClick={onCreate} className="mt-2 min-h-11 rounded-full border border-hairline-strong px-5 text-sm font-medium">New creation</button>}
        </div>
      )}
    </div>
  );
}

const fileName = (p: Project, label: string) =>
  `${p.name.replace(/[^\p{L}\p{M}\p{N}]+/gu, "-").replace(/^-|-$/g, "") || "creative"}-${label}.png`;

function CampaignView({ project: p, workspace, onBack }: { project: Project; workspace: Workspace; onBack: () => void }) {
  const { ai } = useKeys();
  const busy = p.status === "generating";
  const plan = p.campaign;
  const children = workspace.data!.projects.filter((x) => x.parentId === p.id);
  return (
    <div className="mx-auto flex w-full max-w-[760px] flex-col gap-4 px-4 pb-6">
      <div className="relative flex h-20 items-center justify-center">
        <BackButton onClick={onBack} />
        <h1 className="truncate px-16 text-[17px] font-medium">{p.name}</h1>
      </div>

      {busy && (
        <div className="flex items-center gap-3">
          <Loader size={28} />
          <Note>{p.progress || "Milo is planning…"} Usually under a minute.</Note>
          <QuietButton onClick={() => workspace.stop(p.id)} className="ml-auto">Stop</QuietButton>
        </div>
      )}
      {p.error && <ErrorLine>{p.error}</ErrorLine>}
      {(p.status === "failed" || p.status === "partial") && (
        <button type="button" onClick={() => void workspace.generate(p.id)} className="min-h-11 self-start rounded-full bg-burnt-orange px-5 text-sm font-medium text-white">Try again</button>
      )}

      {plan ? (
        <>
          {plan.summary && <p className="rounded-[28px] bg-panel p-5 text-[15px] leading-relaxed break-words">{plan.summary}</p>}
          <ol className="flex flex-col gap-3">
            {plan.posts.map((post, i) => {
              const made = postMade(children, p.name, post.title, i);
              return (
                <li key={i} className="flex flex-col gap-2 rounded-[28px] bg-panel p-5">
                  <div className="flex items-center justify-between gap-3">
                    <p className="text-xs font-medium text-ink-muted">Day {post.day} · {post.channel}</p>
                    <button type="button" disabled={busy || !ai || made}
                      onClick={() => workspace.spawnPost(p.id, i)}
                      className="min-h-9 shrink-0 rounded-full border border-hairline-strong px-4 text-xs font-medium disabled:opacity-40">
                      {made ? "In projects" : "Make this creative"}
                    </button>
                  </div>
                  <p className="text-[15px] font-medium break-words">{post.title}</p>
                  <p className="text-sm break-words whitespace-pre-wrap text-ink-muted">{post.brief}</p>
                  {post.caption && (
                    <div className="rounded-2xl bg-white/5 p-3">
                      <p className="text-xs text-ink-muted">Caption</p>
                      <p className="mt-0.5 text-sm break-words whitespace-pre-wrap">{post.caption}</p>
                    </div>
                  )}
                </li>
              );
            })}
          </ol>
          {children.length > 0 && (
            <p className="text-center text-xs text-ink-muted">{children.length} of these are in your projects, drawn by Iris.</p>
          )}
        </>
      ) : (
        !busy && !p.error && <p className="py-16 text-center text-sm text-ink-muted">No plan yet.</p>
      )}

      <dl className="rounded-[28px] bg-panel p-4 text-sm">
        <dt className="text-xs text-ink-muted">Brief</dt>
        <dd className="break-words whitespace-pre-wrap">{p.brief}</dd>
      </dl>
      <QuietButton onClick={() => { if (window.confirm(`Delete “${p.name}”? The posts already made stay in projects.`)) { onBack(); void workspace.deleteProject(p.id); } }}
        className="self-center text-error!">Delete campaign</QuietButton>
    </div>
  );
}

export function ProjectView(props: { project: Project; workspace: Workspace; onBack: () => void }) {
  if (props.project.output === "campaign") return <CampaignView {...props} />;
  if (props.project.output === "video") return <VideoView {...props} />;
  return <CreativeView {...props} />;
}

function VideoView({ project: p, workspace, onBack }: { project: Project; workspace: Workspace; onBack: () => void }) {
  const { video: canVideo, ask, status: connected } = useKeys();
  const version = p.versions.find((v) => v.id === p.selected);
  const stored = usePicture(version ? imageKey(workspace.userId, p.id, version.id) : null);
  const busy = p.status === "generating";
  const unmade = p.status === "failed" || p.status === "partial";
  // Without Gemini an old "add your Gemini key" failure is no longer a dead end, so it isn't shown.
  const error = !canVideo && p.error?.includes("Gemini key") ? null : p.error;
  // Remotion videos are made here in the browser and can be edited; the others are Rhea's.
  const reel = reelOf(p);
  const type = stored?.blob?.type.includes("webm") ? "webm" : "mp4";
  const file = stored?.blob ? new File([stored.blob], `${p.name.replace(/[^\p{L}\p{M}\p{N}]+/gu, "-").replace(/^-|-$/g, "") || "video"}.${type}`, { type: `video/${type}` }) : null;
  return (
    <div className="mx-auto flex w-full max-w-[760px] flex-col gap-4 px-4 pb-6">
      <div className="relative flex h-20 items-center justify-center">
        <BackButton onClick={onBack} />
        <h1 className="truncate px-16 text-[17px] font-medium">{p.name}</h1>
      </div>

      {stored?.url ? (
        <video src={stored.url} controls playsInline className="mx-auto max-h-[65dvh] max-w-full rounded-[22px]" />
      ) : (
        <div className="grid min-h-64 place-items-center rounded-[28px] bg-panel text-sm text-ink-muted">
          {busy ? <Loader size={72} /> : version ? "Loading…" : unmade && !canVideo ? (
            <div className="flex max-w-sm flex-col items-center gap-3 px-6 py-8 text-center">
              <p className="text-[17px] font-medium text-ink">Gemini isn’t available</p>
              <p>moub can make this with Remotion instead: moving text on your brand colors, rendered in your browser, {connected.sarvam.source !== null ? "with a Sarvam voiceover" : "with no sound"}.</p>
              <button type="button" onClick={() => void workspace.generate(p.id)} className="min-h-12 rounded-full bg-burnt-orange px-7 text-sm font-medium text-white">Make it with Remotion</button>
              <button type="button" onClick={ask} className="min-h-10 text-[13px] underline">Add a Gemini key instead</button>
            </div>
          ) : "Nothing made yet."}
        </div>
      )}

      {busy && (
        <div className="flex items-center gap-3">
          <Loader size={28} />
          <Note>{p.progress}. You can leave this page.</Note>
          <QuietButton onClick={() => workspace.stop(p.id)} className="ml-auto">Stop</QuietButton>
        </div>
      )}
      {error && <ErrorLine>{error}</ErrorLine>}
      {/* The empty preview above already offers Remotion when there's no video and no Gemini. */}
      {unmade && (canVideo || version) && (
        <button type="button" onClick={() => void workspace.generate(p.id)} className="min-h-11 self-start rounded-full bg-burnt-orange px-5 text-sm font-medium text-white">Try again</button>
      )}

      {file && stored?.url && (
        <div className="flex flex-wrap items-center gap-2">
          <a href={stored.url} download={file.name} className="grid min-h-11 place-items-center rounded-full bg-ink px-6 text-sm font-medium text-background">Download {type.toUpperCase()}</a>
          {reel && (
            <button type="button" onClick={() => window.history.pushState({ moub: true }, "", reelPath(reel))}
              className="min-h-11 rounded-full border border-hairline-strong px-5 text-sm font-medium">Edit video</button>
          )}
          <span className="text-xs text-ink-muted">720p</span>
        </div>
      )}

      {p.script && (
        <div className="flex flex-col gap-3 rounded-[28px] bg-panel p-5">
          <h2 className="text-[15px] font-medium">Rhea’s script</h2>
          {p.script.voiceover && <p className="text-sm break-words whitespace-pre-wrap"><span className="text-ink-muted">Voiceover: </span>{p.script.voiceover}</p>}
          <ol className="flex flex-col gap-2">
            {p.script.frames.map((frame, i) => (
              <li key={i} className="rounded-2xl bg-white/5 p-3 text-sm">
                <p className="text-xs text-ink-muted">{frame.at}s</p>
                <p className="mt-0.5 break-words">{frame.visual}</p>
                {frame.line && <p className="mt-0.5 text-ink-muted">“{frame.line}”</p>}
              </li>
            ))}
          </ol>
        </div>
      )}

      <dl className="rounded-[28px] bg-panel p-4 text-sm">
        <dt className="text-xs text-ink-muted">Brief</dt>
        <dd className="break-words whitespace-pre-wrap">{p.brief}</dd>
      </dl>
      <QuietButton onClick={() => { if (window.confirm(`Delete “${p.name}” and its video?`)) { onBack(); void workspace.deleteProject(p.id); } }}
        className="self-center text-error!">Delete project</QuietButton>
    </div>
  );
}

function CreativeView({ project: p, workspace, onBack }: { project: Project; workspace: Workspace; onBack: () => void }) {
  const { ai } = useKeys();
  const [change, setChange] = useState("");
  const [size, setSize] = useState("");
  const version = p.versions.find((v) => v.id === p.selected);
  const picture = usePicture(version ? imageKey(workspace.userId, p.id, version.id) : null);
  const busy = p.status === "generating";
  const preset = presetFor(p.output, p.presetId);
  const file = picture?.blob && version ? new File([picture.blob], fileName(p, version.label), { type: "image/png" }) : null;
  const canShare = file && typeof navigator.canShare === "function" && navigator.canShare({ files: [file] });

  return (
    <div className="mx-auto flex w-full max-w-[760px] flex-col gap-4 px-4 pb-6">
      <div className="relative flex h-20 items-center justify-center">
        <BackButton onClick={onBack} />
        <h1 className="truncate px-16 text-[17px] font-medium">{p.name}</h1>
      </div>

      {picture?.url ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={picture.url} alt={`${p.name}, version ${version!.label}`} onLoad={(e) => setSize(`${e.currentTarget.naturalWidth} × ${e.currentTarget.naturalHeight} px`)}
          className="mx-auto max-h-[65dvh] max-w-full rounded-[22px]" />
      ) : (
        <div className="grid min-h-64 place-items-center rounded-[28px] bg-panel text-sm text-ink-muted">
          {busy ? <Loader size={72} /> : version ? "Loading…" : "Nothing made yet."}
        </div>
      )}

      {p.versions.length > 1 && (
        <div role="group" aria-label="Versions" className="flex gap-2 overflow-x-auto pb-1">
          {p.versions.map((v) => (
            <button key={v.id} type="button" aria-pressed={v.id === p.selected} onClick={() => workspace.select(p.id, v.id)}
              className={`w-20 shrink-0 overflow-hidden rounded-xl border-2 ${v.id === p.selected ? "border-burnt-orange" : "border-transparent"}`}>
              <Picture storageKey={imageKey(workspace.userId, p.id, v.id)} alt="" className="aspect-square w-full object-cover" />
              <span className="block truncate py-0.5 text-xs">{v.label}</span>
            </button>
          ))}
        </div>
      )}

      {busy && (
        <div className="flex items-center gap-3">
          {picture?.url && <Loader size={28} />}
          <Note>{p.progress} It takes about a minute. You can leave this page.</Note>
          <QuietButton onClick={() => workspace.stop(p.id)} className="ml-auto">Stop</QuietButton>
        </div>
      )}
      {p.error && <ErrorLine>{p.error}</ErrorLine>}
      {(p.status === "failed" || p.status === "partial") && (
        <button type="button" onClick={() => void workspace.generate(p.id)} className="min-h-11 self-start rounded-full bg-burnt-orange px-5 text-sm font-medium text-white">Try again</button>
      )}

      {file && picture?.url && (
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" disabled={busy} onClick={() => window.history.pushState({ moub: true }, "", editPath(p.id))}
            className="min-h-11 rounded-full bg-burnt-orange px-6 text-sm font-medium text-white disabled:opacity-45">Edit photo</button>
          <a href={picture.url} download={file.name} className="grid min-h-11 place-items-center rounded-full bg-ink px-6 text-sm font-medium text-background">Download PNG</a>
          {canShare && (
            <button type="button" onClick={() => void navigator.share({ files: [file] }).catch(() => {})}
              className="min-h-11 rounded-full border border-hairline-strong px-5 text-sm font-medium">Share</button>
          )}
          <span className="text-xs text-ink-muted">{size}</span>
        </div>
      )}

      {version && (
        <form className="flex flex-col gap-2 rounded-[28px] bg-panel p-4"
          onSubmit={(e) => {
            e.preventDefault();
            if (!change.trim() || busy || !ai) return;
            void workspace.revise(p.id, change.trim());
            setChange("");
          }}>
          <label htmlFor="revise" className="text-sm font-medium">Ask Iris</label>
          <div className="flex gap-2">
            <input id="revise" value={change} maxLength={500} placeholder="e.g. Make the headline bigger" onChange={(e) => setChange(e.target.value)}
              className="field min-h-12 min-w-0 flex-1 rounded-full px-5" />
            <button type="submit" disabled={!change.trim() || busy || !ai} className="min-h-12 rounded-full bg-burnt-orange px-5 text-sm font-medium text-white disabled:opacity-35">Revise</button>
          </div>
          <p className="text-xs text-ink-muted">Each revision is a new version, drawn from the one selected. It uses one image.</p>
          {!ai && <KeyPrompt>Add your OpenRouter key to revise.</KeyPrompt>}
        </form>
      )}

      <dl className="rounded-[28px] bg-panel p-4 text-sm">
        <dt className="text-xs text-ink-muted">Brief</dt>
        <dd className="break-words whitespace-pre-wrap">{p.brief}</dd>
        <dt className="mt-3 text-xs text-ink-muted">Format</dt>
        <dd>{outputs[p.output]}, {preset.label}</dd>
      </dl>
      <QuietButton onClick={() => { if (window.confirm(`Delete “${p.name}” and its pictures?`)) { onBack(); void workspace.deleteProject(p.id); } }}
        className="self-center text-error!">Delete project</QuietButton>
    </div>
  );
}
