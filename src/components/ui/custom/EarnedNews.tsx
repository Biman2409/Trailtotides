"use client";

import { useEffect } from "react";
import { announceEarned } from "@/lib/awardXP";

/** Tells someone what they earned while they were away, on pages about them */
export default function EarnedNews() {
  useEffect(() => { announceEarned(); }, []);
  return null;
}
