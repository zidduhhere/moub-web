"use client";

import { Player } from "@remotion/player";
import { useEffect, useRef, useState } from "react";
import type { Brand } from "@/lib/brand";
import { pairingById } from "@/lib/fonts";
import { defaultVoice, fitSeconds, freshAudio, languages, maxNarration, narration, speakers, type Language, type Speaker } from "@/lib/voice";
import { fps, maxScenes, newReel, newScene, ratios, reelFrames, templates, type Ratio, type Reel, type Scene, type Template } from "@/lib/reel";
import { useEditorFonts } from "./editor-fonts";
import { useKeys } from "./keys";
import { narrate } from "./narrate";
import { reason } from "./api";
import { Loader } from "./loader";
import { Swatches } from "./photo-editor";
import { usePicture } from "./picture";
import { readFile, resize } from "./pictures";
import { exportReel } from "./reel-export";
import { useReels } from "./reel-store";
import { ReelVideo } from "./reel-video";
import { BackButton } from "./scaffold";
import { load } from "./store";
import { ErrorLine } from "./ui";
import { imageKey, type Workspace } from "./workspace-store";

const button = "min-h-11 rounded-full border border-hairline-strong px-5 text-sm font-medium hover:bg-elevated disabled:opacity-40";
const toggle = (on: boolean) => `min-h-11 rounded-full px-4 text-sm font-medium ${on ? "bg-ink text-background" : "border border-hairline text-ink-muted hover:bg-ink/7"}`;
const card = "flex flex-col gap-3 rounded-[28px] border border-hairline bg-panel p-4";
const length = (reel: Reel) => `${Math.round((reelFrames(reel) / fps) * 10) / 10} seconds`;

type Props = { workspace: Workspace; brand: Brand; open: string | null; onOpen: (id: string) => void; onBack: () => void };

/** Videos made from scenes: a list, and an editor with a live preview and export. */
export function VideoStudio({ workspace, brand, open, onOpen, onBack }: Props) {
  const store = useReels(workspace.userId);
  if (!store.reels) return <div className="grid flex-1 place-items-center py-20"><Loader size={72} /></div>;
  const reel = store.reels.find((r) => r.id === open);
  if (reel) return <ReelEditor key={reel.id} reel={reel} workspace={workspace} brand={brand} store={store} onBack={onBack} />;

  function create(template: Template) {
    const made = newReel(brand, template);
    store.add(made);
    onOpen(made.id);
  }

  return (
    <div className="mx-auto flex w-full max-w-[760px] flex-col gap-4 px-4 py-6">
      <header className="flex flex-col gap-1">
        <h1 className="text-[26px] leading-tight font-medium">Video studio</h1>
        <p className="text-sm text-ink-muted">Make short videos from your words and pictures. They’re made in this browser, with no AI cost.</p>
      </header>
      <div className="grid gap-3 sm:grid-cols-2">
        {(Object.keys(templates) as Template[]).map((t) => (
          <button key={t} type="button" onClick={() => create(t)} className={`${card} text-left hover:bg-elevated`}>
            <span className="text-[17px] font-medium">New {templates[t].toLowerCase()} video</span>
            <span className="text-[13px] text-ink-muted">{t === "bold" ? "Big words on your brand color." : "Full-screen pictures with words over them."}</span>
          </button>
        ))}
      </div>
      {store.reels.length > 0 && (
        <ul className="flex flex-col gap-2">
          {store.reels.map((r) => (
            <li key={r.id} className="flex items-center gap-3 rounded-[22px] border border-hairline bg-panel p-3">
              <span aria-hidden className="size-10 shrink-0 rounded-xl" style={{ background: r.background }} />
              <button type="button" onClick={() => onOpen(r.id)} className="min-h-11 min-w-0 flex-1 text-left">
                <span className="block truncate text-sm font-medium">{r.name}</span>
                <span className="block text-xs text-ink-muted">{ratios[r.ratio].label}, {length(r)}</span>
              </button>
              <button type="button" aria-label={`Delete ${r.name}`} onClick={() => { if (window.confirm(`Delete “${r.name}”? Videos already exported stay in Projects.`)) store.remove(r.id); }}
                className="min-h-11 px-3 text-xs text-ink-muted underline hover:text-ink">Delete</button>
            </li>
          ))}
        </ul>
      )}
      {store.failed && <ErrorLine>We couldn’t save your videos on this device.</ErrorLine>}
    </div>
  );
}

