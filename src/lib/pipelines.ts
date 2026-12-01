// The pipeline layer: what each agent makes and how its work is structured.
// Pure data and validation, shared by the browser and the server. Execution
// lives in the workspace store, which dispatches on the output kind.

export type PipelineKind = "images" | "campaign" | "video";

export type Pipeline = {
  kind: PipelineKind;
  agent: "iris" | "milo" | "rhea";
  /** Progress wording while the pipeline runs. */
  working: string;
  /** Which memory scopes inform it; unscoped lessons always apply. */
  memoryScope?: "visual" | "copy";
};

export const pipelines: Record<string, Pipeline> = {
  poster: { kind: "images", agent: "iris", working: "Iris is painting", memoryScope: "visual" },
  social: { kind: "images", agent: "iris", working: "Iris is painting", memoryScope: "visual" },
  campaign: { kind: "campaign", agent: "milo", working: "Milo is planning", memoryScope: "copy" },
  video: { kind: "video", agent: "rhea", working: "Rhea is producing", memoryScope: "visual" },
};

// MARK: Milo's campaign plan

export type CampaignPost = {
  /** Day of the campaign, from 1. */
  day: number;
  channel: string;
  title: string;
  /** The creative brief Iris can draw from. */
  brief: string;
  /** The caption or copy to post with it. */
  caption: string;
};

export type CampaignPlan = {
  summary: string;
  posts: CampaignPost[];
};

const text = (value: unknown, max: number) => (typeof value === "string" ? value.trim().slice(0, max) : "");
const channels = ["instagram", "facebook", "linkedin", "x", "whatsapp", "email", "print", "in-store"];

/** Reads a model's JSON into a valid plan, dropping anything malformed. Null if nothing usable. */
export function parseCampaign(input: unknown): CampaignPlan | null {
  const plan = (input ?? {}) as Record<string, unknown>;
  const posts = (Array.isArray(plan.posts) ? plan.posts : []).flatMap((raw, index): CampaignPost[] => {
    const post = (raw ?? {}) as Record<string, unknown>;
    const brief = text(post.brief, 1200);
    const title = text(post.title, 120);
    if (!brief || !title) return [];
    const day = Math.round(Number(post.day));
    const channel = text(post.channel, 40).toLowerCase();
    return [{
      day: day >= 1 && day <= 60 ? day : index + 1,
      channel: channels.includes(channel) ? channel : "instagram",
      title,
      brief,
      caption: text(post.caption, 1200),
    }];
  }).slice(0, 8);
  if (!posts.length) return null;
  return { summary: text(plan.summary, 600), posts };
}

/** The name of the project made from one campaign post. */
export const postName = (campaign: string, title: string) => `${campaign}: ${title}`.slice(0, 80);

/** Whether a post already has its project. Older saves have no post number, so they match by name. */
export const postMade = (children: { name: string; post?: number }[], campaign: string, title: string, index: number) =>
  children.some((c) => (c.post === undefined ? c.name === postName(campaign, title) : c.post === index));

// MARK: Rhea's video script

export type StoryboardFrame = {
  /** Seconds into the video. */
  at: number;
  /** What is on screen, as an image prompt seed. */
  visual: string;
  /** Spoken line or caption, empty for none. */
  line: string;
};

export type VideoScript = {
  title: string;
  /** Total seconds. */
  duration: number;
  voiceover: string;
  frames: StoryboardFrame[];
  /** One image-generation prompt style suffix tying the frames together. */
  look: string;
};

export function parseScript(input: unknown): VideoScript | null {
  const script = (input ?? {}) as Record<string, unknown>;
  const frames = (Array.isArray(script.frames) ? script.frames : []).flatMap((raw): StoryboardFrame[] => {
    const frame = (raw ?? {}) as Record<string, unknown>;
    const visual = text(frame.visual, 600);
    if (!visual) return [];
    const at = Number(frame.at);
    return [{ at: at >= 0 && at <= 120 ? at : 0, visual, line: text(frame.line, 200) }];
  }).slice(0, 8);
  if (!frames.length) return null;
  const duration = Math.round(Number(script.duration));
  return {
    title: text(script.title, 120) || "Untitled video",
    duration: duration >= 1 && duration <= 60 ? duration : 8,
    voiceover: text(script.voiceover, 1200),
    frames,
    look: text(script.look, 400),
  };
}
