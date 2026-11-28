import type { Member } from "@/lib/team";

// A distinct silhouette per agent with a hand-sketched mark, from the app's TeamBadge.
const shapes: Record<Member["id"], React.ReactNode> = {
  wispr: <circle cx="50" cy="50" r="50" />,
  milo: <circle cx="50" cy="50" r="50" />,
  iris: <path d="M0 73a50 50 0 0 1 100 0Z" />,
  rhea: <rect x="11" width="78" height="100" rx="20" />,
  nora: <rect x="13" y="13" width="74" height="74" rx="15" transform="rotate(45 50 50)" />,
  axel: <rect y="17" width="100" height="66" rx="33" />,
};

const doodles: Record<Member["id"], string> = {
  wispr: "M10.5 3.5Q11.7 10.3 18.5 11.5Q11.7 12.7 10.5 19.5Q9.3 12.7 2.5 11.5Q9.3 10.3 10.5 3.5Z M18.5 2.5Q18.95 5.05 21.5 5.5Q18.95 5.95 18.5 8.5Q18.05 5.95 15.5 5.5Q18.05 5.05 18.5 2.5Z",
  milo: "M3 6.5 9 4.5 15 6.5 21 4.5V17.5L15 19.5 9 17.5 3 19.5Z M9 4.5V17.5 M15 6.5V19.5",
  iris: "M10 14Q5.5 15.5 4.5 19.5Q7.5 19 10 14L19.5 4.5",
  rhea: "M5.5 7h13A1.5 1.5 0 0 1 20 8.5v8a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 16.5v-8A1.5 1.5 0 0 1 5.5 7Z M4 10.5H20 M8 7l2.5 3.5 M13 7l2.5 3.5 M10 12.5v3.3l4-1.65Z",
  nora: "M16 10.5a5.5 5.5 0 1 1-11 0a5.5 5.5 0 1 1 11 0Z M14.6 14.6 20 20 M7.8 8.8h5.4 M7.8 12h3.8",
  axel: "M5 10 16 5.5v12L5 13Z M7.5 13v4 M18.4 7.8Q20.4 11.5 18.4 15.2 M21 9.3Q22.4 11.5 21 13.7",
};

export function TeamBadge({ member, size = 44 }: { member: Member; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" aria-hidden>
      <g fill={member.tint}>{shapes[member.id]}</g>
      <path
        d={doodles[member.id]}
        transform={`translate(24 ${member.id === "iris" ? 14 : 24}) scale(${52 / 24})`}
        fill="none"
        stroke={member.id === "wispr" ? "var(--color-background)" : "#fff"}
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/** The agent's hand-sketched mark on its own, in the surrounding text color. */
export function Doodle({ id, size = 17 }: { id: Member["id"]; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d={doodles[id]} />
    </svg>
  );
}
