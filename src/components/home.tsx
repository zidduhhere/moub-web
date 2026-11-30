"use client";

import { useEffect, useRef, useState } from "react";
import { textOn, type Brand } from "@/lib/brand";
import { pairingById } from "@/lib/fonts";
import type { ChatMessage, Plan } from "@/lib/chat";
import { clampQuantity, outputs, parseStyles, presetFor, presets, styles, type Output } from "@/lib/creative";
import { family } from "./brand-fonts";
import { Icon } from "./icons";
import { KeyPrompt, useKeys } from "./keys";
import { Loader } from "./loader";
import { readFile, resize } from "./pictures";
import { ProjectCard, StatusPill } from "./projects";
import { useRecorder } from "./recorder";
import { TeamBadge } from "./team-badge";
import { team } from "@/lib/team";
import { ErrorLine, Note, QuietButton, TextArea, TextField } from "./ui";
import { imageKey, type Project, type Workspace } from "./workspace-store";
import { Picture } from "./picture";

const tints = ["var(--color-burnt-orange)", "var(--color-lavender)", "var(--color-ochre)", "var(--color-blue)"];
const icons = ["box", "calendar", "sparkles", "wave"] as const;
const ideas = (name: string) => [
  { title: "Promote a product", detail: "A post with your product up front", brief: "Create a social post to promote our newest product." },
  { title: "Announce an event", detail: "A poster with date and venue", brief: "Create a poster announcing our upcoming event." },
  { title: "Highlight a service", detail: "Show what you do and who it’s for", brief: "Create a social post that highlights what we do." },
  { title: "Introduce your brand", detail: "A first post for new customers", brief: `Create a social post introducing ${name} to new customers.` },
  { title: "Plan a campaign", detail: "Milo plans a series of posts", brief: "Plan a campaign of posts for the next two weeks." },
  { title: "Make a short video", detail: "Rhea scripts and produces it", brief: "Make a short video introducing our brand." },
];

const pill = "min-h-11 shrink-0 rounded-full border border-hairline bg-white/5 px-3 text-sm text-ink";
/** The app's composer button: an elevated circle with a hairline ring. */
const circle = "grid size-11 shrink-0 place-items-center rounded-full border border-hairline bg-elevated hover:bg-elevated-hover aria-expanded:border-hairline-strong md:size-9";
const row = "flex min-h-11 w-full items-center gap-2.5 rounded-xl px-3 text-left text-sm hover:bg-white/5 aria-checked:bg-white/10 md:min-h-9";

