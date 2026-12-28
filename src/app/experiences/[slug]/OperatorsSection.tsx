"use client";

import { Fragment, useCallback, useEffect, useRef, useState } from "react";
import { ArrowUpDown, ChevronDown, X } from "lucide-react";
import { type OperatorCardData } from "./OperatorCard";
import OperatorCompare from "./OperatorCompare";
import OperatorListCard from "./OperatorListCard";
import { totalOf, knownFull, sortOps } from "@/lib/operatorRank";
import { MAX_COMPARE, type Rating } from "@/lib/operatorCompare";

/** Other parts of the page (the sidebar and the mobile Book bar) open the comparison with this event */
export const OPEN_COMPARE_EVENT = "ttt:open-compare";

// Google ratings always show; traveller ratings sit beside them once an operator
// has any (from the first one, with their count for weight) and are left out until then.
function travellerRating(op: OperatorCardData, ratings: Record<string, Rating>) {
  return ratings[op.name.trim().toLowerCase()] ?? null;
}

const muted = { color: "var(--text-tertiary)" };

export default function OperatorsSection({ operators, slug, today, live }: {
  operators: OperatorCardData[];
  slug: string;
  today: string;
  /** The operator whose page can be read now, and the row that does it */
  live?: { operator: string; row: React.ReactNode };
}) {
  const [computedRatings, setComputedRatings] = useState<Record<string, Rating>>({});
  const [open, setOpen] = useState(false);
  const [showAll, setShowAll] = useState(false);
  const [selected, setSelected] = useState<string[]>([]);
  const [nudge, setNudge] = useState(false);
  const [detailed, setDetailed] = useState<string | null>(null); // whose details are open
  const barRef = useRef<HTMLDivElement>(null);
  const listed = sortOps(operators);

  useEffect(() => {
    fetch(`/api/operator-ratings?slug=${encodeURIComponent(slug)}`)
      .then(r => r.json())
      .then(d => { if (d.ratings) setComputedRatings(d.ratings); })
      .catch(() => {});
  }, [slug]);

  const toggle = useCallback((name: string) => {
    setSelected((s) => (s.includes(name) ? s.filter((n) => n !== name) : s.length >= MAX_COMPARE ? s : [...s, name]));
    setNudge(false);
  }, []);

  // Opens the comparison on what's ticked; with nothing ticked and few enough operators, on all of
  // them; otherwise asks the reader to tick some first
  const startCompare = useCallback(() => {
    if (operators.length === 1) {
      setSelected([operators[0].name]);
      setOpen(true);
    } else if (selected.length >= 2) {
      setOpen(true);
    } else if (selected.length === 0 && operators.length <= MAX_COMPARE) {
      setSelected(sortOps(operators).map((o) => o.name));
      setOpen(true);
    } else {
      setNudge(true);
      barRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
    }
  }, [selected.length, operators]);

  // The sidebar and mobile Book bar open the comparison straight away, not just scroll to it
  useEffect(() => {
    window.addEventListener(OPEN_COMPARE_EVENT, startCompare);
    return () => window.removeEventListener(OPEN_COMPARE_EVENT, startCompare);
  }, [startCompare]);

  const close = useCallback(() => setOpen(false), []);

  if (operators.length === 0) {
    return <p className="text-black/30 dark:text-white/25 text-xs text-center py-6">No operators listed yet for this adventure.</p>;
  }

  const dialog = open && (
    <OperatorCompare all={listed} selected={selected} onToggle={toggle} ratings={computedRatings} slug={slug} onClose={close} />
  );

  const card = (op: OperatorCardData, lowest: boolean, compare?: React.ComponentProps<typeof OperatorListCard>["compare"]) => (
    <OperatorListCard op={op} slug={slug} today={today} traveller={travellerRating(op, computedRatings)} lowest={lowest} compare={compare}
      open={detailed === op.name} onOpen={() => setDetailed((n) => (n === op.name ? null : op.name))}
      live={live?.operator === op.name ? live.row : undefined} />
  );

  if (operators.length === 1) return <>{dialog}<ul>{card(operators[0], false)}</ul></>;

  // Multiple operators: tick the ones to compare, then open them side by side
  // The cheapest few up front; the rest a tap away, so a trek with a dozen operators stays short
  const SHOWN = 5;
  const hidden = listed.length - SHOWN > 1 ? listed.length - SHOWN : 0;
  // Ticked operators, and the one that can be checked now, stay in view even when the list is folded
  const visible = hidden && !showAll ? listed.filter((o, i) => i < SHOWN || selected.includes(o.name) || o.name === live?.operator) : listed;
  const anyKnown = listed.some(knownFull);
  const lowest = Math.min(...listed.filter((o) => !anyKnown || knownFull(o)).map(totalOf).filter((n) => Number.isFinite(n) && n > 0));
  // Where the fee-only operators start, when the list has both kinds of price
  const firstFeeOnly = anyKnown ? visible.findIndex((o) => !knownFull(o)) : -1;
  const grouped = firstFeeOnly > 0;
  const full = selected.length >= MAX_COMPARE;
  const few = operators.length <= MAX_COMPARE;
  const ready = selected.length >= 2 || (selected.length === 0 && few);

  const prompt = selected.length === 0
    ? few
      ? operators.length === 2 ? "See both side by side" : `See all ${operators.length} side by side, or tick a few`
      : `Tick up to ${MAX_COMPARE} to compare`
    : selected.length === 1 ? "Tick one more to compare"
      : `${selected.length} of ${MAX_COMPARE} picked`;

  return (
    <>
      {dialog}

      <div className="space-y-3">
        <ul className="space-y-3">
          {visible.map((op, i) => {
            const on = selected.includes(op.name);
            return (
              <Fragment key={op.name}>
                {/* Two price groups, each cheapest first: without these headings the prices read as unsorted */}
                {grouped && (i === 0 || i === firstFeeOnly) && (
                  <li className={`text-[13px] ${i > 0 ? "pt-2" : ""}`} style={{ color: "var(--text-secondary)" }}>
                    {i === 0 ? "Full trip price, cheapest first" : "Trek fee only: GST and transport may be extra"}
                  </li>
                )}
                {card(op, totalOf(op) === lowest && (!anyKnown || knownFull(op)), { on, disabled: !on && full, onToggle: () => toggle(op.name) })}
              </Fragment>
            );
          })}
        </ul>
        {hidden > 0 && (
          <button type="button" onClick={() => setShowAll((v) => !v)} aria-expanded={showAll}
            className="-mt-1 inline-flex items-center gap-1 text-[13px] font-semibold" style={{ color: "var(--accent-ink)" }}>
            {showAll ? "Show fewer" : `Show all ${listed.length} operators`}
            <ChevronDown className="w-4 h-4 transition-transform" style={{ transform: showAll ? "rotate(180deg)" : undefined }} />
          </button>
        )}

        {/* The compare bar: sticks to the bottom of the screen while the list is in view, above the
            phone nav bar (about 80px) that shows while the Book bar steps aside for this list. A short
            list fits on screen with the bar right under it, so there it stays put rather than floating
            over the operators */}
        <div ref={barRef} className={`${visible.length > 2 ? "sticky bottom-[calc(env(safe-area-inset-bottom,0px)+88px)] lg:bottom-4" : ""} z-[5] rounded-2xl px-3 py-2.5 flex items-center gap-3 transition-shadow`}
          style={{
            background: "var(--bg-surface)",
            border: `1px solid ${nudge ? "#ff5100" : selected.length ? "rgba(255,81,0,0.45)" : "var(--border-default)"}`,
            boxShadow: selected.length ? "0 8px 24px rgba(0,0,0,0.12)" : undefined,
          }}>
          <div className="min-w-0 flex-1">
            <p className="text-[13px] font-medium leading-tight" style={{ color: nudge ? "var(--accent-ink)" : "var(--text-primary)" }} aria-live="polite">{prompt}</p>
            {selected.length > 0 && (
              <p className="text-[12px] leading-tight mt-0.5 truncate" style={muted}>{selected.join(" · ")}</p>
            )}
          </div>
          {selected.length > 0 && (
            <button type="button" onClick={() => { setSelected([]); setNudge(false); }} aria-label="Clear the ticked operators"
              className="shrink-0 h-9 px-2.5 inline-flex items-center gap-1 rounded-full text-[12.5px] transition-colors hover:bg-black/[0.05] dark:hover:bg-white/[0.07]" style={{ color: "var(--text-secondary)" }}>
              <X className="w-3.5 h-3.5" aria-hidden /><span className="hidden sm:inline">Clear</span>
            </button>
          )}
          <button
            type="button"
            onClick={startCompare}
            aria-disabled={!ready}
            className={`shrink-0 h-10 px-4 inline-flex items-center gap-1.5 rounded-full text-[13.5px] font-semibold transition-colors ${ready ? "text-[#1c1814] bg-[#ff5100] hover:bg-[#e64900]" : "text-[#ff5100]"}`}
            style={ready ? undefined : { border: "1px solid rgba(255,81,0,0.55)", opacity: 0.6 }}
          >
            <ArrowUpDown className="w-4 h-4 shrink-0" aria-hidden />
            {selected.length >= 2 ? `Compare ${selected.length}` : few && selected.length === 0 ? (operators.length === 2 ? "Compare both" : `Compare all ${operators.length}`) : "Compare"}
          </button>
        </div>
      </div>
    </>
  );
}
