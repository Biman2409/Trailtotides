"use client";

import Link from "next/link";
import { ChevronDown, Users, X, Loader2 } from "lucide-react";
import type { Adventure } from "@/lib/data";
import type { AdventureFilterState } from "@/lib/adventureFilterState";
import { bucketFor } from "@/lib/fitness";
import { MatchmakerMark } from "@/components/ui/custom/BrandMarks";
import { durationLabel } from "@/components/ui/custom/AdventureFilters";
import { track } from "@/lib/analytics";
import { tm } from "@/lib/tm";
import { inr } from "@/lib/utils";

// Two pieces of the map's filters: the chips for what's set, and the ACE fit choices that lead the
// Filters panel. Counts are "if you also picked this": every other filter is applied.

const FITS = [["ready", "Ready", "#10b981"], ["stretch", "A stretch", "#f59e0b"]] as const;

/** The filters you've set, as chips to remove one by one: under the map's control row */
export function FilterChips({ f, set, onClear }: { f: AdventureFilterState; set: (p: Partial<AdventureFilterState>) => void; onClear: () => void }) {
  const chips = activeChips(f, set);
  if (!chips.length) return null;
  return (
    <div className="mk-chips">
      {chips.map((c) => (
        <button key={c.key} type="button" onClick={c.remove} className="mk-chip" aria-label={`Remove ${c.label}`}>
          {c.label}<X className="w-3 h-3" />
        </button>
      ))}
      {chips.length > 1 && <button type="button" onClick={onClear} className="mk-clear">Clear all</button>}
      <style>{KEY_CSS}</style>
    </div>
  );
}

/** Your ACE fit (and a group's), leading the Filters panel; without a profile, the way to get one */
export function KeyFit({ f, set, filterWith, score, canFit, group, groups, groupLoading, onGroup }: ChartProps & {
  score?: (a: Adventure) => number;
  canFit: boolean;
  group: { code: string; name: string } | null;
  groups: { code: string; name: string; memberCount: number }[];
  groupLoading: boolean;
  onGroup: (code: string) => void;
}) {
  return (
    <div className="mk">
      {canFit && score ? (
        <FitChoices f={f} set={set} filterWith={filterWith} score={score} group={group} groups={groups} groupLoading={groupLoading} onGroup={onGroup} />
      ) : (
        <div className="mk-drop">
        <Link href="/matchmaker" onClick={() => track("map_fitness_cta", { from: "filters" })} className="flex flex-row items-center gap-3 hover:brightness-110">
          <MatchmakerMark className="w-5 h-5 shrink-0 text-[var(--tm-peach)]" />
          <span className="min-w-0 flex-1">
            <span className="block text-[13px] font-semibold" style={{ color: "rgb(var(--tm-fg))" }}>{tm("Find what you're ready for")}</span>
            <span className="block text-[11.5px]" style={{ color: "rgba(var(--tm-fg),0.6)" }}>{tm("The 2-min Adventure Matchmaker rates every adventure for you")}</span>
          </span>
          <ChevronDown className="w-4 h-4 -rotate-90 opacity-60 shrink-0" />
        </Link>
        </div>
      )}
      <style>{KEY_CSS}</style>
    </div>
  );
}

type ChartProps = { f: AdventureFilterState; set: (p: Partial<AdventureFilterState>) => void; filterWith: (f: AdventureFilterState) => Adventure[] };

/* ── Fit: ready or a stretch, for you or a group ── */
function FitChoices({ f, set, filterWith, score, group, groups, groupLoading, onGroup }: ChartProps & {
  score: (a: Adventure) => number;
  group: { code: string; name: string } | null;
  groups: { code: string; name: string; memberCount: number }[];
  groupLoading: boolean;
  onGroup: (code: string) => void;
}) {
  const rows = filterWith({ ...f, fit: null });
  const n = { ready: rows.filter((a) => bucketFor(score(a)).key === "ready").length, stretch: rows.filter((a) => bucketFor(score(a)).key === "stretch").length };
  return (
    <div className="mk-drop">
      <div className="mk-head">
        <span className="mk-label">{tm(group ? `ACE™ fit for ${group.name}` : "Your ACE™ fit")}</span>
        {f.fit && <button type="button" onClick={() => set({ fit: null })} className="mk-reset">Any</button>}
      </div>
      <div className="flex flex-wrap items-center gap-1.5">
        {FITS.map(([k, label, c]) => {
          const on = f.fit === k;
          return (
            <button key={k} type="button" onClick={() => set({ fit: on ? null : k })} aria-pressed={on} className="mk-fit" data-on={on || undefined} style={{ "--c": c } as React.CSSProperties}>
              <i />{label}<b>{n[k]}</b>
            </button>
          );
        })}
        {groups.length > 0 && (
          <label className="mk-fit relative cursor-pointer ml-auto" title="Rate adventures for a group">
            {groupLoading ? <Loader2 className="w-3 h-3 animate-spin" /> : <Users className="w-3 h-3" />}
            <span className="max-w-[96px] truncate">{group ? group.name : "Just me"}</span>
            <ChevronDown className="w-3 h-3 opacity-60" />
            <select aria-label="Rate adventures for a group" value={group?.code ?? ""} onChange={(e) => onGroup(e.target.value)} className="absolute inset-0 opacity-0 cursor-pointer">
              <option value="">Just me</option>
              {groups.map((g) => <option key={g.code} value={g.code}>{g.name} ({g.memberCount})</option>)}
            </select>
          </label>
        )}
      </div>
    </div>
  );
}

