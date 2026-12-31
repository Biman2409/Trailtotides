import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { NO_FILTERS, writeFilterParams } from "@/lib/adventureFilterState";

const middleware = readFileSync("src/middleware.ts", "utf8");
const nextConfig = readFileSync("next.config.ts", "utf8");

test("middleware runs only for requests with a session cookie, whole or split", () => {
  const keys = [...middleware.matchAll(/type: "cookie", key: "([^"]+)"/g)].map((m) => m[1]);
  const sources = middleware.match(/source: "/g) ?? [];
  assert.equal(keys.length, 2);
  assert.equal(keys.length, sources.length, "every matcher needs a cookie condition");
  assert.equal(keys[1], `${keys[0]}.0`);
});

test("the session cookie is this Supabase project's", { skip: !existsSync(".env.local") }, () => {
  const ref = readFileSync(".env.local", "utf8").match(/NEXT_PUBLIC_SUPABASE_URL="?https:\/\/([a-z0-9]+)\.supabase\.co/)?.[1];
  assert.ok(ref);
  assert.ok(middleware.includes(`key: "sb-${ref}-auth-token"`));
});

test("every filter Explore and the Map write keeps the page out of the index", () => {
  const p = new URLSearchParams();
  writeFilterParams(p, {
    ...NO_FILTERS, search: "x", types: ["Trekking"], states: ["x"], diffs: ["Easy"], durs: ["Weekend"],
    months: ["Jan"], maxPrice: 1, fit: "ready", editorOnly: true,
  });
  const start = nextConfig.indexOf("LISTING_PARAMS = [");
  const listed = nextConfig.slice(start, nextConfig.indexOf("];", start));
  assert.ok(p.size >= 9);
  for (const key of p.keys()) assert.ok(listed.includes(`"${key}"`), `${key} is missing from LISTING_PARAMS`);
});
