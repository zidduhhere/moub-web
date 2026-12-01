"use client";

import { useEffect, useRef, useState } from "react";
import type { Brand } from "@/lib/brand";
import { reelFromScript } from "@/lib/reel";
import { defaultVoice } from "@/lib/voice";
import { applyReply, emptyChat, note, userTurn, type Chat, type ModelMessage, type Plan } from "@/lib/chat";
import { capturePreference, emptyMemory, forget, memoryContext, remember, type MemoryScope } from "@/lib/memory";
import { pipelines, postName, type CampaignPlan, type VideoScript } from "@/lib/pipelines";
import { normalizeWorkspaceData, type Photo, type Project, type WorkspaceData } from "@/lib/workspace-data";
import { api, reason } from "./api";
import { brandFamilies } from "./editor-fonts";
import { useKeys } from "./keys";
import { readFile, resize } from "./pictures";
import { narrate } from "./narrate";
import { keepReel, reelsKey } from "./reel-store";
import { load, remove, removeAll, save } from "./store";

export type { Photo, Project, Version } from "@/lib/workspace-data";

export const imageKey = (userId: string, project: string, version: string) => `${userId}/image/${project}/${version}`;
const photosKey = (userId: string, project: string) => `${userId}/photos/${project}`;
const interrupted = "This was interrupted. Anything already made is kept.";

type Data = WorkspaceData;

