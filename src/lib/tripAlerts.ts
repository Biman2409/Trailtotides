// "Tell me if this changes" on a trek page: what is remembered when someone asks, and what counts
// as news the next day. Used by /api/watches and the daily alerts job; no email or database here.
import operatorOffers from "@/lib/operatorOffers.json";
import { adventures } from "@/lib/data";
import { fullTripCost, type OperatorOffer } from "@/lib/operatorOffer";
import { FEW_SEATS, offerSeats } from "@/lib/tripPlanning";
import { shortDate } from "@/lib/operatorCompare";
import { inr } from "@/lib/utils";

/** What a watch last saw, per operator: the full price, open dates, and seats on the watched date */
export type Snapshot = Record<string, { price?: number; dates: string[]; few?: boolean }>;

export type Offers = Record<string, OperatorOffer>;

/** Today's offers from the operators shown on this trek */
export function offersFor(slug: string): Offers {
  const a = adventures.find((x) => x.slug === slug);
  const all = (operatorOffers as unknown as Record<string, Offers>)[slug] ?? {};
  return Object.fromEntries((a?.operators ?? []).flatMap((o) => (all[o.name] ? [[o.name, all[o.name]]] : [])));
}

export function snapshot(offers: Offers, today: string, date?: string | null): Snapshot {
  return Object.fromEntries(Object.entries(offers).map(([name, o]) => {
    const cost = fullTripCost(o);
    const seats = date ? offerSeats(o, date, today) : undefined;
    return [name, {
      ...(cost ? { price: Math.round(cost) } : {}),
      dates: (o.departures ?? []).filter((d) => (date ? d === date : d >= today)),
      ...(seats?.few ? { few: true } : {}),
    }];
  }));
}

/** What changed since the last look, one line each. Empty when nothing worth an email did */
export function tripNews(prev: Snapshot, next: Snapshot, date?: string | null): string[] {
  const out: string[] = [];
  for (const [op, now] of Object.entries(next)) {
    const was = prev[op];
    if (!was) { if (now.dates.length || !date) out.push(`${op} now runs this${now.price ? `, ${inr(now.price)}` : ""}`); continue; }
    const wasOpen = was.dates.length > 0, open = now.dates.length > 0;
    if (date && wasOpen !== open) out.push(open ? `${op} has places on ${shortDate(date)} again` : `${op} no longer has places on ${shortDate(date)}`);
    // A price on a date that can't be booked isn't news
    if (was.price && now.price && was.price !== now.price && (!date || open)) out.push(`${op} went from ${inr(was.price)} to ${inr(now.price)}`);
    if (date && open && wasOpen && now.few && !was.few) out.push(`${op} has ${FEW_SEATS} or fewer seats left on ${shortDate(date)}`);
    if (!date) {
      const added = now.dates.filter((d) => !was.dates.includes(d));
      if (added.length) out.push(`${op} added ${added.length === 1 ? shortDate(added[0]) : `${added.length} dates from ${shortDate(added[0])}`}`);
    }
  }
  // An operator that has gone altogether matters when its batch was the one being watched
  if (date) for (const [op, was] of Object.entries(prev)) if (!next[op] && was.dates.length) out.push(`${op} no longer lists ${shortDate(date)}`);
  return out;
}
