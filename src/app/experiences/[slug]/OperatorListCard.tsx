"use client";

import { Star, ExternalLink, Check, ChevronDown, BadgeCheck, Minus, Plus, HelpCircle } from "lucide-react";
import type { OperatorCardData } from "./OperatorCard";
import PriceBreakdown from "./PriceBreakdown";
import { openOperator } from "@/lib/outbound";
import { fullTripCost, transportExtra } from "@/lib/operatorOffer";
import { knownFull } from "@/lib/operatorRank";
import { atAGlance, guideRatio, inclusionsOf, initialsOf, shortDate, upcoming, upcomingMonths, MAX_COMPARE, NOT_LISTED, type Rating, type Tone } from "@/lib/operatorCompare";
import { firstBookableDate } from "@/lib/nextDeparture";
import { offerSeats } from "@/lib/tripPlanning";
import { inr, possessive } from "@/lib/utils";

const muted = { color: "var(--text-tertiary)" } as const;
const soft = { color: "var(--text-secondary)" } as const;
const strong = { color: "var(--text-primary)" } as const;
const line = "1px solid var(--border-subtle)";
const star = <Star className="w-3.5 h-3.5 text-[#ff8a4c] fill-[#ff8a4c] shrink-0" aria-hidden />;

function ToneIcon({ tone }: { tone?: Tone }) {
  const c = "w-3.5 h-3.5 shrink-0";
  if (tone === "yes") return <Check className={c} style={{ color: "var(--accent-green)" }} aria-hidden />;
  if (tone === "extra") return <Plus className={c} style={{ color: "var(--accent-ink)" }} aria-hidden />;
  if (tone === "no") return <Minus className={c} style={muted} aria-hidden />;
  return <HelpCircle className={c} style={muted} aria-hidden />;
}

/** One of the four facts every card shows in the same place, so cards can be read against each other */
function Fact({ label, value, sub, few }: { label: string; value?: string; sub?: string; few?: boolean }) {
  return (
    <div className="min-w-0">
      <dt className="text-[12px]" style={muted}>{label}</dt>
      <dd className="text-[13.5px] leading-snug mt-0.5 break-words" style={value ? strong : muted}>
        {value ?? NOT_LISTED}
        {sub && <span className={`block text-[12px] ${few ? "font-semibold" : ""}`} style={few ? { color: "var(--accent-ink)" } : muted}>{sub}</span>}
      </dd>
    </div>
  );
}

const heading = (text: string) => <p className="text-[13px] font-semibold mb-2" style={strong}>{text}</p>;

