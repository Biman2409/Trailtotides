/**
 * Trek The Himalayas: which of their pages is which adventure of ours, and how to read one.
 * scripts/operators/refresh.mjs does the reading: public trek pages their robots.txt allows, one at
 * a time, slowly, with no login, forms or bookings. If their server turns us away we stop there.
 *
 * Everything is read from the page's own data: the fee from its schema.org offer, GST from the
 * price line, add-ons with their GST, every open batch, and the cost terms (inclusions/exclusions).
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
  // Every batch still open (full, closed and cancelled ones left out), from today on
  const seen = new Set(), dep = new Set();
  for (const m of u.matchAll(/"departureId":(\d+),"startDate":"(\d{4}-\d{2}-\d{2})T[^"]*","endDate":"[^"]*"[\s\S]{0,700}?"mannualStatus":(null|"[^"]*")[\s\S]{0,200}?"autoStatus":(null|"[^"]*")/g)) {
    if (seen.has(m[1])) continue; seen.add(m[1]);
    if (/full|closed|cancel/i.test(m[3] + m[4]) || m[2] < today) continue;
    dep.add(m[2]);
  }
  const departures = [...dep].sort();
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
    batches: [...new Set(departures.map((d) => `${MONTHS[+d.slice(5, 7) - 1]} ${d.slice(0, 4)}`))], departures,
    startEnd, addOns, addOnsPlusGst: true, transportRoute,
    cloakroom: included.some((s) => /cloak ?room/i.test(s)) || /Complimentary cloakroom/i.test(T) ? true : undefined,
    included, notIncluded, url, checkedAt: today,
  };
}
