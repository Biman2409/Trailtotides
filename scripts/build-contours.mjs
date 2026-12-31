// Draws the site's background contour map: public/textures/contours.svg (a mask, tinted by
// SectionTexture) and contours-tint.svg (the same lines in the .topo colour).
//   node scripts/build-contours.mjs
// The height field is made only of waves that fit the tile a whole number of times, so the lines
// meet exactly at every edge. Every fourth line is an index contour, drawn stronger, as on a topo sheet.
import { mkdirSync, writeFileSync } from "node:fs";

const W = 1200, H = 800, CELL = 16, LEVELS = 13, INDEX = 4;

let seed = 11;
const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
const waves = [];
for (let kx = -3; kx <= 3; kx++) for (let ky = 0; ky <= 2; ky++) {
  if (ky === 0 && kx <= 0) continue;
  waves.push({ kx, ky, amp: (0.5 + rand()) / (kx * kx + ky * ky * 1.6) ** 0.8, at: rand() * Math.PI * 2 });
}
const height = (x, y) => waves.reduce((n, w) => n + w.amp * Math.cos(2 * Math.PI * ((w.kx * x) / W + (w.ky * y) / H) + w.at), 0);

const cols = W / CELL, rows = H / CELL;
const grid = Array.from({ length: rows + 1 }, (_, r) => Array.from({ length: cols + 1 }, (_, c) => height((c % cols) * CELL, (r % rows) * CELL)));
const all = grid.flat(), low = Math.min(...all), high = Math.max(...all);

/** Marching squares: the pieces of one contour, joined into lines */
function trace(level) {
  const at = new Map(), next = new Map();
  const cross = (r1, c1, r2, c2) => {
    const a = grid[r1][c1], b = grid[r2][c2];
    if (a > level === b > level) return null;
    const t = (level - a) / (b - a), key = `${r1},${c1},${r2},${c2}`;
    at.set(key, [(c1 + (c2 - c1) * t) * CELL, (r1 + (r2 - r1) * t) * CELL]);
    return key;
  };
  const join = (a, b) => { for (const [p, q] of [[a, b], [b, a]]) next.set(p, [...(next.get(p) ?? []), q]); };
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    const e = [cross(r, c, r, c + 1), cross(r, c + 1, r + 1, c + 1), cross(r + 1, c, r + 1, c + 1), cross(r, c, r + 1, c)].filter(Boolean);
    for (let i = 0; i + 1 < e.length; i += 2) join(e[i], e[i + 1]);
  }
  const seen = new Set(), lines = [];
  const walk = (start) => {
    const line = [];
    for (let k = start; k && !seen.has(k); k = next.get(k).find((n) => !seen.has(n))) { seen.add(k); line.push(at.get(k)); }
    return line;
  };
  // Lines that leave the tile start at its edge; what is left over are closed loops
  for (const [k, n] of next) if (n.length === 1 && !seen.has(k)) lines.push({ points: walk(k), closed: false });
  for (const k of next.keys()) if (!seen.has(k)) lines.push({ points: walk(k), closed: true });
  return lines.filter((l) => l.points.length > 3);
}

const f = (n) => String(Math.round(n * 10) / 10), pt = ([x, y]) => `${f(x)} ${f(y)}`, mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
// Every other point is enough: the lines curve gently, and the file is half the size
const thin = (p, closed) => p.filter((_, i) => i % 2 === 0 || (!closed && (i === p.length - 1)));
function path({ points, closed }) {
  const p = points.length > 12 ? thin(points, closed) : points;
  if (closed) return `M${pt(mid(p.at(-1), p[0]))}${p.map((q, i) => `Q${pt(q)} ${pt(mid(q, p[(i + 1) % p.length]))}`).join("")}Z`;
  return `M${pt(p[0])}${p.slice(1, -1).map((q, i) => `Q${pt(q)} ${i === p.length - 3 ? pt(p.at(-1)) : pt(mid(q, p[i + 2]))}`).join("")}`;
}

const fine = [], index = [];
for (let i = 1; i <= LEVELS; i++) (i % INDEX === 0 ? index : fine).push(...trace(low + ((high - low) * i) / (LEVELS + 1)).map(path));

const svg = (color, fineAlpha, indexAlpha) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" fill="none" stroke="${color}"><path stroke-opacity="${fineAlpha}" d="${fine.join("")}"/><path stroke-opacity="${indexAlpha}" stroke-width="1.4" d="${index.join("")}"/></svg>\n`;
mkdirSync("public/textures", { recursive: true });
writeFileSync("public/textures/contours.svg", svg("#000", 0.5, 1));
writeFileSync("public/textures/contours-tint.svg", svg("#b08a5c", 0.1, 0.2));