export function Home({ name, brand, workspace, onOpen, onSeeAll }: {
  name: string; brand: Brand; workspace: Workspace; onOpen: (id: string) => void; onSeeAll: () => void;
}) {
  const { data, thinking, photos, setPhotos } = workspace;
  const { ai, askToSpeak } = useKeys();
  const [text, setText] = useState("");
  const [output, setOutput] = useState<Output | "">("");
  const [size, setSize] = useState("");
  const [quantity, setQuantity] = useState(0);
  const [menu, setMenu] = useState<"output" | "style" | "options" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const box = useRef<HTMLTextAreaElement>(null);
  const end = useRef<HTMLDivElement>(null);
  // Spoken words land in the box to be checked; they're never sent on their own.
  const mic = useRecorder((heard) => setText((t) => (t ? `${t} ${heard}` : heard)));

  const messages = data!.chat.messages;
  const chatting = messages.length > 0;
  useEffect(() => {
    if (chatting) end.current?.scrollIntoView({ block: "end" });
  }, [chatting, messages.length, thinking]);

  const livePlan = messages.findLast((m) => m.role === "plan")?.id;
  const resume = data!.projects[0];

  function send(message = text) {
    if (!message.trim() || thinking || !ai) return;
    const choices = [
      output && `make a ${outputs[output].toLowerCase()}`,
      output && size && `size ${size}`,
      quantity && `${quantity} variation(s)`,
    ].filter(Boolean).join(", ");
    workspace.send(message, { choices });
    setText("");
  }

  async function attach(files: FileList | null) {
    setError(null);
    for (const file of Array.from(files ?? []).slice(0, 3 - photos.length)) {
      try {
        if (file.size > 20_000_000) throw new Error();
        const data = await resize(await readFile(file), 1280, "image/jpeg");
        setPhotos((all) => (all.length < 3 ? [...all, { name: file.name, data }] : all));
      } catch {
        setError(`We couldn’t open ${file.name}. Try a PNG or JPEG under 20 MB.`);
      }
    }
  }

  const used = parseStyles(text).styles;
  /** The /word being typed at the end, if any. */
  const slash = text.match(/(?:^|\s)\/(\w*)$/)?.[1].toLowerCase();
  const matches = slash === undefined ? [] : styles.filter((s) => s.tag.startsWith(slash) && s.tag !== slash);

  function addStyle(tag: string) {
    setText((t) => `${t.replace(/(^|\s)\/\w*$/, "$1").trimEnd()} /${tag} `.trimStart());
    setMenu(null);
    box.current?.focus();
  }

  function use(brief: string) {
    setText(brief);
    box.current?.focus();
  }

  const toggle = (name: NonNullable<typeof menu>) => ({
    type: "button" as const, "aria-expanded": menu === name, onClick: () => setMenu(menu === name ? null : name),
  });

  return (
    <div className="mx-auto flex w-full max-w-[900px] flex-1 flex-col px-4 md:px-10">
      {chatting ? (
        <>
          <div className="flex justify-end py-2">
            <QuietButton onClick={() => workspace.clearChat()} disabled={thinking}>New chat</QuietButton>
          </div>
          <div className="flex flex-1 flex-col gap-3 pb-4" aria-live="polite">
            {messages.map((m) => (
              <Message key={m.id} message={m} live={m.id === livePlan} workspace={workspace} onOpen={onOpen} onChip={send} />
            ))}
            {thinking && <div className="flex items-center gap-3"><Loader size={28} /><Note>Wispr is thinking…</Note></div>}
            <div ref={end} />
          </div>
        </>
      ) : (
        <div className="enter flex flex-1 flex-col gap-8 pt-6 pb-6 md:pt-12">
          <header className="flex flex-col items-center gap-4 text-center">
            <h1 className="text-[26px] leading-tight font-medium text-balance">
              {data!.projects.length ? `What’s next, ${name}?` : "What would you like to create?"}
            </h1>
            {resume && (
              <button type="button" onClick={() => onOpen(resume.id)}
                className="flex max-w-full items-center gap-3 rounded-full border border-hairline bg-white/5 px-4 py-2.5 text-[13px] font-medium">
                <Icon name="resume" size={14} />
                <span className="truncate">Continue “{resume.name}”</span>
                <StatusPill status={resume.status} />
              </button>
            )}
          </header>
          <section className="flex flex-col gap-2.5">
            <h2 className="text-[15px] font-medium">Or start from an idea</h2>
            <div className="grid grid-cols-[repeat(auto-fill,minmax(230px,1fr))] gap-2.5">
              {ideas(brand.name).map((idea, i) => (
                <button key={idea.title} type="button" onClick={() => use(idea.brief)} className="idea flex items-center gap-3 rounded-[18px] border px-3 py-2.5 text-left"
                  style={{ "--tint": tints[i] } as React.CSSProperties}>
                  <span className="grid size-[30px] shrink-0 place-items-center rounded-full"
                    style={{ color: tints[i], background: `color-mix(in srgb, ${tints[i]} 18%, transparent)` }}>
                    <Icon name={icons[i]} size={15} />
                  </span>
                  <span className="min-w-0">
                    <span className="block text-[13px] font-medium">{idea.title}</span>
                    <span className="block truncate text-xs text-ink-muted">{idea.detail}</span>
                  </span>
                </button>
              ))}
            </div>
          </section>
          {data!.projects.length ? (
            <section className="flex flex-col gap-3.5">
              <div className="flex items-center justify-between">
                <h2 className="text-[15px] font-medium">Recent work</h2>
                <QuietButton onClick={onSeeAll}>See all</QuietButton>
              </div>
              <div className="grid grid-cols-2 gap-3.5 lg:grid-cols-3">
                {data!.projects.slice(0, 3).map((p) => <ProjectCard key={p.id} project={p} userId={workspace.userId} onOpen={onOpen} />)}
              </div>
            </section>
          ) : (
            <FirstCreation brand={brand} onStart={() => use(`Create a social post introducing ${brand.name} to new customers.`)} />
          )}
        </div>
      )}

      <div className="sticky bottom-[calc(4.5rem+env(safe-area-inset-bottom))] z-10 flex flex-col gap-2 bg-background pt-2 pb-2 md:bottom-0 md:pb-4">
        {!ai && <div className="flex justify-center"><KeyPrompt>Add your OpenRouter key to chat with Wispr and make posters.</KeyPrompt></div>}
        {(error || mic.error) && <ErrorLine>{error ?? mic.error}</ErrorLine>}
        {(menu || matches.length > 0) && (
          <div className="max-h-60 overflow-y-auto rounded-[18px] border border-hairline bg-panel p-1.5">
            {matches.length > 0 || menu === "style" ? (
              (matches.length ? matches : styles).map((s) => (
                <button key={s.tag} type="button" onClick={() => addStyle(s.tag)} className={row}>
                  <span className="font-medium">/{s.tag}</span><span className="truncate text-xs text-ink-muted">{s.description}</span>
                </button>
              ))
            ) : menu === "output" ? (
              <div role="radiogroup" aria-label="What to make">
                {(["", "poster", "social", "campaign", "video"] as const).map((value) => (
                  <button key={value} type="button" role="radio" aria-checked={output === value} className={row}
                    onClick={() => { setOutput(value); setSize(""); setMenu(null); }}>
                    {value ? outputs[value] : "Let Wispr decide"}
                  </button>
                ))}
              </div>
            ) : (
              <div className="flex flex-wrap items-center gap-2 p-2">
                {output && output !== "campaign" ? (
                  <select aria-label="Size" className={pill} value={size} onChange={(e) => setSize(e.target.value)}>
                    <option value="">Any size</option>
                    {presets[output].map((p) => <option key={p.id} value={p.id}>{p.label}{p.width ? ` · ${p.width}×${p.height}` : ""}</option>)}
                  </select>
                ) : <Note>{output === "campaign" ? "Milo plans the posts; sizes come when you make them." : "Choose what to make to pick a size."}</Note>}
                <select aria-label="Variations" className={pill} value={quantity} onChange={(e) => setQuantity(Number(e.target.value))}>
                  <option value={0}>Default variations</option>
                  {[1, 2, 3, 4].map((n) => <option key={n} value={n}>{n} variation{n === 1 ? "" : "s"}</option>)}
                </select>
              </div>
            )}
          </div>
        )}
        <form className="flex flex-col gap-2.5 rounded-[28px] border border-hairline-strong bg-panel p-3.5"
          onSubmit={(e) => { e.preventDefault(); setMenu(null); send(); }}>
          {photos.length > 0 && (
            <ul className="flex gap-2">
              {photos.map((photo, i) => (
                <li key={i} className="relative">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={photo.data} alt={photo.name} className="size-14 rounded-xl object-cover" />
                  <button type="button" aria-label={`Remove ${photo.name}`} onClick={() => setPhotos((all) => all.filter((_, x) => x !== i))}
                    className="absolute -top-1.5 -right-1.5 grid size-6 place-items-center rounded-full bg-background text-xs">✕</button>
                </li>
              ))}
            </ul>
          )}
          <textarea ref={box} rows={1} value={text} maxLength={2000} aria-label="Describe what you want to create"
            placeholder={mic.stage === "listening" ? "Listening. Tap the microphone to finish." : mic.stage === "working" ? "Listening back…" : "Describe what you want to create"}
            onChange={(e) => { setText(e.target.value); setMenu(null); }}
            onKeyDown={(e) => {
              if (e.key === "Escape") setMenu(null);
              if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing && window.matchMedia("(pointer: fine)").matches) {
                e.preventDefault();
                send();
              }
            }}
            className="field-sizing-content max-h-40 w-full resize-none bg-transparent px-1.5 pt-1 text-base font-medium outline-none placeholder:text-ink-muted/60 md:text-[15px]" />
          {used.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {used.map((s) => (
                <button key={s.tag} type="button" aria-label={`Remove ${s.label} style`}
                  onClick={() => setText((t) => t.replace(new RegExp(`/${s.tag}(?!\\w)`, "gi"), "").replace(/ {2,}/g, " ").trim())}
                  className="min-h-8 rounded-full bg-white/10 px-2.5 text-xs font-medium text-ink-muted">/{s.tag} ✕</button>
              ))}
            </div>
          )}
          <div className="flex items-center gap-2">
            <div className="flex min-w-0 flex-1 items-center gap-2 overflow-x-auto">
              <label className={`${circle} cursor-pointer has-focus-visible:outline-2`} title="Attach photos">
                <Icon name="paperclip" size={16} /><span className="sr-only">Attach photos</span>
                <input type="file" accept="image/png,image/jpeg,image/webp" multiple disabled={photos.length >= 3} className="sr-only"
                  onChange={(e) => { void attach(e.target.files); e.target.value = ""; }} />
              </label>
              <button type="button" disabled={mic.stage === "working"} onClick={() => askToSpeak(mic.toggle)}
                aria-label={mic.stage === "listening" ? "Stop recording" : "Speak your idea"} title="Speak your idea (Malayalam or English)"
                className={`${circle} disabled:opacity-40 ${mic.stage === "listening" ? "border-burnt-orange! text-burnt-orange" : ""}`}>
                <Icon name={mic.stage === "listening" ? "stop" : "mic"} size={16} />
              </button>
              <button {...toggle("output")} aria-label={`Output: ${output ? outputs[output] : "Wispr decides"}`} title="What to make" className={circle}>
                <Icon name={output === "poster" ? "poster" : output === "social" ? "grid" : "sparkles"} size={16} />
              </button>
              <button {...toggle("style")} aria-label="Style" title="Style: type /minimal, /3d and more in your brief" className={circle}><Icon name="tag" size={16} /></button>
              <button {...toggle("options")} aria-label="Size and options" title="Size and options" className={circle}><Icon name="sliders" size={16} /></button>
              <span className="flex shrink-0 gap-1 px-1.5" title={`Using ${brand.name}’s colors`}>
                {brand.palette.slice(0, 5).map((c, i) => <span key={i} className="size-3.5 rounded-full border border-hairline-strong" style={{ background: c }} />)}
              </span>
            </div>
            <button type="submit" aria-label="Send" disabled={!text.trim() || thinking || !ai}
              className="grid size-11 shrink-0 place-items-center rounded-full bg-burnt-orange text-white disabled:opacity-35">
              {thinking ? <Loader size={18} quiet /> : <Icon name="up" size={17} />}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

