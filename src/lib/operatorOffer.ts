// One operator's offer for one adventure, as collected from the operator's own trek page.
// Written by scripts/operators/apply-offers.mjs; every field is optional because operators
// publish different things. The comparison shows a row only when someone has a value for it.
export type OperatorOffer = {
  listedAs: string;
  days?: number;
  maxAltM?: number;
  distanceKm?: number;
  /** The operator's own grade, as written (e.g. "Easy · BRS 2") */
  difficulty?: string;
  /** Per person, before GST */
  feeBase?: number;
  /** e.g. 0.05 */
  gstRate?: number;
  /** Per person, GST included */
  feeTotal?: number;
  priceNote?: string;
  /** Months with open batches on the collection date, e.g. "Nov 2026" */
  batches: string[];
  /** Start date of every listed batch (ISO), when the operator's page lists exact dates */
  departures?: string[];
  /** Seats left per start date, where the operator gives a number */
  seats?: Record<string, number>;
  startEnd?: string;
  groupSize?: number;
  addOns: { offloading?: number; transport?: number; insurance?: number; singleTent?: number };
  /** True when the add-on prices above are before GST */
  addOnsPlusGst?: boolean;
  transportRoute?: string;
  /** A jeep the trekkers share and pay for on the day: fares are for the whole vehicle. `sharedBy` is fewest, most */
  spotTransport?: { legs: { route: string; fare: number }[]; sharedBy: number[] };
  /** Offloading is priced per bag per day, not for the whole trek */
  offloadingPerDay?: boolean;
  cloakroom?: boolean;
  included: string[];
  notIncluded: string[];
  /** The operator's page for this trek */
  url?: string;
  /** ISO date the page was read */
  checkedAt?: string;
};

export type ServiceKey = "meals" | "stay" | "leader" | "permits" | "transport" | "gear" | "cloakroom" | "offloading" | "safety";

export const SERVICE_LABELS: Record<ServiceKey, string> = {
  meals: "Meals on the trek",
  stay: "Tents / stays",
  leader: "Trek leader & guides",
  permits: "Permits & entry fees",
  transport: "Transport to base",
  gear: "Microspikes & gaiters",
  cloakroom: "Cloakroom",
  offloading: "Backpack offloading",
  safety: "First aid & oxygen",
};

// Words that put an inclusion line under each service
const MATCH: Record<ServiceKey, RegExp> = {
  meals: /\bmeals?\b|breakfast|dinner|veg\b|food\b/i,
  stay: /accommodation|tent|camping|guest ?house|homestay|stay\b|hotel|lodge/i,
  leader: /leader|guide|instructor|trek lead/i,
  permits: /permit|entry fee|forest fee|park fee/i,
  transport: /transport|pick ?up|drop\b|tempo|cab\b|vehicle/i,
  gear: /microspike|gaiter|crampon/i,
  cloakroom: /cloak ?room/i,
  offloading: /offload|porter|mule/i,
  safety: /first ?aid|oxygen|medical kit|oximeter/i,
};

export type ServiceState = "included" | "extra" | "not-included" | "unknown";

/**
 * Reads the inclusion and exclusion lists into a yes / paid extra / no per service, so operators
 * line up row by row. "extra" means a priced add-on exists; unknown means the page doesn't say.
 */
export function serviceStates(o: OperatorOffer): Record<ServiceKey, ServiceState> {
  const out = {} as Record<ServiceKey, ServiceState>;
  for (const key of Object.keys(MATCH) as ServiceKey[]) {
    const re = MATCH[key];
    // Exclusions win over inclusions: "Transport (if not booked with us)" is listed as not included
    const notIncl = o.notIncluded.some((l) => re.test(l) && !/personal|transit|during the transit|any kind|foreign|non-indian|\bNRI\b/i.test(l));
    let incl = o.included.some((l) => re.test(l));
    // Porters/mules for the group's kit are included by many; personal-bag offloading is the extra
    if (key === "offloading") incl = o.included.some((l) => /offload/i.test(l) && !/personal/i.test(l));
    if (key === "cloakroom" && o.cloakroom !== undefined) { out[key] = o.cloakroom ? "included" : "not-included"; continue; }
    const paid = (key === "transport" && o.addOns.transport) || (key === "offloading" && o.addOns.offloading);
    if (paid && !incl) out[key] = "extra";
    else if (incl && !(notIncl && (key === "transport" || key === "offloading"))) out[key] = "included";
    else if (notIncl) out[key] = paid ? "extra" : "not-included";
    else out[key] = "unknown";
  }
  return out;
}

