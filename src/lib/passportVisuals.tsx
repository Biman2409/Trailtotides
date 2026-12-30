// ─── Adventure Passport — shared visual system ─────────────────────────────
// Pure geometry, constants, and presentational components used by BOTH the
// server-rendered share images (src/app/api/passport/route.tsx, next/og —
// which restricts JSX to explicit display:"flex" and forbids bare Fragments
// and CSS calc()) and the interactive client-side book
// (src/app/profile/Passport.tsx). Every component here obeys those
// restrictions so it renders correctly in both contexts.

import { TYPE_ICON_DEFS } from "@/lib/mapMarkerIcons";

export const INK = "#241a12";
export const PAPER = "#f5ecd6";
export const GOLD = "#c9a24d";

const MONTHS = ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"];
export function fmtDate(d: Date) { return `${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`; }
export function parseISODate(s: string) { const [y, m, d] = s.split("-").map(Number); return new Date(y, (m || 1) - 1, d || 1); }
export function fmtNumber(n: number) { return Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ","); }
export function truncate(s: string, n: number) { return s.length > n ? s.slice(0, n - 1).trimEnd() + "…" : s; }
export const DIFFICULTY_LEVEL: Record<string, number> = { Easy: 1, Moderate: 2, Hard: 3, Advanced: 4, Extreme: 5 };
export const DIFFICULTY_COLOR: Record<string, string> = { Easy: "#10b981", Moderate: "#38bdf8", Hard: "#a78bfa", Advanced: "#ff5100", Extreme: "#ef4444" };