function activeChips(f: AdventureFilterState, set: (p: Partial<AdventureFilterState>) => void) {
  const out: { key: string; label: string; remove: () => void }[] = [];
  if (f.search) out.push({ key: "q", label: `“${f.search}”`, remove: () => set({ search: "" }) });
  f.types.forEach((t) => out.push({ key: `t-${t}`, label: t, remove: () => set({ types: f.types.filter((x) => x !== t) }) }));
  f.states.forEach((s) => out.push({ key: `s-${s}`, label: s, remove: () => set({ states: f.states.filter((x) => x !== s) }) }));
  f.diffs.forEach((d) => out.push({ key: `d-${d}`, label: d, remove: () => set({ diffs: f.diffs.filter((x) => x !== d) }) }));
  f.months.forEach((m) => out.push({ key: `m-${m}`, label: m, remove: () => set({ months: f.months.filter((x) => x !== m) }) }));
  f.durs.forEach((d) => out.push({ key: `u-${d}`, label: durationLabel(d), remove: () => set({ durs: f.durs.filter((x) => x !== d) }) }));
  if (f.maxPrice) out.push({ key: "p", label: `Under ${inr(f.maxPrice)}`, remove: () => set({ maxPrice: 0 }) });
  if (f.editorOnly) out.push({ key: "e", label: "Editor's picks", remove: () => set({ editorOnly: false }) });
  if (f.fit) out.push({ key: "f", label: f.fit === "ready" ? "Ready for me" : "A stretch", remove: () => set({ fit: null }) });
  return out;
}

const KEY_CSS = `
  .mk { display: flex; flex-direction: column; gap: 8px; }

  /* A boxed group of choices */
  .mk-drop { display: flex; flex-direction: column; gap: 8px; padding: 10px 10px 8px; border-radius: 14px; background: rgba(var(--tm-ink),0.03); border: 1px solid rgba(var(--tm-ink),0.07); animation: mkIn .18s ease-out both; }
  @keyframes mkIn { from { opacity: 0; transform: translateY(-4px); } to { opacity: 1; transform: none; } }
  .mk-head { display: flex; align-items: center; justify-content: space-between; min-height: 18px; }
  .mk-label { font-size: 10px; font-weight: 800; letter-spacing: 0.16em; text-transform: uppercase; color: rgba(var(--tm-ink),0.42); }
  .mk-reset { font-size: 11px; font-weight: 600; color: var(--tm-peach); }
  .mk-reset:hover { text-decoration: underline; }
  .mk-fit { display: inline-flex; align-items: center; gap: 5px; height: 30px; padding: 0 10px; border-radius: 999px; font-size: 12px; font-weight: 600;
            color: rgba(var(--tm-ink),0.75); background: rgba(var(--tm-ink),0.04); border: 1px solid rgba(var(--tm-ink),0.09); transition: all .2s; }
  .mk-fit i { width: 8px; height: 8px; border-radius: 50%; box-shadow: inset 0 0 0 2px var(--c); }
  .mk-fit b { font: 600 10.5px/1 ui-monospace, SFMono-Regular, Menlo, monospace; color: rgba(var(--tm-ink),0.45); }
  .mk-fit:hover { border-color: rgba(var(--tm-ink),0.2); }
  .mk-fit[data-on] { color: rgb(var(--tm-fg)); background: color-mix(in srgb, var(--c) 16%, transparent); border-color: color-mix(in srgb, var(--c) 55%, transparent); }
  .mk-fit[data-on] i { background: var(--c); }

  /* What's set, each one removable */
  .mk-chips { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; }
  .mk-chip { display: inline-flex; align-items: center; gap: 4px; height: 26px; padding: 0 7px 0 10px; border-radius: 999px; font-size: 11.5px; font-weight: 600;
             color: var(--tm-peach-5); background: rgba(255,81,0,0.1); border: 1px solid rgba(255,125,71,0.3); transition: background .15s; }
  .mk-chip svg { opacity: 0.7; }
  .mk-chip:hover { background: rgba(255,81,0,0.2); }
  .mk-clear { font-size: 11.5px; font-weight: 600; color: var(--tm-peach); padding: 4px 2px; }
  .mk-clear:hover { text-decoration: underline; }
  @media (prefers-reduced-motion: reduce) { .mk-drop { animation: none; } }
`;
