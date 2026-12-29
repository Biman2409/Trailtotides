/**
 * Trek The Himalayas: which of their pages is which adventure of ours, and how to read one.
 * scripts/operators/refresh.mjs does the reading: public trek pages their robots.txt allows, one at
 * a time, slowly, with no login, forms or bookings. If their server turns us away we stop there.
 *
 * Everything is read from the page's own data: the fee from its schema.org offer, GST from the
 * price line, add-ons with their GST, and the cost terms (inclusions/exclusions). Start dates and
 * seats come from the calendar visitors see, checked against the batch list in the page's data.
 */
import { todayInIndia } from "./collect.mjs";

export const BASE = "https://trekthehimalayas.com/";

export const PAGES = {
  "kedarkantha-trek": "kedarkantha-trek", "sandakphu-phalut-trek": "sandakphu-trek", "tarsar-marsar-trek": "tarsar-marsar-trek",
  "ali-bedni-bugyal": "ali-bedni-bugyal-trek", "annapurna-base-camp": "annapurna-base-camp-trek", "annapurna-circuit": "annapurna-circuit-trek",
  "bagini-glacier": "bagini-glacier-and-changbang-base-camp", "bali-pass": "bali-pass-trek", "buran-ghati": "buran-ghati-pass-trek",
  "beas-kund": "beas-kund-trek", "bhrigu-lake": "bhrigu-lake-trek", "brahmatal": "brahmatal-trek", "dayara-bugyal": "dayara-bugyal-trek",
  "deoriatal-chandrashila": "chopta-chandrashila-deoria-tal-trek", "everest-base-camp": "everest-base-camp-trek", "gaumukh-tapovan": "gaumukh-tapovan-trek",
  "goechala": "goechala-trek", "hampta-pass": "hampta-pass-trek", "har-ki-dun": "har-ki-dun-trek", "kashmir-great-lakes": "kashmir-great-lakes-trek",
  "kedartal": "kedar-tal-trek", "kuari-pass": "kuari-pass-trek", "markha-valley": "markha-valley-trek", "pin-parvati-pass": "pin-parvati-pass-trek",
  "rupin-pass": "rupin-pass-trek", "valley-of-flowers": "valley-of-flowers-trek", "bajre-dara": "Bajre-Dara-trek", "chandrakhani-pass": "chandrakhani-pass-trek",
  "dodital-darwa-pass": "dodital-darwa-pass-trek", "doodhpathri": "doodhpathri-Trek", "gulabi-kantha": "gulabi-kantha-trek", "kareri-lake": "kareri-lake-trek",
  "khopra-danda": "KhopraRidge", "lobuche-peak": "Lobuche-Peak-Trek", "manaslu-circuit": "manaslu-circuit-trek", "mera-peak": "Mera-Peak-Expedition",
  "panch-kedar": "panchkedar-trek", "pangarchulla-peak": "pangarchulla-peak-trek", "panwali-kantha": "panwali-kantha", "phulara-ridge": "phulara-ridge-trek",
  "pin-bhaba-pass": "pin-bhaba-pass-trek", "pindari-glacier": "pindari-glacier-trek", "ranthan-kharak": "ranthan-kharak-trek", "roopkund": "roopkund-trek",
  "sar-pass": "sar-pass-trek", "satopanth-lake": "Satopanth-Lake-Trek", "surya-top": "surya-top-trek",
};

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const num = (s) => { const n = parseInt(String(s ?? "").replace(/[^\d]/g, ""), 10); return Number.isFinite(n) && n > 0 ? n : undefined; };
const dec = (s) => s.replace(/\\u003c/g, "<").replace(/\\u003e/g, ">").replace(/\\u0026/g, "&").replace(/\\\\r\\\\n|\\r\\n|\\\\n/g, " ").replace(/\\"/g, '"');
const txt = (h) => h.replace(/<br\s*\/?>/g, "\n").replace(/<\/(p|div|li|h\d|span)>/g, "\n").replace(/<[^>]+>/g, " ")
  .replace(/&amp;/g, "&").replace(/&nbsp;/g, " ").replace(/&#x27;|&#39;/g, "'").replace(/&quot;/g, '"').replace(/[ \t]+/g, " ");
const items = (h) => txt(h).split("\n").map((s) => s.trim()).filter((s) => s.length > 2 && !/^\d+\.?$/.test(s));
const cap = (s) => s.replace(/\s+/g, " ").trim().replace(/\.$/, "").replace(/^\w/, (c) => c.toUpperCase());

/**
 * The calendar on the page: a heading per month ("January-2027"), then each batch with its state,
 * such as "Jan 4 – Jan 9 10 Seats Left • Filling Fast", "Jan 13 – Jan 18 Open" or "Full". Some are
 * for one group ("Open Senior Citizen Only", "Open Family With Kids"); those aren't open to
 * everyone, so they're left out. A state we don't know counts as not open.
 */
export function calendar(text) {
  const M = "(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*";
  const flat = text.replace(/\s+/g, " ");
  const marks = [...flat.matchAll(new RegExp(`\\b${M} ?- ?(20\\d{2})(?!\\d)|\\b${M} (\\d{1,2}) ?[–—-] ?${M} \\d{1,2}(?!\\d)`, "g"))];
  const GROUP = /^[\s•(|-]*(?:family|senior|women|ladies|girls|kids|private|corporate|school|[a-z ]{0,30}\bonly\b)/i;
  const open = new Set(), listed = new Set(), seats = {};
  let head;
  marks.forEach((m, k) => {
    if (m[2]) { head = { month: m[1], year: m[2] }; return; }
    // The year comes from the heading, so a batch under another month's heading is left out
    if (!head || head.month !== m[3]) return;
    const rest = flat.slice(m.index + m[0].length, marks[k + 1]?.index).trim();
    const state = /^(?:(Open)|(\d+) ?Seats? Left|Full|Closed|Cancelled|Sold Out|Wait ?list\w*)(?: ?• ?Filling Fast)?/i.exec(rest);
    if (GROUP.test(state ? rest.slice(state[0].length) : rest)) return;
    const d = `${head.year}-${String(MONTHS.indexOf(head.month) + 1).padStart(2, "0")}-${m[4].padStart(2, "0")}`;
    listed.add(d);
    const left = Number(state?.[2] ?? 0);
    if (!state?.[1] && !left) return;
    // The same day again is the list repeated, or a second batch: keep the roomier answer
    if (!open.has(d)) { if (left) seats[d] = left; }
    else if (!left) delete seats[d];
    else if (seats[d] !== undefined) seats[d] = Math.max(seats[d], left);
    open.add(d);
  });
  return { open, listed, seats };
}

export function parse(raw, url) {
  const today = todayInIndia();
  const u = dec(raw);
  const T = raw.replace(/<script[\s\S]*?<\/script>/g, " ").replace(/<[^>]+>/g, "\n").replace(/&amp;/g, "&").replace(/&nbsp;/g, " ").replace(/\s*\n\s*/g, "\n");
  const feeBase = num(/"offers":\{"@type":"Offer","priceCurrency":"INR","price":(\d+)/.exec(u)?.[1]);
  const gm = /\+\s?(\d+(?:\.\d+)?)%\s*GST/.exec(T);
  const gstRate = gm ? Number(gm[1]) / 100 : undefined;
  const fact = (label, re) => new RegExp(label + "\\s*\\n\\s*" + re.source, "i").exec(T)?.[1];
  const altFt = num(fact("Max Altitude", /([\d,]+)\s*ft/));
  const addOns = {}; let transportRoute; const extras = [];
  for (const m of u.matchAll(/"addonName":"([^"]+)","addonDetailsId":\d+,"baseAmount":"(\d+)","totalAmount":([\d.]+),"gstAmount":[\d.]+,"trekId":\d+,"details":"([\s\S]*?)"\}/g)) {
    const name = m[1], base = num(m[2]), det = txt(m[4]);
    if (/insurance/i.test(name)) addOns.insurance = base;
    else if (/transport/i.test(name)) { addOns.transport = base; transportRoute = /Transportation\s+([^\n.]+?)(?:\s*\.|\n|$)/i.exec(det)?.[1]?.trim(); }
    else if (/offload/i.test(name)) addOns.offloading = base;
    else if (/single/i.test(name)) addOns.singleTent = base;
    else extras.push(`${name}: ₹${base?.toLocaleString("en-IN")} + GST`);
  }
  // Every batch in the page's data still open (full, closed and cancelled ones left out), from today on
  const seen = new Set(), dep = new Set();
  for (const m of u.matchAll(/"departureId":(\d+),"startDate":"(\d{4}-\d{2}-\d{2})T[^"]*","endDate":"[^"]*"[\s\S]{0,700}?"mannualStatus":(null|"[^"]*")[\s\S]{0,200}?"autoStatus":(null|"[^"]*")/g)) {
    if (seen.has(m[1])) continue; seen.add(m[1]);
    if (/full|closed|cancel/i.test(m[3] + m[4]) || m[2] < today) continue;
    dep.add(m[2]);
  }
  // What visitors see decides; the data stands in when the calendar isn't in the page we're sent
  const cal = calendar(T.replace(/\n/g, " "));
  const shown = [...cal.open].filter((d) => d >= today);
  const departures = (cal.listed.size ? shown : [...dep]).sort();
  const seats = Object.fromEntries(Object.entries(cal.seats).filter(([d]) => d >= today).sort());
  // The two disagreeing means one of them is being misread: hold it for a person (collect.mjs, review)
  const odd = cal.listed.size && dep.size ? shown.filter((d) => !dep.has(d)).length + [...dep].filter((d) => !cal.open.has(d)).length : 0;
  const doubt = odd > Math.max(3, 0.3 * Math.max(shown.length, dep.size)) ? `the calendar shows ${shown.length} open dates and the page's data ${dep.size}, with ${odd} not matching` : undefined;
  // Cost terms: the "…Inclusion(s)" and "Exclusion(s)" headings, however the page words them
  const inc = /<h4[^>]*>\s*<(b|strong)>[^<]*Inclusions?\s*<\/\1>\s*<\/h4>/i.exec(u);
  const exc = /<h4[^>]*>\s*<(b|strong)>[^<]*Exclusions?\s*<\/\1>\s*<\/h4>/i.exec(u);
  let included = [], notIncluded = [];
  if (inc && exc && exc.index > inc.index) {
    included = items(u.slice(inc.index + inc[0].length, exc.index));
    const rest = u.slice(exc.index + exc[0].length, exc.index + exc[0].length + 6000);
    const stop = rest.search(/<h4|"\]\)<\/script>|<\/script>/);
    notIncluded = items(stop >= 0 ? rest.slice(0, stop) : rest);
  }
  let priceNote = extras.length ? `Other paid extras: ${extras.join("; ")}` : undefined;
  const se = /View Add-ons\nServices (?:from\s*)?([\s\S]{1,60}?)\s+to\s+([\s\S]{1,80}?)\n(?:\.\n)?Join/i.exec(T);
  let startEnd = se ? `${cap(se[1])} to ${cap(se[2])}` : undefined;
  if (startEnd) {
    const parts = startEnd.split(/\s*\|\s*/); startEnd = parts[0];
    if (parts[1] && /includ\w* transport/i.test(parts[1])) priceNote = [priceNote, "Transport included in the fee"].filter(Boolean).join(". ");
  }
  return {
    listedAs: /<title>([^<|]+)/.exec(raw)?.[1]?.replace(/\s*\d{4}.*$/, "").trim(),
    days: num(fact("Duration", /(\d+)\s*days?/)), maxAltM: altFt ? Math.round(altFt * 0.3048) : undefined,
    distanceKm: num(fact("Trekking km", /([\d.]+)\s*km/)), difficulty: /"grade":"([^"]+)"/.exec(u)?.[1],
    feeBase, gstRate, feeTotal: feeBase ? Math.round(feeBase * (1 + (gstRate ?? 0))) : undefined, priceNote,
    batches: [...new Set(departures.map((d) => `${MONTHS[+d.slice(5, 7) - 1]} ${d.slice(0, 4)}`))], departures, seats, doubt,
    startEnd, addOns, addOnsPlusGst: true, transportRoute,
    cloakroom: included.some((s) => /cloak ?room/i.test(s)) || /Complimentary cloakroom/i.test(T) ? true : undefined,
    included, notIncluded, url, checkedAt: today,
  };
}
