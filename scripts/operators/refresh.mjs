/**
 * Usage: node scripts/operators/refresh.mjs [--dry-run] [--only=slug,slug] [--accept=slug,slug]
 *
 * Reads every automatic operator source, checks each reading against the last one, and writes
 * research/offers/<id>.json plus a report (research/offers/refresh-report.md). Then run
 * apply-offers.mjs and build-lead-prices.ts, as .github/workflows/refresh-operators.yml does daily.
 *
 * An operator that refuses us, or whose pages look wrong as a whole, is left exactly as it was and
 * named in the report.
 *
 * Indiahikes (behind Cloudflare) turns away bots it can't verify, so it is not read here yet. Once
 * Cloudflare lists our signed bot (src/lib/botIdentity.mjs) it can be added like the others.
 */
import { readFileSync, writeFileSync, existsSync, mkdirSync } from "node:fs";
import * as bikat from "./bikat.mjs";
import * as tth from "./tth.mjs";
import { readFeed } from "./feed.mjs";
import { crawlDelay, mergeRun, politeFetch, robotsAllows, sleep, todayInIndia, Refused } from "./collect.mjs";

const arg = (k) => process.argv.find((a) => a.startsWith(`--${k}=`))?.split("=")[1]?.split(",").map((s) => s.trim()).filter(Boolean);
const dry = process.argv.includes("--dry-run"), only = arg("only"), accept = arg("accept") ?? [];
const PAUSE = 4000;
const today = todayInIndia();
const slugs = new Set([...readFileSync("src/lib/data.ts", "utf8").matchAll(/slug: "([^"]+)"/g)].map((m) => m[1]));

/** Reads one operator's trek pages, one at a time */
async function readSite({ base, pages, parse, pause = PAUSE }) {
  const { origin } = new URL(base);
  const robots = await politeFetch(`${origin}/robots.txt`);
  if (robots.status !== 200 && robots.status !== 404) throw new Error(`robots.txt: HTTP ${robots.status}`);
  const rules = robots.status === 200 ? robots.text : "";
  // A site asking for more than five minutes between pages is really asking us not to
  const gap = Math.max(pause, crawlDelay(rules));
  if (gap > 300_000) throw new Error("robots.txt asks for too long a gap between pages");
  const out = {};
  for (const [slug, page] of Object.entries(pages)) {
    if (only && !only.includes(slug)) continue;
    const url = base + page;
    if (!robotsAllows(rules, new URL(url).pathname)) { out[slug] = { error: "robots.txt says not to read it" }; continue; }
    await sleep(gap);
    try {
      const r = await politeFetch(url);
      out[slug] = r.status === 200 ? { offer: parse(r.text, url) } : { error: `HTTP ${r.status}` };
    } catch (e) {
      if (e instanceof Refused) throw e; // stop: don't keep knocking
      out[slug] = { error: e.message };
    }
    console.log(`${slug.padEnd(26)} ${out[slug].error ?? `₹${out[slug].offer.feeBase ?? "?"}, ${out[slug].offer.departures.length} open dates`}`);
  }
  return out;
}

async function readSheet(url) {
  const r = await politeFetch(url);
  if (r.status !== 200) throw new Error(`sheet: HTTP ${r.status}`);
  const all = readFeed(r.text, { today, slugs });
  return only ? Object.fromEntries(Object.entries(all).filter(([s]) => only.includes(s))) : all;
}

const sources = [
  { id: "bikat", operator: "Bikat Adventures", read: () => readSite({ base: bikat.BASE, pages: bikat.PAGES, parse: bikat.parse }) },
  { id: "tth", operator: "Trek The Himalayas", read: () => readSite({ base: tth.BASE, pages: tth.PAGES, parse: tth.parse, pause: 8000 }) },
];
// Partner sheets: OPERATOR_FEEDS is a JSON list, [{"id":"indiahikes","operator":"Indiahikes","url":"https://…csv"}].
// It lives in the repository's secrets because anyone with a sheet's address can read it.
for (const f of JSON.parse(process.env.OPERATOR_FEEDS || "[]")) {
  if (!/^[a-z0-9-]+$/.test(f.id) || !f.operator || !/^https:\/\//.test(f.url)) throw new Error("OPERATOR_FEEDS: each entry needs id, operator and an https url");
  sources.push({ id: f.id, operator: f.operator, read: () => readSheet(f.url) });
}

mkdirSync("research/offers", { recursive: true });
const md = [`# Operator refresh, ${today}`, ""];
const changed = [];
let attention = false;
for (const s of sources) {
  const file = `research/offers/${s.id}.json`;
  const prev = existsSync(file) ? JSON.parse(readFileSync(file, "utf8")).offers : {};
  md.push(`## ${s.operator}`, "");
  try {
    const { offers, report } = mergeRun(prev, await s.read(), { today, accept });
    if (report.held.length || report.failed.length || report.abort) attention = true;
    if (report.abort) md.push(`**Nothing published:** ${report.abort}. Their page layout may have changed.`, "");
    else if (!dry) { writeFileSync(file, JSON.stringify({ operator: s.operator, offers }, null, 1) + "\n"); changed.push(file); }
    md.push(`${report.updated.length} changed, ${report.unchanged.length} unchanged, ${report.held.length} held, ${report.failed.length} failed.`, "");
    for (const [title, list] of [["Held for a person to check (old details stay on the site)", report.held], ["Couldn't be read", report.failed], ["Changes", report.notes]])
      if (list.length) md.push(`**${title}**`, "", ...list.map((l) => `- ${l}`), "");
  } catch (e) {
    attention = true;
    md.push(e instanceof Refused ? `**They turned us away (${e.message}).** Nothing changed. Ask them for permission or a sheet; don't work around it.` : `**Couldn't be read:** ${e.message}. Nothing changed.`, "");
  }
}
const text = md.join("\n") + "\n";
writeFileSync("research/offers/refresh-report.md", text);
console.log(`\n${text}`);
if (process.env.GITHUB_OUTPUT) writeFileSync(process.env.GITHUB_OUTPUT, `files=${changed.join(" ")}\nattention=${attention}\n`, { flag: "a" });
