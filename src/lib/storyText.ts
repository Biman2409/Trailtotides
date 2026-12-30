// Plain-text rules for stories: the web address made from a title, and the hashtags

// Addresses under /stories that are already taken by a page
const TAKEN = ["submit"];
/** The web address for a title: "I wish there's more" is i-wish-theres-more. "" when it has no letters we can use. */
export function storySlug(title: string): string {
  const slug = title.normalize("NFKD").replace(/[\u0300-\u036f'\u2018\u2019]/g, "").toLowerCase()
    .replace(/[^a-z0-9]+/g, "-").slice(0, 80).replace(/^-+|-+$/g, "");
  return TAKEN.includes(slug) ? `${slug}-story` : slug;
}

const KEYWORDS = [
  "trekking", "motorcycling", "cycling", "diving", "kayaking", "skiing",
  "mountaineering", "rock climbing", "jeep safari", "road trip", "solo",
  "himalayas", "desert", "coast", "island", "northeast", "urban",
  "camping", "rafting", "paragliding", "high altitude", "expedition",
];
/** The chosen activity leads, so cards and filters show it; then the place, then keywords from the text */
export function tagsFor(text: string, region: string, activity: string): string[] {
  const tags = [activity, region];
  for (const kw of KEYWORDS) {
    // Whole words, so motorcycling isn't also cycling. Title case matches the activity names and icons.
    if (new RegExp(`\\b${kw}\\b`, "i").test(text) && !tags.some((t) => t.toLowerCase() === kw)) tags.push(kw.replace(/\b\w/g, (c) => c.toUpperCase()));
  }
  return tags.slice(0, 6);
}

/** The first few stories with as many different writers as there are: everyone's newest first, then the rest */
export function mixWriters<T extends { author: string; submittedBy?: string }>(stories: T[], howMany: number): T[] {
  const met = new Set<string>();
  const first = stories.filter((s) => { const who = s.submittedBy ?? s.author; return !met.has(who) && !!met.add(who); });
  return [...first, ...stories.filter((s) => !first.includes(s))].slice(0, howMany);
}
