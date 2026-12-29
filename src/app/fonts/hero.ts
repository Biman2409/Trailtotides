import localFont from "next/font/local";

/** The home hero's headline face. Apart from index.ts so other pages don't download it. */
export const jakarta = localFont({
  variable: "--font-jakarta",
  src: [
    { path: "./plus-jakarta-sans-latin.woff2", weight: "500" },
    { path: "./plus-jakarta-sans-latin.woff2", weight: "800" },
  ],
  adjustFontFallback: "Arial",
});
