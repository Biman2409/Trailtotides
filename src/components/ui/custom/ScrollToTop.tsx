"use client";

import { useEffect } from "react";

export default function ScrollToTop() {
  useEffect(() => {
    // A link to a part of the page (#comments) keeps its place
    if (window.location.hash.length > 1) return;
    window.scrollTo({ top: 0, behavior: "instant" });
  }, []);

  return null;
}
