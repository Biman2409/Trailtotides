import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

/** "Bikat Adventures'" and "Trek The Himalayas'", not "Adventures's": a name ending in s takes just the apostrophe */
export function possessive(name: string): string {
  return /s$/i.test(name) ? `${name}'` : `${name}'s`;
}

/** Rupees the Indian way: ₹1,25,000 */
export const inr = (n: number) => `₹${Math.round(n).toLocaleString("en-IN")}`;

/** "1 operator", "3 operators": for any number that sits beside its word */
export const count = (n: number, one: string, many = `${one}s`) => `${n.toLocaleString("en-IN")} ${n === 1 ? one : many}`;
/** "Close by" up to a kilometre or so, then "12 km away" */
export const kmAway = (km: number) => (Math.round(km) < 2 ? "Close by" : `${Math.round(km).toLocaleString("en-IN")} km away`);

/** "Himachal Pradesh / Ladakh" is two places, not a third */
export const statesOf = (state: string) => state.split(" / ");
