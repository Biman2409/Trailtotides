import blurs from "./photoBlurs.json";

/** <Image> props that show a tiny blurred copy of an adventure's main photo until the real one is in.
 *  Server components only: the blurs would weigh down the browser's code. */
export function photoBlur(src: string): { placeholder: "blur"; blurDataURL: string } | Record<string, never> {
  const name = src.split("/").pop()?.replace(/\.\w+$/, "") ?? "";
  const blurDataURL = (blurs as Record<string, string>)[name];
  return blurDataURL ? { placeholder: "blur", blurDataURL } : {};
}

/** A full-width photo on a phone looks sharp at twice its size on screen; three times only makes it slower */
export const HERO_SIZES = "(max-width: 640px) 70vw, 100vw";