export const INDIA_PATH =
  "M138.8,65.7 L143.5,65.5 L147.5,64.7 L151.2,61.8 L156.6,59.7 L161.9,59.7 L166.3,60.4 L169.3,63.8 L172.5,65.7 L176.4,64.7 L176.2,68.5 L174.8,73.8 L170.6,76.5 L167.2,79.7 L165.9,83.1 L162.1,85.6 L158,87.1 L158,91 L159.4,95.7 L163.7,96.6 L164.3,100.5 L165.1,104.6 L161,106.1 L157.4,107.4 L154.9,103.8 L150.9,105.8 L153.1,110 L155.4,114.1 L156.5,118.3 L156.1,122.2 L159.7,120.5 L162.8,123.3 L166.1,126.6 L170.8,127.3 L175.2,129.6 L177.2,132.7 L182.2,134.3 L186.3,137.2 L182.8,139.1 L179.1,142.3 L177.3,145.8 L176.4,149.7 L173.7,153.7 L178.1,158.2 L181.9,159 L186.2,161.3 L190.9,164.9 L195.9,167.5 L201.4,168.8 L207.9,170.8 L211.7,173.6 L217.8,175.6 L223.4,175 L227.2,174.2 L231.1,175.3 L235.6,177.7 L238.5,180.8 L242.3,182.8 L247.7,182.2 L251.4,186.1 L256.5,185.9 L263.2,188 L267.9,186.4 L272.2,188.2 L277.9,187.6 L281.9,187.5 L282.8,182.4 L280.5,178.5 L281.1,173.6 L283,169.1 L285,167 L289.4,165.6 L292.2,169.2 L291,173.9 L291.2,177.6 L292.7,180.7 L297,182.8 L302.2,183.2 L306.5,184.1 L312.2,181.8 L318.1,183.4 L325,183.2 L331.2,182.7 L336.1,181.1 L335.2,176.7 L333.6,174.1 L329.2,173 L331.9,170.1 L336.6,169.1 L340.9,169.1 L343.4,165.7 L348.2,162.8 L352.2,159 L357.5,157.8 L361.8,155.4 L365.9,152.7 L369.4,149.8 L373.8,151.1 L378.2,151.9 L381.8,150.9 L385.9,148.7 L390.8,149.3 L391.3,152.9 L394.8,154.2 L397.1,157.7 L394.5,160.1 L397.7,158.8 L401,161.9 L405.6,163.3 L407,167.3 L403.3,170.1 L401,173.6 L403.7,178 L400.3,177.8 L396.8,175.4 L391.7,176.6 L387.4,179.8 L383.5,182.5 L379.2,185 L376.2,187.8 L377.2,192.6 L375.7,197.1 L372.2,200.8 L369.4,204.6 L370.9,208.7 L367.6,213.4 L364.9,219.2 L362.1,222.2 L357.3,220.8 L353.5,219.8 L353.4,223.7 L353.3,228.8 L352.6,233.6 L350.2,235.5 L349.5,240.4 L350,244.8 L348.1,247.9 L345.1,246.5 L342.6,247.2 L342.1,242.7 L340.9,237.8 L339.6,233.2 L339,228.6 L337.6,225.4 L334.2,224.5 L333,228.6 L332.2,233.1 L328.4,234.2 L326.3,231.1 L325.3,231.2 L323.4,226.4 L324.2,223.4 L326.2,219.9 L329.8,218.2 L332.5,218.4 L334.4,215.7 L337.6,213.2 L338.2,208.7 L340.2,207.6 L336.2,205.2 L330.8,205.3 L326.1,205.1 L320.8,205 L316,205 L310.6,204.6 L305.2,203.4 L305.6,198.2 L305.6,194.3 L303.2,191.4 L302.6,192.6 L299.3,193.5 L295.9,190.8 L293.5,187.8 L294.8,190.4 L291,189.8 L289.8,188.9 L286.2,186.3 L286.8,187.6 L284.9,190.9 L282,194.4 L284.4,197 L287.7,200.4 L291.8,201.2 L293.3,204.3 L289.2,204.6 L286.6,206.9 L283.8,208.3 L281.2,211.2 L284.5,215.3 L289.7,216.6 L290.5,220.8 L288.2,223.9 L290.2,227.5 L290.1,230.5 L293.5,231.8 L292.7,236 L293.2,240.2 L294.5,244.7 L294.2,248.8 L295,252.1 L292.5,252.6 L291.1,252.6 L290.7,248.1 L288.9,247.5 L287.6,249.8 L286.8,252.5 L285.9,251.9 L284.1,253.9 L282.6,248.6 L281.3,245.3 L280.5,249.3 L275.7,252.7 L270.2,254 L266.3,256.4 L265.7,261.9 L267,264.8 L264.8,267.2 L264,269.7 L262.9,271.1 L259.1,274.9 L255.1,276.7 L249.3,278.3 L246.5,279.7 L241.3,283 L237,286.8 L234.1,290.8 L231,294.7 L226.7,298.6 L221.4,301.3 L217.9,305.1 L213.3,308.6 L208.2,311.2 L202.8,316.8 L204.4,317.1 L204.1,319.7 L202.5,321.7 L197.6,323.9 L193.2,324.2 L188.5,327.4 L186.1,332.1 L183.3,332.5 L180.4,330.7 L175.6,334.3 L173.5,339.1 L173.7,345.5 L174.7,350.5 L174.6,356.1 L175.9,361.7 L176.6,366.5 L175.7,371.7 L174.5,376.4 L171.6,381.1 L169.5,386.7 L170,391.5 L170.4,396.4 L170.5,404.1 L167.5,405.4 L164.6,405.7 L161.8,410.1 L158.4,415 L159.6,419.5 L157.3,420.2 L152.1,421.8 L147.6,425.2 L147,429.1 L144,433.3 L139.1,436.1 L133.5,433.5 L129.2,428.9 L126.2,424.6 L125.6,424.1 L124.1,420.5 L122.6,417 L121.6,410.7 L120.7,408.5 L119.2,404 L117.2,399.5 L116.2,395.4 L115,391.7 L112,387.1 L109,383.6 L106.3,380.1 L103.9,374.9 L102.4,371.4 L101,365.7 L100.4,361.4 L99.3,357.6 L97.2,352.8 L96.3,349.7 L95,346.8 L93.2,344.5 L90.5,340.6 L89.6,337.1 L87.8,334.1 L85.2,329.9 L83.5,325.7 L82.8,323.6 L83.5,322.1 L82.6,320.6 L81.6,316.6 L81.6,314.4 L81.1,311.5 L80.2,307.6 L78.8,302.9 L77.7,299.8 L78.8,299.5 L76.8,296.9 L76.6,294.1 L77.6,292 L77.4,289 L77.2,286.6 L75.1,289 L75.6,285.1 L75.6,283.9 L75.4,281.6 L73.6,277.6 L74.2,273.5 L75.9,268.6 L76.3,264.9 L75.6,262 L75,260.5 L72.8,260.3 L72.6,257.8 L74.2,255 L76.4,252.5 L71.5,252.5 L74.4,248.3 L71.3,247.3 L75.4,244.7 L72.5,244 L69,243.7 L67.2,247.8 L67.5,250.5 L67.9,253.7 L65.5,258.8 L60.8,261 L57.3,262.8 L52.2,264.7 L48,265.4 L42.9,262.9 L37.7,259.2 L33.3,254.2 L28.4,250.1 L23.7,245.4 L24.2,242.5 L27.7,244.2 L31.6,243 L34.4,242.4 L38.1,240.5 L41.3,237.9 L41.7,235.3 L39,234.7 L34.9,236.4 L31.4,237.6 L27.7,236.7 L23.8,234.9 L19.1,232.4 L18.9,230.4 L16.9,228 L17,225.4 L20.5,222.8 L16.2,224.1 L14.3,226.7 L14.1,225.3 L13.1,224.1 L16,221.3 L20.6,218.3 L23.4,217.5 L28.8,217.2 L34.2,218.6 L39.2,216.8 L45,215.2 L48.2,217.9 L52.4,215.2 L51.9,211.4 L49.1,205.3 L46.3,200.2 L42.2,198.2 L38.5,193.6 L39.7,186.9 L33.3,184.9 L31,179.4 L35.6,174.7 L39.2,169.3 L44.9,166.6 L49.6,170.7 L56.4,168.6 L62.6,167.5 L66.3,162.3 L69.3,156.7 L74.6,153.9 L79.1,149.9 L82.1,144.1 L86,139.5 L90.9,136.9 L90.8,133.5 L94.1,130.6 L97,127.3 L100.5,124.6 L98.6,122.2 L99.3,118.5 L99.5,114.3 L103.8,111.9 L108.6,110.9 L108,107.5 L103.7,106.5 L100.1,104.4 L99.9,102.6 L94.2,101.1 L88,98.6 L86.2,93.2 L85.8,87.2 L83.3,80.9 L86.8,76.8 L91.9,73.7 L90.6,69.7 L88.4,65.2 L81.8,63.3 L78.5,60.6 L72.8,61 L72,55.3 L78.4,51.1 L84.6,48.9 L86.9,46.8 L93.3,46.3 L101,44.5 L106.8,44.8 L111,48.9 L117.7,51.2 L131,60.9 Z M348.7,362.1 L348.7,363 L348.3,363.7 L349.1,364.1 L349.1,364.9 L348.8,365.2 L348.2,364.8 L347.7,364.7 L348,365.3 L348.4,365.6 L348.7,366.1 L348.8,366.6 L348.6,367.4 L348.6,368.2 L348.3,369 L347.6,369.4 L347.4,368.7 L346.9,368.6 L346.7,368.9 L346.9,369.5 L347.2,370.2 L346.8,369.7 L346.4,370.4 L346.2,371.1 L345.4,370.7 L345.3,369.9 L345.4,369.5 L345.4,368.7 L345.5,368.3 L345.8,367.8 L345.5,367.5 L345.8,366.6 L345.9,366.1 L346,365.5 L345.9,364.8 L346.5,364.3 L346.3,364.1 L346.4,363.3 L347.1,362.8 L347.4,362.3 L347.9,362.1 L348.4,361.9 Z M344.1,380 L344.4,380.6 L344.7,381.3 L344.6,382.1 L344.4,382.4 L345.2,382.4 L344.5,382.7 L344.6,383.4 L344.4,384.2 L344.8,384 L345.3,384.4 L345.2,385.2 L345,386 L344.8,386.9 L344.2,387.1 L344,387.6 L344,388.1 L344.3,387.5 L344.6,387.9 L344.7,388.7 L344.4,389.5 L344.1,389.8 L343.3,389.5 L343.1,388.9 L343,388.3 L342.8,387.9 L342.7,387 L342.1,387 L342,386 L342,385.2 L341.6,384.9 L342,384.1 L342.5,384.3 L342.8,385.1 L342.8,384.2 L342.9,383.4 L343,382.5 L343,381.7 L343.3,380.8 L343.6,380.5 L344,379.8 Z M346.8,370.7 L346.9,371 L347.2,371.4 L347.4,371.9 L347.3,372.5 L347.6,373 L347.9,373.5 L347.7,373.9 L347.6,374.5 L347.6,374.8 L347.7,375.4 L347.8,376 L347.7,376.5 L347.3,376.6 L347.3,376.9 L347,377.4 L346.7,377 L346.3,376.8 L346.2,376.9 L346.7,377.2 L346.3,377.3 L345.7,377.2 L345.5,376.9 L345.7,377.3 L346,377.8 L346.4,378.2 L346.5,378.6 L346,378.9 L345.5,378.8 L345,378.9 L344.4,379 L344.1,378.5 L344.1,377.9 L344.1,377.3 L344.1,376.7 L344.1,376.2 L344.1,375.6 L344.2,375 L344.1,374.7 L344.6,374.4 L344.9,374 L345.2,374.4 L345.2,373.8 L345.1,373.8 L344.6,374 L344.6,373.5 L344.5,372.9 L344.5,372.3 L344.5,371.8 L344.6,371.8 L345.2,371.9 L345.3,371.2 L345.8,371 L346.2,371.2 L346.7,370.9 L346.8,370.7 Z";

