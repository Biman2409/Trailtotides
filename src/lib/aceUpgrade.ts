// Moves results saved before 2027-01-01 onto today's scale. Until then the quiz asked about heights
// under Nerve (they belong to Focus), never asked about being far from help, and placed altitude one
// level too low. The saved answers say which quiz a result came from. No imports beyond types, so
// every page that reads a saved result can use this without loading the quiz.
import type { ACE } from "./ace";

type Answers = Partial<Record<string, string>>;
const LEVEL: Record<string, number> = { A: 1, B: 2, C: 3, D: 4, E: 5 };
const clamp = (n: number) => Math.min(5, Math.max(1, Math.round(n)));

/** Old altitude answers in today's options. "A" is left out: it was "never above 2,500 m" and "got sick" in one */
const OLD_ALTITUDE: Record<string, string> = { B: "C", C: "D", D: "E", E: "E", U: "U" };

/** The saved answers under today's questions. Anything that can't be carried over is asked again. */
export function upgradeAnswers(answers: Answers): Answers {
  const out: Answers = { ...answers };
  delete out["altitude-1"]; delete out["focus-1"]; delete out["nerve-1"];
  const heights = answers["nerve-1"], altitude = answers["altitude-1"];
  if (heights) out["focus-2"] ??= heights;
  if (altitude && OLD_ALTITUDE[altitude]) out["altitude-2"] ??= OLD_ALTITUDE[altitude];
  return out;
}

/** A saved result's scores on today's scale; unchanged when it came from today's quiz or kept no answers */
export function currentAce(ace: ACE, answers: unknown): ACE {
  const a = (answers && typeof answers === "object" ? answers : {}) as Answers;
  if (!a["altitude-1"] || !a["nerve-1"]) return ace;
  // What health answers took off a score then still comes off it now
  const kept = (score: number, letter: string) => Math.min(1, score / (LEVEL[letter] ?? 1));
  // "Never above 2,500 m, or sick when I did" counts as not having been higher yet
  const nights = a["altitude-1"] === "A" ? 2 : LEVEL[OLD_ALTITUDE[a["altitude-1"]!] ?? ""] ?? 1;
  return {
    ...ace,
    altitude: clamp(nights * kept(ace.altitude, a["altitude-1"]!)),
    focus: ace.nerve,
    // Never asked, so estimated from nights spent high, as the quick match does
    nerve: clamp(nights * kept(ace.nerve, a["nerve-1"]!)),
  };
}
