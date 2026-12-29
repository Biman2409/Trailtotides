/**
 * Trek The Himalayas read by a person or by Claude, until their site lets our bot in.
 *
 *   node scripts/operators/tth-readings.mjs --next=10          lists the treks due a reading
 *   node scripts/operators/tth-readings.mjs readings.json      checks the readings and saves the good ones
 *
 * A reading is what the trek page shows, copied as written:
 *   { "brahmatal": { "fee": 11250, "gstPercent": 5, "days": 6,
 *       "batches": [{ "start": "2027-01-08", "status": "9 Seats Left" }, { "start": "2027-01-12", "status": "Full" }] } }
 * "copyDate" is needed when the page came as a stored copy: the day it was retrieved (India time).
 * It becomes the checked date, and a copy over three days old isn't used. List every batch, full ones too. "confirmed": true says a second look at the page agreed with an
 * unusual reading. Inclusions and add-ons aren't re-read; they stay as they were.
 * { "goechala": { "unreadable": "only an October copy" } } notes a try, so it goes to the back of the queue.
 * Then run apply-offers.mjs and build-lead-prices.ts, as refresh-operators.yml does.
 */
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { review, todayInIndia } from "./collect.mjs";
import { BASE, PAGES } from "./tth.mjs";

const FILE = "research/offers/tth.json", TRIED = "research/offers/tth-tried.json";
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const plus = (iso, n) => new Date(Date.parse(iso) + n * 86_400_000).toISOString().slice(0, 10);
const ahead = (o, today) => (o?.departures ?? []).filter((d) => d >= today).sort();

/** Who to read next: up to 40% treks leaving within 45 days, the rest whichever was read or tried longest ago */
export function due(offers, today, n, tried = {}) {
  const last = (s) => [offers[s]?.checkedAt ?? "", tried[s] ?? ""].sort()[1];
  const stale = Object.keys(PAGES).filter((s) => last(s) < today)
    .sort((a, b) => last(a).localeCompare(last(b)) || (ahead(offers[a], today)[0] ?? "9").localeCompare(ahead(offers[b], today)[0] ?? "9"));
  const soon = stale.filter((s) => { const d = ahead(offers[s], today)[0]; return d && d <= plus(today, 45); }).slice(0, Math.ceil(n * 0.4));
  return [...soon, ...stale.filter((s) => !soon.includes(s))].slice(0, n);
}

/** One reading laid over the offer we hold, or the reasons not to use it */
export function applyReading(prev, r, today) {
  if (!prev) return { hold: ["we hold no offer for this trek"] };
  const why = [], open = new Set(), seats = {};
  if (!Number.isInteger(r.fee)) why.push("no fee");
  if (typeof r.gstPercent !== "number") why.push("no GST rate");
  if (!Array.isArray(r.batches)) why.push("no batch list");
  for (const { start, status } of Array.isArray(r.batches) ? r.batches : []) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(start ?? "") || Number.isNaN(Date.parse(start)) || new Date(start).toISOString().slice(0, 10) !== start || start > plus(today, 550)) { why.push(`start date ${start} can't be right`); continue; }
    // Anything after the state, such as "Senior Citizen Only", means it isn't open to everyone
    const m = /^(?:(Open)|(\d+) Seats? Left)(?:\s*•?\s*Filling Fast)?$/i.exec(String(status ?? "").trim());
    if (start < today || !m || m[2] === "0") continue;
    if (!open.has(start)) { if (m[2]) seats[start] = Number(m[2]); }
    else if (m[1]) delete seats[start];
    else if (seats[start] !== undefined) seats[start] = Math.max(seats[start], Number(m[2]));
    open.add(start);
  }
  const read = r.copyDate ?? today;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(read) || read > today || read < plus(today, -3)) why.push(`the copy of the page is from ${read}: too old, or not a date`);
  else if (read < (prev.checkedAt ?? "")) why.push(`we already have a newer reading (${prev.checkedAt})`);
  if (why.length) return { hold: why };
  const departures = [...open].sort();
  const offer = {
    ...prev, days: r.days ?? prev.days, feeBase: r.fee, gstRate: r.gstPercent / 100, feeTotal: Math.round(r.fee * (1 + r.gstPercent / 100)),
    departures, batches: [...new Set(departures.map((d) => `${MONTHS[+d.slice(5, 7) - 1]} ${d.slice(0, 4)}`))], seats, checkedAt: read,
  };
  const { hold, notes } = review(prev, offer, today);
  // Readings pass through a summary, so anything unusual needs a second look at the page
  if (!r.confirmed) {
    if (prev.feeBase && r.fee !== prev.feeBase) hold.push(`fee ${prev.feeBase} → ${r.fee} needs a second look`);
    const before = ahead(prev, today).length;
    if (before >= 5 && departures.length < before * 0.4) hold.push(`open dates fell from ${before} to ${departures.length}: needs a second look`);
  }
  return hold.length ? { hold } : { offer, notes };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const today = todayInIndia(), data = JSON.parse(readFileSync(FILE, "utf8")), tried = existsSync(TRIED) ? JSON.parse(readFileSync(TRIED, "utf8")) : {}, arg = process.argv[2] ?? "";
  if (arg.startsWith("--next")) {
    for (const s of due(data.offers, today, Number(arg.split("=")[1]) || 10, tried)) {
      const o = data.offers[s];
      console.log(`${s}\t${BASE}${PAGES[s]}\tlast read ${o?.checkedAt ?? "never"}, fee ${o?.feeBase ?? "none"}, ${ahead(o, today).length} open dates`);
    }
  } else {
    let saved = 0;
    for (const [slug, r] of Object.entries(JSON.parse(readFileSync(arg, "utf8")))) {
      if (!Object.hasOwn(PAGES, slug)) { console.log(`HELD  ${slug}: not one of our treks`); continue; }
      tried[slug] = today;
      if (r.unreadable) { console.log(`SKIP  ${slug}: ${r.unreadable}`); continue; }
      const { offer, hold, notes } = applyReading(data.offers[slug], r, today);
      if (hold) { console.log(`HELD  ${slug}: ${hold.join("; ")}`); continue; }
      data.offers[slug] = offer; saved++;
      console.log(`SAVED ${slug}: ${notes.join("; ") || "no change"}`);
    }
    if (saved) writeFileSync(FILE, JSON.stringify(data, null, 1) + "\n");
    writeFileSync(TRIED, JSON.stringify(tried, null, 1) + "\n");
    console.log(`${saved} saved`);
  }
}
