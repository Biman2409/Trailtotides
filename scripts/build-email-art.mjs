// Draws the emails' pictures, into public/email/:
//   art-<name>.jpg   the slim landscape on top of each kind of email, its icon in the sun or moon, 2x
//   icon-<name>.png  small round icons for lists, 2x
//   mark.png / mark-light.png  the logo without the empty space on its right, so it centres
// Mail apps don't show SVG, so they arrive as pictures. The icons are Lucide's, as on the site.
// Emails already sent point at these files, so change a picture rather than rename or remove it.
// Run: node scripts/build-email-art.mjs

import { writeFile } from "node:fs/promises";
import sharp from "sharp";

const OUT = new URL("../public/email/", import.meta.url);
const W = 1120, H = 320, SUN = { x: 560, y: 150, r: 70 };

/** An icon from lucide-react as SVG shapes */
async function icon(name) {
  const { __iconNode } = await import(new URL(`../node_modules/lucide-react/dist/esm/icons/${name}.js`, import.meta.url));
  return __iconNode.map(([tag, { key, ...a }]) => `<${tag} ${Object.entries(a).map(([k, v]) => `${k}="${v}"`).join(" ")}/>`).join("");
}
const placed = (shapes, x, y, size, color, width = 1.9) =>
  `<g transform="translate(${x - size / 2} ${y - size / 2}) scale(${size / 24})" fill="none" stroke="${color}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round">${shapes}</g>`;

/** The height of a ridge at x: a few waves added up, sharpened into peaks */
const peaks = (x, seed, rough) => [[210, 1], [97, 0.5], [41, 0.22 * rough], [17, 0.09 * rough]].reduce((n, [len, a], i) => n + a * (1 - 2 * Math.abs(Math.sin(x / len + seed * (i + 1.7)))), 0);
function ridge(seed, base, height, color, rough = 1) {
  let d = `M0 ${H}`;
  for (let x = 0; x <= W; x += 4) d += ` L${x} ${(base - peaks(x, seed, rough) * height).toFixed(1)}`;
  return `<path d="${d} L${W} ${H} Z" fill="${color}"/>`;
}
function wave(seed, base, height, color) {
  let d = `M0 ${H}`;
  for (let x = 0; x <= W; x += 6) d += ` L${x} ${(base + Math.sin(x / 70 + seed) * height + Math.sin(x / 31 + seed * 2) * height * 0.3).toFixed(1)}`;
  return `<path d="${d} L${W} ${H} Z" fill="${color}"/>`;
}
/** Pines along the front hill, thinning out towards the middle so the icon stays clear */
function pines(color) {
  let s = "";
  for (let i = 0; i < 46; i++) {
    const x = (i * 197 + 30) % W, far = Math.abs(x - W / 2);
    if (far < 170) continue;
    const h = 24 + ((i * 53) % 30), y = H - 22 + ((i * 31) % 16);
    s += [0, 0.3, 0.6].map((t) => `<path d="M${x} ${y - h + t * h * 0.75} l${(0.2 + t * 0.16) * h} ${h * 0.42} h${-(0.4 + t * 0.32) * h} Z" fill="${color}"/>`).join("") + `<rect x="${x - 1.5}" y="${y}" width="3" height="20" fill="${color}"/>`;
  }
  return s;
}
const stars = Array.from({ length: 60 }, (_, i) => `<circle cx="${((i * 0.6180339) % 1 * W).toFixed(0)}" cy="${((i * 0.7548776) % 1 * 170).toFixed(0)}" r="${0.9 + (i % 3) * 0.6}" fill="#fff" opacity="${0.35 + (i % 4) * 0.15}"/>`).join("");