/** A layout example in the brand's colors, shown before anything is made. */
function FirstCreation({ brand, onStart }: { brand: Brand; onStart: () => void }) {
  const background = brand.palette[0] ?? "#CC6039";
  const accent = brand.palette[1] ?? "#8D76BE";
  const ink = textOn(background);
  const heading = family(pairingById(brand.fontPairing)?.heading);
  return (
    <section className="flex flex-col items-center gap-5 rounded-[32px] bg-elevated p-5 md:flex-row md:gap-6 md:p-6">
      <div aria-hidden className="relative flex h-[230px] w-[184px] shrink-0 flex-col justify-end overflow-hidden rounded-[20px] p-4" style={{ background, color: ink }}>
        <span className="absolute -top-2 -right-6 size-24 rounded-full" style={{ background: accent }} />
        <span className="absolute top-3 left-3 flex items-center gap-1.5 text-[10px] font-medium">
          <span className="grid size-4 place-items-center rounded-full" style={{ background: ink, color: background }}>{brand.name.slice(0, 1).toUpperCase()}</span>
          <span className="max-w-[80px] truncate">{brand.name}</span>
        </span>
        <span className="absolute top-3 right-3 rounded-full bg-black/55 px-2 py-0.5 text-[8px] font-medium text-white">SAMPLE</span>
        <span className="relative text-xl leading-tight font-bold break-words" style={{ fontFamily: heading }}>Meet {brand.name}</span>
        <span className="relative mt-1.5 line-clamp-3 text-[10px] opacity-90">{brand.offering}</span>
      </div>
      <div className="flex min-w-0 flex-col items-center gap-3 text-center md:items-start md:text-left">
        <h2 className="text-[22px] font-medium">Your first creation</h2>
        <p className="text-[13px] text-ink-muted">An example of what a post could look like in your colors. It’s a layout example, not generated work.</p>
        <button type="button" onClick={onStart} className="min-h-12 max-w-full rounded-full border border-hairline-strong px-6 py-2 text-sm font-medium break-words hover:bg-elevated-hover">
          Create a post introducing {brand.name}
        </button>
      </div>
    </section>
  );
}

