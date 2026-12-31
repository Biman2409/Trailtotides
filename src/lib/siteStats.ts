import { adventures, allListedOperators } from "@/lib/data";

const totalAdventures = adventures.length;
// Areas as the "Discover by region" section counts them: "Himachal Pradesh / Ladakh" is two
const totalAreas = new Set(adventures.flatMap((a) => a.state.split(/\s*[/,]\s*/).map((s) => s.trim()).filter(Boolean))).size;
const totalTypes = new Set(adventures.map((a) => a.type)).size;
// The same list the Operators page shows
const totalOperators = allListedOperators.length;

// Each stat links to where that number lives on the site
export const SITE_STATS = [
  { value: totalAdventures, label: "Adventures", href: "/explore" },
  { value: totalAreas,      label: "Areas",      href: "#regions" },
  { value: totalTypes,      label: "Activities", href: "#styles" },
  { value: totalOperators,  label: "Operators",  href: "/operators" },
];