/** Projects and the Home chat, kept in the browser. Work keeps running while you move around. */
export function useWorkspace(userId: string, brand: Brand) {
  const { status: connected } = useKeys();
  const hasGemini = connected.gemini.source !== null;
  const hasSarvam = connected.sarvam.source !== null;
  const [data, setData] = useState<Data | null>(null);
  const [thinking, setThinking] = useState(false);
  const [saveFailed, setSaveFailed] = useState(false);
  /** Photos attached to the next creation. Not saved until it's approved. */
  const [photos, setPhotos] = useState<Photo[]>([]);
  const current = useRef<Data>({ projects: [], chat: emptyChat, memory: emptyMemory });
  const jobs = useRef(new Map<string, AbortController>());
  const brandRef = useRef(brand);
  useEffect(() => { brandRef.current = brand; });

  // Every change goes through here, so async work always builds on the latest.
  function change(update: (d: Data) => Data) {
    current.current = update(current.current);
    setData(current.current);
    save(`${userId}/workspace`, current.current).then(() => setSaveFailed(false), () => setSaveFailed(true));
  }
  const patchProject = (id: string, update: (p: Project) => Project) =>
    change((d) => ({ ...d, projects: d.projects.map((p) => (p.id === id ? update(p) : p)) }));
  const setChat = (update: (c: Chat) => Chat) => change((d) => ({ ...d, chat: update(d.chat) }));
  const learn = (kind: Parameters<typeof remember>[1], text: string, source: Parameters<typeof remember>[3], scope?: MemoryScope) =>
    change((d) => ({ ...d, memory: remember(d.memory, kind, text, source, scope) }));

  useEffect(() => {
    let live = true;
    load<unknown>(`${userId}/workspace`)
      .catch(() => { setSaveFailed(true); return undefined; })
      .then((saved) => {
        if (!live) return;
        // Nothing is still running after a reload.
        const normalized = normalizeWorkspaceData(saved);
        current.current = {
          ...normalized,
          projects: normalized.projects.map((p) =>
            p.status === "generating" ? { ...p, status: p.versions.length ? "partial" : "failed", error: interrupted } : p),
        };
        setData(current.current);
      });
    const running = jobs.current;
    return () => { live = false; running.forEach((j) => j.abort()); };
  }, [userId]);

  // MARK: Pictures

  async function draw(id: string, request: object, label: string, signal: AbortSignal) {
    const { image } = await api<{ image: string }>("/api/creative", request, signal);
    const blob = await (await fetch(`data:image/png;base64,${image}`)).blob();
    const version = { id: crypto.randomUUID(), createdAt: Date.now(), label };
    await save(imageKey(userId, id, version.id), blob);
    patchProject(id, (p) => ({ ...p, versions: [...p.versions, version], selected: p.versions.length && label.length === 1 ? p.selected : version.id }));
  }

  async function job(id: string, work: (p: Project, signal: AbortSignal) => Promise<void>) {
    const project = current.current.projects.find((p) => p.id === id);
    if (!project || jobs.current.has(id)) return;
    const stop = new AbortController();
    jobs.current.set(id, stop);
    patchProject(id, (p) => ({ ...p, status: "generating", error: null }));
    let error: string | null = null;
    try {
      await work(project, stop.signal);
    } catch (e) {
      error = stop.signal.aborted ? "Stopped. Anything already made is kept." : reason(e);
    }
    jobs.current.delete(id);
    patchProject(id, (p) => ({ ...p, progress: "", error, status: !error ? "ready" : p.versions.length ? "partial" : "failed" }));
  }

  async function common(p: Project) {
    const b = brandRef.current;
    return {
      brand: { ...b, logo: null }, logo: b.logo, brief: p.brief, output: p.output, presetId: p.presetId,
      memory: memoryContext(current.current.memory, 8, ["correction", "preference"], "visual"),
    };
  }

  /** The fallback when Gemini isn't available: Rhea's script, rendered in this browser with Remotion. */
  async function makeWithRemotion(p: Project, request: object, signal: AbortSignal) {
    patchProject(p.id, (x) => ({ ...x, progress: "Gemini isn’t available, so Rhea is writing scenes for Remotion…" }));
    // A video can still be made from the brand's own words if no script can be written.
    const script = await api<{ script: VideoScript }>("/api/video", { ...request, scriptOnly: true }, signal)
      .then((r) => r.script, (e) => { if (signal.aborted) throw e; return null; });
    const brand = brandRef.current;
    let reel = reelFromScript(brand, script, { id: p.id.replace(/^reel-/, ""), name: p.name, ratio: p.presetId === "video-landscape" ? "landscape" : "vertical" });
    // With a Sarvam key the video gets a voice. If that fails it's still made, and the reason is shown.
    let silent: string | null = null;
    if (hasSarvam) {
      patchProject(p.id, (x) => ({ ...x, progress: "Sarvam is recording the voiceover" }));
      try {
        reel = await narrate(reel, defaultVoice, signal, (next) => { reel = next; });
      } catch (e) {
        if (signal.aborted) throw e;
        silent = `The voiceover couldn’t be added: ${reason(e)}`;
      }
    }
    await keepReel(userId, reel);
    patchProject(p.id, (x) => ({ ...x, ...(script && { script }), progress: "Making the video in your browser. Keep this tab open" }));
    const { exportReel } = await import("./reel-export");
    const { names, fonts } = brandFamilies(brand.fontPairing);
    const blob = await exportReel({ reel, fonts, logo: brand.logo }, names, signal, () => {});
    const version = { id: crypto.randomUUID(), createdAt: Date.now(), label: "Remotion" };
    await save(imageKey(userId, p.id, version.id), blob);
    patchProject(p.id, (x) => ({ ...x, versions: [...x.versions, version], selected: version.id }));
    if (silent) throw new Error(`${silent} Choose Edit video to try again.`);
  }

  /** Runs the project's pipeline. Images make their missing variations one at a time so finished ones are kept. */
  const generate = (id: string) =>
    job(id, async (p, signal) => {
      const pipeline = pipelines[p.output];
      if (pipeline?.kind === "video") {
        const request = {
          brand: { ...brandRef.current, logo: null }, brief: p.brief, presetId: p.presetId,
          memory: memoryContext(current.current.memory, 8, ["correction", "preference"], "visual"),
        };
        if (!hasGemini) return makeWithRemotion(p, request, signal);
        patchProject(id, (x) => ({ ...x, progress: "Rhea is scripting and producing. Video takes a few minutes" }));
        let made: { script: VideoScript; video: string };
        try {
          made = await api<{ script: VideoScript; video: string }>("/api/video", request, signal);
        } catch (e) {
          if (signal.aborted) throw e;
          // Gemini refused or is down: make it here instead.
          return makeWithRemotion(p, request, signal);
        }
        patchProject(id, (x) => ({ ...x, script: made.script }));
        const blob = await (await fetch(`data:video/mp4;base64,${made.video}`)).blob();
        const version = { id: crypto.randomUUID(), createdAt: Date.now(), label: "A" };
        await save(imageKey(userId, id, version.id), blob);
        patchProject(id, (x) => ({ ...x, versions: [...x.versions, version], selected: version.id }));
        return;
      }
      if (pipeline?.kind === "campaign") {
        patchProject(id, (x) => ({ ...x, progress: "Milo is planning the campaign…" }));
        const { plan } = await api<{ plan: CampaignPlan }>("/api/campaign", {
          brand: { ...brandRef.current, logo: null }, brief: p.brief, posts: p.quantity,
          memory: memoryContext(current.current.memory, 8, ["correction", "preference"], "copy"),
        }, signal);
        patchProject(id, (x) => ({ ...x, campaign: plan }));
        return;
      }
      const photos = ((await load<Photo[]>(photosKey(userId, id))) ?? []).map((x) => x.data);
      const done = new Set(p.versions.map((v) => v.label));
      const wanted = ["A", "B", "C", "D"].slice(0, p.quantity).filter((l) => !done.has(l));
      for (const label of wanted) {
        const variant = "ABCD".indexOf(label);
        patchProject(id, (x) => ({ ...x, progress: `Iris is painting ${variant + 1} of ${p.quantity}…` }));
        await draw(id, { ...(await common(p)), photos, variant }, label, signal);
      }
    });

  /** Turns one post of an approved campaign into its own creative project and starts it. */
  function spawnPost(campaignId: string, index: number) {
    const parent = current.current.projects.find((p) => p.id === campaignId);
    const post = parent?.campaign?.posts[index];
    if (!parent || !post) return;
    const project: Project = {
      id: crypto.randomUUID(), createdAt: Date.now(), status: "failed", progress: "", error: null,
      versions: [], selected: null, parentId: campaignId, post: index,
      name: postName(parent.name, post.title),
      brief: `${post.brief}${post.caption ? ` Caption to draw copy from: ${post.caption}` : ""}`,
      output: "social", presetId: "social-portrait", quantity: 1,
    };
    change((d) => ({ ...d, projects: [project, ...d.projects] }));
    void generate(project.id);
  }

  /** Keeps a hand-edited picture as a new version; the one it came from stays. */
  async function saveEdit(id: string, blob: Blob) {
    const version = { id: crypto.randomUUID(), createdAt: Date.now(), label: "Edited" };
    await save(imageKey(userId, id, version.id), blob);
    patchProject(id, (p) => ({ ...p, versions: [...p.versions, version], selected: version.id, error: null }));
  }

  /** Keeps a video exported from the studio as a project; each export adds a version. */
  async function saveVideo(reelId: string, made: { name: string; brief: string; presetId: string; blob: Blob }) {
    // A video first made from the chat keeps its project.
    const id = current.current.projects.some((p) => p.id === reelId) ? reelId : `reel-${reelId}`;
    const version = { id: crypto.randomUUID(), createdAt: Date.now(), label: "Export" };
    await save(imageKey(userId, id, version.id), made.blob);
    const earlier = current.current.projects.find((p) => p.id === id);
    const project: Project = {
      id, createdAt: earlier?.createdAt ?? Date.now(), status: "ready", progress: "", error: null,
      name: made.name || "Untitled video", brief: made.brief, output: "video", presetId: made.presetId, quantity: 1,
      versions: [...(earlier?.versions ?? []), version], selected: version.id,
    };
    change((d) => ({ ...d, projects: earlier ? d.projects.map((p) => (p.id === id ? project : p)) : [project, ...d.projects] }));
    return id;
  }

  const revise = (id: string, request: string) => {
    learn("correction", `Visual feedback: ${request}`, "revision", "visual");
    return job(id, async (p, signal) => {
      patchProject(id, (x) => ({ ...x, progress: "Iris is revising…" }));
      const blob = p.selected && (await load<Blob>(imageKey(userId, id, p.selected)));
      if (!blob) throw new Error("That picture is no longer on this device.");
      const previous = await resize(await readFile(blob), 1536, "image/jpeg");
      // A cropped picture keeps its new shape.
      const { width, height } = await createImageBitmap(blob);
      await draw(id, { ...(await common(p)), previous, change: request, shape: { width, height } }, "Revision", signal);
    });
  };

  async function approve(messageId: string) {
    const message = current.current.chat.messages.find((m) => m.id === messageId);
    if (message?.role !== "plan") return;
    const { plan } = message;
    const project: Project = {
      ...plan, id: crypto.randomUUID(), createdAt: Date.now(), status: "failed", progress: "", error: null, versions: [], selected: null,
    };
    learn("experience", `Approved "${plan.name}" (${plan.output}): ${plan.brief}`, "approval");
    await save(photosKey(userId, project.id), photos).catch(() => setSaveFailed(true));
    change((d) => ({
      memory: d.memory,
      projects: [project, ...d.projects],
      chat: note(
        {
          ...d.chat, revising: null,
          messages: d.chat.messages.map((m) => (m.id === messageId ? { ...message, role: "creation", projectId: project.id } : m)),
        },
        `The person approved the plan "${plan.name}" and generation started. The result is shown in the chat.`,
      ),
    }));
    setPhotos([]);
    void generate(project.id);
  }

  async function deleteProject(id: string) {
    jobs.current.get(id)?.abort();
    const project = current.current.projects.find((p) => p.id === id);
    change((d) => ({ ...d, projects: d.projects.filter((p) => p.id !== id) }));
    await Promise.all([
      remove(photosKey(userId, id)),
      ...(project?.versions ?? []).map((v) => remove(imageKey(userId, id, v.id))),
    ]).catch(() => {});
  }

  // MARK: Chat

  async function reply(choices: string) {
    setThinking(true);
    const started = current.current.chat.history;
    try {
      // An unusable tool call goes back to the model, a couple of times at most.
      for (let attempt = 0; attempt < 3; attempt++) {
        const chat = current.current.chat;
        const live = chat.messages.findLast((m) => m.role === "plan");
        const sent = chat.history.length;
        const { message } = await api<{ message: Extract<ModelMessage, { role: "assistant" }> }>("/api/chat", {
          history: chat.history, brand: { ...brandRef.current, logo: null }, photos: photos.length, choices,
          plan: live?.role === "plan" ? live.plan : null,
          memory: memoryContext(current.current.memory),
        });
        // The chat was cleared while we waited.
        if (current.current.chat.history[0] !== started[0]) break;
        // Anything the person sent meanwhile stays after this reply.
        const later = current.current.chat.history.slice(sent);
        const applied = applyReply({ ...current.current.chat, history: chat.history }, message);
        setChat(() => ({ ...applied.chat, history: [...applied.chat.history, ...later] }));
        if (!applied.retry) break;
      }
    } catch (e) {
      setChat((c) => ({ ...c, messages: [...c.messages, { id: crypto.randomUUID(), role: "notice", text: reason(e) }] }));
    }
    setThinking(false);
  }

  /** `choices` are the composer's current settings, which the model is told about. */
  function send(text: string, { choices = "", revising = null }: { choices?: string; revising?: string | null } = {}) {
    if (!text.trim() || thinking) return;
    const message = text.trim();
    for (const lesson of capturePreference(message)) learn("preference", lesson, "chat");
    if (revising) learn("correction", `Creative direction feedback: ${message}`, "chat");
    setChat((c) => ({ ...userTurn(c, message), revising: revising ?? c.revising }));
    void reply(choices);
  }

  /** A new brand starts clean. */
  async function reset() {
    jobs.current.forEach((j) => j.abort());
    setPhotos([]);
    change(() => ({ projects: [], chat: emptyChat, memory: emptyMemory }));
    await removeAll(`${userId}/image/`).catch(() => {});
    await removeAll(`${userId}/photos/`).catch(() => {});
    await remove(reelsKey(userId)).catch(() => {});
  }

  function editPlan(messageId: string, plan: Plan) {
    const before = current.current.chat.messages.find((m) => m.id === messageId && m.role === "plan");
    if (before?.role === "plan") {
      if (before.plan.output !== plan.output) learn("preference", `Prefers ${plan.output} creatives when choosing the format themselves.`, "plan edit");
      if (before.plan.presetId !== plan.presetId) learn("preference", `Prefers the ${plan.presetId} canvas when choosing sizes themselves.`, "plan edit");
      if (before.plan.quantity !== plan.quantity) learn("preference", `Usually wants ${plan.quantity} variation${plan.quantity === 1 ? "" : "s"}.`, "plan edit");
      if (before.plan.brief !== plan.brief) learn("correction", `Plan edit: ${plan.brief}`, "plan edit");
    }
    setChat((c) =>
      note(
        { ...c, messages: c.messages.map((m) => (m.id === messageId && m.role === "plan" ? { ...m, plan } : m)) },
        `The person edited the plan by hand: ${JSON.stringify(plan)}`,
      ));
  }

  return {
    userId, data, thinking, saveFailed, photos, setPhotos, send, approve, editPlan, generate, revise, saveEdit, saveVideo, deleteProject, reset, spawnPost,
    stop: (id: string) => jobs.current.get(id)?.abort(),
    select: (id: string, version: string) => patchProject(id, (p) => ({ ...p, selected: version })),
    clearChat: () => setChat(() => emptyChat),
    forgetLesson: (id: string) => change((d) => ({ ...d, memory: forget(d.memory, id) })),
    clearMemory: () => change((d) => ({ ...d, memory: emptyMemory })),
  };
}

export type Workspace = ReturnType<typeof useWorkspace>;
