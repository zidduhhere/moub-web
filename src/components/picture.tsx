"use client";

import { useEffect, useState } from "react";
import { load } from "./store";

/** An object URL for a stored picture: undefined while loading, null if it's gone. */
export function usePicture(key: string | null) {
  const [found, setFound] = useState<{ key: string; url: string | null; blob: Blob | null }>();
  useEffect(() => {
    if (!key) return;
    let url: string | null = null;
    let live = true;
    load<Blob>(key)
      .catch(() => undefined)
      .then((blob) => {
        if (!live) return;
        url = blob ? URL.createObjectURL(blob) : null;
        setFound({ key, url, blob: blob ?? null });
      });
    return () => {
      live = false;
      if (url) URL.revokeObjectURL(url);
    };
  }, [key]);
  return found && found.key === key ? found : undefined;
}

export function Picture({ storageKey, alt, className = "" }: { storageKey: string | null; alt: string; className?: string }) {
  const picture = usePicture(storageKey);
  if (picture?.url) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={picture.url} alt={alt} className={className} />;
  }
  return (
    <span className={`grid min-h-24 place-items-center bg-elevated text-xs text-ink-muted ${className}`}>
      {!storageKey ? "Nothing yet" : picture ? "Not on this device" : "Loading…"}
    </span>
  );
}
