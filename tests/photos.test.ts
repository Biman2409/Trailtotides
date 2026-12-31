import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import imageLoader, { LOCAL_WIDTHS } from "@/lib/imageLoader";
import { adventures } from "@/lib/data";

const names: string[] = JSON.parse(readFileSync("src/lib/localPhotos.json", "utf8"));
const inBucket = adventures.map((a) => a.heroImage).filter((u) => u.includes("/adventure-images/"));

test("every photo listed as local has both files at every width, and a blurred preview", () => {
  const blurs = JSON.parse(readFileSync("src/lib/photoBlurs.json", "utf8"));
  for (const n of names) {
    for (const w of LOCAL_WIDTHS) for (const ext of ["webp", "avif"]) assert.ok(existsSync(`public/photos/${n}-${w}.${ext}`), `${n}-${w}.${ext}`);
    assert.ok(blurs[n], n);
  }
});

test("every adventure's main photo has local copies (if not: node scripts/build-photos.mjs)", () => {
  for (const u of inBucket) assert.match(imageLoader({ src: u, width: 640 }), /^\/photos\/[\w-]+-640\.webp$/, u);
});

test("the next size up is used, and other photos still come from Supabase", () => {
  assert.match(imageLoader({ src: inBucket[0], width: 750 }), /-828\.webp$/);
  assert.match(imageLoader({ src: inBucket[0], width: 3840 }), /-1280\.webp$/);
  assert.match(imageLoader({ src: "https://x.supabase.co/storage/v1/object/public/adventure-images/not-made-yet.jpeg", width: 640 }), /render\/image.*width=640/);
});

test("every home page photo has its files and a blurred preview", () => {
  const src = readFileSync("src/components/ui/custom/HeroSlider.tsx", "utf8");
  const ids = [...src.matchAll(/src: "https:\/\/images\.unsplash\.com\/(photo-[\w-]+)/g)].map((m) => m[1]);
  assert.ok(ids.length >= 9);
  for (const id of ids) for (const w of [750, 1200, 1920]) for (const ext of ["webp", "avif"]) assert.ok(existsSync(`public/photos/${id}-${w}.${ext}`), `${id}-${w}.${ext}`);
  const blurs: string[] = JSON.parse(readFileSync("src/lib/heroBlurs.json", "utf8"));
  assert.equal(blurs.length, ids.length);
  for (const b of blurs) assert.match(b, /^data:image\/webp/);
});
