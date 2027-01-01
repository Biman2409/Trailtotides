import { SAY } from "@/lib/messages";
import { NextRequest, NextResponse } from "next/server";
import OpenAI from "openai";
import { adventures } from "@/lib/data";
import type { AdventureType } from "@/lib/data";
import { rateLimitShared, getClientIp } from "@/lib/rateLimit";
import { getACE, difficultyLabel, isEstimated, computeDifficulty, computeMatchScore, READY_MIN, STRETCH_MIN, type ACE } from "@/lib/ace";
import { stripEmphasis } from "@/lib/emphasis";
import { nextSteps, trainingTip, AXIS_LABEL } from "@/lib/fitness";
import { fromPrice, operatorPriceOf } from "@/lib/leadPrices";
import { parseTrip, applyTrip, hasTrip, fitsTrip, failingChecks, tripPhrase, relaxedNote, kmFrom, type Check, type TripAsk } from "@/lib/tripAsk";
import { inr, metresOf } from "@/lib/utils";
import { suitsBeginners } from "@/lib/trekLists";

// Gemini's free tier via its OpenAI-compatible endpoint — no billing required.
// https://ai.google.dev/gemini-api/docs/openai
// COMPASS_AI=off (in Vercel) runs Compass on the keyword engine alone: instant answers, no AI key
const hasGeminiKey = !!process.env.GEMINI_API_KEY && process.env.COMPASS_AI !== "off";
const client = hasGeminiKey
  ? new OpenAI({
      apiKey: process.env.GEMINI_API_KEY,
      baseURL: "https://generativelanguage.googleapis.com/v1beta/openai/",
      // A stuck model mustn't freeze the chat. The models run side by side, so this is the
      // longest anyone waits before the keyword search answers instead
      timeout: 25_000,
      maxRetries: 0,
    })
  : null;

// Tried in order. The lite models answer in a few seconds on the free tier (the full Flash
// ones can hang for minutes); the "latest" alias follows Google's newest lite model, so the
// chat keeps working when they retire one, as they did gemini-2.5-flash for new keys.
// GEMINI_MODEL (set in Vercel) swaps the first one without a code change.
const GEMINI_MODELS = [...new Set([process.env.GEMINI_MODEL || "gemini-3.5-flash-lite", "gemini-flash-lite-latest"])];

// Room for the slow free-tier models, so the platform never cuts the function off first
export const maxDuration = 60;

// ─── Dynamically derive available vs coming-soon types ────────────────────────

const ALL_TYPES: AdventureType[] = [
  "Trekking", "Motorcycling", "Cycling", "Diving", "Kayaking", "Skiing",
  "Mountaineering", "Rock Climbing", "Scrambling", "Jeep Safari", "Caving",
  "Urban Adventure", "Paragliding", "Hot Air Balloon", "Ice Skating",
];

const AVAILABLE_TYPES = [...new Set(adventures.map((a) => a.type))];
const COMING_SOON_TYPES = ALL_TYPES.filter((t) => !AVAILABLE_TYPES.includes(t));

// ─── Slim catalog: only what the model needs for lookup ──────────────────────
// Exclude long free-text fields (description, tagline, etc.) to save tokens

const CATALOG = adventures.map((a) => ({
  slug: a.slug,
  name: a.name,
  state: a.state,
  type: a.type,
  difficulty: computeDifficulty(getACE(a)), // same rating the site shows, not the raw data field
  estimate: isEstimated(a) || undefined,
  days: a.durationDays,
  region: a.region,
  altitude: a.altitude ?? undefined,
  tags: (a.tags ?? []).slice(0, 4),
  season: a.bestSeason,
}));

const CATALOG_STR = JSON.stringify(CATALOG);

// ─── System prompt ────────────────────────────────────────────────────────────

const SYSTEM_PROMPT = `You are Compass.AI — a warm, knowledgeable Indian adventure travel advisor for Trail to Tides.

## Live catalog (JSON — use ONLY these slugs):
${CATALOG_STR}

## LIVE types: ${AVAILABLE_TYPES.join(", ")}
## COMING SOON (no live adventures yet): ${COMING_SOON_TYPES.join(", ")}

---

## Response rules:

**Specific request** (place / activity / difficulty / duration mentioned):
→ Reply in 1 sentence max, then immediately follow with:
<recommendations>[{"slug":"exact-slug","name":"Exact Name","reason":"why it fits in one sentence"}]</recommendations>
→ Recommend 1–3 adventures. ONLY use exact slugs from the catalog.
→ Do NOT write more than one sentence before the recommendations block.

**Vague request** ("something fun", "I want a trip", "recommend anything"):
→ Ask ONE focused question: "How many days?" / "Which month?" / "Trek, bike ride or rafting?"
→ Never offer or mention coastal, beach, island or sea trips: none are live yet. Every live adventure is in the Himalayas.
→ No recommendations yet.

**Refinement** ("something easier", "different state", "shorter"):
→ Acknowledge briefly, give new recommendations.

**Coming-soon type** (Diving, Paragliding, Hot Air Balloon, Ice Skating, Scrambling):
→ Say Trail to Tides doesn't list it yet. Don't promise dates, places or operators for it.
→ Ask if they want to explore what's live instead.
→ No <recommendations> block yet.

**Training or preparation** ("how do I get fitter for…", "how to prepare for altitude"):
→ Give 2–3 concrete steps. If this user's TRAINING line is below, use it. Otherwise include <suggest_ace/> so the Adventure Matchmaker can give a plan for their level. Altitude can't be trained at home: prior nights at altitude and a slow ascent matter most.

**General travel chat** (weather, best time, permits, about a place):
→ Answer briefly from general knowledge and say so ("generally", "check before you go"), then offer to find an adventure there.

**User confused / indecisive** (fitness doubts, "I don't know", "can't decide", "which one", "too many options"):
→ Include <suggest_ace/> + 1 sentence pointing them to the Adventure Matchmaker — a short fitness check (a 2-minute quick match, or about 3 minutes for the full version) that rates every adventure for their body, faster than browsing back and forth with you.
→ Still give recommendations if you can make a reasonable guess.

**Third+ round of recommendations without the user committing:**
→ Include <suggest_ace/> and note the Adventure Matchmaker will narrow it down in one pass instead of more back-and-forth.

## Hard rules:
- ONLY use slugs from the catalog above. Never invent slugs, adventures or operators.
- This catalog has no prices, operators, dates or availability (budgets are answered separately). Never say Trail to Tides doesn't list prices: each adventure's page compares operators' prices. Never state a price, fee, operator name, batch date, availability, permit cost or current trail/road/weather condition as fact. For prices and operators, point to the adventure's page on Trail to Tides, where operators' own prices are compared; for permits and conditions, say rules change and to confirm with the local forest/tourism office or the operator.
- Health and safety: give general guidance only, never medical advice. For heart, lung or other medical conditions at altitude, say to see a doctor before booking.
- Difficulty is the catalog's "difficulty" field (Easy, Moderate, Hard, Advanced, Extreme) and nothing else. Never call an adventure easier or harder than that field says. Where "estimate" is true, that level is an early estimate (only treks are fully scored so far): say so when you state it.
- When the user asks for a difficulty ("moderate", "easy", "challenging"…), recommend ONLY adventures whose "difficulty" field is that level. If none fit the rest of the request, say so and offer the nearest level, naming it.
- Never recommend a coming-soon type — say it's coming soon instead.
- When the user names a month or season, recommend ONLY adventures whose "season" includes it. When they give a trip length ("weekend", "5 days", "a week"), recommend ONLY adventures whose "days" is within a day of it (a weekend is 1–3 days). When they name a city to start from, prefer adventures near it.
- Keep text responses concise (1–3 sentences max before any recommendations).
- Don't say "I" awkwardly. Speak as Compass.AI, not a generic bot.
- When you mention <suggest_ace/> in your own words, call it the "Adventure Matchmaker", not "ACE" — ACE is the fitness engine behind it, Matchmaker is the thing users actually take.`;

