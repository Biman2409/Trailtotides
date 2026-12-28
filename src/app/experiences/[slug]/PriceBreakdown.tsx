import { finePrint, priceParts, spotShare, type OperatorOffer } from "@/lib/operatorOffer";
import { inr } from "@/lib/utils";

/** What makes up one operator's price: the parts in the total, then what costs extra */
export default function PriceBreakdown({ offer, id }: { offer: OperatorOffer; id: string }) {
  const p = priceParts(offer);
  if (!p) return null;
  const row = "flex items-baseline justify-between gap-4 py-1.5";
  const notes = finePrint(offer).slice(0, 2);
  const share = spotShare(offer), jeep = offer.spotTransport;
  return (
    <div id={id} className="rounded-xl px-3.5 py-2 text-[13.5px]" style={{ background: "var(--bg-page)", border: "1px solid var(--border-subtle)", color: "var(--text-secondary)" }}>
      <dl>
        {p.parts.map((x) => <div key={x.label} className={row}><dt>{x.label}</dt><dd style={{ color: "var(--text-primary)" }}>{inr(x.amount)}</dd></div>)}
        <div className={`${row} font-semibold`} style={{ borderTop: "1px solid var(--border-subtle)", color: "var(--text-primary)" }}><dt>Total per person</dt><dd>{inr(p.total)}</dd></div>
      </dl>
      {share && jeep ? (
        <p className="pb-1.5 text-[12.5px]">
          <span className="font-semibold">Transport is extra, paid on the spot: about {share} each.</span>{" "}
          That&apos;s your share of a jeep for {jeep.sharedBy[0]} to {jeep.sharedBy[1]} people: {jeep.legs.map((l) => `${l.route} ${inr(l.fare)}`).join(", ")}.
        </p>
      ) : p.transport !== "priced" && <p className="pb-1.5 text-[12.5px]">{p.transport === "included" ? "Transport is included in the fee." : p.transport === "own" ? "Getting to the start is not included." : "The operator doesn't say if transport is included."}</p>}
      {p.extras.length > 0 && (
        <p className="pb-1.5 text-[12.5px]">
          <span className="font-semibold">Not in this total: </span>
          {p.extras.map((x) => `${x.label} ${inr(x.amount)}${x.plusGst ? " + GST" : ""}`).join(", ")}.
        </p>
      )}
      {notes.map((n) => <p key={n} className="pb-1.5 text-[12px] leading-[1.5]" style={{ color: "var(--text-tertiary)" }}>{n}</p>)}
    </div>
  );
}
