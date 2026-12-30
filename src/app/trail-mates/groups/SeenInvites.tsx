"use client";

import { useEffect } from "react";
import { seenInvites } from "../actions";

/** Clears the number on Groups once the invites have been on screen. They stay in the list. */
export default function SeenInvites() {
  useEffect(() => { seenInvites().then(() => window.dispatchEvent(new Event("ttt:mates"))).catch(() => {}); }, []);
  return null;
}
