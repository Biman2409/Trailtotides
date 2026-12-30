"use client";

import { useSyncExternalStore } from "react";

// Stories you've liked, kept in this browser: a personal list to come back to, not a public count.
// StoryLikeButton also saves members' likes with us, so the author hears about them.
// Every heart and the "Liked" filter read the same list, so they change together.

const PREFIX = "story_liked_";
const CHANGED = "ttt:story-likes";

function read(): string {
  try {
    return Object.keys(localStorage)
      .filter((k) => k.startsWith(PREFIX) && localStorage.getItem(k) === "true")
      .map((k) => k.slice(PREFIX.length)).sort().join(",");
  } catch { return ""; }
}

function subscribe(onChange: () => void) {
  window.addEventListener(CHANGED, onChange);
  window.addEventListener("storage", onChange);
  return () => { window.removeEventListener(CHANGED, onChange); window.removeEventListener("storage", onChange); };
}

export function useLikedStories(): string[] {
  const liked = useSyncExternalStore(subscribe, read, () => "");
  return liked ? liked.split(",") : [];
}

/** False when this browser won't store it */
export function setStoryLiked(slug: string, liked: boolean): boolean {
  try {
    if (liked) localStorage.setItem(PREFIX + slug, "true");
    else localStorage.removeItem(PREFIX + slug);
  } catch { return false; }
  window.dispatchEvent(new Event(CHANGED));
  return true;
}
