import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { SAY, fieldProblem, formProblem, passwordProblem } from "../src/lib/messages";

const files = (dir: string): string[] => readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
  e.isDirectory() ? files(join(dir, e.name)) : /\.tsx?$/.test(e.name) ? [join(dir, e.name)] : []);
const sources = files("src").filter((f) => !/[\\/]cron[\\/]/.test(f)).map((f) => ({ f, text: readFileSync(f, "utf8") }));

test("nobody is shown a bare technical error", () => {
  const bare = /["'`](Unauthori[sz]ed|Not authenticated\.?|Invalid credentials|Something went wrong\.?|Upload failed\.?|Server error|Missing (slug|id|file)|Invalid (request|id))["'`]/;
  assert.deepEqual(sources.filter((s) => bare.test(s.text)).map((s) => s.f), []);
});

test("a service's own error text never becomes the answer", () => {
  const raw = /(return \{[^}]*error: (\w+\??\.)?(error|err|signUpError)\??\.message|tokenData\.error_description)/;
  // email.ts hands its reason to other server code, which logs it and answers in our words
  assert.deepEqual(sources.filter((s) => raw.test(s.text) && !/lib[\\/]email\.ts$/.test(s.f)).map((s) => s.f), []);
});

test("a form check's default wording is replaced, ours is kept", () => {
  assert.match(formProblem("Too big: expected string to have <=100 characters"), /missing or too long/);
  assert.match(formProblem(undefined), /missing or too long/);
  assert.equal(formProblem(SAY.emailInvalid), SAY.emailInvalid);
});

test("a refused password says why", () => {
  assert.equal(passwordProblem({ code: "same_password", message: "x" }), SAY.passwordReused);
  assert.equal(passwordProblem({ code: "weak_password", message: "x" }), SAY.passwordWeak);
});

test("form boxes speak for themselves", () => {
  const box = (type: string, name: string, validity: Partial<ValidityState>, value = "", more = {}) => fieldProblem({ type, name, value, validity, ...more });
  assert.match(box("text", "full_name", { valueMissing: true }), /call you/);
  assert.match(box("email", "email", { typeMismatch: true }, "rahul"), /needs an @/);
  assert.equal(box("email", "email", { typeMismatch: true }, "rahul@"), SAY.emailInvalid);
  assert.equal(box("password", "newPassword", { tooShort: true }, "abc", { minLength: 8 }), SAY.passwordShort(8));
  assert.match(box("number", "size", { rangeOverflow: true }, "99", { max: "50" }), /50 or less/);
  assert.equal(box("text", "x", { patternMismatch: true }), "", "an unknown problem is left to the browser");
});
