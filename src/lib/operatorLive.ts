// Server only: reads one trek's page on the operator's own site, now, for the "Check latest"
// button. Same reader, manners and checks as the daily refresh (scripts/operators).
import { BASE, PAGES, parse } from "../../scripts/operators/bikat.mjs";
import { politeFetch, Refused, review, robotsAllows, todayInIndia } from "../../scripts/operators/collect.mjs";
import operatorOffers from "@/lib/operatorOffers.json";
import type { OperatorOffer } from "@/lib/operatorOffer";
import { LIVE_OPERATOR, LIVE_SECONDS } from "@/lib/liveOperator";

const OFFERS = operatorOffers as unknown as Record<string, Record<string, OperatorOffer>>;
const pages = PAGES as Record<string, string>;

export type LiveResult =
  | { status: "ok"; operator: string; at: string; offer: OperatorOffer }
  /** We read the page but something looks wrong: send people to the operator instead of guessing */
  | { status: "unsure"; operator: string; at: string }
  | { status: "unavailable" };

const recent = new Map<string, { until: number; result: LiveResult }>();
let refusedUntil = 0;
let robots: { until: number; text: string } | undefined;

export const canCheckLive = (slug: string) => Object.hasOwn(pages, slug) && !!OFFERS[slug]?.[LIVE_OPERATOR];
export const cachedLive = (slug: string, now = Date.now()) => { const c = recent.get(slug); return c && c.until > now ? c.result : undefined; };

/** `fetchImpl` is for the tests */
export async function readLive(slug: string, fetchImpl: typeof fetch = fetch): Promise<LiveResult> {
  const now = Date.now();
  if (now < refusedUntil) return { status: "unavailable" };
  const opts = { fetchImpl, tries: 1, timeout: 12_000 };
  const url = BASE + pages[slug];
  let result: LiveResult;
  try {
    if (!robots || robots.until < now) {
      const r = await politeFetch(new URL("/robots.txt", BASE).href, opts);
      if (r.status !== 200 && r.status !== 404) return { status: "unavailable" };
      robots = { until: now + 6 * 3600_000, text: r.status === 200 ? r.text : "" };
    }
    if (!robotsAllows(robots.text, new URL(url).pathname)) return { status: "unavailable" };
    const page = await politeFetch(url, opts);
    if (page.status !== 200) return { status: "unavailable" };
    const offer = parse(page.text, url) as OperatorOffer;
    const at = new Date().toISOString();
    const { hold } = review(OFFERS[slug]?.[LIVE_OPERATOR], offer, todayInIndia());
    result = hold.length ? { status: "unsure", operator: LIVE_OPERATOR, at } : { status: "ok", operator: LIVE_OPERATOR, at, offer };
  } catch (e) {
    // Turned away: leave them alone for six hours
    if (e instanceof Refused) refusedUntil = now + 6 * 3600_000;
    return { status: "unavailable" };
  }
  recent.set(slug, { until: now + LIVE_SECONDS * 1000, result });
  return result;
}
