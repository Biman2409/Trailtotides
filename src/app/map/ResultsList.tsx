"use client";

import { difficultyLabel } from "@/lib/ace";
import Image from "next/image";
import { BadgeCheck, GitCompareArrows, Check, MapPinned } from "lucide-react";
import { CompassAIMark } from "@/components/ui/custom/BrandMarks";
import type { Adventure, Month } from "@/lib/data";
import { useCompare } from "@/contexts/CompareContext";
import { difficultyOf, difficultyColor, verifiedOperators, priceFrom, inSeason, type Fit } from "./mapShared";
import { inr } from "@/lib/utils";

// What's in view, as a list you can scan: fit, season, verified operators and price on every row.

function Row({ a, fit, month, active, onPick, onHover }: {
  a: Adventure; fit: Fit | null | undefined; month: Month | null; active: boolean; onPick: (slug: string) => void; onHover: (slug: string | null) => void;
}) {
  const { isSelected, add, remove, isFull } = useCompare();
  const diff = difficultyOf(a);
  // Same colour as the row's pin on the map
  const c = difficultyColor(diff);
  const v = verifiedOperators(a).length;
  const price = priceFrom(a);
  const off = !inSeason(a, month);
  const comparing = isSelected(a.id);

  return (
    <li>
      <div
        onMouseEnter={() => onHover(a.slug)}
        onMouseLeave={() => onHover(null)}
        onFocus={() => onHover(a.slug)}
        onBlur={() => onHover(null)}
        className={`tm-row relative group ${active ? "is-active" : ""} ${off ? "is-off" : ""}`}
        style={{ "--g": c } as React.CSSProperties}
      >
        {/* Covers the row, with the compare button above it: a button can't sit inside a button */}
        <button type="button" className="tm-pick" onClick={() => onPick(a.slug)} aria-label={`${a.name}, ${a.durationDays}, ${difficultyLabel(a)}${price !== null ? `, from ${inr(price)}` : ""}`} />
        <span className="relative w-14 h-14 rounded-xl overflow-hidden shrink-0">
          <Image src={a.heroImage} alt="" fill className="object-cover" sizes="56px" />
          {fit && <span className="absolute bottom-1 left-1 text-[9px] font-black px-1 rounded" style={{ background: "rgba(11,13,16,0.85)", color: fit.bucket.color }}>{fit.score}</span>}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-[13px] font-semibold text-white/90 truncate">{a.name}</span>
          {/* One line of facts: the type only when it isn't a trek (most are), difficulty in the
              pins' colour, then the price */}
          <span className="block text-[11.5px] text-white/50 truncate mt-0.5">
            {a.type !== "Trekking" && <>{a.type} · </>}{a.durationDays} · <span style={{ color: c }}>{difficultyLabel(a)}</span>
            {price !== null && <> · from <b className="font-semibold text-white/85">{inr(price)}</b></>}
          </span>
          {(fit || v > 0 || (off && month)) && (
            <span className="flex items-center gap-2 mt-1 text-[11px] truncate">
              {fit && <span className="font-semibold" style={{ color: fit.bucket.color }}>{fit.bucket.label}</span>}
              {v > 0 && <span className="inline-flex items-center gap-1 text-[var(--tm-mint)]/80"><BadgeCheck className="w-3 h-3 shrink-0" />{v} checked {v === 1 ? "listing" : "listings"}</span>}
              {off && month && <span className="text-white/30">Off-season</span>}
            </span>
          )}
        </span>
        <button
          type="button"
          aria-label={comparing ? `Remove ${a.name} from compare` : `Compare ${a.name}`}
          aria-pressed={comparing}
          disabled={!comparing && isFull}
          onClick={() => { if (comparing) remove(a.id); else add(a); }}
          className={`tm-cmp relative ${comparing ? "is-on" : ""}`}
          title={comparing ? "Comparing" : isFull ? "Compare is full (3)" : "Add to compare"}
        >
          {comparing ? <Check className="w-3.5 h-3.5" /> : <GitCompareArrows className="w-3.5 h-3.5" />}
        </button>
      </div>
    </li>
  );
}

export default function ResultsList({
  list,
  picks,
  fits,
  month,
  selected,
  matches,
  onPick,
  onHover,
  onShowAll,
  onClear,
}: {
  list: Adventure[];
  picks: Adventure[];
  fits: Map<string, Fit | null>;
  month: Month | null;
  selected: string | null;
  /** How many adventures match the filters anywhere on the map */
  matches: number;
  onPick: (slug: string) => void;
  onHover: (slug: string | null) => void;
  onShowAll: () => void;
  onClear: () => void;
}) {
  const pickSet = new Set(picks.map((p) => p.slug));
  const rest = list.filter((a) => !pickSet.has(a.slug));
  const row = (a: Adventure) => <Row key={a.slug} a={a} fit={fits.get(a.slug)} month={month} active={selected === a.slug} onPick={onPick} onHover={onHover} />;
  return (
    <div className="space-y-4">
      {picks.length > 0 && (
        <section>
          <p className="tm-label flex items-center gap-1.5 !text-[var(--tm-peach-2)]"><CompassAIMark className="w-3 h-3" /> Picked for you by Compass.AI</p>
          <ul className="space-y-1.5">{picks.map(row)}</ul>
        </section>
      )}
      <section>
        {picks.length > 0 && <p className="tm-label">Also in view</p>}
        {rest.length ? (
          <ul className="space-y-1.5">{rest.map(row)}</ul>
        ) : matches > 0 ? (
          // Matches exist, just not here: say so and take them there
          <div className="py-6 text-center">
            <p className="text-[12.5px] text-white/55">Nothing on this patch of the map.</p>
            <button type="button" onClick={onShowAll} className="mt-3 tm-btn px-4 mx-auto">
              <MapPinned className="w-3.5 h-3.5" /> Show all {matches} match{matches > 1 ? "es" : ""}
            </button>
          </div>
        ) : (
          <div className="py-6 text-center">
            <p className="text-[12.5px] text-white/55">No trail fits all of that. Try fewer filters.</p>
            <button type="button" onClick={onClear} className="mt-3 tm-btn px-4 mx-auto">Clear filters</button>
          </div>
        )}
      </section>
    </div>
  );
}
