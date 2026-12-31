import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"

// On its own: tailwind-merge is 8 KB, and utils.ts is on every page
export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}