export const PROJ = { minLng: 68.1762, maxLng: 97.395, minLat: 8.0737, maxLat: 37.0976, W: 420, H: 480, scale: 13.511848535874162, offX: 12.6, offY: 43.91672963982097 };
export function project(lng: number, lat: number) {
  const x = (lng - PROJ.minLng) * PROJ.scale + PROJ.offX;
  const y = (PROJ.maxLat - lat) * PROJ.scale + PROJ.offY;
  return { xPct: (x / PROJ.W) * 100, yPct: (y / PROJ.H) * 100 };
}

// ─── Polygon geometry — shared by stamp outlines and the ACE radar ─────────

export function polygonVertices(cx: number, cy: number, r: number, sides: number, rotateDeg = -90): [number, number][] {
  const verts: [number, number][] = [];
  for (let i = 0; i < sides; i++) {
    const angle = (Math.PI * 2 * i) / sides + (rotateDeg * Math.PI) / 180;
    verts.push([cx + r * Math.cos(angle), cy + r * Math.sin(angle)]);
  }
  return verts;
}
export function ptsStr(verts: [number, number][]): string {
  return verts.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(" ");
}
export function radarVertices(cx: number, cy: number, values: number[], maxVal: number, maxR: number, rotateDeg = -90): [number, number][] {
  const sides = values.length;
  const verts: [number, number][] = [];
  for (let i = 0; i < sides; i++) {
    const angle = (Math.PI * 2 * i) / sides + (rotateDeg * Math.PI) / 180;
    const r = (Math.max(0, Math.min(maxVal, values[i])) / maxVal) * maxR;
    verts.push([cx + r * Math.cos(angle), cy + r * Math.sin(angle)]);
  }
  return verts;
}

// ─── Stamp shapes — a small, explainable system with four factors ─────────
// 1. SHAPE   — which ACE domain the adventure demands most (Engine/Chassis/
//              Elements/Mind), so the outline itself carries meaning
// 2. COLOR   — difficulty tier
// 3. SIZE    — difficulty tier
// 4. SEED    — the adventure's own slug drives rotation + a subtle per-stamp
//              size variance, so two stamps of the same domain and tier
//              still never look identical, and the same adventure always
//              redraws the same stamp (stable across re-shares)

export function hashSeed(s: string): number {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
  return Math.abs(h) || 1;
}
// Deterministic PRNG (mulberry32) — same seed always produces the same
// sequence, unlike Math.random(), so a re-generated passport is stable.
function mulberry32(seed: number) {
  let s = seed;
  return function () {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export type StampDomain = "engine" | "chassis" | "elements" | "mind";
export interface ACELike { stamina: number; power: number; strength: number; agility: number; water: number; altitude: number; focus: number; nerve: number }
/** Which ACE domain an adventure leans on hardest — decides the stamp's shape family. */
export function dominantDomain(ace: ACELike): StampDomain {
  const sums: Record<StampDomain, number> = {
    engine: ace.stamina + ace.power,
    chassis: ace.strength + ace.agility,
    elements: ace.water + ace.altitude,
    mind: ace.focus + ace.nerve,
  };
  return (Object.keys(sums) as StampDomain[]).reduce((best, d) => (sums[d] > sums[best] ? d : best), "engine");
}

// A scalloped seal outline built from two harmonics — the second, weaker
// ripple keeps any single stamp from looking like a stamped-out template of
// every other one. Used by the "scallop" immigration-stamp family below.
function burstVertices(cx: number, cy: number, rBase: number, waveAmp: number, waveCount: number, rotateDeg = -90): [number, number][] {
  const totalPoints = waveCount * 10;
  const verts: [number, number][] = [];
  for (let i = 0; i < totalPoints; i++) {
    const angle = (Math.PI * 2 * i) / totalPoints + (rotateDeg * Math.PI) / 180;
    const r = rBase + waveAmp * Math.sin(waveCount * angle) + waveAmp * 0.3 * Math.sin(waveCount * 3 * angle);
    verts.push([cx + r * Math.cos(angle), cy + r * Math.sin(angle)]);
  }
  return verts;
}
// A real entry-stamp classic: a scalloped OVAL rather than a circle. Unlike
// the polygon shapes, an ellipse can't be rotated by an angle offset alone
// (its curvature isn't uniform), so points are built axis-aligned in unit
// space and then rotated as real coordinates.
function ovalBurstVertices(cx: number, cy: number, rx: number, ry: number, waveAmp: number, waveCount: number, rotateDeg: number): [number, number][] {
  const totalPoints = waveCount * 10;
  const rad = (rotateDeg * Math.PI) / 180;
  const cos = Math.cos(rad), sin = Math.sin(rad);
  const verts: [number, number][] = [];
  for (let i = 0; i < totalPoints; i++) {
    const angle = (Math.PI * 2 * i) / totalPoints;
    const scale = 1 + waveAmp * Math.sin(waveCount * angle);
    const ux = rx * scale * Math.cos(angle), uy = ry * scale * Math.sin(angle);
    verts.push([cx + ux * cos - uy * sin, cy + ux * sin + uy * cos]);
  }
  return verts;
}

// ─── Trip trophies — 2-3 badges earned by ONE specific completed adventure,
// derived from that adventure's own stats (not the account-wide achievement
// system in lib/achievements.ts). Every adventure has enough data to earn at
// least the domain+difficulty trophy; altitude/distance ones only appear
// when that adventure actually has the field. ──────────────────────────────

export interface TripTrophy { icon: string; label: string }

// What a trip mostly tested — plain words, not a title, so it never reads like a badge
const DOMAIN_TEST: Record<StampDomain, string> = { engine: "ENDURANCE TEST", chassis: "STRENGTH TEST", elements: "WILDERNESS TEST", mind: "NERVE TEST" };
const DISTANCE_VERB: Record<string, string> = { Motorcycling: "RIDDEN", Cycling: "CYCLED", Trekking: "TREKKED", Scrambling: "TREKKED", "Rock Climbing": "CLIMBED" };

export function deriveTripTrophies(opts: {
  type: string; difficulty: string; domain: StampDomain; altitude?: string; distance?: string;
}): TripTrophy[] {
  const trophies: TripTrophy[] = [];

  if (opts.altitude) {
    const passMatch = opts.altitude.match(/\(([^)]+)\)/);
    const value = opts.altitude.split("(")[0].trim();
    trophies.push({
      icon: "MountainSnow",
      label: passMatch ? `${passMatch[1].toUpperCase()} CONQUERED` : `${value.toUpperCase()} HIGH POINT`,
    });
  }

  if (opts.distance) {
    const verb = DISTANCE_VERB[opts.type] ?? "COVERED";
    trophies.push({ icon: "type", label: `${opts.distance.toUpperCase()} ${verb}` });
  }

  trophies.push({
    icon: opts.difficulty === "Advanced" || opts.difficulty === "Extreme" ? "Crown" : "Award",
    label: DOMAIN_TEST[opts.domain],
  });

  return trophies.slice(0, 3);
}

export function TypeIcon({ type, size, color }: { type: string; size: number; color: string }) {
  const def = TYPE_ICON_DEFS[type] ?? TYPE_ICON_DEFS.Mountaineering;
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      {(def.paths ?? []).map((d, i) => (
        <path key={`p${i}`} d={d} stroke={color} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" />
      ))}
      {(def.circles ?? []).map((c, i) => (
        <circle key={`c${i}`} cx={c.cx} cy={c.cy} r={c.r} stroke={color} strokeWidth={1.8} />
      ))}
    </svg>
  );
}

