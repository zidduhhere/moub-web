"use client";

import { useEffect, useRef, useState } from "react";
import { parseReels, type Reel } from "@/lib/reel";
import { load, save } from "./store";

export const reelsKey = (userId: string) => `${userId}/reels`;

/** Adds or replaces one video from outside the studio. */
export async function keepReel(userId: string, reel: Reel) {
  const saved = parseReels(await load<unknown>(reelsKey(userId)));
  await save(reelsKey(userId), [reel, ...saved.filter((r) => r.id !== reel.id)]);
}

/** The studio video a project came from, if it was made with Remotion. */
export const reelOf = (project: { id: string; versions: { label: string }[] }) =>
  project.versions.some((v) => v.label === "Remotion" || v.label === "Export") ? project.id.replace(/^reel-/, "") : null;

/** The videos made in the studio, kept in this browser and saved as they change. */
export function useReels(userId: string) {
  const [reels, setReels] = useState<Reel[] | null>(null);
  const [failed, setFailed] = useState(false);
  const current = useRef<Reel[]>([]);

  useEffect(() => {
    let live = true;
    load<unknown>(reelsKey(userId))
      .catch(() => { setFailed(true); return undefined; })
      .then((saved) => {
        if (!live) return;
        current.current = parseReels(saved);
        setReels(current.current);
      });
    return () => { live = false; };
  }, [userId]);

  function change(next: Reel[]) {
    current.current = next;
    setReels(next);
    save(reelsKey(userId), next).then(() => setFailed(false), () => setFailed(true));
  }

  return {
    reels, failed,
    add: (reel: Reel) => change([reel, ...current.current]),
    update: (reel: Reel) => change(current.current.map((r) => (r.id === reel.id ? { ...reel, updatedAt: Date.now() } : r))),
    remove: (id: string) => change(current.current.filter((r) => r.id !== id)),
  };
}