function Message({ message: m, live, workspace, onOpen, onChip }: {
  message: ChatMessage; live: boolean; workspace: Workspace; onOpen: (id: string) => void; onChip: (text: string) => void;
}) {
  switch (m.role) {
    case "user":
      return <p className="ml-auto max-w-[85%] rounded-[22px] rounded-br-md bg-elevated px-4 py-2.5 text-[15px] break-words whitespace-pre-wrap">{m.text}</p>;
    case "assistant":
      return (
        <div className="flex gap-3">
          <TeamBadge member={team[0]} size={28} />
          <div className="flex min-w-0 flex-col items-start gap-2">
            <p className="text-[15px] leading-relaxed break-words whitespace-pre-wrap">{m.text}</p>
            {m.suggestions && m.suggestions.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {m.suggestions.map((s) => (
                  <button key={s} type="button" disabled={workspace.thinking} onClick={() => onChip(s)}
                    className="min-h-11 rounded-full border border-hairline-strong px-4 text-sm hover:bg-elevated">{s}</button>
                ))}
              </div>
            )}
          </div>
        </div>
      );
    case "notice":
      return <p className="text-center text-sm text-error">{m.text}</p>;
    case "plan":
      return <PlanCard id={m.id} plan={m.plan} live={live} workspace={workspace} />;
    case "creation":
      return <CreationCard plan={m.plan} project={workspace.data!.projects.find((p) => p.id === m.projectId)} workspace={workspace} onOpen={onOpen} />;
  }
}