const SKIES = {
  dawn: { sky: ["#ff8a4c", "#ffb27a", "#ffe0bd"], sun: "#fffaf3", ink: "#ff5100", land: () => ridge(1.1, 205, 46, "#f58a56") + ridge(3.4, 245, 40, "#d9602c") + ridge(5.2, 285, 22, "#8f3514", 0.5) + pines("#5c1f0b") },
  night: { sky: ["#141a33", "#26305a", "#4b4a7d"], sun: "#fdf6e6", ink: "#26305a", land: () => stars + ridge(2.2, 205, 46, "#3a3f6e") + ridge(4.6, 245, 40, "#262b52") + ridge(5.2, 285, 22, "#161a36", 0.5) + pines("#0c0f22") },
  tide: { sky: ["#0f8f97", "#4fc3bd", "#ffdcb0"], sun: "#fffaf3", ink: "#0b7f88", land: () => ridge(1.8, 200, 38, "#3aa5a6") + wave(0, 232, 5, "#1b8f97") + wave(2, 258, 6, "#117a84") + wave(4.4, 284, 7, "#0b626d") },
  ember: { sky: ["#2a1410", "#6e2a16", "#e0672f"], sun: "#ffe9cf", ink: "#d23f00", land: () => stars + ridge(3, 205, 44, "#7a2f1a") + ridge(0.7, 245, 40, "#4a1b10") + ridge(5.2, 285, 22, "#25100b", 0.5) + pines("#120706") },
};
const ART = {
  welcome: ["dawn", "mountain"], operator: ["dawn", "signpost"], mates: ["dawn", "users-round"], stamp: ["dawn", "stamp"], heart: ["dawn", "heart"], story: ["dawn", "book-open"],
  key: ["night", "key-round"], shield: ["night", "shield-check"], mail: ["night", "mail-check"], bell: ["night", "bell"],
  tent: ["tide", "tent"], vote: ["tide", "vote"], pack: ["tide", "backpack"], chat: ["tide", "message-circle"], quote: ["tide", "send"],
  comment: ["dawn", "message-square-text"], fire: ["ember", "flame-kindling"], flag: ["ember", "flag"], news: ["ember", "binoculars"],
};

await Promise.all(Object.entries(ART).map(async ([name, [sky, glyph]]) => {
  const s = SKIES[sky], shapes = await icon(glyph);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}"><defs>
    <linearGradient id="s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${s.sky[0]}"/><stop offset=".45" stop-color="${s.sky[1]}"/><stop offset=".85" stop-color="${s.sky[2]}"/></linearGradient>
    <radialGradient id="g"><stop offset=".3" stop-color="#fff" stop-opacity=".45"/><stop offset=".6" stop-color="#fff" stop-opacity=".12"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient></defs>
    <rect width="${W}" height="${H}" fill="url(#s)"/><circle cx="${SUN.x}" cy="${SUN.y}" r="190" fill="url(#g)"/>${s.land()}
    <circle cx="${SUN.x}" cy="${SUN.y}" r="${SUN.r + 9}" fill="${s.sun}" opacity=".28"/><circle cx="${SUN.x}" cy="${SUN.y}" r="${SUN.r}" fill="${s.sun}"/>${placed(shapes, SUN.x, SUN.y, 72, s.ink)}</svg>`;
  await writeFile(new URL(`art-${name}.jpg`, OUT), await sharp(Buffer.from(svg)).jpeg({ quality: 84, mozjpeg: true, chromaSubsampling: "4:4:4" }).toBuffer());
}));
await Promise.all(Object.entries({ matchmaker: "gauge", group: "tent", mates: "users-round", heart: "heart" }).map(async ([name, glyph]) => {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96"><circle cx="48" cy="48" r="48" fill="#ffe9dd"/>${placed(await icon(glyph), 48, 48, 46, "#e04800", 2)}</svg>`;
  await writeFile(new URL(`icon-${name}.png`, OUT), await sharp(Buffer.from(svg)).png({ compressionLevel: 9, palette: true }).toBuffer());
}));
// logo.png and logo-light.png come from build-email-assets.mjs, and emails already sent use them at their old size
for (const name of ["", "-light"]) await sharp(new URL(`logo${name}.png`, OUT).pathname.replace(/^\/(?=[A-Z]:)/i, "")).trim().png({ compressionLevel: 9, palette: true }).toFile(new URL(`mark${name}.png`, OUT).pathname.replace(/^\/(?=[A-Z]:)/i, ""));
console.log(`Wrote ${Object.keys(ART).length} pictures 4 icons and 2 logos to public/email/`);
