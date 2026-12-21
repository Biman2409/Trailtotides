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
