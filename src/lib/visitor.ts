"use client";

import { useSyncExternalStore } from "react";

// Likes from people who aren't logged in. The browser makes up a random number the first time, so
// one browser is one like, and remembers which photos it liked. Neither says who anyone is.
// (Liked stories are remembered in lib/storyLikes, for members and visitors alike.)

const ID = "ttt_visitor", LIKED = "ttt_visitor_likes", CHANGED = "ttt:visitor-likes";

/** This browser's number; undefined when it won't store one */
export function visitorId(): string | undefined {
  try {
    let id = localStorage.getItem(ID);
    if (!id) localStorage.setItem(ID, (id = crypto.randomUUID()));
    return id;
  } catch { return undefined; }
}

const read = () => { try { return localStorage.getItem(LIKED) ?? ""; } catch { return ""; } };
function subscribe(onChange: () => void) {
  window.addEventListener(CHANGED, onChange);
  window.addEventListener("storage", onChange);
  return () => { window.removeEventListener(CHANGED, onChange); window.removeEventListener("storage", onChange); };
}

/** The photos this browser has liked while logged out */
export function useVisitorLikes(): string[] {
  return useSyncExternalStore(subscribe, read, () => "").split(",").filter(Boolean);
}

export function setVisitorLiked(id: string, on: boolean) {
  const rest = read().split(",").filter((x) => x && x !== id);
  try { localStorage.setItem(LIKED, (on ? [...rest, id] : rest).slice(-500).join(",")); } catch { return; }
  window.dispatchEvent(new Event(CHANGED));
}
