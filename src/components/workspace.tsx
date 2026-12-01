"use client";

import { usePathname } from "next/navigation";
import { useState } from "react";
import { kindLabels } from "@/lib/memory";
import { roles } from "@/lib/onboarding";
import { parseRoute, projectPath, reelPath, sectionPath, type Section } from "@/lib/routes";
import { team } from "@/lib/team";
import { BrandKit } from "./brand-kit";
import { Home } from "./home";
import { Icon } from "./icons";
import { useKeys } from "./keys";
import { Loader } from "./loader";
import { PhotoEditor } from "./photo-editor";
import { ProjectGrid, ProjectView } from "./projects";
import { Settings } from "./settings";
import { Sidebar, useSidebar } from "./sidebar";
import type { StepProps } from "./steps";
import { TeamBadge } from "./team-badge";
import { VideoStudio } from "./video-studio";
import type { Workspace } from "./workspace-store";
function MemoryCard({ workspace }: { workspace: Workspace }) {
  const lessons = workspace.data?.memory.entries ?? [];
  return (
    <section className="flex flex-col gap-3 rounded-[28px] bg-panel p-5" aria-labelledby="learning-memory">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 id="learning-memory" className="text-[15px] font-medium">Learning memory</h2>
          <p className="mt-1 text-sm text-ink-muted">Wispr and Iris use these lessons from your corrections, edits and approved work. Newest instructions still win.</p>
        </div>
        {lessons.length > 0 && (
          <button type="button" onClick={() => { if (window.confirm("Forget everything moub has learned?")) workspace.clearMemory(); }}
            className="min-h-11 shrink-0 px-2 text-sm text-error underline">Forget all</button>
        )}
      </div>
      {lessons.length ? (
        <ul className="flex flex-col gap-2">
          {lessons.map((lesson) => (
            <li key={lesson.id} className="rounded-[18px] bg-white/5 p-3">
              <div className="flex items-center justify-between gap-3">
                <p className="text-xs text-ink-muted">{kindLabels[lesson.kind]} · {lesson.source}</p>
                <button type="button" aria-label={`Forget lesson: ${lesson.text}`} onClick={() => workspace.forgetLesson(lesson.id)}
                  className="min-h-8 shrink-0 px-2 text-xs text-ink-muted underline hover:text-ink">Forget</button>
              </div>
              <p className="mt-1 text-sm break-words">{lesson.text}</p>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-ink-muted">No lessons yet. Tell Wispr “remember that…”, edit a plan, or ask Iris for a revision and it will learn here.</p>
      )}
    </section>
  );
}


const tabs = [
  { section: "home", label: "Home", icon: "plus" },
  { section: "projects", label: "Projects", icon: "grid" },
  { section: "kit", label: "Brand kit", icon: "kit" },
  { section: "account", label: "Account", icon: "account" },
] as const;

export function WorkspaceShell({ state, dispatch, workspace, email, onSignOut }: StepProps & {
  workspace: Workspace; email: string; onSignOut: () => void;
}) {
  // The address says which screen is open, so reload, back and shared bookmarks work.
  const { section, project: open, editing, reel } = parseRoute(usePathname());
  const sidebar = useSidebar();
  /** Counts new creations, so each one gets an empty composer. */
  const [creation, setCreation] = useState(0);
  const { ai, speech, video: videoKey } = useKeys();
  const { brand } = state;

  /** Changes screen without reloading, so work in progress carries on. */
  const visit = (path: string) => {
    if (path !== window.location.pathname) window.history.pushState({ moub: true }, "", path);
    window.scrollTo(0, 0);
  };
  const go = (to: Section) => visit(sectionPath(to));
  const show = (id: string) => visit(projectPath(id));
  /** A new creation always starts on a clean page. What was already made stays in Projects. */
  const create = () => {
    workspace.clearChat();
    workspace.setPhotos([]);
    setCreation((n) => n + 1);
    go("new");
  };
  /** Back to where the project was opened from, or to the list after a direct visit. */
  const leaveProject = () => (window.history.state?.moub ? window.history.back() : go("projects"));

  if (!workspace.data) return <div className="grid min-h-dvh place-items-center"><Loader size={72} /></div>;
  const projects = workspace.data.projects;
  const project = projects.find((p) => p.id === open);

  function content() {
    if (project && editing && project.selected && (project.output === "poster" || project.output === "social")) {
      const close = () => (window.history.state?.moub ? window.history.back() : window.history.replaceState(null, "", projectPath(project.id)));
      return <PhotoEditor project={project} workspace={workspace} brand={brand} onClose={close} />;
    }
    if (project) return <ProjectView key={project.id} project={project} workspace={workspace} onBack={leaveProject} />;
    switch (section) {
      case "home":
      case "new":
        return <Home key={`${section}-${creation}`} name={state.name} brand={brand} workspace={workspace} onOpen={show} onSeeAll={() => go("projects")} />;
      case "projects":
      case "poster":
      case "social":
      case "campaign":
      case "video":
        return <ProjectGrid key={section} workspace={workspace} output={section === "projects" ? undefined : section} onOpen={show} onCreate={create} />;
      // Milo works on the web: their page is the list of campaigns.
      case "milo":
        return <ProjectGrid key={section} workspace={workspace} output="campaign" onOpen={show} onCreate={create} />;
      case "settings":
        return <Settings />;
      case "studio":
        return <VideoStudio workspace={workspace} brand={brand} open={reel ?? null} onOpen={(id) => visit(reelPath(id))}
          onBack={() => (window.history.state?.moub ? window.history.back() : go("studio"))} />;
      case "kit":
        return (
          <div className="pt-4 md:pt-8">
            <BrandKit state={state} dispatch={dispatch} saved onRestart={() => { void workspace.reset(); dispatch({ type: "restart" }); }} />
          </div>
        );
      case "account":
        return (
          <div className="mx-auto flex w-full max-w-md flex-col gap-4 px-4 py-6">
            <h1 className="text-[22px] font-medium">Account</h1>
            <div className="rounded-[28px] bg-panel p-5">
              <p className="text-[17px] font-medium break-words">{state.name}</p>
              <p className="text-sm text-ink-muted">{state.role && roles[state.role]}</p>
              <p className="text-sm break-words text-ink-muted">{email}</p>
            </div>
            <div className="flex flex-col items-start gap-2 rounded-[28px] bg-panel p-5">
              <h2 className="text-[15px] font-medium">API keys</h2>
              <p className="text-sm text-ink-muted">OpenRouter: {ai ? "connected" : "not added"}. Sarvam: {speech ? "connected" : "not connected"}. Gemini: {videoKey ? "connected" : "not added"}.</p>
              <button type="button" onClick={() => go("settings")} className="min-h-11 rounded-full border border-hairline-strong px-5 text-sm font-medium">Open settings</button>
            </div>
            <MemoryCard workspace={workspace} />
            <p className="text-xs text-ink-muted">Your brand, chat, projects and learning memory are saved in this browser.</p>
            <button type="button" onClick={onSignOut} className="min-h-11 text-sm text-error underline">Sign out</button>
          </div>
        );
      default: {
        const member = team.find((m) => m.id === section)!;
        return (
          <div className="flex flex-1 flex-col items-center justify-center gap-3 px-6 text-center">
            <TeamBadge member={member} size={72} />
            <h1 className="text-[22px] font-medium">{member.name}’s studio isn’t on the web yet.</h1>
            <p className="max-w-sm text-sm text-ink-muted">{member.sentence}</p>
          </div>
        );
      }
    }
  }

  return (
    <div className={`flex min-h-dvh print:pl-0 ${sidebar.narrow ? "md:pl-[72px] md:[--page-left:72px]" : "md:pl-[260px] md:[--page-left:260px]"}`}>
      <Sidebar {...sidebar} brand={brand} projects={projects} section={project ? null : section} openProject={open}
        go={go} show={show} create={create} onSignOut={onSignOut} />

      <main className="flex min-w-0 flex-1 flex-col pb-[calc(4.5rem+env(safe-area-inset-bottom))] md:pb-0 print:pb-0">{content()}</main>

      {/* Phones: a bottom tab bar, as in the iPhone app. */}
      <nav aria-label="Sections" className="fixed inset-x-0 bottom-0 z-20 flex border-t border-hairline bg-panel/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden print:hidden">
        {tabs.map((t) => (
          <button key={t.section} type="button" aria-current={(section === "new" ? "home" : section) === t.section ? "page" : undefined} onClick={() => go(t.section)}
            className={`flex h-[4.5rem] flex-1 flex-col items-center justify-center gap-1 text-xs font-medium ${(section === "new" ? "home" : section) === t.section ? "text-burnt-orange" : "text-ink-muted"}`}>
            <Icon name={t.icon} size={22} />
            {t.label}
          </button>
        ))}
      </nav>
    </div>
  );
}
