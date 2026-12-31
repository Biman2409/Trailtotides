import { test } from "node:test";
import assert from "node:assert/strict";
import { maySignIn } from "@/lib/supabase/session";

test("a session cookie, whole or in parts, counts as maybe signed in", () => {
  assert.ok(maySignIn("sb-abc-auth-token=base64-x", ""));
  assert.ok(maySignIn("theme=dark; sb-abc-auth-token.0=base64-x; sb-abc-auth-token.1=y", ""));
});

test("no cookie, an emptied one, or a half-finished sign-in doesn't", () => {
  assert.ok(!maySignIn("", ""));
  assert.ok(!maySignIn("theme=dark; sb-abc-auth-token=", ""));
  assert.ok(!maySignIn("sb-abc-auth-token-code-verifier=x", ""));
});

test("an emailed link that carries a sign-in does", () => {
  assert.ok(maySignIn("", "#access_token=x&type=invite"));
  assert.ok(maySignIn("", "?code=x"));
  assert.ok(!maySignIn("", "?q=code"));
});
