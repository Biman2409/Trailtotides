// An operator's start dates as the calendar shows them. Kept apart from operatorPages.ts, which
// loads the whole catalogue, so the browser can use it too (LiveBooking).
import type { Adventure } from "@/lib/data";
import { fullTripCost, type OperatorOffer } from "@/lib/operatorOffer";
import { parsePrice } from "@/lib/price";
import type { Departure } from "@/app/experiences/[slug]/DepartureCalendar";

type DatedOperator = { name: string; priceFrom: string; website?: string; departureDates?: string[]; offer?: OperatorOffer };

/** One operator's start dates for one adventure, one per day, priced the way the comparison prices them */
export function departuresOf(o: DatedOperator, trek?: Pick<Adventure, "name" | "slug">): Departure[] {
  const dates = [...new Set([...(o.departureDates ?? []), ...(o.offer?.departures ?? [])]
    .map((d) => d.slice(0, 10))
    .filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d)))];
  const fee = (o.offer && fullTripCost(o.offer)) ?? parsePrice(o.priceFrom);
  return dates.map((date) => ({
    date,
    operator: o.name,
    url: o.offer?.url ?? o.website,
    price: Number.isFinite(fee) && fee > 0 ? fee : undefined,
    days: o.offer?.days,
    seats: o.offer?.seats?.[date],
    checked: o.offer?.checkedAt,
    ...(trek ? { trek: trek.name, trekSlug: trek.slug } : {}),
  }));
}