// ─── Immigration stamps — every stamp is a real customs/entry-stamp
// pastiche: a single ink color, a hand-stamped (never-quite-round) border,
// curved agency text following the rim, and a date struck through the
// center. Two factors give the wall of stamps real structure instead of
// visual noise:
//   STATE   → picks the ink color AND the border family (circle/oval/
//             octagon/scallop) from a small curated set, so every stamp
//             from the same state reads as part of one "district office"
//             — exactly like how real passport stamps from the same
//             border post look alike.
//   SEED    → (the adventure's own slug) drives rotation, the ink-wobble
//             on the border, and speckle placement, so no two stamps —
//             even from the same state — are ever pixel-identical.
// Difficulty still shows through size (DIFFICULTY_STAMP_SIZE) and an extra
// ring + corner star for Extreme trips, same as a "priority" endorsement.

const STAMP_INK_PALETTE = ["#8b1a1a", "#1a3c6e", "#2f5233", "#5c2a6e", "#7a4a1f", "#0f5c5c"];
export type StampFamily = "circle" | "oval" | "octagon" | "scallop";
const STAMP_FAMILIES: StampFamily[] = ["circle", "oval", "octagon", "scallop"];

/** Every adventure from the same state gets the same ink color + border family. */
function stateStampStyle(state: string): { ink: string; family: StampFamily } {
  const h = hashSeed(state);
  return { ink: STAMP_INK_PALETTE[h % STAMP_INK_PALETTE.length], family: STAMP_FAMILIES[Math.floor(h / STAMP_INK_PALETTE.length) % STAMP_FAMILIES.length] };
}

/** The hand-stamped (never a perfect curve) border for one ink-family, seeded so the same adventure always redraws identically. */
function stampBorderVertices(family: StampFamily, seed: number, cx: number, cy: number, r: number, rotate: number): [number, number][] {
  const wobbleSeed = seed * 17 + 9;
  switch (family) {
    case "circle": return burstVertices(cx, cy, r, r * 0.035, 13 + (seed % 3), rotate);
    case "oval": return ovalBurstVertices(cx, cy, r * 1.14, r * 0.86, 0.035, 11, rotate);
    case "octagon": {
      const base = polygonVertices(cx, cy, r, 8, rotate);
      const rand = mulberry32(wobbleSeed);
      return base.map(([x, y]) => {
        const j = 1 + (rand() - 0.5) * 0.05;
        return [cx + (x - cx) * j, cy + (y - cy) * j];
      });
    }
    case "scallop": return burstVertices(cx, cy, r * 0.95, r * 0.075, 15 + (seed % 4), rotate);
  }
}

/** Rotates a point around (cx,cy) by `deg` — used to keep the HTML text
 * overlay in sync with the SVG border's own seeded rotation, since the two
 * can't share a single transform (see the note on curvedText below). */
function rotatePoint(x: number, y: number, cx: number, cy: number, deg: number): [number, number] {
  const rad = (deg * Math.PI) / 180;
  const cos = Math.cos(rad), sin = Math.sin(rad);
  const dx = x - cx, dy = y - cy;
  return [cx + dx * cos - dy * sin, cy + dx * sin + dy * cos];
}

/** Places `text` as individual glyphs tangent to a circle of `radius` around
 * (cx,cy), centered on `centerAngleDeg` (0 = 12 o'clock, clockwise), then
 * rotated another `stampRotate` degrees to match the border's own seeded
 * tilt. Rendered as absolutely-positioned HTML `<span>`s — not an SVG
 * `<text>` — because Satori (the edge share-image renderer) doesn't support
 * `<text>` nodes inside an embedded raw SVG; plain positioned HTML text is
 * the same technique this file already uses for the ACE radar's axis
 * labels, and works identically in both the browser and on the edge. */
function curvedText(text: string, cx: number, cy: number, radius: number, centerAngleDeg: number, degPerChar: number, fontSize: number, color: string, upsideDown: boolean, stampRotate: number) {
  const chars = text.split("");
  const span = degPerChar * (chars.length - 1);
  const start = centerAngleDeg - span / 2;
  return chars.map((ch, i) => {
    const angle = start + i * degPerChar;
    const rad = (angle * Math.PI) / 180;
    const dir = upsideDown ? -1 : 1;
    const x0 = cx + dir * radius * Math.sin(rad);
    const y0 = cy - dir * radius * Math.cos(rad);
    const [x, y] = rotatePoint(x0, y0, cx, cy, stampRotate);
    const rot = (upsideDown ? angle + 180 : angle) + stampRotate;
    return (
      <div key={i} style={{ display: "flex", position: "absolute", left: x, top: y, transform: "translate(-50%,-50%)", alignItems: "center", justifyContent: "center" }}>
        <span style={{ display: "flex", fontSize, fontWeight: 800, color, transform: `rotate(${rot}deg)` }}>{ch}</span>
      </div>
    );
  });
}

