// Small sums behind the dates on a trek page: seats left, days of leave, the cheapest start each
// week, and the message that shares a batch. Plain functions, so they can be tested on their own.
import { count } from "@/lib/utils";
import type { OperatorOffer } from "@/lib/operatorOffer";
import { inr } from "@/lib/utils";

const DAY = 86_400_000;
const utc = (iso: string) => Date.parse(`${iso}T00:00:00Z`);
export const addDays = (iso: string, n: number) => new Date(utc(iso) + n * DAY).toISOString().slice(0, 10);
export const daysBetween = (from: string, to: string) => Math.round((utc(to) - utc(from)) / DAY);

/** A seat count is only worth showing for a day or two after we read it */
const SEATS_FRESH_DAYS = 2;
export const FEW_SEATS = 5;

/** "Only 3 seats left", "9 seats left", or nothing when the number is missing or old */
export function seatsLeft(seats: number | undefined, checked: string | undefined, today: string): { text: string; few: boolean } | undefined {
  if (seats === undefined || seats < 1 || !checked || daysBetween(checked, today) > SEATS_FRESH_DAYS) return undefined;
  const few = seats <= FEW_SEATS;
  return { few, text: `${few ? "Only " : ""}${seats} ${seats === 1 ? "seat" : "seats"} left` };
}

/** The same, for an operator's offer on one date */
export const offerSeats = (o: OperatorOffer | undefined, date: string, today: string) => seatsLeft(o?.seats?.[date], o?.checkedAt, today);

/** When to leave home and be back for a trip, and how many Monday-to-Friday days that takes */
export function leaveFor(start: string, days: number, travel: number): { leave: string; back: string; weekdays: number } {
  const leave = addDays(start, -travel), back = addDays(start, days - 1 + travel);
  let weekdays = 0;
  for (let d = leave; d <= back; d = addDays(d, 1)) if (new Date(utc(d)).getUTCDay() % 6 !== 0) weekdays++;
  return { leave, back, weekdays };
}

type Priced = { date: string; price?: number };

/** The cheapest start in each week (Monday to Sunday) that has a priced one, soonest first */
export function cheapestByWeek<T extends Priced>(list: T[]): { week: string; best: T & { price: number }; count: number }[] {
  const weeks = new Map<string, { best: T & { price: number }; count: number }>();
  for (const d of [...list].sort((a, b) => a.date.localeCompare(b.date))) {
    if (!d.price) continue;
    const week = addDays(d.date, -((new Date(utc(d.date)).getUTCDay() + 6) % 7));
    const w = weeks.get(week);
    if (!w) weeks.set(week, { best: d as T & { price: number }, count: 1 });
    else { w.count++; if (d.price < w.best.price) w.best = d as T & { price: number }; }
  }
  return [...weeks].map(([week, w]) => ({ week, ...w }));
}

const longDate = (iso: string) => new Date(utc(iso)).toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });

/** A WhatsApp link that shares one batch; the page link opens on that date */
export function whatsappBatch({ trek, operator, date, days, price, seats, pageUrl }: {
  trek: string; operator: string; date: string; days?: number; price?: number; seats?: string; pageUrl: string;
}): string {
  const text = [
    `*${trek}* with ${operator}`,
    `Starts ${longDate(date)}${days ? `, ${count(days, "day")}` : ""}`,
    [price ? `${inr(price)} per person` : "", seats ?? ""].filter(Boolean).join(", "),
    `${pageUrl}?date=${date}#dates`,
  ].filter(Boolean).join("\n");
  return `https://wa.me/?text=${encodeURIComponent(text)}`;
}

/** "up 3.4%" or "down 10%" from one price to another; nothing when it hasn't moved */
export function priceChange(was: number | undefined, now: number | undefined): string | undefined {
  if (!was || !now || Math.round(was) === Math.round(now)) return undefined;
  const pct = Math.abs(now - was) / was * 100;
  return `${now > was ? "up" : "down"} ${pct < 0.1 ? "less than 0.1" : Number(pct.toFixed(1))}%`;
}
