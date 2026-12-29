import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { MAX_COMMENT, MAX_PHOTOS_PER_ADVENTURE, publicName } from "../src/lib/community";

const sql = readFileSync("supabase/migrations/20261230000000_create_photos_and_community.sql", "utf8");

test("a public name never comes from an email address", () => {
  const as = (user_metadata: Record<string, unknown>) => publicName({ user_metadata, email: "secret.name@example.test" } as Parameters<typeof publicName>[0]);
  assert.equal(as({ username: "asha", full_name: "Asha R" }), "asha");
  assert.equal(as({ username: " ", full_name: "Asha R" }), "Asha R");
  assert.equal(as({}), "Explorer");
});

test("the database holds the same limits as the site", () => {
  assert.ok(sql.includes(`>= ${MAX_PHOTOS_PER_ADVENTURE} THEN`));
  assert.ok(sql.includes(`char_length(body) BETWEEN 1 AND ${MAX_COMMENT}`));
});

test("photos, likes and comments can't be reached from the browser", () => {
  for (const t of ["adventure_photos", "community_likes", "community_comments"]) {
    assert.ok(sql.includes(`ALTER TABLE public.${t} ENABLE ROW LEVEL SECURITY`), t);
  }
  assert.ok(!sql.includes("CREATE POLICY"));
  assert.match(sql, /REVOKE ALL ON [^;]+ FROM anon, authenticated;/);
});

test("fonts are in the project, not fetched while building", () => {
  for (const f of readdirSync("src", { recursive: true, encoding: "utf8" })) {
    if (/\.tsx?$/.test(f)) assert.ok(!readFileSync(`src/${f}`, "utf8").includes("next/font/google"), f);
  }
  const files = [...["index", "hero"].map((n) => readFileSync(`src/app/fonts/${n}.ts`, "utf8")).join("").matchAll(/path: "\.\/([^"]+)"/g)].map((m) => m[1]);
  assert.ok(files.length > 0);
  for (const f of files) assert.ok(existsSync(`src/app/fonts/${f}`), f);
});

test("account forms return their problems instead of throwing them", () => {
  // Next.js replaces a thrown message with a technical one on the live site
  assert.ok(!readFileSync("src/app/profile/actions.ts", "utf8").includes("throw new Error"));
});
