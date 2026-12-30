import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import sharp from "sharp";

// Mail apps in dark mode change the colours behind a picture but not the picture. Lettering drawn on
// nothing has to be readable on white and on black, or it disappears for some readers.
const light = (v: number) => { const c = v / 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
const source = readFileSync("src/lib/email.ts", "utf8");

test("the sign-off picture reads on white and on black", async () => {
  const { data } = await sharp("public/email/signoff-any.png").ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] < 250) continue; // the soft edge of a letter
    const l = 0.2126 * light(data[i]) + 0.7152 * light(data[i + 1]) + 0.0722 * light(data[i + 2]);
    assert.ok(1.05 / (l + 0.05) >= 3, "too pale on white");
    assert.ok((l + 0.05) / 0.05 >= 3, "too dark on black");
  }
});

test("the emails' name is text, and no picture depends on the app's dark mode", () => {
  assert.doesNotMatch(source, /mark-light\.png|mark\.png|logo-light\.png|\/logo\.png|signoff\.png|signoff-light\.png/);
  assert.match(source, /TRAIL <span[^>]*>to<\/span> TIDES<\/a>/);
});
