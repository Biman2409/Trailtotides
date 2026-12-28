/**
 * Reads the sheet an operator fills in for us (feed-template.csv, or a Google Sheet published as
 * CSV): one row per batch. Trek details (fee, inclusions…) go on the trek's first row and may be
 * left blank after it. This is the route for operators whose sites don't let scripts read them.
 */
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export function parseCsv(text) {
  const rows = [];
  let row = [], cell = "", q = false;
  const s = text.replace(/^\uFEFF/, "");
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (q) {
      if (c !== '"') cell += c;
      else if (s[i + 1] === '"') { cell += '"'; i++; }
      else q = false;
    } else if (c === '"') q = true;
    else if (c === ",") { row.push(cell); cell = ""; }
    else if (c === "\n") { row.push(cell); rows.push(row); row = []; cell = ""; }
    else if (c !== "\r") cell += c;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  return rows.map((r) => r.map((c) => c.trim())).filter((r) => r.some(Boolean));
}

/** "9500", "₹9,500", "Rs. 9,500" → 9500. Blank → undefined. Anything else is an error, not a guess */
function money(v, where) {
  if (!v) return undefined;
  const m = /^(?:₹|Rs\.?|INR)?\s*([\d,]+)(?:\.0+)?$/i.exec(v);
  if (!m) throw new Error(`${where}: "${v}" is not an amount`);
  return Number(m[1].replace(/,/g, ""));
}

/** 2027-01-09 or 09/01/2027 (day first, as in India), and a real day of the calendar */
function isoDate(v, where) {
  const b = /^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/.exec(v);
  const iso = /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : b ? `${b[3]}-${b[2].padStart(2, "0")}-${b[1].padStart(2, "0")}` : "";
  const d = new Date(`${iso}T00:00:00Z`);
  if (!iso || Number.isNaN(+d) || d.toISOString().slice(0, 10) !== iso) throw new Error(`${where}: "${v}" is not a date`);
  return iso;
}

/** The sheet as { slug: { offer } | { error } }, the shape a website reading has */
export function readFeed(csv, { today, slugs }) {
  const [head, ...rows] = parseCsv(csv);
  const keys = (head ?? []).map((h) => h.toLowerCase().replace(/\s+/g, "_"));
  for (const k of ["trek", "start_date", "status", "fee", "gst_percent"]) if (!keys.includes(k)) throw new Error(`the sheet has no "${k}" column`);
  const out = {}, byTrek = new Map();
  rows.forEach((r, i) => {
    const o = Object.fromEntries(keys.map((k, c) => [k, r[c] ?? ""]));
    o._row = `row ${i + 2}`;
    if (!o.trek) throw new Error(`${o._row}: no trek`);
    byTrek.set(o.trek, [...(byTrek.get(o.trek) ?? []), o]);
  });
  for (const [slug, list] of byTrek) {
    if (slugs && !slugs.has(slug)) { out[slug] = { error: "not an adventure on the site" }; continue; }
    try {
      const pick = (k) => {
        const vals = [...new Set(list.map((o) => o[k]).filter(Boolean))];
        if (vals.length > 1) throw new Error(`two values for ${k}: ${vals.join(" and ")}`);
        return vals[0] ?? "";
      };
      const amt = (k) => money(pick(k), k);
      const lines = (k) => pick(k).split(/\s*;\s*|\n/).map((s) => s.trim()).filter(Boolean);
      const open = new Set(), seats = {};
      for (const o of list) {
        if (!o.start_date) continue;
        const d = isoDate(o.start_date, o._row);
        if (!/^(open|full|cancelled|canceled)$/i.test(o.status)) throw new Error(`${o._row}: status must be open, full or cancelled`);
        if (o.seats_left && !/^\d+$/.test(o.seats_left)) throw new Error(`${o._row}: seats_left "${o.seats_left}" is not a number`);
        if (!/^open$/i.test(o.status) || o.seats_left === "0" || d < today) continue;
        open.add(d);
        if (o.seats_left) seats[d] = Number(o.seats_left);
      }
      const feeBase = amt("fee");
      if (!feeBase) throw new Error("no fee");
      const gst = pick("gst_percent");
      if (!/^\d+(\.\d+)?%?$/.test(gst)) throw new Error("gst_percent must be a number, 0 if none");
      const gstRate = parseFloat(gst) / 100;
      const departures = [...open].sort(), included = lines("included"), notIncluded = lines("not_included");
      const addOns = Object.fromEntries([["transport", "transport"], ["offloading", "offloading"], ["insurance", "insurance"], ["singleTent", "single_tent"]].map(([k, col]) => [k, amt(col)]).filter(([, v]) => v));
      out[slug] = { offer: {
        listedAs: pick("trek_name") || slug, days: amt("days"), groupSize: amt("group_size"),
        feeBase, gstRate, feeTotal: Math.round(feeBase * (1 + gstRate)),
        batches: [...new Set(departures.map((d) => `${MONTHS[+d.slice(5, 7) - 1]} ${d.slice(0, 4)}`))], departures, seats,
        startEnd: pick("start_end") || undefined,
        addOns, addOnsPlusGst: /^y/i.test(pick("add_ons_plus_gst")), transportRoute: pick("transport_route") || undefined,
        cloakroom: included.some((s) => /cloak ?room/i.test(s)) || undefined,
        included, notIncluded, url: pick("url") || undefined, checkedAt: today,
      } };
    } catch (e) { out[slug] = { error: e.message }; }
  }
  return out;
}
