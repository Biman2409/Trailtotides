import { test } from "node:test";
import assert from "node:assert/strict";
import { changedSlugs, listFrom } from "../src/lib/userLists";

const blob = (s: string) => new Blob([s]);

test("a list that isn't there yet is empty", async () => {
  assert.deepEqual(await listFrom({ data: null, error: { message: "Object not found" } }), []);
});

test("a list that couldn't be read is null, never empty", async () => {
  assert.equal(await listFrom({ data: null, error: { message: "Bucket not found" } }), null);
  assert.equal(await listFrom({ data: null, error: { message: "fetch failed" } }), null);
  assert.equal(await listFrom({ data: null, error: {} }), null);
  assert.equal(await listFrom({ data: blob("not json"), error: null }), null);
  assert.equal(await listFrom({ data: blob('{"a":1}'), error: null }), null);
});

test("a saved list comes back as it was", async () => {
  assert.deepEqual(await listFrom({ data: blob('["a","b"]'), error: null }), ["a", "b"]);
});

test("adding and removing keeps everything else", () => {
  assert.deepEqual(changedSlugs(["a", "b"], ["c", "a"]), ["a", "b", "c"]);
  assert.deepEqual(changedSlugs(["a", "b", "c"], [], ["b"]), ["a", "c"]);
  assert.deepEqual(changedSlugs(["a"], ["a"], ["a"]), ["a"]);
});
