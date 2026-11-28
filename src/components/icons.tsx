const paths = {
  plus: "M12 5v14M5 12h14",
  newCreation: "M5 3h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2ZM12 8v8M8 12h8",
  kit: "M5 3h6v18H5zM11 8l5-3 4 7-9 7M8 17h.01",
  grid: "M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z",
  poster: "M6 3h9l4 4v14H6zM9 11h7M9 15h7M9 7h3",
  clock: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18ZM12 7v5l3 2",
  account: "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM4 21a8 8 0 0 1 16 0",
  more: "M5 12h.01M12 12h.01M19 12h.01",
  box: "M12 3l8 4.5v9L12 21l-8-4.5v-9ZM4 7.5l8 4.5 8-4.5M12 12v9",
  calendar: "M4 6h16v15H4zM4 10h16M8 3v5M16 3v5",
  sparkles: "M10 4q1 6 7 7-6 1-7 7-1-6-7-7 6-1 7-7ZM18 3v4M16 5h4",
  wave: "M4 10v4M8 6v12M12 3v18M16 7v10M20 10v4",
  paperclip: "M20 11l-8.5 8.5a5 5 0 0 1-7-7L13 4a3.5 3.5 0 0 1 5 5l-8.5 8.5a2 2 0 0 1-3-3L14 7",
  mic: "M12 15a3.5 3.5 0 0 0 3.500-3.500v-5a3.500 3.500 0 1 0-7 0v5A3.500 3.500 0 0 0 12 15ZM5.500 11a6.500 6.500 0 0 0 13 0M12 17.500V21",
  stop: "M7 7h10v10H7z",
  tag: "M3 12V4h8l10 10-8 8ZM7.500 8.500h.01",
  sliders: "M4 7h10M18 7h2M4 17h4M12 17h8M16 5v4M10 15v4",
  up: "M12 19V5M6 11l6-6 6 6",
  resume: "M5 17v-3a6 6 0 0 1 6-6h8M15 4l4 4-4 4",
};

export function Icon({ name, size = 18 }: { name: keyof typeof paths; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d={paths[name]} />
    </svg>
  );
}