/** "Here's what I'll create." Nothing is spent until Generate. */
function PlanCard({ id, plan, live, workspace }: { id: string; plan: Plan; live: boolean; workspace: Workspace }) {
  const { ai, ask } = useKeys();
  const [draft, setDraft] = useState<Plan | null>(null);
  const [change, setChange] = useState("");
  const preset = presetFor(plan.output, plan.presetId);
  const row = (label: string, value: string) => (
    <div><dt className="text-xs text-ink-muted">{label}</dt><dd className="text-sm break-words whitespace-pre-wrap">{value}</dd></div>
  );

  return (
    <section className="flex flex-col gap-3 rounded-[28px] border border-hairline bg-panel p-5">
      <h3 className="text-[15px] font-medium">
        {live ? "Here’s what I’ll create" : "Earlier plan"}
        {plan.revision > 0 && <span className="ml-2 text-xs text-ink-muted">Draft {plan.revision + 1}</span>}
      </h3>
      {draft ? (
        <div className="flex flex-col gap-3">
          <TextField label="Title" value={draft.name} error={null} maxLength={80} onChange={(e) => setDraft({ ...draft, name: e.target.value })} />
          <TextArea label="Brief" rows={5} maxLength={2000} value={draft.brief} error={null} onChange={(e) => setDraft({ ...draft, brief: e.target.value })} />
          <div className="flex flex-wrap gap-2">
            {draft.output !== "campaign" && (
              <select aria-label="Size" className={pill} value={draft.presetId} onChange={(e) => setDraft({ ...draft, presetId: e.target.value })}>
                {presets[draft.output].map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}
              </select>
            )}
            <select aria-label="Variations" className={pill} value={draft.quantity} onChange={(e) => setDraft({ ...draft, quantity: clampQuantity(e.target.value) })}>
              {[1, 2, 3, 4].map((n) => <option key={n} value={n}>{n}×</option>)}
            </select>
          </div>
        </div>
      ) : (
        <dl className="flex flex-col gap-3">
          {row("Title", plan.name)}
          {row("Brief", plan.brief)}
          {plan.output === "campaign"
            ? row("Format", `Campaign plan, ${plan.quantity} posts by Milo`)
            : plan.output === "video"
              ? row("Format", `Video, ${preset.label}, by Rhea`)
              : row("Format", `${outputs[plan.output]}, ${preset.label}, ${plan.quantity} variation${plan.quantity === 1 ? "" : "s"}`)}
          {plan.output === "campaign"
            ? row("Cost", "One plan now; each post costs an image only when you make it, billed to your OpenRouter account")
            : plan.output === "video"
              ? row("Cost", "One script plus video generation, billed to your provider accounts")
              : row("Cost", `${plan.quantity} high-quality image${plan.quantity === 1 ? "" : "s"}, billed to your OpenRouter account`)}
        </dl>
      )}
      {live && (draft ? (
        <div className="flex gap-2">
          <button type="button" disabled={!draft.name.trim() || !draft.brief.trim()}
            onClick={() => { workspace.editPlan(id, draft); setDraft(null); }}
            className="min-h-11 rounded-full bg-ink px-5 text-sm font-medium text-background disabled:opacity-45">Done</button>
          <QuietButton onClick={() => setDraft(null)}>Cancel</QuietButton>
        </div>
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" disabled={workspace.thinking} onClick={() => (ai ? void workspace.approve(id) : ask())}
              className="min-h-11 rounded-full bg-burnt-orange px-6 text-sm font-medium text-white disabled:opacity-45">Generate</button>
            <QuietButton onClick={() => setDraft(plan)}>Edit</QuietButton>
          </div>
          <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); workspace.send(change, { revising: id }); setChange(""); }}>
            <input aria-label="Change something" placeholder="Change something…" value={change} maxLength={500} onChange={(e) => setChange(e.target.value)}
              className="field min-h-11 min-w-0 flex-1 rounded-full px-4" />
            {change.trim() && <button type="submit" disabled={workspace.thinking} className="min-h-11 rounded-full px-4 text-sm font-medium">Send</button>}
          </form>
        </>
      ))}
    </section>
  );
}

