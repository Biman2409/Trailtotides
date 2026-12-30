"use client";

import { useEffect, useState } from "react";

/** The current year for a copyright line. Pages are built once and kept, so a page made in
 *  December corrects itself in January. */
export default function Year() {
  const [year, setYear] = useState(() => new Date().getFullYear());
  useEffect(() => setYear(new Date().getFullYear()), []);
  return <span suppressHydrationWarning>{year}</span>;
}
