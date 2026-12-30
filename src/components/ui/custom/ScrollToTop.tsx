"use client";

import { useEffect } from "react";

export default function ScrollToTop() {
  useEffect(() => {
    if (window.location.hash.length <= 1) {
      window.scrollTo({ top: 0, behavior: "instant" });
      return;
    }
    // A link to a part of the page (#comments, #level) keeps its place: sections above it that load
    // late would push it away, so it's held there for a few seconds, or until the reader moves
    const id = decodeURIComponent(window.location.hash.slice(1));
    const hold = new ResizeObserver(() => document.getElementById(id)?.scrollIntoView({ behavior: "instant" }));
    const inputs = ["wheel", "touchstart", "pointerdown", "keydown"];
    const letGo = () => {
      hold.disconnect();
      clearTimeout(timer);
      inputs.forEach((e) => window.removeEventListener(e, letGo));
    };
    const timer = setTimeout(letGo, 5000);
    inputs.forEach((e) => window.addEventListener(e, letGo, { passive: true }));
    hold.observe(document.body);
    return letGo;
  }, []);

  return null;
}
