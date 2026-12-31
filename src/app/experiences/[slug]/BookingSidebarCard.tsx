"use client";

import { ChevronRight, Clock3, Sparkles } from "lucide-react";
import type { SeasonUrgency } from "@/lib/seasonUrgency";
import dynamic from "next/dynamic";

// Off for now (QUOTE_REQUESTS): not worth every visitor's download
const QuoteRequestButton = dynamic(() => import("./QuoteRequestButton"));
import { openOperator } from "@/lib/outbound";
import { OPEN_COMPARE_EVENT } from "./OperatorsSection";
import { MAX_COMPARE } from "@/lib/operatorCompare";
import { possessive } from "@/lib/utils";

interface Props {
  priceFrom?: string;
  /** True when priceFrom is the full trip (fee, GST and transport), not just the trek fee */
  priceIsFull?: boolean;
  /** "GST included, transport from Dehradun" */
  priceNote?: string;
  /** "12 Nov 2026": when that price was read */
  priceChecked?: string;
  operatorCount: number;
  operatorWebsite?: string;
  slug?: string;
  operatorName?: string;
  hasVerifiedOperator?: boolean;
  seasonUrgency: SeasonUrgency | null;
  nextDeparture?: string | null;
  /** The adventure and its verified operators, for "Get quotes" */
  quote?: { slug: string; name: string; operators: string[] };
}

// Season timing as one quiet line, not a coloured badge
function UrgencyNote({ urgency }: { urgency: SeasonUrgency }) {
  if (urgency.kind === "ending") {
    return (
      <p className="flex items-center gap-1.5 text-[13px]" style={{ color: "#e0684f" }}>
        <Clock3 className="w-3.5 h-3.5 shrink-0" />
        {urgency.weeksLeft} week{urgency.weeksLeft !== 1 ? "s" : ""} left in season
      </p>
    );
  }
  if (urgency.kind === "upcoming") {
    return (
      <p className="flex items-center gap-1.5 text-[13px]" style={{ color: "var(--text-secondary)" }}>
        <Sparkles className="w-3.5 h-3.5 shrink-0" />
        Season opens in {urgency.weeksUntil} week{urgency.weeksUntil !== 1 ? "s" : ""}
      </p>
    );
  }
  return null;
}

export default function BookingSidebarCard({ slug, priceFrom, priceIsFull, priceNote, priceChecked, operatorCount, operatorWebsite, operatorName, hasVerifiedOperator, seasonUrgency, nextDeparture, quote }: Props) {
  // The primary CTA stays neutral when there's a choice: it leads to the
  // comparison, not to whichever operator happens to be cheapest. Only a
  // sole operator gets booked directly.
  const bookDirect = operatorCount === 1 && !!operatorWebsite;

  // No operators yet: the useful next step is a similar adventure that has some
  const noOperators = operatorCount === 0;

  const handleBook = () => {
    if (noOperators) {
      document.getElementById("similar")?.scrollIntoView({ behavior: "smooth" });
    } else if (bookDirect) {
      openOperator({ url: operatorWebsite!, operator: operatorName ?? "Operator", source: "sidebar", slug });
    } else {
      // Straight into the side-by-side comparison, with the section scrolled into view behind it
      document.getElementById("book-this-adventure")?.scrollIntoView({ behavior: "smooth" });
      window.dispatchEvent(new Event(OPEN_COMPARE_EVENT));
    }
  };

  // Calm style: a thin-bordered card, the price, quiet details, one solid pill
  return (
    <div className="rounded-2xl p-4" style={{ border: "1px solid var(--border-default)", background: "var(--bg-surface)" }}>
      {priceFrom ? (
        <div>
          <p className="text-[12px] tracking-[0.1em] lowercase" style={{ color: "var(--text-secondary)", fontVariant: "small-caps" }}>from</p>
          <p className="text-[24px] leading-tight font-medium tracking-[-0.01em]" style={{ color: "var(--text-primary)" }}>{priceFrom}</p>
          {/* Says what the number is, so it reads the same as the top of the Where to book list */}
          <p className="text-[13px] mt-0.5" style={{ color: "var(--text-secondary)" }}>
            {priceIsFull ? "Full trip" : "Trek fee"}{operatorName && operatorCount > 1 ? ` with ${operatorName}` : ""}
          </p>
          {(priceNote || priceChecked) && (
            <p className="text-[12.5px] mt-0.5 leading-snug" style={{ color: "var(--text-tertiary)" }}>
              {[priceNote, priceChecked ? `checked ${priceChecked}` : ""].filter(Boolean).join(" · ")}
            </p>
          )}
        </div>
      ) : (
        <div>
          <p className="text-[15px] font-medium" style={{ color: "var(--text-primary)" }}>{noOperators ? "No operators listed yet" : "Contact for pricing"}</p>
          {noOperators && <p className="text-[13px] mt-0.5" style={{ color: "var(--text-secondary)" }}>We&apos;re adding operators for this adventure.</p>}
        </div>
      )}

      {(operatorCount > 0 || nextDeparture || seasonUrgency) && (
        <div className="mt-3 pt-2.5 space-y-0.5" style={{ borderTop: "1px solid var(--border-subtle)" }}>
          {(operatorCount > 0 || hasVerifiedOperator) && (
            <p className="text-[13px]" style={{ color: "var(--text-secondary)" }}>
              {operatorCount} operator{operatorCount !== 1 ? "s" : ""}
              {hasVerifiedOperator && <> · <span style={{ color: "#3fa877" }}>listing checked</span></>}
            </p>
          )}
          {nextDeparture && <p className="text-[13px]" style={{ color: "var(--text-secondary)" }}>Next departure {nextDeparture}</p>}
          {seasonUrgency && <UrgencyNote urgency={seasonUrgency} />}
        </div>
      )}

      <div className="mt-3 flex flex-col gap-2">
        <button
          onClick={handleBook}
          className="w-full h-11 flex items-center justify-center gap-1.5 rounded-full text-[#1c1814] text-[14px] font-medium transition-colors bg-[#ff5100] hover:bg-[#e64900]"
        >
          {noOperators ? "See similar adventures" : bookDirect && operatorName
            ? `Book on ${possessive(operatorName)} site`
            : operatorCount > MAX_COMPARE ? "Pick operators to compare" : operatorCount > 1 ? `Compare ${operatorCount} operators` : "See operators"}
          <ChevronRight className="w-4 h-4" />
        </button>
        {quote && <QuoteRequestButton {...quote} />}
      </div>
    </div>
  );
}
