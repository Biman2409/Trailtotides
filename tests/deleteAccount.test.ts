import { test } from "node:test";
import assert from "node:assert/strict";
import type { SupabaseClient } from "@supabase/supabase-js";
import { deletableBy } from "../src/lib/deleteAccountRules";
import { deleteAccount, storyImages } from "../src/lib/deleteAccount";

test("members can delete their account; a password is asked for when there is one", () => {
  assert.deepEqual(deletableBy("user", [{ provider: "email" }]), { allowed: true, needsPassword: true });
  assert.deepEqual(deletableBy("user", [{ provider: "google" }]), { allowed: true, needsPassword: false });
  assert.deepEqual(deletableBy("user", [{ provider: "google" }, { provider: "email" }]), { allowed: true, needsPassword: true });
  // Not knowing how they log in means asking
  assert.deepEqual(deletableBy(undefined, undefined), { allowed: true, needsPassword: true });
});

test("operators and admins can't delete themselves here", () => {
  assert.equal(deletableBy("operator", [{ provider: "email" }]).allowed, false);
  assert.equal(deletableBy("admin", [{ provider: "email" }]).allowed, false);
});

test("only pictures in our own story bucket are picked out of a story", () => {
  const base = "https://x.supabase.co/storage/v1/object/public";
  assert.deepEqual(storyImages({ hero_image: `${base}/story-submissions/1700000000000-ab12c.jpg`, body: `![](${base}/story-submissions/1700000000001-zz9.webp) ${base}/adventure-images/1700000000000-ab12c.jpg` }), ["1700000000000-ab12c.jpg", "1700000000001-zz9.webp"]);
  assert.deepEqual(storyImages({ hero_image: `${base}/story-submissions/../secret.json` }), []);
});

test("if someone's posts can't be looked up, nothing is deleted", async () => {
  let touched = false;
  const failing = { eq: async () => ({ data: null, error: new Error("down") }) };
  const admin = {
    from: () => ({ select: () => failing, delete: () => { touched = true; return failing; } }),
    auth: { admin: { deleteUser: async () => { touched = true; return { error: null }; } } },
  } as unknown as SupabaseClient;
  await assert.rejects(deleteAccount(admin, "someone"), /down/);
  assert.equal(touched, false);
});
