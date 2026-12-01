"use client";

import { useEffect, useRef, useState } from "react";
import type { Brand } from "@/lib/brand";
import { applyReply, emptyChat, note, userTurn, type Chat, type ModelMessage, type Plan } from "@/lib/chat";
import { capturePreference, emptyMemory, forget, memoryContext, remember, type LearningMemory, type MemoryScope } from "@/lib/memory";
import { pipelines, postName, type CampaignPlan, type VideoScript } from "@/lib/pipelines";
import { api, reason } from "./api";
import { readFile, resize } from "./pictures";
import { load, remove, removeAll, save } from "./store";

export type Photo = { name: string; data: string };
export type Version = { id: string; createdAt: number; label: string };
export type Project = Omit<Plan, "revision"> & {
  id: string;
  createdAt: number;
  status: "generating" | "ready" | "partial" | "failed";
  progress: string;
  error: string | null;
  versions: Version[];
  selected: string | null;
  /** Milo's plan, for campaign projects. */
  campaign?: CampaignPlan;
  /** Rhea's script and storyboard, for video projects. */
  script?: VideoScript;
  /** The campaign this post belongs to, when spawned from one. */
  parentId?: string;
  /** Which of the campaign's posts it was made from, from 0. */
  post?: number;
};

export const imageKey = (userId: string, project: string, version: string) => `${userId}/image/${project}/${version}`;
const photosKey = (userId: string, project: string) => `${userId}/photos/${project}`;
const interrupted = "This was interrupted. Anything already made is kept.";

type Data = { projects: Project[]; chat: Chat; memory: LearningMemory };

/** Projects and the Home chat, kept in the browser. Work keeps running while you move around. */
export function useWorkspace(userId: string, brand: Brand) {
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
    load<Data>(`${userId}/workspace`)
      .catch(() => { setSaveFailed(true); return undefined; })
      .then((saved) => {
        if (!live) return;
        // Nothing is still running after a reload.
        current.current = {
          chat: saved?.chat ?? emptyChat,
          memory: saved?.memory ?? emptyMemory,
          projects: (saved?.projects ?? []).map((p) =>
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

  /** Runs the project's pipeline. Images make their missing variations one at a time so finished ones are kept. */
  const generate = (id: string) =>
    job(id, async (p, signal) => {
      const pipeline = pipelines[p.output];
      if (pipeline?.kind === "video") {
        patchProject(id, (x) => ({ ...x, progress: "Rhea is scripting and producing. Video takes a few minutes" }));
        const made = await api<{ script: VideoScript; video: string }>("/api/video", {
          brand: { ...brandRef.current, logo: null }, brief: p.brief, presetId: p.presetId,
          memory: memoryContext(current.current.memory, 8, ["correction", "preference"], "visual"),
        }, signal);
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

  const revise = (id: string, request: string) => {
    learn("correction", `Visual feedback: ${request}`, "revision", "visual");
    return job(id, async (p, signal) => {
      patchProject(id, (x) => ({ ...x, progress: "Iris is revising…" }));
      const blob = p.selected && (await load<Blob>(imageKey(userId, id, p.selected)));
      if (!blob) throw new Error("That picture is no longer on this device.");
      const previous = await resize(await readFile(blob), 1536, "image/jpeg");
      await draw(id, { ...(await common(p)), previous, change: request }, "Revision", signal);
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
    userId, data, thinking, saveFailed, photos, setPhotos, send, approve, editPlan, generate, revise, deleteProject, reset, spawnPost,
    stop: (id: string) => jobs.current.get(id)?.abort(),
    select: (id: string, version: string) => patchProject(id, (p) => ({ ...p, selected: version })),
    clearChat: () => setChat(() => emptyChat),
    forgetLesson: (id: string) => change((d) => ({ ...d, memory: forget(d.memory, id) })),
    clearMemory: () => change((d) => ({ ...d, memory: emptyMemory })),
  };
}

export type Workspace = ReturnType<typeof useWorkspace>;
