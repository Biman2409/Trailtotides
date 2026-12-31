"use client";

import { useEffect, useState } from "react";

/** The current year for a copyright line. Pages are built once and kept, so a page made in
 *  December corrects itself in January. */
export default function Year() {
  const now = new Date().getFullYear();
  // A new key after loading draws the number afresh: React otherwise leaves the built page's year in place
  const [loaded, setLoaded] = useState(false);
  useEffect(() => setLoaded(true), []);
  return <span key={loaded ? "now" : "built"} suppressHydrationWarning>{now}</span>;
}
