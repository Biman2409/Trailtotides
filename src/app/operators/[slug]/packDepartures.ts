import type { Departure } from "@/app/experiences/[slug]/DepartureCalendar";

/** One start date, packed small: [date, trek slug, price, days, seats left]. A big operator has 1,000+ */
export type PackedDeparture = [string, string, number | null, number | null, (number | null)?];
export type TrekRef = { name: string; url?: string; checked?: string };

/** Departure objects to the packed form OperatorDepartures unpacks: each trek's name and link once */
export function packDepartures(departures: Departure[]): { treks: Record<string, TrekRef>; dates: PackedDeparture[] } {
  const treks: Record<string, TrekRef> = {};
  const dates: PackedDeparture[] = [];
  for (const d of departures) {
    if (!d.trekSlug) continue;
    treks[d.trekSlug] ??= { name: d.trek ?? d.trekSlug, ...(d.url ? { url: d.url } : {}), ...(d.checked ? { checked: d.checked } : {}) };
    const row: PackedDeparture = [d.date, d.trekSlug, d.price ?? null, d.days ?? null];
    if (d.seats !== undefined) row.push(d.seats);
    dates.push(row);
  }
  return { treks, dates };
}
