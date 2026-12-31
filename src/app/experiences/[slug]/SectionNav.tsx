"use client";

import { useEffect, useRef, useState } from "react";
import { OPEN_SECTION_EVENT } from "./AccordionSection";
const NAV_ITEMS = [
  { id: "overview", label: "Overview" },
  { id: "safety", label: "Safety" },
  { id: "suitability", label: "Suitability" },
  { id: "dates", label: "Dates" },
  { id: "book-this-adventure", label: "Book" },
  { id: "community", label: "Reviews" },
  { id: "faq", label: "FAQ" },
];

// A section counts as the one being read once its top passes this line: just under the
// navbar and this menu (64px + ~45px on phones, 80px + ~53px on desktop), with a little slack
const READING_LINE_PX = 160;

export default function SectionNav({ hasFaq = false, hasDates = false }: { hasFaq?: boolean; hasDates?: boolean }) {
  // The FAQ exists only for adventures without a trek guide; Dates only when operators list start dates
  const items = NAV_ITEMS.filter((item) => (item.id !== "faq" || hasFaq) && (item.id !== "dates" || hasDates));
  const [active, setActive] = useState(items[0].id);
  const navRef = useRef<HTMLElement>(null);
  // Where the orange rule sits: it slides to the active item
  const [rule, setRule] = useState<{ left: number; width: number } | null>(null);
  // After a tap on the menu, the tapped item stays marked while the page scrolls and the section
  // opens: measuring mid-jump (or when the jump stops a little short) would mark the one above it
  const lockUntil = useRef(0);

  // The active item is the last section whose top has scrolled past the reading line. Measured
  // on every scroll (once per frame) rather than with an observer, so a jump straight to a
  // section, or a section opening and closing, always lands on the right item
  useEffect(() => {
    let frame = 0;
    const update = () => {
      frame = 0;
      if (Date.now() < lockUntil.current) return;
      let current = items[0].id;
      for (const { id } of items) {
        const el = document.getElementById(id);
        if (el && el.getBoundingClientRect().top <= READING_LINE_PX) current = id;
      }
      setActive(current);
    };
    const onScroll = () => { if (!frame) frame = requestAnimationFrame(update); };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      if (frame) cancelAnimationFrame(frame);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hasFaq, hasDates]);

  useEffect(() => {
    const nav = navRef.current;
    if (!nav) return;
    const place = () => {
      const link = nav.querySelector<HTMLElement>(`a[href="#${active}"]`);
      if (link) setRule({ left: link.offsetLeft, width: link.offsetWidth });
    };
    place();
    // The labels change width when the font arrives or the screen turns
    const watch = new ResizeObserver(place);
    for (const a of nav.querySelectorAll("a")) watch.observe(a);
    return () => watch.disconnect();
  }, [active, hasFaq, hasDates]);

  // On phones the menu scrolls sideways: keep the active item in view
  useEffect(() => {
    const link = navRef.current?.querySelector<HTMLElement>(`a[href="#${active}"]`);
    const nav = navRef.current;
    if (!link || !nav || nav.scrollWidth <= nav.clientWidth) return;
    nav.scrollTo({ left: link.offsetLeft - nav.clientWidth / 2 + link.offsetWidth / 2, behavior: "smooth" });
  }, [active]);

  // Calm style: plain text links, the active one marked by a thin orange rule. Sticky under the
  // navbar at every size, so phones can jump to Book or Reviews without scrolling the whole page
  return (
    <div
      className="sticky top-16 z-30"
      style={{ background: "var(--bg-page)", borderBottom: "1px solid var(--border-subtle)" }}
    >
      <div className="max-w-7xl mx-auto px-5 lg:px-8">
        <nav ref={navRef} aria-label="On this page" className="relative flex items-center gap-6 lg:gap-8 overflow-x-auto no-scrollbar -mx-5 px-5 lg:mx-0 lg:px-0">
          {items.map(({ id, label }) => {
            const isActive = active === id;
            return (
              <a
                key={id}
                href={`#${id}`}
                // Opens the section if it's collapsed, so jumping to it shows its details
                onClick={() => {
                  lockUntil.current = Date.now() + 1200;
                  setActive(id);
                  window.dispatchEvent(new CustomEvent(OPEN_SECTION_EVENT, { detail: id }));
                }}
                aria-current={isActive ? "true" : undefined}
                className="relative py-3 lg:py-4 text-[14px] whitespace-nowrap transition-colors duration-200"
                style={{ color: isActive ? "var(--text-primary)" : "var(--text-tertiary)" }}
              >
                {label}
              </a>
            );
          })}
          {rule && (
            <span
              aria-hidden
              className="absolute left-0 bottom-0 h-[2px] rounded-full bg-[#ff5100] motion-safe:transition-[transform,width] duration-300 ease-out"
              style={{ width: rule.width, transform: `translateX(${rule.left}px)` }}
            />
          )}
        </nav>
      </div>
    </div>
  );
}
