"use client";

import { useEffect, useRef } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { noteHistoryMove } from "@/lib/explorePlace";

/**
 * Scrolls to top on every page navigation, UNLESS the URL asks for a place on the page: a #section,
 * or a ?scroll= param (used by the explore page to scroll to a specific card). Going back or
 * forward returns to where you were reading.
 */
export default function NavigationScrollReset() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const isFirst = useRef(true);
  const wentBack = useRef(false);

  useEffect(() => {
    const onPop = (e: PopStateEvent) => { wentBack.current = true; noteHistoryMove(e.state); };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);

  useEffect(() => {
    // Skip the very first render (page is already at top on initial load)
    if (isFirst.current) {
      isFirst.current = false;
      return;
    }
    const back = wentBack.current;
    wentBack.current = false;
    if (back || window.location.hash.length > 1) return;
    // If the explore page wants to scroll to a specific card, let it handle it
    if (searchParams.get("scroll")) return;
    window.scrollTo({ top: 0, behavior: "instant" });
  }, [pathname, searchParams]);

  return null;
}