/** Transport to the start, with GST where the operator adds it; undefined when it isn't a priced extra */
export function transportExtra(o: OperatorOffer): number | undefined {
  if (serviceStates(o).transport !== "extra" || !o.addOns.transport) return undefined;
  return o.addOns.transport * (o.addOnsPlusGst ? 1 + (o.gstRate ?? 0.05) : 1);
}

/** One trekker's share of a jeep paid for on the spot, there and back: "₹1,900–2,300" */
export function spotShare(o: OperatorOffer): string | undefined {
  const t = o.spotTransport;
  if (!t || o.addOns.transport || serviceStates(o).transport === "included") return undefined;
  const all = t.legs.reduce((n, l) => n + l.fare, 0), near50 = (n: number) => (Math.round(n / 50) * 50).toLocaleString("en-IN");
  const [few, many] = t.sharedBy;
  const low = near50(all / many), high = near50(all / few);
  return low === high ? `₹${low}` : `₹${low}–${high}`;
}

/** Fee with GST plus paid transport: what the trip costs from the operator's pick-up city */
export function fullTripCost(o: OperatorOffer): number | undefined {
  const fee = o.feeTotal ?? o.feeBase;
  if (!fee) return undefined;
  return fee + (transportExtra(o) ?? 0);
}

/** Lines worth reading before booking: the operator's own price caveats and conditions */
export function finePrint(o: OperatorOffer): string[] {
  const out: string[] = [];
  if (o.priceNote) out.push(o.priceNote);
  for (const l of o.notIncluded) if (/foreign national|membership|medical certificate|fitness certificate|age limit|\bage\b \d/i.test(l)) out.push(l);
  return [...new Set(out)];
}

export type PriceParts = {
  parts: { label: string; amount: number }[];
  total: number;
  transport: "priced" | "included" | "own" | "unknown";
  extras: { label: string; amount: number; plusGst: boolean }[];
};

/** fullTripCost() taken apart, and the add-ons it leaves out. The parts always add up to the total */
export function priceParts(o: OperatorOffer): PriceParts | undefined {
  const total = fullTripCost(o);
  if (!total) return undefined;
  const transport = Math.round(transportExtra(o) ?? 0), whole = Math.round(total), fee = whole - transport;
  const base = o.feeBase && o.feeBase < fee ? o.feeBase : fee;
  const parts = [{ label: "Trek fee", amount: base }];
  if (fee > base) parts.push({ label: `GST${o.gstRate ? ` (${Math.round(o.gstRate * 100)}%)` : ""}`, amount: fee - base });
  if (transport) parts.push({ label: `Transport${o.transportRoute && o.transportRoute.length < 40 ? `, ${o.transportRoute}` : ""}`, amount: transport });
  const state = serviceStates(o).transport;
  const plusGst = !!o.addOnsPlusGst;
  const extras = ([
    ["insurance", o.addOns.insurance, false],
    [o.offloadingPerDay ? "bag carried (per day)" : "bag carried", o.addOns.offloading, plusGst],
    ["single tent", o.addOns.singleTent, plusGst],
  ] as const).flatMap(([label, amount, gst]) => (amount ? [{ label, amount, plusGst: gst }] : []));
  return { parts, total: whole, transport: transport ? "priced" : state === "included" ? "included" : state === "not-included" ? "own" : "unknown", extras };
}
