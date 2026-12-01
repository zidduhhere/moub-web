// The address of every screen, so the URL says where you are and a reload stays there.
import { steps, type Step } from "./onboarding.ts";

const paths = {
  home: "/", kit: "/brand-kit", settings: "/settings", account: "/account",
  projects: "/projects", poster: "/projects/poster", social: "/projects/social", campaign: "/projects/campaign", video: "/projects/video",
  milo: "/team/milo", nora: "/team/nora", axel: "/team/axel",
};
export type Section = keyof typeof paths;
export const sections = Object.keys(paths) as Section[];

export const sectionPath = (section: Section) => paths[section];
export const projectPath = (id: string) => `/project/${encodeURIComponent(id)}`;

export function parseRoute(pathname: string): { section: Section; project: string | null } {
  const path = pathname.replace(/(.)\/+$/, "$1");
  const project = path.match(/^\/project\/([\w-]+)$/)?.[1];
  if (project) return { section: "projects", project };
  return { section: sections.find((s) => paths[s] === path) ?? "home", project: null };
}

const slug = (step: Step) => step.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`);
export const stepPath = (step: Step) => (step === "complete" ? "/" : `/onboarding/${slug(step)}`);
export const stepFromPath = (pathname: string): Step | null =>
  steps.find((s) => s !== "complete" && stepPath(s) === pathname) ?? null;