/** The fold-out: the price taken apart, the next starts, and every service in the comparison's words */
function Details({ op, id, today }: { op: OperatorCardData; id: string; today: string }) {
  const from = firstBookableDate();
  const dates = upcoming(op, from);
  const ratio = guideRatio(op);
  const left = knownFull(op) || dates.length > 0 || !!ratio;
  return (
    <div id={id} className={`px-4 py-4 grid gap-x-6 gap-y-5 ${left ? "sm:grid-cols-2" : ""}`} style={{ borderTop: line }}>
      {left && (
        <div className="min-w-0 space-y-5">
          {knownFull(op) && <div>{heading("Price per person")}<PriceBreakdown offer={op.offer!} /></div>}
          {dates.length > 0 && (
            <div>
              {heading("Next starts")}
              <ul className="flex flex-wrap gap-1.5">
                {dates.slice(0, 4).map((d) => {
                  const seats = offerSeats(op.offer, d, today);
                  return (
                    <li key={d} className="rounded-lg px-2.5 py-1 text-[13px]" style={{ border: line, ...strong }}>
                      {shortDate(d)}
                      {seats && <span className="block text-[12px]" style={seats.few ? { color: "var(--accent-ink)" } : muted}>{seats.text}</span>}
                    </li>
                  );
                })}
              </ul>
              {dates.length > 4 && <p className="text-[12.5px] mt-1.5" style={muted}>{dates.length - 4} more in the Dates tab</p>}
            </div>
          )}
          {ratio && <p className="flex justify-between gap-4 text-[13px]"><span style={soft}>Guides</span><span style={strong}>1 {ratio.who} per {ratio.per} trekkers</span></p>}
        </div>
      )}
      <div className="min-w-0">
        {heading("What's included")}
        <ul className="text-[13px]">
          {inclusionsOf(op).map(({ key, label, cell }, i) => {
            // Paid transport is already in the full price, so it isn't shown as one more thing to pay
            const inTotal = key === "transport" && !!op.offer && transportExtra(op.offer) !== undefined;
            return (
            <li key={key} className="flex items-start gap-2 py-1.5" style={i > 0 ? { borderTop: line } : undefined}>
              <span className="mt-[3px]"><ToneIcon tone={inTotal ? "yes" : cell.tone} /></span>
              <span className="flex-1 min-w-0" style={soft}>{label}</span>
              <span className="max-w-[52%] text-right" style={cell.tone === "missing" || cell.tone === "no" ? muted : strong}>
                {cell.text}
                {(inTotal || cell.sub) && <span className="block text-[12px] leading-snug" style={muted}>{inTotal ? "already in the total" : cell.sub}</span>}
              </span>
            </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}

/**
 * One operator in "Where to book": who they are and the price, four facts, what the price covers,
 * then compare, details and their site. Fields sit in the same place on every card and say
 * "Not listed" when the operator doesn't publish them.
 */
export default function OperatorListCard({ op, slug, today, traveller, lowest, compare, open, onOpen, live }: {
  op: OperatorCardData;
  slug: string;
  today: string;
  traveller: Rating | null;
  /** This is the lowest price among the operators it can fairly be compared with */
  lowest: boolean;
  /** Left out when there is nobody to compare with */
  compare?: { on: boolean; disabled: boolean; onToggle: () => void };
  open: boolean;
  onOpen: () => void;
  /** "Check latest price" row, for the operator whose page can be read now */
  live?: React.ReactNode;
}) {
  const full = knownFull(op) ? fullTripCost(op.offer!)! : undefined;
  const from = firstBookableDate();
  const next = upcoming(op, from)[0];
  const months = next ? [] : upcomingMonths(op, from);
  const seats = next ? offerSeats(op.offer, next, today) : undefined;
  const checked = op.offer?.checkedAt ?? op.priceCheckedAt;
  const url = op.offer?.url ?? op.website;
  const glance = atAGlance(op);
  const hasDetails = !!op.offer || inclusionsOf(op).some((x) => x.cell.tone !== "missing");
  const panel = `operator-${op.name.replace(/\W+/g, "-").toLowerCase()}`;
  const gst = op.offer?.gstRate;

  return (
    <li className="rounded-2xl overflow-hidden transition-colors"
      style={{ background: "var(--bg-surface)", border: `1px solid ${compare?.on ? "#ff5100" : "var(--border-default)"}` }}>
      <div className="px-4 pt-4 pb-3.5">
        <div className="flex flex-wrap items-start gap-x-3 gap-y-3">
          <span aria-hidden className="w-11 h-11 shrink-0 rounded-xl flex items-center justify-center text-[14px] font-semibold" style={{ background: "var(--bg-surface-2)", ...strong }}>{initialsOf(op.name)}</span>
          <div className="min-w-0 flex-1 basis-[180px]">
            <p className="flex items-center gap-1.5 text-[16px] font-semibold leading-snug" style={strong}>
              <span className="min-w-0 break-words">{op.name}</span>
              {op.verified && <BadgeCheck className="w-4 h-4 shrink-0" style={{ color: "var(--accent-green)" }} role="img" aria-label="Listing checked by our team" />}
            </p>
            <p className="flex flex-wrap items-center gap-x-3 gap-y-0.5 mt-0.5 text-[13px]" style={soft}>
              {op.googleRating ? <span className="inline-flex items-center gap-1">{star}{op.googleRating} Google</span> : null}
              {traveller && <span className="inline-flex items-center gap-1">{star}{traveller.avg} Travellers ({traveller.count})</span>}
              {checked && <span style={muted}>Price checked {shortDate(checked)}</span>}
            </p>
          </div>
          {/* Phones: the price takes its own line, lined up with the name */}
          <div className="basis-full pl-14 sm:basis-auto sm:pl-0 sm:text-right">
            <p className="flex flex-wrap items-baseline sm:justify-end gap-x-2">
              <span className="text-[21px] font-semibold leading-tight tracking-[-0.01em]" style={strong}>{full ? inr(full) : op.priceFrom || "On request"}</span>
              {lowest && <span className="text-[12.5px] font-semibold sm:order-first" style={{ color: "var(--accent-ink)" }}>{full ? "Lowest full price" : "Lowest fee"}</span>}
            </p>
            <p className="text-[12.5px] mt-0.5" style={muted}>
              {full ? `per person${gst ? ", GST included" : ""}` : `trek fee only${gst ? `, +${Math.round(gst * 100)}% GST` : ""}`}
            </p>
          </div>
        </div>

        <dl className="mt-3.5 pt-3 grid grid-cols-2 sm:grid-cols-4 gap-x-4 gap-y-3" style={{ borderTop: line }}>
          <Fact label="Trip length" value={op.offer?.days ? `${op.offer.days} day${op.offer.days === 1 ? "" : "s"}` : undefined} />
          <Fact label="Next start" value={next ? shortDate(next) : months.length ? months.slice(0, 3).join(", ") : undefined} sub={seats?.text} few={seats?.few} />
          <Fact label="Starts / ends" value={op.offer?.startEnd} />
          <Fact label="Group size" value={op.offer?.groupSize ? `Up to ${op.offer.groupSize}` : undefined} />
        </dl>

        {glance.length > 0 && (
          <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1.5 text-[13px]" aria-label="What the price covers">
            {glance.map((g) => (
              <li key={g.key} className="inline-flex items-start gap-1.5" style={g.tone === "yes" || g.tone === "extra" ? soft : muted}>
                <span className="mt-[3px]"><ToneIcon tone={g.tone} /></span>{g.text}
              </li>
            ))}
          </ul>
        )}
      </div>

      {live && <div className="px-4 py-2.5" style={{ borderTop: line }}>{live}</div>}
      {open && hasDetails && <Details op={op} id={panel} today={today} />}

      <div className="flex items-center sm:gap-1 px-4 py-2.5" style={{ borderTop: line }}>
        {compare && (
          <label className={`-ml-2 px-2 min-h-10 inline-flex items-center gap-2 text-[13.5px] ${compare.disabled ? "cursor-not-allowed opacity-50" : "cursor-pointer"}`} style={strong}
            title={compare.disabled ? `Up to ${MAX_COMPARE} at a time: untick one first` : undefined}>
            <input type="checkbox" className="peer sr-only" checked={compare.on} disabled={compare.disabled} onChange={compare.onToggle} aria-label={`Compare ${op.name}`} />
            <span aria-hidden className="w-5 h-5 rounded-md flex items-center justify-center transition-colors peer-focus-visible:ring-2 peer-focus-visible:ring-[#ff5100] peer-focus-visible:ring-offset-1"
              style={compare.on ? { background: "#ff5100", border: "1px solid #ff5100" } : { border: "1.5px solid var(--text-tertiary)" }}>
              {compare.on && <Check className="w-3.5 h-3.5 text-[#1c1814]" strokeWidth={3} />}
            </span>
            Compare
          </label>
        )}
        {hasDetails && (
          <button type="button" onClick={onOpen} aria-expanded={open} aria-controls={open ? panel : undefined} aria-label={`${open ? "Hide details" : "Details"}: ${op.name}`}
            className={`min-h-10 px-2 inline-flex items-center gap-1 text-[13.5px] font-semibold ${compare ? "" : "-ml-2"}`} style={{ color: "var(--accent-ink)" }}>
            {open ? "Hide details" : "Details"}
            <ChevronDown className={`w-4 h-4 transition-transform ${open ? "rotate-180" : ""}`} aria-hidden />
          </button>
        )}
        <button type="button" onClick={() => { if (url) openOperator({ url, operator: op.name, source: "compare", slug }); }} disabled={!url}
          aria-label={url ? `Visit site: book on ${possessive(op.name)} website (opens their site)` : `No website listed for ${op.name}`}
          className="ml-auto shrink-0 h-10 px-3 sm:px-4 inline-flex items-center gap-1.5 rounded-full text-[13.5px] font-semibold transition-colors hover:bg-[rgba(255,81,0,0.08)] disabled:opacity-50"
          style={{ border: "1px solid rgba(255,81,0,0.55)", color: "var(--accent-ink)" }}>
          {url ? <>Visit site <ExternalLink className="w-3.5 h-3.5" aria-hidden /></> : "No website listed"}
        </button>
      </div>
    </li>
  );
}
