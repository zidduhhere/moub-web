"use client";

import { useState } from "react";
import { textOn, type Brand } from "@/lib/brand";
import { outputs, type Output } from "@/lib/creative";
import type { Section } from "@/lib/routes";
import { team } from "@/lib/team";
import { Icon } from "./icons";
import { Doodle } from "./team-badge";
import type { Project } from "./workspace-store";

const stored = "moub.sidebar.v1";
type Group = "options" | "projects" | "team" | "recent";
type Layout = { narrow: boolean; open: Record<Group, boolean> };
/** Recent work starts folded away; the rest starts open. */
const initial: Layout = { narrow: false, open: { options: true, projects: true, team: true, recent: false } };

function read(): Layout {
  try {
    const saved = JSON.parse(localStorage.getItem(stored) ?? "{}");
    return { narrow: saved.narrow === true, open: { ...initial.open, ...saved.open } };
  } catch {
    return initial;
  }
}

/** How the sidebar was last left: narrow or wide, and which groups are open. */
export function useSidebar() {
  const [layout, setLayout] = useState(read);
  const keep = (next: Layout) => {
    setLayout(next);
    try {
      localStorage.setItem(stored, JSON.stringify(next));
    } catch {}
  };
  return {
    ...layout,
    toggle: () => keep({ ...layout, narrow: !layout.narrow }),
    toggleGroup: (group: Group) => keep({ ...layout, open: { ...layout.open, [group]: !layout.open[group] } }),
  };
}

type Props = ReturnType<typeof useSidebar> & {
  brand: Brand;
  projects: Project[];
  /** The open section, or null while a project is open. */
  section: Section | null;
  openProject: string | null;
  go: (to: Section) => void;
  show: (id: string) => void;
  create: () => void;
  onSignOut: () => void;
};

/** Wide screens: a docked column that narrows to its icons. */
export function Sidebar({ narrow, open, toggle, toggleGroup, brand, projects, section, openProject, go, show, create, onSignOut }: Props) {
  const [menu, setMenu] = useState(false);

  const row = (label: string, icon: React.ReactNode, selected: boolean, onClick: () => void, tint = "var(--color-burnt-orange)") => (
    <button key={label} type="button" aria-current={selected ? "page" : undefined} onClick={onClick}
      title={narrow ? label : undefined} aria-label={narrow ? label : undefined}
      style={selected ? { background: `color-mix(in srgb, ${tint} 35%, transparent)` } : undefined}
      className={`flex min-h-10 shrink-0 items-center rounded-full text-left text-[13px] ${narrow ? "w-10 justify-center self-center" : "w-full gap-3 px-3.5"} ${selected ? "text-ink" : "text-ink-muted hover:bg-ink/7"}`}>
      <span className="grid w-[22px] shrink-0 place-items-center">{icon}</span>
      {!narrow && <span className="truncate">{label}</span>}
    </button>
  );
  const at = (s: Section) => section === s;
  const page = (label: string, to: Section, icon: Parameters<typeof Icon>[0]["name"]) =>
    row(label, <Icon name={icon} size={16} />, at(to), () => go(to));

  /** A heading that folds its rows. Narrow, there's no room for headings: a line separates the groups. */
  const group = (id: Group, title: string, rows: React.ReactNode) => (
    <div className="flex flex-col gap-1">
      {narrow ? <hr className="mx-3 my-1.5 border-hairline" /> : (
        <button type="button" aria-expanded={open[id]} onClick={() => toggleGroup(id)}
          className="mt-2 flex min-h-9 w-full items-center justify-between rounded-full px-3.5 text-xs text-ink-muted hover:bg-ink/7">
          {title}
          <svg width="10" height="10" viewBox="0 0 10 10" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" aria-hidden
            className={`motion-safe:transition-transform ${open[id] ? "rotate-90" : ""}`}><path d="M3 1.5 7 5 3 8.5" /></svg>
        </button>
      )}
      {(narrow || open[id]) && rows}
    </div>
  );

  return (
    <nav aria-label="Sections"
      className={`sidebar fixed inset-y-0 left-0 z-20 hidden flex-col gap-1 p-3 motion-safe:transition-[width] md:flex print:hidden ${narrow ? "w-[72px]" : "w-[260px]"}`}>
      <div className={`flex shrink-0 items-center ${narrow ? "justify-center" : "justify-between pl-3.5"}`}>
        {!narrow && <span className="text-[17px] font-medium">moub</span>}
        <button type="button" onClick={toggle} aria-expanded={!narrow} aria-label={narrow ? "Open the sidebar" : "Close the sidebar"}
          title={narrow ? "Open the sidebar" : "Close the sidebar"} className="grid size-10 place-items-center rounded-full text-ink-muted hover:bg-ink/7 hover:text-ink">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" aria-hidden>
            <path d="M4 4h16v16H4zM9.5 4v16" />
          </svg>
        </button>
      </div>

      <div className="flex min-h-0 flex-1 flex-col gap-1 overflow-y-auto">
        {row("New creation", <Icon name="newCreation" size={16} />, at("home") || at("new"), create)}
        {group("options", "Options", <>{page("Video studio", "studio", "wave")}{page("Brand kit", "kit", "kit")}{page("Settings", "settings", "sliders")}</>)}
        {group("projects", "Projects", (
          <>
            {page("All projects", "projects", "grid")}
            {!narrow && (Object.keys(outputs) as Output[]).map((o) => page(outputs[o], o, o === "poster" ? "poster" : "grid"))}
          </>
        ))}
        {group("team", "Team", team.filter((m) => m.id === "milo" || m.id === "nora" || m.id === "axel").map((m) =>
          row(m.name, <Doodle id={m.id} />, at(m.id as Section), () => go(m.id as Section), m.tint)))}
        {!narrow && projects.length > 0 && group("recent", "Recent", projects.slice(0, 4).map((p) => (
          <div key={p.id}>{row(p.name, <Icon name="clock" size={16} />, openProject === p.id, () => show(p.id))}</div>
        )))}
      </div>

      <div className="mt-2 flex shrink-0 flex-col gap-1">
        {menu && (
          <div className="flex flex-col gap-1 rounded-[22px] bg-black/30 p-1.5">
            {page("Account", "account", "account")}
            <button type="button" onClick={onSignOut} className={`min-h-10 rounded-full text-[13px] text-error hover:bg-ink/7 ${narrow ? "" : "px-3.5 text-left"}`}>
              {narrow ? "Exit" : "Sign out"}
            </button>
          </div>
        )}
        <button type="button" aria-expanded={menu} aria-label={`Brand and account: ${brand.name}`} onClick={() => setMenu(!menu)}
          className={`flex min-h-[50px] items-center rounded-full bg-black/50 text-left ${narrow ? "w-12 justify-center self-center" : "w-full gap-2.5 px-3"}`}>
          {brand.logo ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={brand.logo} alt="" className="size-[30px] shrink-0 rounded-full bg-white object-contain p-0.5" />
          ) : (
            <span className="grid size-[30px] shrink-0 place-items-center rounded-full text-xs font-medium"
              style={{ background: brand.palette[0] ?? "var(--color-burnt-orange)", color: textOn(brand.palette[0] ?? "#CC6039") }}>
              {brand.name.slice(0, 1).toUpperCase()}
            </span>
          )}
          {!narrow && (
            <>
              <span className="min-w-0 flex-1 truncate text-[15px] font-medium">{brand.name}</span>
              <span className="text-ink-muted"><Icon name="more" size={16} /></span>
            </>
          )}
        </button>
      </div>
    </nav>
  );
}
