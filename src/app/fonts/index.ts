// The site's fonts, kept in the project so a build never depends on Google Fonts answering.
// (Google sometimes sends Caveat at an address Next.js can't read, which failed the build.)
//
// Each file covers all the weights listed. "-ext" files hold the ₹ sign and accented letters; they
// download only on pages that use them. globals.css joins the pair under one name, ext first, so
// text uses var(--font-dm-sans), var(--font-display), var(--font-script) as before.
import localFont from "next/font/local";

const dmSans = localFont({
  variable: "--font-dm-sans-latin",
  src: [
    { path: "./dm-sans-latin.woff2", weight: "300" },
    { path: "./dm-sans-latin.woff2", weight: "400" },
    { path: "./dm-sans-latin.woff2", weight: "500" },
    { path: "./dm-sans-latin.woff2", weight: "600" },
    { path: "./dm-sans-latin.woff2", weight: "700" },
    { path: "./dm-sans-latin.woff2", weight: "800" },
    { path: "./dm-sans-latin.woff2", weight: "900" },
  ],
  adjustFontFallback: "Arial",
});
const dmSansExt = localFont({
  variable: "--font-dm-sans-ext",
  src: [
    { path: "./dm-sans-latin-ext.woff2", weight: "300" },
    { path: "./dm-sans-latin-ext.woff2", weight: "400" },
    { path: "./dm-sans-latin-ext.woff2", weight: "500" },
    { path: "./dm-sans-latin-ext.woff2", weight: "600" },
    { path: "./dm-sans-latin-ext.woff2", weight: "700" },
    { path: "./dm-sans-latin-ext.woff2", weight: "800" },
    { path: "./dm-sans-latin-ext.woff2", weight: "900" },
  ],
  declarations: [{ prop: "unicode-range", value: "U+0100-02BA, U+02BD-02C5, U+02C7-02CC, U+02CE-02D7, U+02DD-02FF, U+0304, U+0308, U+0329, U+1D00-1DBF, U+1E00-1E9F, U+1EF2-1EFF, U+2020, U+20A0-20AB, U+20AD-20C4, U+2113, U+2C60-2C7F, U+A720-A7FF" }],
  adjustFontFallback: false,
  preload: false,
});

// Editorial display serif for h1/h2 only; DM Sans stays for body and UI.
// 400 is the light display weight the adventure page's calm headings use
const fraunces = localFont({
  variable: "--font-display-latin",
  src: [
    { path: "./fraunces-latin.woff2", weight: "400" },
    { path: "./fraunces-latin.woff2", weight: "600" },
    { path: "./fraunces-latin.woff2", weight: "700" },
    { path: "./fraunces-latin.woff2", weight: "800" },
  ],
  adjustFontFallback: "Times New Roman",
});
const frauncesExt = localFont({
  variable: "--font-display-ext",
  src: [
    { path: "./fraunces-latin-ext.woff2", weight: "400" },
    { path: "./fraunces-latin-ext.woff2", weight: "600" },
    { path: "./fraunces-latin-ext.woff2", weight: "700" },
    { path: "./fraunces-latin-ext.woff2", weight: "800" },
  ],
  declarations: [{ prop: "unicode-range", value: "U+0100-02BA, U+02BD-02C5, U+02C7-02CC, U+02CE-02D7, U+02DD-02FF, U+0304, U+0308, U+0329, U+1D00-1DBF, U+1E00-1E9F, U+1EF2-1EFF, U+2020, U+20A0-20AB, U+20AD-20C4, U+2113, U+2C60-2C7F, U+A720-A7FF" }],
  adjustFontFallback: false,
  preload: false,
});

// A bolder, more legible script for small personal-touch text (author role labels etc.), where
// Great Vibes' thin strokes disappear at tiny sizes
const caveat = localFont({
  variable: "--font-script-latin",
  src: [
    { path: "./caveat-latin.woff2", weight: "500" },
    { path: "./caveat-latin.woff2", weight: "600" },
    { path: "./caveat-latin.woff2", weight: "700" },
  ],
  adjustFontFallback: "Arial",
  // A few decorative words: not worth loading ahead of the main photo
  preload: false,
});
const caveatExt = localFont({
  variable: "--font-script-ext",
  src: [
    { path: "./caveat-latin-ext.woff2", weight: "500" },
    { path: "./caveat-latin-ext.woff2", weight: "600" },
    { path: "./caveat-latin-ext.woff2", weight: "700" },
  ],
  declarations: [{ prop: "unicode-range", value: "U+0100-02BA, U+02BD-02C5, U+02C7-02CC, U+02CE-02D7, U+02DD-02FF, U+0304, U+0308, U+0329, U+1D00-1DBF, U+1E00-1E9F, U+1EF2-1EFF, U+2020, U+20A0-20AB, U+20AD-20C4, U+2113, U+2C60-2C7F, U+A720-A7FF" }],
  adjustFontFallback: false,
  preload: false,
});

const greatVibes = localFont({
  variable: "--font-cursive",
  src: [
    { path: "./great-vibes-latin.woff2", weight: "400" },
  ],
  adjustFontFallback: "Arial",
  // A few decorative words: not worth loading ahead of the main photo
  preload: false,
});

// Hand-painted marker for accent words in display headlines (hero "Trail" / "Tides")
const permanentMarker = localFont({
  variable: "--font-marker",
  src: [
    { path: "./permanent-marker-latin.woff2", weight: "400" },
  ],
  adjustFontFallback: "Arial",
  preload: false,
});

/** Goes on <body>: makes every --font-* variable available */
export const fontVariables = [dmSans, dmSansExt, fraunces, frauncesExt, caveat, caveatExt, greatVibes, permanentMarker]
  .map((f) => f.variable).join(" ");