/** DD·MM·YY struck through the stamp's center, like a real date-wheel. */
function stampDate(iso: string): string {
  const d = parseISODate(iso);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${pad(d.getDate())}·${pad(d.getMonth() + 1)}·${String(d.getFullYear()).slice(2)}`;
}

export function ImmigrationStamp({
  seed, state, date, size, tier,
}: { seed: number; state: string; date: string; size: number; tier: number }) {
  const cx = size / 2, cy = size / 2;
  const { ink, family } = stateStampStyle(state);
  const rand = mulberry32(seed);
  const rotate = rand() * 360;
  const rOuter = size * 0.47, rInner = size * 0.36;
  const textR = size * 0.395;

  // A handful of seeded ink specks — real rubber stamps never lay down
  // perfectly even ink, and this is what keeps the mark from reading as a
  // clean vector badge.
  const speckles = Array.from({ length: 6 + (seed % 5) }, (_, i) => {
    const a = mulberry32(seed * 31 + i * 7 + 1)() * Math.PI * 2;
    const r = rOuter * (0.55 + mulberry32(seed * 53 + i)() * 0.4);
    return { x: cx + r * Math.cos(a), y: cy + r * Math.sin(a), s: 0.6 + mulberry32(seed * 71 + i)() * 1.1 };
  });

  const stateLabel = state.toUpperCase();
  const degPerChar = Math.min(11, 150 / Math.max(stateLabel.length, 1));
  const [dateX, dateY] = rotatePoint(cx, cy + size * 0.03, cx, cy, rotate);
  const [lineX1, lineY1] = rotatePoint(cx - rInner * 0.72, cy, cx, cy, rotate);
  const [lineX2, lineY2] = rotatePoint(cx + rInner * 0.72, cy, cx, cy, rotate);

  return (
    <div style={{ display: "flex", position: "absolute", top: 0, left: 0, width: size, height: size, opacity: 0.88 }}>
      <svg width={size} height={size} style={{ position: "absolute", top: 0, left: 0, mixBlendMode: "multiply" }}>
        <polygon points={ptsStr(stampBorderVertices(family, seed, cx, cy, rOuter, rotate))} fill="none" stroke={ink} strokeWidth={2.75} />
        <polygon points={ptsStr(stampBorderVertices(family, seed + 5, cx, cy, rInner, rotate))} fill="none" stroke={ink} strokeWidth={1} strokeDasharray="2.5 2.5" opacity={0.6} />
        {tier >= 5 && (
          <polygon points={ptsStr(stampBorderVertices(family, seed + 11, cx, cy, size * 0.44, rotate))} fill="none" stroke={ink} strokeWidth={1} opacity={0.45} />
        )}
        <line x1={lineX1} y1={lineY1} x2={lineX2} y2={lineY2} stroke={ink} strokeWidth={1} opacity={0.55} />
        {speckles.map((sp, i) => <circle key={i} cx={sp.x} cy={sp.y} r={sp.s} fill={ink} opacity={0.35} />)}
      </svg>
      {curvedText(stateLabel, cx, cy, textR, 0, degPerChar, size * 0.082, ink, false, rotate)}
      {curvedText("TRAIL TO TIDES", cx, cy, textR, 180, Math.min(11, 130 / 14), size * 0.062, ink, true, rotate)}
      <div style={{ display: "flex", position: "absolute", left: dateX, top: dateY, transform: "translate(-50%,-50%)", alignItems: "center", justifyContent: "center" }}>
        <span style={{ display: "flex", fontSize: size * 0.088, fontWeight: 800, color: ink, letterSpacing: 0.5, transform: `rotate(${rotate}deg)` }}>{stampDate(date)}</span>
      </div>
    </div>
  );
}

// ─── Achievement badge icons — a small curated set covering every icon name
// used in lib/achievements.ts, drawn the same way as the type icons above ───

type BadgeIconDef = { paths?: string[]; circles?: { cx: number; cy: number; r: number }[]; lines?: { x1: number; y1: number; x2: number; y2: number }[] };
const BADGE_ICON_DEFS: Record<string, BadgeIconDef> = {
  Timer: { lines: [{ x1: 10, y1: 2, x2: 14, y2: 2 }, { x1: 12, y1: 14, x2: 15, y2: 11 }], circles: [{ cx: 12, cy: 14, r: 8 }] },
  Dumbbell: { paths: [
    "M17.596 12.768a2 2 0 1 0 2.829-2.829l-1.768-1.767a2 2 0 0 0 2.828-2.829l-2.828-2.828a2 2 0 0 0-2.829 2.828l-1.767-1.768a2 2 0 1 0-2.829 2.829z",
    "m2.5 21.5 1.4-1.4", "m20.1 3.9 1.4-1.4",
    "M5.343 21.485a2 2 0 1 0 2.829-2.828l1.767 1.768a2 2 0 1 0 2.829-2.829l-6.364-6.364a2 2 0 1 0-2.829 2.829l1.768 1.767a2 2 0 0 0-2.828 2.829z",
    "m9.6 14.4 4.8-4.8",
  ] },
  MountainSnow: { paths: ["m8 3 4 8 5-5 5 15H2L8 3z", "M4.14 15.08c2.62-1.57 5.24-1.43 7.86.42 2.74 1.94 5.49 2 8.23.19"] },
  Footprints: { paths: [
    "M4 16v-2.38C4 11.5 2.97 10.5 3 8c.03-2.72 1.49-6 4.5-6C9.37 2 10 3.8 10 5.5c0 3.11-2 5.66-2 8.68V16a2 2 0 1 1-4 0Z",
    "M20 20v-2.38c0-2.12 1.03-3.12 1-5.62-.03-2.72-1.49-6-4.5-6C14.63 6 14 7.8 14 9.5c0 3.11 2 5.66 2 8.68V20a2 2 0 1 0 4 0Z",
    "M16 17h4", "M4 13h4",
  ] },
  Waves: { paths: [
    "M2 6c.6.5 1.2 1 2.5 1C7 7 7 5 9.5 5c2.6 0 2.4 2 5 2 2.5 0 2.5-2 5-2 1.3 0 1.9.5 2.5 1",
    "M2 12c.6.5 1.2 1 2.5 1 2.5 0 2.5-2 5-2 2.6 0 2.4 2 5 2 2.5 0 2.5-2 5-2 1.3 0 1.9.5 2.5 1",
    "M2 18c.6.5 1.2 1 2.5 1 2.5 0 2.5-2 5-2 2.6 0 2.4 2 5 2 2.5 0 2.5-2 5-2 1.3 0 1.9.5 2.5 1",
  ] },
  ScanEye: { paths: [
    "M3 7V5a2 2 0 0 1 2-2h2", "M17 3h2a2 2 0 0 1 2 2v2", "M21 17v2a2 2 0 0 1-2 2h-2", "M7 21H5a2 2 0 0 1-2-2v-2",
    "M18.944 12.33a1 1 0 0 0 0-.66 7.5 7.5 0 0 0-13.888 0 1 1 0 0 0 0 .66 7.5 7.5 0 0 0 13.888 0",
  ], circles: [{ cx: 12, cy: 12, r: 1 }] },
  Shield: { paths: ["M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"] },
  Zap: { paths: ["M4 14a1 1 0 0 1-.78-1.63l9.9-10.2a.5.5 0 0 1 .86.46l-1.92 6.02A1 1 0 0 0 13 10h7a1 1 0 0 1 .78 1.63l-9.9 10.2a.5.5 0 0 1-.86-.46l1.92-6.02A1 1 0 0 0 11 14z"] },
  Pickaxe: { paths: [
    "M14.531 12.469 6.619 20.38a1 1 0 1 1-3-3l7.912-7.912",
    "M15.686 4.314A12.5 12.5 0 0 0 5.461 2.958 1 1 0 0 0 5.58 4.71a22 22 0 0 1 6.318 3.393",
    "M17.7 3.7a1 1 0 0 0-1.4 0l-4.6 4.6a1 1 0 0 0 0 1.4l2.6 2.6a1 1 0 0 0 1.4 0l4.6-4.6a1 1 0 0 0 0-1.4z",
    "M19.686 8.314a12.501 12.501 0 0 1 1.356 10.225 1 1 0 0 1-1.751-.119 22 22 0 0 0-3.393-6.319",
  ] },
  Brain: { paths: [
    "M12 18V5", "M15 13a4.17 4.17 0 0 1-3-4 4.17 4.17 0 0 1-3 4", "M17.598 6.5A3 3 0 1 0 12 5a3 3 0 1 0-5.598 1.5",
    "M17.997 5.125a4 4 0 0 1 2.526 5.77", "M18 18a4 4 0 0 0 2-7.464", "M19.967 17.483A4 4 0 1 1 12 18a4 4 0 1 1-7.967-.517",
    "M6 18a4 4 0 0 1-2-7.464", "M6.003 5.125a4 4 0 0 0-2.526 5.77",
  ] },
  Crown: { paths: [
    "M11.562 3.266a.5.5 0 0 1 .876 0L15.39 8.87a1 1 0 0 0 1.516.294L21.183 5.5a.5.5 0 0 1 .798.519l-2.834 10.246a1 1 0 0 1-.956.734H5.81a1 1 0 0 1-.957-.734L2.02 6.02a.5.5 0 0 1 .798-.519l4.276 3.664a1 1 0 0 0 1.516-.294z",
    "M5 21h14",
  ] },
  Gauge: { paths: ["m12 14 4-4", "M3.34 19a10 10 0 1 1 17.32 0"] },
  BicepsFlexed: { paths: [
    "M12.409 13.017A5 5 0 0 1 22 15c0 3.866-4 7-9 7-4.077 0-8.153-.82-10.371-2.462-.426-.316-.631-.832-.62-1.362C2.118 12.723 2.627 2 10 2a3 3 0 0 1 3 3 2 2 0 0 1-2 2c-1.105 0-1.64-.444-2-1",
    "M15 14a5 5 0 0 0-7.584 2", "M9.964 6.825C8.019 7.977 9.5 13 8 15",
  ] },
  Wind: { paths: ["M12.8 19.6A2 2 0 1 0 14 16H2", "M17.5 8a2.5 2.5 0 1 1 2 4H2", "M9.8 4.4A2 2 0 1 1 11 8H2"] },
  ChefHat: { paths: [
    "M17 21a1 1 0 0 0 1-1v-5.35c0-.457.316-.844.727-1.041a4 4 0 0 0-2.134-7.589 5 5 0 0 0-9.186 0 4 4 0 0 0-2.134 7.588c.411.198.727.585.727 1.041V20a1 1 0 0 0 1 1Z",
    "M6 17h12",
  ] },
  Clapperboard: { paths: [
    "m12.296 3.464 3.02 3.956", "M20.2 6 3 11l-.9-2.4c-.3-1.1.3-2.2 1.3-2.5l13.5-4c1.1-.3 2.2.3 2.5 1.3z",
    "M3 11h18v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z", "m6.18 5.276 3.1 3.899",
  ] },
  Award: { paths: ["M15.477 12.89 17 22l-5-3-5 3 1.523-9.11"], circles: [{ cx: 12, cy: 8, r: 6 }] },
  CheckCircle2: { paths: ["m9 12 2 2 4-4"], circles: [{ cx: 12, cy: 12, r: 10 }] },
  Compass: { paths: ["m16.24 7.76-1.804 5.411a2 2 0 0 1-1.265 1.265L7.76 16.24l1.804-5.411a2 2 0 0 1 1.265-1.265z"], circles: [{ cx: 12, cy: 12, r: 10 }] },
  Heart: { paths: ["M2 9.5a5.5 5.5 0 0 1 9.591-3.676.56.56 0 0 0 .818 0A5.49 5.49 0 0 1 22 9.5c0 2.29-1.5 4-3 5.5l-5.492 5.313a2 2 0 0 1-3 .019L5 15c-1.5-1.5-3-3.2-3-5.5"] },
  Star: { paths: ["M11.525 2.295a.53.53 0 0 1 .95 0l2.31 4.679a2.123 2.123 0 0 0 1.595 1.16l5.166.756a.53.53 0 0 1 .294.904l-3.736 3.638a2.123 2.123 0 0 0-.611 1.878l.882 5.14a.53.53 0 0 1-.771.56l-4.618-2.428a2.122 2.122 0 0 0-1.973 0L6.396 21.01a.53.53 0 0 1-.77-.56l.881-5.139a2.122 2.122 0 0 0-.611-1.879L2.16 9.795a.53.53 0 0 1 .294-.906l5.165-.755a2.122 2.122 0 0 0 1.597-1.16z"] },
  Camera: { paths: ["M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3z"], circles: [{ cx: 12, cy: 13, r: 3 }] },
  Backpack: { paths: ["M4 10a4 4 0 0 1 4-4h8a4 4 0 0 1 4 4v10a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2z","M8 10h8","M8 18h8","M8 22v-6a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v6","M9 6V4a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v2"] },
  Medal: { paths: ["M7.21 15 2.66 7.14a2 2 0 0 1 .13-2.2L4.4 2.8A2 2 0 0 1 6 2h12a2 2 0 0 1 1.6.8l1.6 2.14a2 2 0 0 1 .14 2.2L16.79 15","M11 12 5.12 2.2","m13 12 5.88-9.8","M8 7h8","M12 18v-2h-.5"], circles: [{cx: 12,cy: 17,r: 5}] },
  Globe: { paths: ["M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20","M2 12h20"], circles: [{cx: 12,cy: 12,r: 10}] },
  Map: { paths: ["M14.106 5.553a2 2 0 0 0 1.788 0l3.659-1.83A1 1 0 0 1 21 4.619v12.764a1 1 0 0 1-.553.894l-4.553 2.277a2 2 0 0 1-1.788 0l-4.212-2.106a2 2 0 0 0-1.788 0l-3.659 1.83A1 1 0 0 1 3 19.381V6.618a1 1 0 0 1 .553-.894l4.553-2.277a2 2 0 0 1 1.788 0z","M15 5.764v15","M9 3.236v15"] },
  Route: { paths: ["M9 19h8.5a3.5 3.5 0 0 0 0-7h-11a3.5 3.5 0 0 1 0-7H15"], circles: [{cx: 6,cy: 19,r: 3},{cx: 18,cy: 5,r: 3}] },
  Flag: { paths: ["M4 22V4a1 1 0 0 1 .4-.8A6 6 0 0 1 8 2c3 0 5 2 7.333 2q2 0 3.067-.8A1 1 0 0 1 20 4v10a1 1 0 0 1-.4.8A6 6 0 0 1 16 16c-3 0-5-2-8-2a6 6 0 0 0-4 1.528"] },
  Wrench: { paths: ["M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.106-3.105c.32-.322.863-.22.983.218a6 6 0 0 1-8.259 7.057l-7.91 7.91a1 1 0 0 1-2.999-3l7.91-7.91a6 6 0 0 1 7.057-8.259c.438.12.54.662.219.984z"] },
  Flame: { paths: ["M12 3q1 4 4 6.5t3 5.5a1 1 0 0 1-14 0 5 5 0 0 1 1-3 1 1 0 0 0 5 0c0-2-1.5-3-1.5-5q0-2 2.5-4"] },
  PenLine: { paths: ["M13 21h8","M21.174 6.812a1 1 0 0 0-3.986-3.987L3.842 16.174a2 2 0 0 0-.5.83l-1.321 4.352a.5.5 0 0 0 .623.622l4.353-1.32a2 2 0 0 0 .83-.497z"] },
  BookOpen: { paths: ["M12 7v14","M3 18a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h5a4 4 0 0 1 4 4 4 4 0 0 1 4-4h5a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1h-6a3 3 0 0 0-3 3 3 3 0 0 0-3-3z"] },
  ScrollText: { paths: ["M15 12h-5","M15 8h-5","M19 17V5a2 2 0 0 0-2-2H4","M8 21h12a2 2 0 0 0 2-2v-1a1 1 0 0 0-1-1H11a1 1 0 0 0-1 1v1a2 2 0 1 1-4 0V5a2 2 0 1 0-4 0v2a1 1 0 0 0 1 1h3"] },
  Handshake: { paths: ["m11 17 2 2a1 1 0 1 0 3-3","m14 14 2.5 2.5a1 1 0 1 0 3-3l-3.88-3.88a3 3 0 0 0-4.24 0l-.88.88a1 1 0 1 1-3-3l2.81-2.81a5.79 5.79 0 0 1 7.06-.87l.47.28a2 2 0 0 0 1.42.25L21 4","m21 3 1 11h-2","M3 3 2 14l6.5 6.5a1 1 0 1 0 3-3","M3 4h8"] },
  Users: { paths: ["M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2","M16 3.128a4 4 0 0 1 0 7.744","M22 21v-2a4 4 0 0 0-3-3.87"], circles: [{"cx":9,"cy":7,"r":4}] },
  Link2: { paths: ["M9 17H7A5 5 0 0 1 7 7h2","M15 7h2a5 5 0 1 1 0 10h-2"], lines: [{"x1":8,"y1":12,"x2":16,"y2":12}] },
  Stamp: { paths: ["M14 13V8.5C14 7 15 7 15 5a3 3 0 0 0-6 0c0 2 1 2 1 3.5V13","M20 15.5a2.5 2.5 0 0 0-2.5-2.5h-11A2.5 2.5 0 0 0 4 15.5V17a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1z","M5 22h14"] },
  MessagesSquare: { paths: ["M16 10a2 2 0 0 1-2 2H6.828a2 2 0 0 0-1.414.586l-2.202 2.202A.71.71 0 0 1 2 14.286V4a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z","M20 9a2 2 0 0 1 2 2v10.286a.71.71 0 0 1-1.212.502l-2.202-2.202A2 2 0 0 0 17.172 19H10a2 2 0 0 1-2-2v-1"] },
  Target: { circles: [{"cx":12,"cy":12,"r":10},{"cx":12,"cy":12,"r":6},{"cx":12,"cy":12,"r":2}] },
  UserPlus: { paths: ["M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"], lines: [{"x1":19,"y1":8,"x2":19,"y2":14},{"x1":22,"y1":11,"x2":16,"y2":11}], circles: [{"cx":9,"cy":7,"r":4}] },
  Megaphone: { paths: ["M11 6a13 13 0 0 0 8.4-2.8A1 1 0 0 1 21 4v12a1 1 0 0 1-1.6.8A13 13 0 0 0 11 14H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2z","M6 14a12 12 0 0 0 2.4 7.2 2 2 0 0 0 3.2-2.4A8 8 0 0 1 10 14","M8 6v8"] },
  Smile: { paths: ["M8 14s1.5 2 4 2 4-2 4-2"], lines: [{"x1":9,"x2":9.01,"y1":9,"y2":9},{"x1":15,"x2":15.01,"y1":9,"y2":9}], circles: [{"cx":12,"cy":12,"r":10}] },
  HeartHandshake: { paths: ["M19.414 14.414C21 12.828 22 11.5 22 9.5a5.5 5.5 0 0 0-9.591-3.676.6.6 0 0 1-.818.001A5.5 5.5 0 0 0 2 9.5c0 2.3 1.5 4 3 5.5l5.535 5.362a2 2 0 0 0 2.879.052 2.12 2.12 0 0 0-.004-3 2.124 2.124 0 1 0 3-3 2.124 2.124 0 0 0 3.004 0 2 2 0 0 0 0-2.828l-1.881-1.882a2.41 2.41 0 0 0-3.409 0l-1.71 1.71a2 2 0 0 1-2.828 0 2 2 0 0 1 0-2.828l2.823-2.762"] },
  Sparkles: { paths: ["M11.017 2.814a1 1 0 0 1 1.966 0l1.051 5.558a2 2 0 0 0 1.594 1.594l5.558 1.051a1 1 0 0 1 0 1.966l-5.558 1.051a2 2 0 0 0-1.594 1.594l-1.051 5.558a1 1 0 0 1-1.966 0l-1.051-5.558a2 2 0 0 0-1.594-1.594l-5.558-1.051a1 1 0 0 1 0-1.966l5.558-1.051a2 2 0 0 0 1.594-1.594z","M20 2v4","M22 4h-4"], circles: [{"cx":4,"cy":20,"r":2}] },
  ThumbsUp: { paths: ["M15 5.88 14 10h5.83a2 2 0 0 1 1.92 2.56l-2.33 8A2 2 0 0 1 17.5 22H4a2 2 0 0 1-2-2v-8a2 2 0 0 1 2-2h2.76a2 2 0 0 0 1.79-1.11L12 2a3.13 3.13 0 0 1 3 3.88Z","M7 10v12"] },
  MessageCircle: { paths: ["M2.992 16.342a2 2 0 0 1 .094 1.167l-1.065 3.29a1 1 0 0 0 1.236 1.168l3.413-.998a2 2 0 0 1 1.099.092 10 10 0 1 0-4.777-4.719"] },
  Signpost: { paths: ["M12 13v8","M12 3v3","M18 6a2 2 0 0 1 1.387.56l2.307 2.22a1 1 0 0 1 0 1.44l-2.307 2.22A2 2 0 0 1 18 13H6a2 2 0 0 1-1.387-.56l-2.306-2.22a1 1 0 0 1 0-1.44l2.306-2.22A2 2 0 0 1 6 6z"] },
  Layers: { paths: ["M12.83 2.18a2 2 0 0 0-1.66 0L2.6 6.08a1 1 0 0 0 0 1.83l8.58 3.91a2 2 0 0 0 1.66 0l8.58-3.9a1 1 0 0 0 0-1.83z","M2 12a1 1 0 0 0 .58.91l8.6 3.91a2 2 0 0 0 1.65 0l8.58-3.9A1 1 0 0 0 22 12","M2 17a1 1 0 0 0 .58.91l8.6 3.91a2 2 0 0 0 1.65 0l8.58-3.9A1 1 0 0 0 22 17"] },
  ListChecks: { paths: ["M13 5h8","M13 12h8","M13 19h8","m3 17 2 2 4-4","m3 7 2 2 4-4"] },
  Tent: { paths: ["M3.5 21 14 3","M20.5 21 10 3","M15.5 21 12 15l-3.5 6","M2 21h20"] },
  Mountain: { paths: ["m8 3 4 8 5-5 5 15H2L8 3z"] },
  Aperture: { paths: ["m14.31 8 5.74 9.94","M9.69 8h11.48","m7.38 12 5.74-9.94","M9.69 16 3.95 6.06","M14.31 16H2.83","m16.62 12-5.74 9.94"], circles: [{cx: 12,cy: 12,r: 10}] },
  CloudRain: { paths: ["M4 14.899A7 7 0 1 1 15.71 8h1.79a4.5 4.5 0 0 1 2.5 8.242","M16 14v6","M8 14v6","M12 16v6"] },
  Snowflake: { paths: ["m10 20-1.25-2.5L6 18","M10 4 8.75 6.5 6 6","m14 20 1.25-2.5L18 18","m14 4 1.25 2.5L18 6","m17 21-3-6h-4","m17 3-3 6 1.5 3","M2 12h6.5L10 9","m20 10-1.5 2 1.5 2","M22 12h-6.5L14 15","m4 10 1.5 2L4 14","m7 21 3-6-1.5-3","m7 3 3 6h4"] },
  Secret: { paths: ["M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3","M12 17h.01"], circles: [{cx: 12,cy: 12,r: 10}] },
  Moon: { paths: ["M20.985 12.486a9 9 0 1 1-9.473-9.472c.405-.022.617.46.402.803a6 6 0 0 0 8.268 8.268c.344-.215.825-.004.803.401"] },
  Repeat: { paths: ["m17 2 4 4-4 4","M3 11v-1a4 4 0 0 1 4-4h14","m7 22-4-4 4-4","M21 13v1a4 4 0 0 1-4 4H3"] },
  History: { paths: ["M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8","M3 3v5h5","M12 7v5l4 2"] },
  FastForward: { paths: ["M12 6a2 2 0 0 1 3.414-1.414l6 6a2 2 0 0 1 0 2.828l-6 6A2 2 0 0 1 12 18z","M2 6a2 2 0 0 1 3.414-1.414l6 6a2 2 0 0 1 0 2.828l-6 6A2 2 0 0 1 2 18z"] },
  Trophy: { paths: [
    "M10 14.66v1.626a2 2 0 0 1-.976 1.696A5 5 0 0 0 7 21.978", "M14 14.66v1.626a2 2 0 0 0 .976 1.696A5 5 0 0 1 17 21.978",
    "M18 9h1.5a1 1 0 0 0 0-5H18", "M4 22h16", "M6 9a6 6 0 0 0 12 0V3a1 1 0 0 0-1-1H7a1 1 0 0 0-1 1z", "M6 9H4.5a1 1 0 0 1 0-5H6",
  ] },
};

export function BadgeIcon({ name, size, color }: { name: string; size: number; color: string }) {
  const def = BADGE_ICON_DEFS[name] ?? BADGE_ICON_DEFS.Trophy;
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      {(def.paths ?? []).map((d, i) => (
        <path key={`p${i}`} d={d} stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
      ))}
      {(def.circles ?? []).map((c, i) => (
        <circle key={`c${i}`} cx={c.cx} cy={c.cy} r={c.r} stroke={color} strokeWidth={2} />
      ))}
      {(def.lines ?? []).map((l, i) => (
        <line key={`l${i}`} x1={l.x1} y1={l.y1} x2={l.x2} y2={l.y2} stroke={color} strokeWidth={2} strokeLinecap="round" />
      ))}
    </svg>
  );
}

// ─── ACE radar — the axes always in this order, an octagon whichever way you cut it ─

export const RADAR_AXES = ["stamina", "power", "strength", "agility", "water", "altitude", "focus", "nerve"] as const;
export const RADAR_AXIS_LABELS: Record<string, string> = {
  stamina: "Stamina", power: "Power", strength: "Strength", agility: "Agility",
  water: "Water", altitude: "Altitude", focus: "Focus", nerve: "Nerve",
};
export const RADAR_AXIS_SHORT: Record<string, string> = {
  stamina: "STA", power: "PWR", strength: "STR", agility: "AGI",
  water: "WTR", altitude: "ALT", focus: "FOC", nerve: "NRV",
};
