/**
 * Shared rules for reading operators' prices, dates and inclusions automatically
 * (scripts/operators/refresh.mjs). Nothing here touches the network except politeFetch.
 *
 * Two promises: we only read what an operator lets robots read, under our own name, and stop when
 * told to; and a bad reading never replaces a good one.
 */

import { signingKey, signRequest } from "../../src/lib/botIdentity.mjs";

/** The name operators see in their logs, and can block in robots.txt */
export const BOT = "TrailToTidesBot";
export const USER_AGENT = `${BOT}/1.0`;

export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
export const todayInIndia = (now = new Date()) => now.toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });

/** The gap in milliseconds this robots.txt asks for between pages (the longest Crawl-delay in it), or 0 */
export const crawlDelay = (txt) => Math.max(0, ...[...txt.matchAll(/^\s*crawl-delay\s*:\s*(\d+(?:\.\d+)?)/gim)].map((m) => Number(m[1]) * 1000));

/** Does this robots.txt let `agent` read `path`? The longest matching rule wins, Allow on a tie */
export function robotsAllows(txt, path, agent = BOT) {
  const groups = [];
  let cur = null, inAgents = false;
  for (const raw of txt.split(/\r?\n/)) {
    const m = /^\s*([A-Za-z-]+)\s*:\s*(.*?)\s*$/.exec(raw.replace(/#.*/, ""));
    if (!m) continue;
    const key = m[1].toLowerCase();
    if (key === "user-agent") {
      if (!inAgents) groups.push((cur = { agents: [], rules: [] }));
      cur.agents.push(m[2].toLowerCase());
      inAgents = true;
    } else {
      inAgents = false;
      if (cur && m[2] && (key === "allow" || key === "disallow")) cur.rules.push({ allow: key === "allow", path: m[2] });
    }
  }
  const own = groups.filter((g) => g.agents.some((a) => a && a !== "*" && agent.toLowerCase().includes(a)));
  const rules = (own.length ? own : groups.filter((g) => g.agents.includes("*"))).flatMap((g) => g.rules);
  let best = { allow: true, len: -1 };
  for (const r of rules) {
    const end = r.path.endsWith("$");
    const body = (end ? r.path.slice(0, -1) : r.path).split("*").map((s) => s.replace(/[.+?^${}()|[\]\\]/g, "\\$&")).join(".*");
    if (!new RegExp(`^${body}${end ? "$" : ""}`).test(path)) continue;
    if (r.path.length > best.len || (r.path.length === best.len && r.allow)) best = { allow: r.allow, len: r.path.length };
  }
  return best.allow;
}

/** The operator's server said no. We stop reading that operator, and never retry another way */
export class Refused extends Error {}

/** One page. Retries a server error or timeout; a refusal (401, 403, 429) is final */
export async function politeFetch(url, { fetchImpl = fetch, tries = 3, wait = 5000, timeout = 30_000 } = {}) {
  let last;
  const key = signingKey();
  for (let i = 0; i < tries; i++) {
    if (i) await sleep(wait * i);
    try {
      const r = await fetchImpl(url, { headers: { "User-Agent": USER_AGENT, "Accept-Language": "en-IN,en", ...(key ? signRequest(url, key) : {}) }, signal: AbortSignal.timeout(timeout) });
      if ([401, 403, 429].includes(r.status)) throw new Refused(`HTTP ${r.status}`);
      if (r.status < 500) return { status: r.status, text: await r.text() };
      last = new Error(`HTTP ${r.status}`);
    } catch (e) {
      if (e instanceof Refused) throw e;
      last = e;
    }
  }
  throw last;
}

const future = (o, today) => (o?.departures ?? []).filter((d) => d >= today);
const rupees = (n) => `₹${n.toLocaleString("en-IN")}`;

/** A fee may move this much between readings before a person has to look at it */
export const MAX_FEE_CHANGE = 0.3;

/**
 * Is a new reading fit to publish? `hold` reasons keep the previous offer; `notes` are published
 * but reported. `prev` is undefined the first time.
 */
export function review(prev, next, today) {
  const hold = [], notes = [];
  if (next.feeBase !== undefined && (!Number.isInteger(next.feeBase) || next.feeBase < 300 || next.feeBase > 1_000_000)) hold.push(`fee ${next.feeBase} is not believable`);
  if (next.gstRate !== undefined && ![0, 0.05, 0.12, 0.18].includes(next.gstRate)) hold.push(`GST ${next.gstRate * 100}% is not a normal rate`);
  if ((next.departures ?? []).some((d) => !/^\d{4}-\d{2}-\d{2}$/.test(d) || Number.isNaN(Date.parse(d)))) hold.push("a start date can't be read");
  if (next.doubt) hold.push(next.doubt);
  if (prev?.feeBase) {
    if (!next.feeBase) hold.push(`the fee has gone (was ${rupees(prev.feeBase)})`);
    else if (Math.abs(next.feeBase - prev.feeBase) / prev.feeBase > MAX_FEE_CHANGE) hold.push(`fee moved from ${rupees(prev.feeBase)} to ${rupees(next.feeBase)}`);
    else if (next.feeBase !== prev.feeBase) notes.push(`fee ${rupees(prev.feeBase)} → ${rupees(next.feeBase)}`);
    if (prev.gstRate !== undefined && next.gstRate === undefined) hold.push("GST is no longer stated");
    if (prev.days && next.days && next.days !== prev.days) notes.push(`${prev.days} → ${next.days} days`);
  }
  if (prev?.included?.length && !next.included?.length) hold.push("the inclusions list can't be found");
  // Dates that vanish are published as gone: an empty calendar is better than a batch nobody can join
  const was = future(prev, today), now = future(next, today);
  const added = now.filter((d) => !was.includes(d)).length, gone = was.filter((d) => !now.includes(d)).length;
  if (added || gone) notes.push(`dates: ${added} added, ${gone} closed or removed`);
  return { hold, notes };
}

/**
 * One operator's run, merged with what we had. A page that failed or was held keeps its previous
 * offer with its old checkedAt, so the site keeps saying when it was really checked.
 * `accept` lists slugs a person has looked at.
 */
export function mergeRun(prevOffers, readings, { today, accept = [] }) {
  const offers = {}, report = { updated: [], unchanged: [], held: [], failed: [], notes: [], abort: null };
  for (const [slug, r] of Object.entries(readings)) {
    const prev = prevOffers[slug];
    if (r.error) { report.failed.push(`${slug}: ${r.error}`); if (prev) offers[slug] = prev; continue; }
    const { hold, notes } = review(prev, r.offer, today);
    if (hold.length && !accept.includes(slug)) { report.held.push(`${slug}: ${hold.join("; ")}`); if (prev) offers[slug] = prev; continue; }
    offers[slug] = r.offer;
    (notes.length ? report.updated : report.unchanged).push(slug);
    if (notes.length) report.notes.push(`${slug}: ${notes.join("; ")}`);
  }
  // Treks we didn't try this time stay as they were
  for (const [slug, o] of Object.entries(prevOffers)) if (!(slug in readings)) offers[slug] = o;

  // A changed page layout shows up as many treks going wrong at once: publish nothing
  const tried = Object.keys(readings).length;
  const bad = report.held.length + report.failed.length;
  const read = Object.keys(readings).filter((s) => !readings[s].error);
  const before = read.reduce((n, s) => n + future(prevOffers[s], today).length, 0);
  const after = read.reduce((n, s) => n + future(readings[s].offer, today).length, 0);
  if (tried >= 5 && bad / tried > 0.3) report.abort = `${bad} of ${tried} pages failed or looked wrong`;
  else if (before >= 20 && after < before * 0.4) report.abort = `open dates fell from ${before} to ${after}`;
  return { offers, report };
}
