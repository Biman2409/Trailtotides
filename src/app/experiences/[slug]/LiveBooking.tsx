"use client";

import { useMemo, useState } from "react";
import { RefreshCw } from "lucide-react";
import BookTabs from "./BookTabs";
import OperatorsSection from "./OperatorsSection";
import DepartureCalendar from "./DepartureCalendar";
import type { OperatorCardData } from "./OperatorCard";
import type { LiveResult } from "@/lib/operatorLive";
import { departuresOf } from "@/lib/departures";
import { fullTripCost } from "@/lib/operatorOffer";
import { shortDate } from "@/lib/operatorCompare";
import { openOperator } from "@/lib/outbound";
import { track } from "@/lib/analytics";
import { priceChange } from "@/lib/tripPlanning";
import { inr, possessive } from "@/lib/utils";

type Ok = Extract<LiveResult, { status: "ok" }>;
type State = { step: "idle" | "checking" | "failed" | "busy" | "unsure" } | { step: "ok"; live: Ok };

/**
 * "Where to book", with a button that reads the operator's page now. What comes back replaces that
 * operator's price, dates and seats in both the list and the calendar, and a line says how far the price
 * has moved and when it was read.
 */
export default function LiveBooking({ operators, slug, trekName, today, bookableFrom, liveOperator }: {
  operators: OperatorCardData[];
  slug: string;
  trekName: string;
  today: string;
  bookableFrom: string;
  /** The operator that can be checked now, when this trek has one */
  liveOperator?: string;
}) {
  const [state, setState] = useState<State>({ step: "idle" });
  const live = state.step === "ok" ? state.live : undefined;

  const shown = useMemo(
    () => live ? operators.map((o) => o.name === live.operator ? { ...o, offer: live.offer, priceFrom: live.offer.feeBase ? inr(live.offer.feeBase) : o.priceFrom, priceCheckedAt: live.offer.checkedAt } : o) : operators,
    [operators, live],
  );
  const departures = useMemo(() => shown.flatMap((o) => departuresOf(o)), [shown]);
  const upcoming = departures.filter((d) => d.date >= bookableFrom).length;

  const before = operators.find((o) => o.name === liveOperator);

  async function check() {
    setState({ step: "checking" });
    let next: State = { step: "failed" };
    try {
      const r = await fetch(`/api/operator-live?slug=${encodeURIComponent(slug)}`);
      const d = (await r.json()) as LiveResult | { status: "busy" };
      if (d.status === "ok") next = { step: "ok", live: d };
      else if (d.status === "busy" || d.status === "unsure") next = { step: d.status };
    } catch { /* stays "failed" */ }
    setState(next);
    track("live_price_check", { slug, result: next.step });
  }

  const visit = () => { const url = before?.offer?.url ?? before?.website; if (url && liveOperator) openOperator({ url, operator: liveOperator, source: "compare", slug }); };

  let line: React.ReactNode = null;
  if (liveOperator && live && before?.offer) {
    const change = priceChange(fullTripCost(before.offer), fullTripCost(live.offer));
    const time = new Date(live.at).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" });
    line = (
      <>
        <b className="font-semibold" style={{ color: change?.startsWith("down") ? "var(--accent-green)" : "var(--text-primary)" }}>
          {change ? `Price ${change}${before.offer.checkedAt ? ` since ${shortDate(before.offer.checkedAt)}` : ""}` : "Price unchanged"}
        </b>
        {" · "}Updated {time}
      </>
    );
  } else if (liveOperator && state.step !== "idle" && state.step !== "checking") {
    line = (
      <>
        {state.step === "busy" ? "Lots of checks right now. Try again in a few minutes, or " : state.step === "unsure" ? `${possessive(liveOperator)} page has changed in a way we can't confirm. For the current price, ` : `We couldn't reach ${possessive(liveOperator)} page just now. The details below are from our last check. You can also `}
        <button type="button" onClick={visit} className="font-semibold underline underline-offset-2" style={{ color: "var(--accent-ink)" }}>see their site</button>.
      </>
    );
  }

  // Sits inside that operator's card in the list, and above the calendar, whose seats it also updates
  const row = liveOperator && (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
      <p className={state.step === "idle" ? "sr-only" : "flex-1 basis-[220px] text-[13px] leading-[1.5]"} style={{ color: "var(--text-secondary)" }} aria-live="polite">
        {state.step === "checking" ? `Reading ${possessive(liveOperator)} page…` : line}
      </p>
      {!live && (
        <button
          type="button"
          onClick={check}
          disabled={state.step === "checking"}
          className="shrink-0 inline-flex items-center gap-1.5 min-h-10 text-[13.5px] font-semibold disabled:opacity-60"
          style={{ color: "var(--accent-ink)" }}
        >
          <RefreshCw className={`w-4 h-4 ${state.step === "checking" ? "motion-safe:animate-spin" : ""}`} aria-hidden />
          {state.step === "checking" ? "Checking" : state.step === "idle" ? "Check latest price and seats" : "Try again"}
        </button>
      )}
    </div>
  );

  return (
    <BookTabs
      operatorCount={shown.length}
      dateCount={upcoming}
      operators={<OperatorsSection operators={shown} slug={slug} today={today} live={liveOperator ? { operator: liveOperator, row } : undefined} />}
      dates={upcoming > 0 ? (
        <div className="space-y-4">
          {row && <div className="rounded-xl px-4 py-2.5" style={{ border: "1px solid var(--border-default)", background: "var(--bg-surface)" }}>{row}</div>}
          <DepartureCalendar departures={departures} slug={slug} today={today} bookableFrom={bookableFrom} trekName={trekName} />
        </div>
      ) : undefined}
    />
  );
}