function CreationCard({ plan, project, workspace, onOpen }: { plan: Plan; project?: Project; workspace: Workspace; onOpen: (id: string) => void }) {
  if (!project) return <p className="text-center text-sm text-ink-muted">“{plan.name}” was deleted.</p>;
  return (
    <section className="flex flex-col gap-3 rounded-[28px] border border-hairline bg-panel p-5">
      <h3 className="text-[15px] font-medium break-words">{project.name}</h3>
      {project.versions.length > 0 && (
        <div className="grid grid-cols-2 gap-2">
          {project.versions.map((v) => (
            <button key={v.id} type="button" onClick={() => { workspace.select(project.id, v.id); onOpen(project.id); }} aria-label={`Open version ${v.label}`}>
              <Picture storageKey={imageKey(workspace.userId, project.id, v.id)} alt={`${project.name}, version ${v.label}`} className="w-full rounded-2xl" />
            </button>
          ))}
        </div>
      )}
      {project.status === "generating" && (
        <div className="flex items-center gap-3">
          <Loader size={28} />
          <Note>{project.progress || "Getting ready…"} It takes about a minute each.</Note>
          <QuietButton onClick={() => workspace.stop(project.id)} className="ml-auto">Stop</QuietButton>
        </div>
      )}
      {project.error && <ErrorLine>{project.error}</ErrorLine>}
      <div className="flex gap-2">
        {(project.status === "failed" || project.status === "partial") && (
          <button type="button" onClick={() => void workspace.generate(project.id)} className="min-h-11 rounded-full bg-burnt-orange px-5 text-sm font-medium text-white">Try again</button>
        )}
        <button type="button" onClick={() => onOpen(project.id)} className="min-h-11 rounded-full border border-hairline-strong px-5 text-sm font-medium">Open project</button>
      </div>
    </section>
  );
}
