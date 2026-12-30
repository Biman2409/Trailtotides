"use client";

import { useEffect, useSyncExternalStore } from "react";

// Stories you've liked, kept in this browser: a personal list to come back to. StoryLikeButton also
// saves each like with us, for the number next to the heart, and members' likes reach the author.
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

// ── How many likes each story has, asked for once however many hearts are on the page ──

let counts: Record<string, number> = {}, asked = false;
const COUNTED = "ttt:story-counts";
export function setStoryLikes(slug: string, likes: number) {
  counts = { ...counts, [slug]: Math.max(0, likes) };
  window.dispatchEvent(new Event(COUNTED));
}
function onCounts(onChange: () => void) {
  window.addEventListener(COUNTED, onChange);
  return () => window.removeEventListener(COUNTED, onChange);
}

/** Undefined until we know */
export function useStoryLikes(slug: string): number | undefined {
  useEffect(() => {
    if (asked) return;
    asked = true;
    fetch("/api/stories/like").then((r) => (r.ok ? r.json() : Promise.reject())).then((d) => {
      // A heart tapped while we were asking has the newer number
      counts = { ...d.likes, ...counts };
      window.dispatchEvent(new Event(COUNTED));
    }).catch(() => { asked = false; });
  }, []);
  return useSyncExternalStore(onCounts, () => counts[slug], () => undefined);
}
