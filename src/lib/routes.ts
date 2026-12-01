// The address of every screen, so the URL says where you are and a reload stays there.
import { steps, type Step } from "./onboarding.ts";

const paths = {
  home: "/", new: "/new", kit: "/brand-kit", settings: "/settings", account: "/account",
  projects: "/projects", poster: "/projects/poster", social: "/projects/social", campaign: "/projects/campaign", video: "/projects/video",
  studio: "/studio", milo: "/team/milo", nora: "/team/nora", axel: "/team/axel",
};
export type Section = keyof typeof paths;
export const sections = Object.keys(paths) as Section[];

export const sectionPath = (section: Section) => paths[section];
export const projectPath = (id: string) => `/project/${encodeURIComponent(id)}`;

/** The photo editor for a project's selected picture. */
export const editPath = (id: string) => `${projectPath(id)}/edit`;

/** One video in the studio. */
export const reelPath = (id: string) => `${paths.studio}/${encodeURIComponent(id)}`;

export function parseRoute(pathname: string): { section: Section; project: string | null; editing?: true; reel?: string } {
  const path = pathname.replace(/(.)\/+$/, "$1");
  const [, project, edit] = path.match(/^\/project\/([\w-]+)(\/edit)?$/) ?? [];
  if (project) return { section: "projects", project, ...(edit && { editing: true as const }) };
  const reel = path.match(/^\/studio\/([\w-]+)$/)?.[1];
  if (reel) return { section: "studio", project: null, reel };
  return { section: sections.find((s) => paths[s] === path) ?? "home", project: null };
}

const slug = (step: Step) => step.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`);
export const stepPath = (step: Step) => (step === "complete" ? "/" : `/onboarding/${slug(step)}`);
export const stepFromPath = (pathname: string): Step | null =>
  steps.find((s) => s !== "complete" && stepPath(s) === pathname) ?? null;
