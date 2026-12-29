// Where someone was on Explore: how many cards were open and which one they were at. It's kept on
// the browser-history entry itself, so Back (or a reload) restores that visit, while a fresh click
// on "Explore" still starts at the top. The latest one is also kept for the tab, for the
// "All Adventures" button on adventure pages.

export type ExplorePlace = {
  /** The filters, sort and view, as Explore writes them in its address */
  query: string;
  /** How many cards "Show more" had opened */
  shown: number;
  /** The card they were at, and how far from the top of the screen it sat */
  slug: string | null;
  top: number;
  /** Plain scroll position, for when that card isn't there any more */
  y: number;
};

const LAST = "ttt:explore-place";
const RETURN = "ttt:explore-return";

export function isPlace(p: unknown): p is ExplorePlace {
  const o = p as ExplorePlace | null;
  return !!o && typeof o === "object" && typeof o.query === "string" && Number.isFinite(o.shown)
    && Number.isFinite(o.top) && Number.isFinite(o.y) && (o.slug === null || typeof o.slug === "string");
}

function stored(key: string): ExplorePlace | null {
  try {
    const p: unknown = JSON.parse(sessionStorage.getItem(key) ?? "null");
    return isPlace(p) ? p : null;
  } catch { return null; }
}

export function savePlace(place: ExplorePlace) {
  // Once the next page's address is in, this history entry is no longer Explore's
  if (window.location.pathname !== "/explore") return;
  try {
    // Next.js keeps its own fields in history.state, so add to it rather than replace it
    window.history.replaceState({ ...window.history.state, explorePlace: place }, "");
    sessionStorage.setItem(LAST, JSON.stringify(place));
    sessionStorage.removeItem(RETURN);
  } catch { /* storage off, or too many history updates: Back just works as the browser does it */ }
}

/**
 * Back or Forward was pressed: carry the entry's place over to the page that's about to open.
 * Next.js can clear it from the entry before Explore appears (it does when the page they're
 * leaving was reloaded and Explore has to be fetched again).
 */
export function noteHistoryMove(state: unknown) {
  const p = (state as { explorePlace?: unknown } | null)?.explorePlace;
  try {
    if (isPlace(p)) sessionStorage.setItem(RETURN, JSON.stringify(p));
    else sessionStorage.removeItem(RETURN);
  } catch { /* storage off */ }
}

/** How far down the screen an element sits, ignoring the page's slide-in animation */
export function screenTop(el: HTMLElement): number {
  let y = 0;
  for (let e: HTMLElement | null = el; e; e = e.offsetParent as HTMLElement | null) y += e.offsetTop;
  return y - window.scrollY;
}

/** The place this visit to Explore should open at, if it's a return */
export function placeToRestore(): ExplorePlace | null {
  const here: unknown = window.history.state?.explorePlace;
  const asked = stored(RETURN);
  try { sessionStorage.removeItem(RETURN); } catch { /* storage off */ }
  return isPlace(here) ? here : asked;
}

/** For a link back to Explore: the address to open, or null if they haven't been there in this tab */
export function returnToExplore(): string | null {
  const last = stored(LAST);
  if (!last) return null;
  try { sessionStorage.setItem(RETURN, JSON.stringify(last)); } catch { return null; }
  const p = new URLSearchParams(last.query);
  // ?scroll= also tells NavigationScrollReset not to jump to the top
  if (last.slug) p.set("scroll", last.slug);
  return p.size ? `/explore?${p}` : "/explore";
}