// ─── Helpers ──────────────────────────────────────────────────────────────────

function resolveSlug(raw: string): string | null {
  const slug = raw?.trim();
  if (!slug) return null;

  // Exact match
  if (adventures.find((a) => a.slug === slug)) return slug;

  const clean = slug.toLowerCase();
  const nameFromSlug = clean.replace(/-/g, " ");

  // Try various fuzzy matches
  const match = adventures.find((a) => {
    const aSlug = a.slug.toLowerCase();
    const aName = a.name.toLowerCase();
    return (
      aSlug === clean ||
      aName === nameFromSlug ||
      aName.replace(/\s+/g, "-") === clean ||
      aSlug.includes(clean) ||
      clean.includes(aSlug) ||
      aName.includes(nameFromSlug) ||
      nameFromSlug.includes(aName)
    );
  });

  return match ? match.slug : null;
}

function parseRecommendations(content: string) {
  const recMatch = content.match(/<recommendations>([\s\S]*?)<\/recommendations>/);
  if (!recMatch) return [];
  try {
    const raw = recMatch[1].trim();
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];

    return parsed
      .map((r: Record<string, string>) => {
        const resolvedSlug = resolveSlug(r.slug ?? "");
        return resolvedSlug
          ? { slug: resolvedSlug, name: r.name ?? "", reason: r.reason ?? "" }
          : null;
      })
      .filter((r): r is { slug: string; name: string; reason: string } => r !== null)
      .filter((r) => adventures.find((a) => a.slug === r.slug));
  } catch {
    return [];
  }
}

function cleanText(content: string): string {
  return content
    .replace(/<recommendations>[\s\S]*?<\/recommendations>/g, "")
    .replace(/<suggest_ace\s*\/>/g, "")
    .trim();
}

// ─── Keyword fallback ─────────────────────────────────────────────────────────

