"use client";

import { useEffect, useState } from "react";
import type { Adventure } from "@/lib/data";

let all: Adventure[] | null = null;
/** The whole catalogue, fetched the first time something in the browser needs it (about 30 KB) */
export const loadAdventures = async (): Promise<Adventure[]> => (all ??= (await import("@/lib/data")).adventures);

/** The whole catalogue once `needed`; null until it's in. For parts only some visitors see, such as
 *  matches against a profile: importing it directly would make every visitor download it. */
export function useAdventures(needed: boolean): Adventure[] | null {
  const [list, setList] = useState(all);
  useEffect(() => {
    if (!needed || list) return;
    let live = true;
    loadAdventures().then((a) => { if (live) setList(a); }).catch(() => {});
    return () => { live = false; };
  }, [needed, list]);
  return list;
}
