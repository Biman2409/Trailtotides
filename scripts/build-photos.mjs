// Makes ready-sized WebP copies of every adventure's main photo in public/photos, so pages load them
// from the site's own servers instead of waiting for Supabase to resize them (that took up to 2 s).
// Also writes src/lib/localPhotos.json, the list src/lib/imageLoader.ts reads: a photo that isn't on
// it still comes from Supabase, so forgetting to run this never breaks a page. photoBlurs.json holds a
// tiny blurred version of each, shown in the page while the photo loads.
//
//   node scripts/build-photos.mjs          add copies for new photos
//   node scripts/build-photos.mjs --all    make every copy again
//
// Copies are named after the original, and browsers keep them for a month: give a replaced photo a new
// name (kedarkantha-v3.jpeg), as add-adventure-image.mjs already asks for.
import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";

const OUT = "public/photos";
const LIST = "src/lib/localPhotos.json";
const BLURS = "src/lib/photoBlurs.json";
const WIDTHS = [384, 640, 828, 1280];
const QUALITY = 74;
const all = process.argv.includes("--all");

const data = fs.readFileSync("src/lib/data.ts", "utf8");
const urls = [...new Set([...data.matchAll(/heroImage:\s*"([^"]+\/adventure-images\/[^"]+)"/g)].map((m) => m[1]))];
fs.mkdirSync(OUT, { recursive: true });

const names = [], blurs = {};
let bytes = 0, failed = 0;
const queue = [...urls];
async function worker() {
  for (let url; (url = queue.shift()); ) {
    const name = path.basename(new URL(url).pathname).replace(/\.\w+$/, "");
    const files = WIDTHS.map((w) => [w, `${OUT}/${name}-${w}.webp`]);
    try {
      if (all || files.some(([, f]) => !fs.existsSync(f))) {
        const res = await fetch(url);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const original = Buffer.from(await res.arrayBuffer());
        for (const [w, f] of files) await sharp(original).rotate().resize({ width: w, withoutEnlargement: true }).webp({ quality: QUALITY, effort: 6 }).toFile(f);
      }
      blurs[name] = `data:image/webp;base64,${(await sharp(files[0][1]).resize(16).webp({ quality: 40 }).toBuffer()).toString("base64")}`;
      names.push(name);
      for (const [, f] of files) bytes += fs.statSync(f).size;
    } catch (e) { failed++; console.error(`${name}: ${e.message}`); }
  }
}
await Promise.all(Array.from({ length: 4 }, worker));
names.sort();
fs.writeFileSync(LIST, JSON.stringify(names) + "\n");
fs.writeFileSync(BLURS, JSON.stringify(Object.fromEntries(names.map((n) => [n, blurs[n]])), null, 1) + "\n");
console.log(`${names.length} photos, ${names.length * WIDTHS.length} files, ${(bytes / 1e6).toFixed(1)} MB${failed ? `, ${failed} failed` : ""}`);
process.exitCode = failed ? 1 : 0;