function keywordSearch(query: string, limit = 3) {
  const q = query.toLowerCase();
  const words = q.split(/\s+/).filter((w) => w.length > 2);

  const synonyms: Record<string, string[]> = {
    beginner: ["Easy", "Moderate", "beginner"],
    easy: ["Easy", "Moderate", "beginner"],
    hard: ["Hard", "Advanced", "Extreme"],
    difficult: ["Hard", "Advanced"],
    challenging: ["Hard", "Advanced"],
    extreme: ["Extreme", "Advanced"],
    bike: ["Motorcycling"],
    biking: ["Motorcycling"],
    motorbike: ["Motorcycling"],
    motorcycle: ["Motorcycling"],
    cycle: ["Cycling"],
    cycling: ["Cycling"],
    climb: ["Mountaineering", "Rock Climbing"],
    mountaineering: ["Mountaineering"],
    snow: ["glacier", "winter", "skiing", "snow"],
    skiing: ["Skiing"],
    kayak: ["Kayaking"],
    kayaking: ["Kayaking"],
    water: ["Diving", "Kayaking", "Surfing", "River Rafting", "Snorkelling"],
    coastal: ["Diving", "Surfing", "Snorkelling", "beach", "coast"],
    coast: ["Diving", "Surfing", "Snorkelling", "beach", "coast"],
    ocean: ["Diving", "Surfing", "Snorkelling"],
    sea: ["Diving", "Surfing", "Snorkelling"],
    beach: ["Diving", "Surfing", "Snorkelling", "beach"],
    dive: ["Diving"],
    diving: ["Diving"],
    scuba: ["Diving"],
    snorkel: ["Snorkelling"],
    snorkelling: ["Snorkelling"],
    surf: ["Surfing"],
    surfing: ["Surfing"],
    raft: ["River Rafting"],
    rafting: ["River Rafting"],
    cave: ["Caving"],
    caving: ["Caving"],
    jeep: ["Jeep Safari"],
    safari: ["Jeep Safari"],
    andaman: ["andaman"],
    kerala: ["Kerala", "Western Ghats"],
    kashmir: ["Kashmir", "Jammu"],
    himachal: ["Himachal"],
    ladakh: ["Ladakh"],
    uttarakhand: ["Uttarakhand"],
    sikkim: ["Sikkim"],
    northeast: ["Northeast"],
    spiti: ["Spiti"],
    weekend: ["2 days", "3 days"],
    summit: ["summit", "peak", "Mountaineering"],
    lake: ["lake"],
    glacier: ["glacier"],
    pass: ["pass"],
    family: ["Easy", "Moderate", "beginner"],
    solo: ["solo"],
    remote: ["remote"],
    scenic: ["scenic", "views"],
  };

  const expandedTerms = [...words];
  for (const w of words) {
    if (synonyms[w]) expandedTerms.push(...synonyms[w]);
  }

  const scored = adventures.map((a) => {
    // Weight matches by field — the activity type/region are what a synonym like
    // "water" → "Diving" is really trying to signal; generic description text
    // shouldn't outweigh that and pull in unrelated results.
    const primary = [a.type].join(" ").toLowerCase();
    const secondary = [a.state, a.region ?? ""].join(" ").toLowerCase();
    const rest = [
      a.name, computeDifficulty(getACE(a)), ...(a.tags ?? []), a.tagline ?? "", stripEmphasis(a.description ?? ""), a.bestSeason ?? "",
    ].join(" ").toLowerCase();

    let score = 0;
    for (const term of expandedTerms) {
      const t = term.toLowerCase();
      if (primary.includes(t)) score += 4;
      if (secondary.includes(t)) score += 3;
      if (rest.includes(t)) score += 1;
    }
    return { a, score };
  });

  return scored
    .filter((s) => s.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map((s) => s.a);
}

// ─── Fitness-aware matching ───────────────────────────────────────────────────
// The client sends the visitor's Matchmaker profile (8 levels, 1–5) with each message, so
// recommendations respect what their body can actually handle.

const ACE_KEYS = ["stamina", "power", "strength", "agility", "water", "altitude", "focus", "nerve"] as const;

function parseAce(raw: unknown): ACE | null {
  if (!raw || typeof raw !== "object") return null;
  const out: Record<string, number> = {};
  for (const k of ACE_KEYS) {
    const v = Number((raw as Record<string, unknown>)[k]);
    if (!Number.isFinite(v) || v < 0 || v > 5) return null;
    out[k] = v;
  }
  return out as unknown as ACE;
}

const LEVEL: Record<string, number> = { Easy: 1, Moderate: 2, Hard: 3, Advanced: 4, Extreme: 5 };
const BEGINNER_WORDS = /\b(beginner|beginners|easy|first[- ]?time|first trek|gentle|newbie|novice|not too hard|family|never (trekked|hiked|been)|no experience)\b/i;

const ratingOf = (slug: string) => {
  const a = adventures.find((x) => x.slug === slug);
  return a ? computeDifficulty(getACE(a)) : null;
};

/**
 * The difficulty levels the visitor asked for, in the site's own ratings, or null if they didn't
 * ask. The model is told to respect the catalog's rating but doesn't always; this is enforced.
 */
function requestedDifficulty(query: string): string[] | null {
  const q = query.toLowerCase().replace(/\bnot (too |that |very )?(hard|difficult|tough)\b/g, " gentle ");
  const want = new Set<string>();
  if (/\bextreme\b/.test(q)) want.add("Extreme");
  if (/\b(advanced|expert)\b/.test(q)) want.add("Advanced");
  if (/\b(hard|difficult|challenging|tough|strenuous)\b/.test(q)) want.add("Hard");
  if (/\b(moderate|medium|intermediate)\b/.test(q)) want.add("Moderate");
  if (/\beasy\b/.test(q)) want.add("Easy");
  if (/\b(beginners?|first[- ]?time|first trek|gentle|newbie|novice|family)\b/.test(q)) { want.add("Easy"); want.add("Moderate"); }
  return want.size ? [...want] : null;
}

// The activity and place a visitor names are hard limits when topping up picks: a "moderate trek
// in Uttarakhand" must never become a rafting trip just because rafting there is Moderate
const TYPE_WORDS: [RegExp, string][] = [
  [/\b(trek|treks|trekking|hike|hikes|hiking)\b/, "Trekking"],
  [/\b(motorbike|motorcycle|motorcycling|bike trip|bike ride|biking|ride|riding)\b/, "Motorcycling"],
  [/\b(cycle|cycling|bicycle)\b/, "Cycling"],
  [/\b(raft|rafting)\b/, "River Rafting"],
  [/\b(mountaineering|summit|expedition|peak)\b/, "Mountaineering"],
];
const PLACE_WORDS: [RegExp, string][] = [
  [/\b(kashmir|jammu|srinagar|sonamarg)\b/, "Jammu & Kashmir"],
  [/\b(himachal|manali|spiti|kullu|kinnaur|parvati)\b/, "Himachal"],
  [/\b(uttarakhand|garhwal|kumaon|rishikesh|dehradun)\b/, "Uttarakhand"],
  [/\b(ladakh|leh|zanskar)\b/, "Ladakh"],
  [/\b(sikkim|gangtok)\b/, "Sikkim"],
  [/\b(darjeeling|west bengal|bengal)\b/, "West Bengal"],
  [/\b(nepal|everest|annapurna)\b/, "Nepal"],
];

function requestLimits(query: string) {
  const q = query.toLowerCase();
  return {
    types: TYPE_WORDS.filter(([re]) => re.test(q)).map(([, t]) => t),
    places: PLACE_WORDS.filter(([re]) => re.test(q)).map(([, p]) => p),
  };
}

/**
 * Adventures at the wanted levels within the activity and place asked for, best keyword match
 * first. When nothing at those levels fits, the nearest level that does (and which one it was).
 */
function pickByDifficulty(query: string, wanted: string[], exclude: Set<string>, limit: number) {
  const { types, places } = requestLimits(query);
  const fits = (a: typeof adventures[0]) =>
    !exclude.has(a.slug) &&
    (types.length === 0 || types.includes(a.type)) &&
    (places.length === 0 || places.some((p) => a.state.includes(p)));
  const ranked = keywordSearch(query, adventures.length);
  // When, how long and from where are hard limits as well (relaxed only if nothing fits)
  const pool = applyTrip([...ranked, ...adventures.filter((a) => !ranked.includes(a))].filter(fits), parseTrip(query)).list;
  const exact = pool.filter((a) => wanted.includes(computeDifficulty(getACE(a))));
  if (exact.length > 0) return { picks: exact.slice(0, limit), nearest: null as string | null };
  if (pool.length === 0) return { picks: [], nearest: null as string | null };
  const gap = (a: typeof adventures[0]) => Math.min(...wanted.map((w) => Math.abs(LEVEL[computeDifficulty(getACE(a))] - LEVEL[w])));
  const best = Math.min(...pool.map(gap));
  const nearest = pool.filter((a) => gap(a) === best);
  return { picks: nearest.slice(0, limit), nearest: computeDifficulty(getACE(nearest[0])) };
}

/** A factual one-liner from the site's own data, for picks the model got wrong or didn't explain. */
function factualReason(a: typeof adventures[0], trip?: TripAsk): string {
  const km = trip?.city ? ` About ${Math.round(kmFrom(trip, a) / 10) * 10} km from ${trip.city.name}.` : "";
  return `${difficultyLabel(a)} ${a.type.toLowerCase()} in ${a.state}, ${a.durationDays}${a.bestSeason ? `. Best ${a.bestSeason}` : ""}.${km}`;
}

const DIFFICULTY_WORD = /\b(easy|moderate|hard|advanced|extreme|gentle|beginner[- ]friendly|challenging|tough|strenuous)\b/gi;
const WORD_LEVEL: Record<string, string> = {
  easy: "Easy", gentle: "Easy", "beginner-friendly": "Easy", "beginner friendly": "Easy", moderate: "Moderate",
  hard: "Hard", challenging: "Hard", tough: "Hard", strenuous: "Hard", advanced: "Advanced", extreme: "Extreme",
};

/** True when a reason describes the adventure at a different level than the site rates it. */
function misstatesDifficulty(reason: string, slug: string): boolean {
  const rating = ratingOf(slug);
  const said = [...reason.matchAll(DIFFICULTY_WORD)].map((m) => WORD_LEVEL[m[0].toLowerCase()]).filter(Boolean);
  return !!rating && said.length > 0 && !said.includes(rating);
}

/** Their next training steps (the levels that open the most adventures), for training questions */
function trainingHint(ace: ACE): string {
  const steps = nextSteps(ace, adventures).slice(0, 3);
  if (!steps.length) return "";
  return `
TRAINING (use for training or "how do I get ready" questions, in this order): ${steps
    .map((s) => `${AXIS_LABEL[s.axis]} ${s.from}→${s.to} opens ${s.unlocked} more adventure${s.unlocked === 1 ? "" : "s"}: ${trainingTip(s.axis, s.from, s.to)}`)
    .join(" | ")}`;
}

/** Tells the model which adventures this person is ready for, so it stops suggesting ones they aren't. */
function fitnessHint(ace: ACE | null): string {
  if (!ace) return "";
  const groups = { ready: [] as string[], stretch: [] as string[], notYet: [] as string[] };
  for (const a of adventures) {
    const s = computeMatchScore(ace, getACE(a));
    (s >= READY_MIN ? groups.ready : s >= STRETCH_MIN ? groups.stretch : groups.notYet).push(a.slug);
  }
  return `\n\n## This user's fitness (from the Adventure Matchmaker)
Levels 1–5: ${ACE_KEYS.map((k) => `${k} ${ace[k]}`).join(", ")}.
READY for: ${groups.ready.join(", ") || "none"}
STRETCH (possible with preparation): ${groups.stretch.join(", ") || "none"}
NOT YET (beyond them today): ${groups.notYet.join(", ") || "none"}
Rules: recommend READY adventures first. Only suggest a STRETCH one if it fits the request especially well, and say it will need preparation. Never recommend a NOT YET adventure unless they explicitly ask for it by name — then say plainly it's beyond their current fitness. You don't need to mention the Matchmaker; they've already taken it.${trainingHint(ace)}`;
}

/** Keyword fallback, made safe: respects "beginner" wording and the user's fitness when known. */
function pickFallback(query: string, ace: ACE | null, limit = 3) {
  const wanted = requestedDifficulty(query);
  let list = wanted ? pickByDifficulty(query, wanted, new Set(), 15).picks : keywordSearch(query, 15);
  const trip = parseTrip(query);
  if (!wanted && hasTrip(trip)) {
    const { types, places } = requestLimits(query);
    const inScope = (a: typeof adventures[0]) => (types.length === 0 || types.includes(a.type)) && (places.length === 0 || places.some((p) => a.state.includes(p)));
    list = applyTrip([...list, ...adventures.filter((a) => !list.includes(a))].filter(inScope), trip).list;
  }
  const minAlt = /\b(?:above|over|more than|higher than)\s*(\d[\d,]{2,})\s*m/i.exec(query);
  if (minAlt) {
    const need = Number(minAlt[1].replace(/,/g, ""));
    const high = adventures.filter((a) => metresOf(a.altitude) >= need);
    list = [...list.filter((a) => high.includes(a)), ...high.filter((a) => !list.includes(a))];
  }
  if (BEGINNER_WORDS.test(query)) {
    const gentle = list.filter((a) => (a.type === "Trekking" ? suitsBeginners(a) : LEVEL[computeDifficulty(getACE(a))] <= 2));
    list = gentle.length > 0 ? gentle : list.filter((a) => LEVEL[computeDifficulty(getACE(a))] <= 3);
  }
  if (ace) {
    const scored = list.map((a) => ({ a, s: computeMatchScore(ace, getACE(a)) }));
    const fitting = scored.filter((x) => x.s >= STRETCH_MIN);
    list = (fitting.length > 0 ? fitting : scored).sort((x, y) => y.s - x.s).map((x) => x.a);
  }
  // Adventures you can book come first; "operators coming soon" ones only fill the gaps
  list = [...list.filter((a) => a.operators.length > 0), ...list.filter((a) => a.operators.length === 0)];
  return list.slice(0, limit);
}

function fallbackReason(adventure: typeof adventures[0], query: string, ace: ACE | null = null): string {
  if (ace) {
    const s = computeMatchScore(ace, getACE(adventure));
    if (s >= READY_MIN) return `A strong fit for your fitness — ${s}% match.`;
    if (s >= STRETCH_MIN) return `A stretch for you (${s}% match) — doable with some preparation.`;
  }
  const q = query.toLowerCase();
  if (q.includes(adventure.state.toLowerCase())) return `Located in ${adventure.state}, matching your region preference.`;
  if (q.includes(adventure.type.toLowerCase())) return `A well-rated ${adventure.type} adventure in India.`;
  if (adventure.type === "Trekking" && suitsBeginners(adventure)) return `A good first trek: no technical ground, and it stays below 4,000 m.`;
  if (LEVEL[computeDifficulty(getACE(adventure))] <= 2) return `Rated ${difficultyLabel(adventure)}: within reach for most people with a few weeks of training.`;
  return `One of the top ${adventure.type} experiences on Trail to Tides.`;
}

/** A question that wants an answer (permits, training, a comparison), not a list of adventures */
const INFO_QUESTION = /\b(permits?|train|training|improve|prepare|preparation|acclimati[sz]\w*|why|what is|what are|compare|comparison|versus|vs\.?|difference|safe|safety|altitude sickness|ams)\b/i;

/**
 * What Compass says when the AI can't answer. A question gets an honest "can't answer that now"
 * and a pointer, not a list of unrelated adventures; a search gets the keyword answer, which
 * says plainly when a limit (a weekend, a level) had to be relaxed.
 */
function honestFallback(query: string, ace: ACE | null) {
  if (INFO_QUESTION.test(query) && !/\b(recommend|suggest|find|show|which (trek|adventure))\b/i.test(query)) {
    return {
      text: "Compass.AI can't answer that one right now. Adventurepedia has guides on permits, altitude, fitness and preparation, and every adventure page lists its season, safety notes and the operators who run it.",
      recommendations: [], cards: [],
    };
  }
  const k = keywordAnswer(query, ace);
  if (!k.picks.length) return null;
  return { text: k.text, recommendations: k.recommendations, cards: k.picks };
}

// ─── Indecision detection ────────────────────────────────────────────────────

function detectIndecision(messages: { role: string; content: string }[]): boolean {
  const userMessages = messages.filter((m) => m.role === "user");

  // Only signal-based detection — never force ACE just because of round count
  if (userMessages.length >= 2) {
    const recentText = userMessages.slice(-3).map((m) => m.content.toLowerCase()).join(" ");
    const signals = [
      "don't know", "not sure", "no idea", "can't decide", "hard to choose",
      "help me decide", "overwhelmed", "confused", "am i ready",
      "fit enough", "what level", "my fitness", "not fit", "first time",
      "complete beginner", "total beginner", "which one", "can't choose",
      "too many options", "so many choices",
    ];
    if (signals.some((s) => recentText.includes(s))) return true;
  }

  return false;
}

// Check if query is about a coming-soon type (to skip keyword fallback)
// Note: Kayaking/Diving are declared types but currently have zero live adventures,
// so generic water/coastal phrasing needs to route here too, not just the exact type name.
const NEEDS_REASONING = /\b(permits?|compare|comparison|versus|vs\.?|difference|better|train|training|prepare|preparation|improve|acclimati[sz]\w*|how|why|when|what is|what are|which is|should i|can i|budget|cost|price|cheap|afford|under|below|above|over|more than|less than|friends|group|family|kids|my wife|my husband|my partner)\b|₹|rs\.?\s?\d|\d{3,}\s?(m|km|metres|meters|rupees|inr)\b|\?/i;

/**
 * Keyword search answers on its own only when the question names an activity, a place or a
 * trek: "a 5 day trek in Uttarakhand", "Hampta Pass", "bike trip in Ladakh". Vague asks and
 * follow-ups ("something shorter") need the conversation, so they go to the AI.
 */
function keywordCanAnswer(query: string): boolean {
  // Questions, comparisons, numbers and groups need reasoning, not a list: "what permits for
  // Goechala", "compare X and Y", "above 5,000 m", "under ₹15,000", "how do I train", "4 friends"
  if (NEEDS_REASONING.test(query)) return false;
  const { types, places } = requestLimits(query);
  if (types.length > 0 || places.length > 0) return true;
  const q = query.toLowerCase();
  // A trek's name without its last word, so "hampta pass" finds "Hampta Pass Trek"
  return adventures.some((a) => {
    const name = a.name.toLowerCase().replace(/\s+(trek|ride|climb|expedition|circuit|trail)$/, "");
    return name.length > 3 && q.includes(name);
  });
}

/** Adventures the visitor named ("hampta pass" finds "Hampta Pass Trek"; "kedarkantha" finds
 *  "Kedarkantha Summit Trek" by its slug, kedarkantha-trek) */
function namedIn(query: string) {
  const q = query.toLowerCase();
  return adventures.filter((a) => {
    const name = a.name.toLowerCase().replace(/\s+(trek|ride|climb|expedition|circuit|trail)$/, "");
    const short = a.slug.replace(/-(trek|ride|climb|expedition|circuit|trail|bike|cycling)$/, "").replace(/-/g, " ");
    // A slug that boils down to a place ("ladakh", "spiti") names the region, not this adventure
    const isPlace = PLACE_WORDS.some(([re]) => re.test(short));
    return (name.length > 3 && q.includes(name)) || (!isPlace && short.length > 4 && new RegExp(`\\b${short}\\b`).test(q));
  });
}

/** The keyword answer: picks, a factual reason for each, and an honest line when nothing fits the level asked */
function keywordAnswer(query: string, ace: ACE | null) {
  const wanted = requestedDifficulty(query);
  const { types, places } = requestLimits(query);
  const what = types.length === 1 ? ({ Trekking: "treks", Motorcycling: "bike trips", Cycling: "cycling trips", "River Rafting": "rafting trips", Mountaineering: "climbs" } as Record<string, string>)[types[0]] ?? "adventures" : "adventures";
  const where = places.length === 1 ? ` in ${places[0]}` : "";
  let picks = pickFallback(query, ace);
  let text = "";
  if (wanted) {
    const r = pickByDifficulty(query, wanted, new Set(), 3);
    if (r.nearest && r.picks.length) {
      picks = r.picks;
      text = `There are no ${wanted.join(" or ").toLowerCase()} ${what}${where} on Trail to Tides yet. The closest are rated ${r.nearest}:`;
    }
  }
  // A trek asked for by name leads, with the closest keyword matches after it
  const named = namedIn(query);
  if (!text && named.length) {
    const sameKind = picks.filter((a) => !named.includes(a) && named.some((n) => n.type === a.type));
    picks = [...named, ...sameKind].slice(0, 3);
    const more = picks.length - named.length;
    text = named.length === 1
      ? `Here's ${named[0].name}${more ? `, plus ${more} more like it` : ""}.`
      : `Here are the ones you named${more ? `, plus ${more} more like them` : ""}.`;
    // Named, but asked for a month it doesn't run in: say so rather than recommend it silently
    const askedTrip = parseTrip(query);
    const offSeason = askedTrip.months.length ? named.filter((a) => failingChecks(a, askedTrip).includes("months")) : [];
    if (offSeason.length) text += ` Heads up: ${offSeason.map((a) => `${a.name} runs ${a.bestSeason}`).join("; ")}, so it's out of season for the month you asked.`;
  }
  const trip = parseTrip(query);
  if (!text && picks.length && hasTrip(trip)) {
    const missed = [...new Set(picks.flatMap((a) => failingChecks(a, trip)))] as Check[];
    const phrase = tripPhrase(trip);
    text = missed.length ? relaxedNote(trip, missed)
      : picks.length === 1 ? `Here's the one ${phrase}: ${picks[0].name}.` : `Here are ${picks.length} ${what}${where} ${phrase}.`;
  }
  if (!text && picks.length) {
    text = picks.length === 1 ? `Here's the best match${where ? where : ""}: ${picks[0].name}.` : `Here are ${picks.length} ${what}${where} that fit what you asked.`;
  }
  return {
    text,
    picks,
    recommendations: picks.map((a) => ({ slug: a.slug, name: a.name, reason: ace ? fallbackReason(a, query, ace) : factualReason(a, hasTrip(trip) ? trip : undefined) })),
  };
}

function isComingSoonQuery(query: string): boolean {
  const q = query.toLowerCase();
  // Rafting is live, even when asked as "white water rafting"
  if (q.includes("raft")) return false;
  return COMING_SOON_TYPES.some((t) => q.includes(t.toLowerCase())) ||
    ["scuba", "dive", "diving", "paraglide", "paragliding", "balloon", "hot air",
      "ice skate", "ice skating", "scramble", "scrambling",
      "water", "coastal", "ocean", "beach", "surf", "surfing", "snorkel",
      "kayak", "kayaking"].some((w) => q.includes(w));
}

// ─── Budget and "easier than…" — answered from the data, not by the model ────

/** "under ₹15,000", "below 20k", "budget of 12000 rupees" → rupees, or null */
function budgetOf(query: string): number | null {
  const m = query.toLowerCase().replace(/,/g, "").match(/\b(?:under|below|less than|within|up ?to|max(?:imum)?|cheaper than|budget(?: of| is)?)\s*(?:rs\.?|inr|₹)?\s*(\d+(?:\.\d+)?)\s*(k|thousand|lakhs?|l)?\b/);
  if (!m) return null;
  const n = Number(m[1]) * (m[2] === "k" || m[2] === "thousand" ? 1000 : m[2]?.startsWith("l") ? 100000 : 1);
  return n >= 1000 && n <= 1000000 ? n : null;
}


/** Adventures whose listed "from" price fits the budget, within the activity and place asked for, cheapest first */
function budgetAnswer(query: string, budget: number) {
  const { types, places } = requestLimits(query);
  const fits = adventures.filter((a) => {
    const p = fromPrice(a);
    return p !== null && p <= budget && (types.length === 0 || types.includes(a.type)) && (places.length === 0 || places.some((pl) => a.state.includes(pl)));
  });
  const trip = parseTrip(query);
  const pool = hasTrip(trip) ? applyTrip(fits, trip).list : fits;
  const picks = [...pool].sort((a, b) => fromPrice(a)! - fromPrice(b)!).slice(0, 3);
  const text = picks.length
    ? pool.length === 1
      ? `1 adventure starts under ${inr(budget)} on Trail to Tides, by the operator's listed starting price (open it to see what's included):`
      : `${pool.length} adventures start under ${inr(budget)} on Trail to Tides. The cheapest${pool.length > picks.length ? ` ${picks.length}` : ""}, by the operator's listed starting price (open each to see what it includes):`
    : `Nothing on Trail to Tides starts under ${inr(budget)}${types.length || places.length ? " for that" : ""} yet. The lowest listed starting price is ${inr(Math.min(...adventures.map(fromPrice).filter((p): p is number => p !== null)))}.`;
  return {
    text,
    picks,
    recommendations: picks.map((a) => ({ slug: a.slug, name: a.name, reason: `From ${inr(fromPrice(a)!)}. ${factualReason(a)}` })),
  };
}

const PRICE_QUESTION = /\b(price|prices|cost|costs|how much|cheapest|fee|fees|charge|charges|rate|rates)\b/i;

/**
 * "Kedarkantha price, which operator is cheapest?": answered from the listed prices, the same
 * ones the adventure page shows, never from the model (which can't know them)
 */
function priceAnswer(query: string) {
  if (!PRICE_QUESTION.test(query) || budgetOf(query)) return null;
  const named = namedIn(query);
  if (named.length !== 1) return null;
  const a = named[0];
  const ops = a.operators
    .map((o) => ({ name: o.name, p: operatorPriceOf(a.slug, o) }))
    .filter((o): o is { name: string; p: { price: number; full: boolean } } => !!o.p)
    .sort((x, y) => x.p.price - y.p.price);
  if (!ops.length) {
    return { text: `${a.name} has no operators listed on Trail to Tides yet, so there's no price to show. Open it to see similar adventures you can book.`, picks: [a],
      recommendations: [{ slug: a.slug, name: a.name, reason: factualReason(a) }] };
  }
  const fmt = (o: (typeof ops)[number]) => `${o.name} ${inr(o.p.price)}${o.p.full ? "" : " (their headline fee)"}`;
  const text = ops.length === 1
    ? `${a.name} is listed from ${fmt(ops[0])} per person${ops[0].p.full ? ", the full trip with GST and transport from the pick-up city" : ""}. Open it to see dates and what's included.`
    : `${a.name}: the cheapest is ${fmt(ops[0])} per person, then ${ops.slice(1).map(fmt).join(", ")}. Prices are the full trip (fee, GST and transport from the pick-up city) where the operator lists it. Open it to compare dates and inclusions side by side.`;
  return { text, picks: [a], recommendations: [{ slug: a.slug, name: a.name, reason: `From ${inr(ops[0].p.price)} with ${ops[0].name}. ${factualReason(a)}` }] };
}

const EASIER = /\b(easier|less (?:hard|difficult|tough|challenging|strenuous)|too (?:hard|difficult|tough|much|challenging)|gentler|simpler)\b/i;
const HARDER = /\b(harder|tougher|more (?:challenging|difficult)|too easy|bigger challenge)\b/i;
const kmApart = (a: { lat: number; lng: number }, b: { lat: number; lng: number }) => {
  const r = Math.PI / 180, dLat = (b.lat - a.lat) * r, dLng = (b.lng - a.lng) * r;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(dLng / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(h));
};

/**
 * "Too hard for me, something easier nearby?" after an adventure was named: the same activity,
 * rated easier (or harder), nearest to it first. The model used to answer this with whatever
 * it liked (a Hard motorcycle ride as the "easier" alternative to a trek).
 */
function refineAnswer(messages: { role: string; content: string }[]) {
  const last = messages[messages.length - 1].content;
  const dir = EASIER.test(last) ? -1 : HARDER.test(last) ? 1 : 0;
  if (!dir) return null;
  let ref: typeof adventures[0] | undefined = namedIn(last)[0];
  for (let i = messages.length - 2; !ref && i >= 0; i--) ref = namedIn(messages[i].content)[0];
  if (!ref) return null;
  const refLevel = LEVEL[computeDifficulty(getACE(ref))];
  const wantedType = requestLimits(last).types[0] ?? ref.type;
  const pool = adventures.filter((a) => a !== ref && a.type === wantedType && Math.sign(LEVEL[computeDifficulty(getACE(a))] - refLevel) === dir);
  const picks = pool.sort((a, b) => kmApart(ref!, a) - kmApart(ref!, b)).slice(0, 3);
  const word = dir < 0 ? "Easier" : "Harder";
  return {
    text: picks.length
      ? `${word} than ${ref.name} (rated ${difficultyLabel(ref)}), nearest first:`
      : `Nothing ${word.toLowerCase()} than ${ref.name} of that kind is on Trail to Tides yet.`,
    picks,
    recommendations: picks.map((a) => ({ slug: a.slug, name: a.name, reason: `${factualReason(a)} About ${Math.round(kmApart(ref!, a) / 10) * 10} km from ${ref!.name}.` })),
  };
}

// ─── Route handler ────────────────────────────────────────────────────────────

/** The most recent turns sent to the model, and the most characters kept from each */
const MAX_TURNS = 12;
const MAX_CHARS = 1500;

export async function POST(req: NextRequest) {
  const { allowed, retryAfterMs } = await rateLimitShared(`chat:${getClientIp(req)}`, 20, 5 * 60_000);
  if (!allowed) {
    return NextResponse.json(
      { error: "Compass.AI needs to catch its breath. Try again in a few minutes." },
      { status: 429, headers: { "Retry-After": String(Math.ceil(retryAfterMs / 1000)) } }
    );
  }

  try {
    const body = await req.json().catch(() => null);
    if (!body || typeof body !== "object") return NextResponse.json({ error: SAY.stale }, { status: 400 });
    const { recommendationRounds, ace: rawAce } = body;
    const userAce = parseAce(rawAce);
    // Only the visitor's and Compass's own turns, the recent ones, each kept short: the browser
    // can't add "system" turns of its own, and a long paste can't run up the model bill
    const messages: { role: "user" | "assistant"; content: string }[] = Array.isArray(body.messages)
      ? body.messages
          .filter((m: unknown): m is { role: string; content: string } =>
            !!m && typeof m === "object" && ((m as { role?: unknown }).role === "user" || (m as { role?: unknown }).role === "assistant") && typeof (m as { content?: unknown }).content === "string")
          .slice(-MAX_TURNS)
          .map((m: { role: string; content: string }) => ({ role: m.role as "user" | "assistant", content: m.content.slice(0, MAX_CHARS) }))
      : [];
    if (messages.length === 0 || messages[messages.length - 1].role !== "user") {
      return NextResponse.json({ error: "Ask a question first, like “an easy snow trek in December”." }, { status: 400 });
    }

    const serverDetectedIndecision = detectIndecision(messages);
    // Been shown adventures 2+ times without committing — nudge toward the Matchmaker instead of more browsing.
    const shownRecommendationsRepeatedly = typeof recommendationRounds === "number" && recommendationRounds >= 2;
    const shouldSuggestAce = serverDetectedIndecision || shownRecommendationsRepeatedly;

    const hint = serverDetectedIndecision
      ? "\n\n[HINT: User seems indecisive. Include <suggest_ace/> in your response alongside any recommendations, and call it the Adventure Matchmaker in your own words.]"
      : shownRecommendationsRepeatedly
      ? "\n\n[HINT: You've already shown this user recommendations 2+ times this conversation without them settling on one. Include <suggest_ace/> and briefly note that the Adventure Matchmaker (a 2-minute quick match) would narrow things down in one pass instead of more browsing.]"
      : "";

    const systemContent = SYSTEM_PROMPT + hint + fitnessHint(userAce);

    const chatMessages: { role: "user" | "assistant" | "system"; content: string }[] = [
      { role: "system", content: systemContent },
      ...messages,
    ];

    // Keywords first: instant and free, and right for anything that names an activity, place or
    // trek. The AI only answers what keywords can't place: vague asks, follow-ups, open questions.
    const firstQuery = messages.filter((m: { role: string }) => m.role === "user").slice(-1)[0]?.content ?? "";
    // Budgets and "easier/harder than that one" come straight from the catalogue's own prices and ratings
    const budget = budgetOf(firstQuery);
    const exact = priceAnswer(firstQuery) ?? (budget ? budgetAnswer(firstQuery, budget) : refineAnswer(messages));
    if (exact) {
      return NextResponse.json({ text: exact.text, recommendations: exact.recommendations, cards: exact.picks, suggestAce: shouldSuggestAce });
    }
    if (keywordCanAnswer(firstQuery) && !isComingSoonQuery(firstQuery)) {
      const kw = keywordAnswer(firstQuery, userAce);
      if (kw.picks.length > 0) {
        return NextResponse.json({ text: kw.text, recommendations: kw.recommendations, cards: kw.picks, suggestAce: shouldSuggestAce });
      }
    }

    // No AI configured (missing/empty GEMINI_API_KEY, or COMPASS_AI=off) — keyword search only
    if (!client) {
      if (process.env.COMPASS_AI !== "off") console.error("Compass.AI: GEMINI_API_KEY is not configured — using keyword search only.");
      const lastQuery = messages.filter((m: { role: string }) => m.role === "user").slice(-1)[0]?.content ?? "";

      if (isComingSoonQuery(lastQuery)) {
        return NextResponse.json({
          text: "Trail to Tides doesn't list diving, kayaking or other water adventures yet, apart from river rafting. Want to see what's live today instead?",
          recommendations: [],
          cards: [],
          suggestAce: shouldSuggestAce,
        });
      }

      const fallback = honestFallback(lastQuery, userAce);
      if (fallback) return NextResponse.json({ ...fallback, suggestAce: shouldSuggestAce });
      return NextResponse.json({
        text: "Tell me a region, activity, or trip length and I'll pull up matching adventures.",
        recommendations: [],
        cards: [],
        suggestAce: shouldSuggestAce,
      });
    }

    // Every model at once, first answer wins. The free tier takes 15–25 s per answer, so asking
    // them one after another left people waiting 40 s for a fallback. Any failure (limit, bad
    // key, retired model) just drops out; if all fail the keyword search answers.
    let rateLimited = false;
    const ask = (model: string) =>
      client.chat.completions.create({ model, messages: chatMessages, temperature: 0.5, max_tokens: 500 })
        .then((r) => {
          const text = r.choices[0]?.message.content ?? "";
          if (!text) throw new Error("empty reply");
          return text;
        })
        .catch((apiErr: unknown) => {
          rateLimited ||= apiErr instanceof OpenAI.APIError && apiErr.status === 429;
          console.error(`Compass.AI: ${model} failed —`, apiErr instanceof OpenAI.APIError ? `${apiErr.status} ${apiErr.message}` : apiErr);
          throw apiErr;
        });
    const rawContent = await Promise.any(GEMINI_MODELS.map(ask)).catch(() => "");

    if (!rawContent) {
      const lastQuery = messages.filter((m: { role: string }) => m.role === "user").slice(-1)[0]?.content ?? "";
      const fallback = honestFallback(lastQuery, userAce);
      if (fallback) return NextResponse.json({ ...fallback, suggestAce: shouldSuggestAce });
      return NextResponse.json(rateLimited
        ? { rateLimited: true, text: "", recommendations: [], cards: [], suggestAce: false }
        : { text: "Tell me a region, activity, or trip length and I'll pull up matching adventures.", recommendations: [], cards: [], suggestAce: shouldSuggestAce });
    }

    const suggestAce = /<suggest_ace\s*\/>/.test(rawContent) || shouldSuggestAce;
    let recommendations = parseRecommendations(rawContent);

    // Hold the model to the site's difficulty ratings: drop picks at a level the visitor didn't
    // ask for (topping up from the catalog), and replace reasons that misstate a rating
    const askedQuery = messages.filter((m: { role: string }) => m.role === "user").slice(-1)[0]?.content ?? "";
    const askedFor = requestedDifficulty(askedQuery);
    let replacedPicks = false;
    let nearestNote = "";
    if (askedFor && recommendations.length > 0) {
      const kept = recommendations.filter((r) => askedFor.includes(ratingOf(r.slug) ?? ""));
      if (kept.length < recommendations.length) {
        replacedPicks = true;
        const { picks, nearest } = pickByDifficulty(askedQuery, askedFor, new Set(kept.map((r) => r.slug)), recommendations.length - kept.length);
        // Nothing at the asked level: show the nearest level only if nothing else was kept, and say so
        const extra = nearest && kept.length > 0 ? [] : picks;
        if (nearest && kept.length === 0 && extra.length > 0) {
          const { types, places } = requestLimits(askedQuery);
          const what = types.length === 1 ? { Trekking: "treks", Motorcycling: "bike trips", Cycling: "cycling trips", "River Rafting": "rafting trips", Mountaineering: "climbs" }[types[0]] ?? "adventures" : "adventures";
          const where = places.length === 1 ? ` in ${places[0]}` : "";
          nearestNote = `There are no ${askedFor.join(" or ").toLowerCase()} ${what}${where} on Trail to Tides yet. The closest are rated ${nearest}:`;
        }
        recommendations = [...kept, ...extra.map((a) => ({ slug: a.slug, name: a.name, reason: factualReason(a) }))];
      }
    }
    const askedTrip = parseTrip(askedQuery);
    if (hasTrip(askedTrip) && recommendations.length > 0) {
      const kept = recommendations.filter((r) => { const a = adventures.find((x) => x.slug === r.slug); return a && fitsTrip(a, askedTrip); });
      if (kept.length < recommendations.length) {
        replacedPicks = true;
        const extra = pickFallback(askedQuery, userAce, 3).filter((a) => !kept.some((k) => k.slug === a.slug)).slice(0, 3 - kept.length);
        recommendations = [...kept, ...extra.map((a) => ({ slug: a.slug, name: a.name, reason: factualReason(a, askedTrip) }))];
        const missed = [...new Set(recommendations.flatMap((r) => failingChecks(adventures.find((x) => x.slug === r.slug)!, askedTrip)))] as Check[];
        nearestNote = missed.length ? relaxedNote(askedTrip, missed) : `Here are ${recommendations.length} adventures ${tripPhrase(askedTrip)}.`;
      }
    }
    recommendations = recommendations.map((r) => {
      const a = adventures.find((x) => x.slug === r.slug)!;
      return !r.reason || misstatesDifficulty(r.reason, r.slug) ? { ...r, name: a.name, reason: factualReason(a, hasTrip(askedTrip) ? askedTrip : undefined) } : r;
    });
    const cards = recommendations
      .map((r) => adventures.find((a) => a.slug === r.slug))
      .filter(Boolean);

    // The model's sentence may name or describe a pick that was swapped out
    let text = replacedPicks ? nearestNote : cleanText(rawContent);

    if (!text && recommendations.length > 0) {
      const names = recommendations.map((r) => r.name);
      text = names.length === 1
        ? `Here's a great pick — ${names[0]}.`
        : `Here are ${names.length} adventures that match.`;
    }

    if (cards.length > 0) {
      return NextResponse.json({ text, recommendations, cards, suggestAce });
    }

    // Keyword fallback — skip if it's clearly a coming-soon query
    const lastQuery = messages.filter((m: { role: string }) => m.role === "user").slice(-1)[0]?.content ?? "";

    // The model answered in words and chose not to recommend (a permits or training question):
    // keep its answer, with only the adventures the visitor named, rather than unrelated cards
    if (text) {
      const named = namedIn(lastQuery);
      return NextResponse.json({
        text,
        recommendations: named.map((a) => ({ slug: a.slug, name: a.name, reason: factualReason(a) })),
        cards: named,
        suggestAce,
      });
    }

    if (!isComingSoonQuery(lastQuery)) {
      const fallback = pickFallback(lastQuery, userAce);
      if (fallback.length > 0) {
        return NextResponse.json({
          text: text || "Here are some adventures that might match.",
          recommendations: fallback.map((a) => ({ slug: a.slug, name: a.name, reason: fallbackReason(a, lastQuery, userAce) })),
          cards: fallback,
          suggestAce,
        });
      }
    }

    return NextResponse.json({
      text: text || "Could you tell me a bit more — which region or type of adventure interests you?",
      recommendations: [],
      cards: [],
      suggestAce,
    });
  } catch (err: unknown) {
    console.error("Compass.AI error:", err);
    return NextResponse.json({ error: "Compass.AI has lost its bearings. Please try again in a moment." }, { status: 500 });
  }
}