function Thumbnail({ storageKey, onPick }: { storageKey: string; onPick: (blob: Blob) => void }) {
  const picture = usePicture(storageKey);
  if (!picture?.url) return null;
  return (
    <button type="button" onClick={() => onPick(picture.blob!)} className="size-16 shrink-0 overflow-hidden rounded-xl border border-hairline-strong">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={picture.url} alt="Use this picture" className="size-full object-cover" />
    </button>
  );
}

function ReelEditor({ reel, workspace, brand, store, onBack }: {
  reel: Reel; workspace: Workspace; brand: Brand; store: ReturnType<typeof useReels>; onBack: () => void;
}) {
  const { fonts } = useEditorFonts(brand.fontPairing);
  const [picking, setPicking] = useState<string | null>(null);
  const [progress, setProgress] = useState<number | null>(null);
  const [made, setMade] = useState<{ url: string; name: string; project: string } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const stop = useRef<AbortController>(null);
  const keys = useKeys();
  const canSpeak = keys.status.sarvam.source !== null;
  const [recording, setRecording] = useState(false);
  const voice = reel.voice ?? defaultVoice;
  /** Scenes whose words have no matching narration yet. */
  const unspoken = reel.scenes.filter((s) => narration(s) && !freshAudio(s, reel.voice)).length;
  const voiced = reel.scenes.some((s) => freshAudio(s, reel.voice));
  const { width, height } = ratios[reel.ratio];
  const props = { reel, fonts, logo: brand.logo };
  const busy = progress !== null || recording;
  /** The pictures already in this person's projects. */
  const pictures = workspace.data!.projects
    .filter((p) => p.output === "poster" || p.output === "social")
    .flatMap((p) => p.versions.map((v) => imageKey(workspace.userId, p.id, v.id))).slice(0, 24);

  useEffect(() => () => stop.current?.abort(), []);
  useEffect(() => () => { if (made) URL.revokeObjectURL(made.url); }, [made]);

  const set = (patch: Partial<Reel>) => { setMade(null); store.update({ ...reel, ...patch }); };
  const setScene = (id: string, patch: Partial<Scene>) => set({ scenes: reel.scenes.map((s) => (s.id === id ? { ...s, ...patch } : s)) });
  function swap(from: number, to: number) {
    const scenes = [...reel.scenes];
    [scenes[from], scenes[to]] = [scenes[to], scenes[from]];
    set({ scenes });
  }

  async function addPicture(scene: string, blob: Blob) {
    setError(null);
    try {
      setScene(scene, { image: await resize(await readFile(blob), 1600, "image/jpeg") });
      setPicking(null);
    } catch {
      setError("I couldn’t open that picture. Try a PNG or JPEG.");
    }
  }

  async function record() {
    if (!canSpeak) return keys.ask();
    const controller = new AbortController();
    stop.current = controller;
    setRecording(true);
    setError(null);
    setMade(null);
    try {
      store.update(await narrate(reel, voice, controller.signal, store.update));
    } catch (e) {
      if (!controller.signal.aborted) setError(reason(e));
    }
    setRecording(false);
  }

  async function make() {
    const controller = new AbortController();
    stop.current = controller;
    setProgress(0);
    setError(null);
    setMade(null);
    try {
      const pairing = pairingById(brand.fontPairing);
      const families = pairing ? [pairing.heading, pairing.body] : [];
      const blob = await exportReel(props, families, controller.signal, setProgress);
      const project = await workspace.saveVideo(reel.id, {
        name: reel.name, brief: reel.scenes.map((s) => s.title).filter(Boolean).join(". "),
        presetId: reel.ratio === "vertical" ? "video-vertical" : "video-landscape", blob,
      });
      const file = reel.name.replace(/[^\p{L}\p{M}\p{N}]+/gu, "-").replace(/^-|-$/g, "") || "video";
      setMade({ url: URL.createObjectURL(blob), name: `${file}.${blob.type.includes("webm") ? "webm" : "mp4"}`, project });
    } catch (e) {
      if (!controller.signal.aborted) {
        console.error(e);
        setError(e instanceof Error && e.message.startsWith("This browser") ? e.message : "I couldn’t make that video. Try fewer scenes, or another browser.");
      }
    }
    setProgress(null);
  }

  return (
    <div className="mx-auto flex w-full max-w-[760px] flex-col gap-4 px-4 pb-8">
      <div className="flex h-20 items-center justify-center px-14">
        <BackButton onClick={onBack} />
        <input aria-label="Video name" value={reel.name} maxLength={80} disabled={busy} onChange={(e) => set({ name: e.target.value })}
          className="field min-h-11 w-full max-w-sm rounded-full px-5 text-center" />
      </div>

      <div className="mx-auto w-full overflow-hidden rounded-[22px] border border-hairline" style={{ maxWidth: reel.ratio === "vertical" ? 320 : "100%" }}>
        <Player component={ReelVideo} inputProps={props} durationInFrames={reelFrames(reel)} fps={fps} compositionWidth={width} compositionHeight={height}
          controls loop acknowledgeRemotionLicense style={{ width: "100%", aspectRatio: `${width} / ${height}` }} />
      </div>

      {progress !== null ? (
        <div className="flex items-center gap-3">
          <progress aria-label="Making your video" value={progress} max={1} className="h-2 min-w-0 flex-1 accent-burnt-orange" />
          <span aria-live="polite" className="text-sm text-ink-muted">{Math.round(progress * 100)}%</span>
          <button type="button" onClick={() => stop.current?.abort()} className={button}>Stop</button>
        </div>
      ) : (
        <div className="flex flex-wrap items-center justify-center gap-2">
          <button type="button" disabled={recording} onClick={() => void make()} className="min-h-12 rounded-full bg-burnt-orange px-7 text-sm font-medium text-white disabled:opacity-45">Export video</button>
          {made && <a href={made.url} download={made.name} className="grid min-h-12 place-items-center rounded-full bg-ink px-6 text-sm font-medium text-background">Download</a>}
          <p aria-live="polite" className="w-full text-center text-xs text-ink-muted">
            {made ? "Saved to Projects." : `${length(reel)}, ${!voiced ? "no sound" : unspoken ? "some scenes have no voice yet" : "with voiceover"}. Keep this tab open while it exports.`}
          </p>
        </div>
      )}
      {error && <ErrorLine>{error}</ErrorLine>}

      <fieldset disabled={busy} className="flex flex-col gap-4 disabled:opacity-50">
        <legend className="sr-only">Edit the video</legend>
        <div className={card}>
          <div role="group" aria-label="Style" className="flex flex-wrap gap-1.5">
            {(Object.keys(templates) as Template[]).map((t) => <button key={t} type="button" aria-pressed={reel.template === t} onClick={() => set({ template: t })} className={toggle(reel.template === t)}>{templates[t]}</button>)}
            {(Object.keys(ratios) as Ratio[]).map((r) => <button key={r} type="button" aria-pressed={reel.ratio === r} onClick={() => set({ ratio: r })} className={toggle(reel.ratio === r)}>{ratios[r].label}</button>)}
          </div>
          {([["Background", "background"], ["Words", "text"], ["Accent", "accent"]] as const).map(([label, key]) => (
            <div key={key} className="flex flex-col gap-1.5">
              <p className="text-sm text-ink-muted">{label}</p>
              <Swatches label={label} colors={brand.palette} value={reel[key]} onPick={(color) => set({ [key]: color.toUpperCase() })} />
            </div>
          ))}
          {brand.logo && (
            <label className="flex min-h-11 items-center gap-3 text-sm">
              <input type="checkbox" checked={reel.showLogo} onChange={(e) => set({ showLogo: e.target.checked })} className="size-5 accent-burnt-orange" />
              Show the logo
            </label>
          )}
        </div>

        <section className={card} aria-labelledby="voiceover">
          <h2 id="voiceover" className="text-[15px] font-medium">Voiceover by Sarvam</h2>
          <div role="group" aria-label="Language" className="flex flex-wrap gap-1.5">
            {(Object.keys(languages) as Language[]).map((language) => (
              <button key={language} type="button" aria-pressed={voice.language === language} onClick={() => set({ voice: { ...voice, language } })} className={toggle(voice.language === language)}>{languages[language]}</button>
            ))}
            <select aria-label="Voice" value={voice.speaker} onChange={(e) => set({ voice: { ...voice, speaker: e.target.value as Speaker } })} className="field min-h-11 rounded-full px-3 text-sm">
              {(Object.keys(speakers) as Speaker[]).map((s) => <option key={s} value={s}>{speakers[s]}</option>)}
            </select>
          </div>
          <p className="text-xs text-ink-muted">
            {voice.language === "ml-IN" ? "Words are read as written, so write what the voice says in Malayalam." : "The voice reads each scene’s words, or what you write for it below."} Uses your Sarvam account.
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" disabled={canSpeak && !unspoken} onClick={() => void record()} className="min-h-11 rounded-full bg-ink px-6 text-sm font-medium text-background disabled:opacity-40">
              {!canSpeak ? "Add a Sarvam key" : !unspoken && voiced ? "Voiceover ready" : voiced ? "Update voiceover" : "Add voiceover"}
            </button>
            {voiced && <button type="button" onClick={() => set({ voice: null, scenes: reel.scenes.map((s) => ({ ...s, audio: null })) })} className="min-h-11 px-2 text-xs text-ink-muted underline">Remove voiceover</button>}
          </div>
        </section>

        <ol className="flex flex-col gap-3">
          {reel.scenes.map((scene, i) => (
            <li key={scene.id} className={card}>
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-[15px] font-medium">Scene {i + 1}</h2>
                <div className="flex gap-1 text-xs">
                  <button type="button" disabled={i === 0} onClick={() => swap(i, i - 1)} className="min-h-10 px-2 text-ink-muted underline disabled:opacity-30">Move up</button>
                  <button type="button" disabled={i === reel.scenes.length - 1} onClick={() => swap(i, i + 1)} className="min-h-10 px-2 text-ink-muted underline disabled:opacity-30">Move down</button>
                  <button type="button" disabled={reel.scenes.length === 1} onClick={() => set({ scenes: reel.scenes.filter((s) => s.id !== scene.id) })} className="min-h-10 px-2 text-error underline disabled:opacity-30">Remove</button>
                </div>
              </div>
              <input aria-label={`Scene ${i + 1} headline`} placeholder="Headline" value={scene.title} maxLength={80} onChange={(e) => setScene(scene.id, { title: e.target.value })} className="field min-h-12 rounded-full px-5" />
              <textarea aria-label={`Scene ${i + 1} supporting line`} placeholder="Supporting line" rows={2} value={scene.caption} maxLength={140} onChange={(e) => setScene(scene.id, { caption: e.target.value })} className="field field-sizing-content resize-none rounded-[22px] px-5 py-3" />
              <div className="flex flex-wrap items-center gap-2">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                {scene.image && <img src={scene.image} alt="" className="size-16 rounded-xl object-cover" />}
                <button type="button" aria-expanded={picking === scene.id} onClick={() => setPicking(picking === scene.id ? null : scene.id)} className={button}>{scene.image ? "Change picture" : "Add picture"}</button>
                {scene.image && <button type="button" onClick={() => setScene(scene.id, { image: null })} className="min-h-11 px-2 text-xs text-ink-muted underline">Remove picture</button>}
              </div>
              {picking === scene.id && (
                <div className="flex flex-wrap gap-2">
                  <label className={`${button} grid cursor-pointer place-items-center has-focus-visible:outline-2`}>
                    Upload
                    <input type="file" accept="image/png,image/jpeg,image/webp" className="sr-only" onChange={(e) => { const file = e.target.files?.[0]; e.target.value = ""; if (file) void addPicture(scene.id, file); }} />
                  </label>
                  {pictures.map((key) => <Thumbnail key={key} storageKey={key} onPick={(blob) => void load<Blob>(key).then((stored) => addPicture(scene.id, stored ?? blob))} />)}
                </div>
              )}
              <textarea aria-label={`Scene ${i + 1} voiceover`} rows={1} value={scene.voiceover} maxLength={maxNarration}
                placeholder={narration({ ...scene, voiceover: "" }) ? `Voice says: ${narration({ ...scene, voiceover: "" })}` : "What the voice says"}
                onChange={(e) => setScene(scene.id, { voiceover: e.target.value })} className="field field-sizing-content resize-none rounded-[22px] px-5 py-3 text-sm!" />
              {reel.voice && narration(scene) && (
                <p className="px-1 text-xs text-ink-muted">{freshAudio(scene, reel.voice) ? `Voice ready, ${scene.audio!.seconds} seconds.` : "Voice needs updating."}</p>
              )}
              <label className="flex items-center gap-3 text-sm">
                <span className="w-24 shrink-0 text-ink-muted">{scene.seconds} seconds</span>
                {/* A scene can't be shorter than its narration. */}
                <input type="range" min={freshAudio(scene, reel.voice) ? fitSeconds(1, scene.audio!.seconds) : 1} max={20} step={0.5} value={scene.seconds} onChange={(e) => setScene(scene.id, { seconds: Number(e.target.value) })} className="min-h-11 min-w-0 flex-1 accent-burnt-orange" />
              </label>
            </li>
          ))}
        </ol>
        <button type="button" disabled={reel.scenes.length >= maxScenes} onClick={() => set({ scenes: [...reel.scenes, newScene()] })} className={`${button} self-center`}>Add scene</button>
      </fieldset>
      {recording && (
        <div className="sticky bottom-20 flex items-center justify-center gap-3 rounded-full bg-elevated p-2 md:bottom-3">
          <Loader size={24} quiet /><p aria-live="polite" className="text-sm">Recording the voiceover…</p>
          <button type="button" onClick={() => stop.current?.abort()} className={button}>Stop</button>
        </div>
      )}
      {store.failed && <ErrorLine>We couldn’t save your video on this device.</ErrorLine>}
    </div>
  );
}
