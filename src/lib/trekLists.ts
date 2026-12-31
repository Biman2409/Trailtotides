import type { Adventure, Month } from "@/lib/data";
import { maxAltitudeM, days, byName } from "@/lib/exploreHelpers";
import { MONTHS, difficultyOf } from "@/lib/destinations";
import { getACE } from "@/lib/ace";
import { KANGRA_WINTER, trekAdventures } from "@/lib/trekGuides";

// The trek lists (/treks/<slug>): one per month, one for beginners, one for short treks. They answer
// the searches people make before they know a trek's name ("best treks in January"). Which treks are
// on each comes from the adventure data; the words follow the season guide in Adventurepedia
// (choosing-a-season), so change both together.

export interface TrekList {
  slug: string;
  /** Short name for chips and breadcrumbs: "January", "Beginners" */
  label: string;
  month?: Month;
  title: string;
  heading: string;
  intro: string;
  /** What to expect, one point each */
  expect: string[];
  /** A rule that applies right now to some of the treks listed */
  notice?: string;
  guides: { slug: string; label: string }[];
  treks: Adventure[];
}

const G = {
  season: { slug: "choosing-a-season", label: "When to go" },
  snow: { slug: "snow-and-avalanches", label: "Snow and avalanches" },
  cold: { slug: "cold-injuries", label: "Cold injuries" },
  monsoon: { slug: "monsoon-hazards", label: "Monsoon hazards" },
  weather: { slug: "mountain-weather", label: "Mountain weather" },
  altitude: { slug: "altitude-sickness", label: "Altitude sickness" },
  pack: { slug: "what-to-pack", label: "What to pack" },
  fit: { slug: "getting-fit", label: "Getting fit" },
  choose: { slug: "choosing-your-trek", label: "Choosing your trek" },
  operator: { slug: "choosing-an-operator", label: "Choosing an operator" },
};

const MONTH_TEXT: Record<Month, { name: string; intro: string; expect: string[]; guides: { slug: string; label: string }[] }> = {
  Jan: {
    name: "January",
    intro: "January is deep winter in the Himalaya. The high passes are closed, so these are snow treks that stay below about 4,000 m, on forest trails with a summit or viewpoint you can reach in a day.",
    expect: [
      "Nights at camp of -10°C or colder, and short days. Summit pushes start in the dark.",
      "Snow on the trail. Ask your operator whether microspikes and gaiters are included.",
      "Fresh snowfall can close a trail or the road to it for a day or two, so keep a spare day.",
    ],
    guides: [G.snow, G.cold, G.pack],
  },
  Feb: {
    name: "February",
    intro: "February is still full winter: snow on the ground, high passes closed, and days that are slowly getting longer. The treks that work are the lower snow treks, below about 4,000 m.",
    expect: [
      "Camps well below freezing at night, often -10°C or colder near the top.",
      "Snow for much of the walk, which makes an easy distance feel longer.",
      "Check the avalanche and weather bulletins, and go with an operator who will turn back.",
    ],
    guides: [G.snow, G.cold, G.pack],
  },
  Mar: {
    name: "March",
    intro: "March is the change of season. The lower snow treks are in their last weeks, rhododendrons start to flower in the forests, and Nepal's big teahouse treks open for spring.",
    expect: [
      "Snow higher up and mud lower down, sometimes on the same day.",
      "Milder days, but nights still below freezing at the higher camps.",
      "Most of the high Indian passes are still under snow.",
    ],
    guides: [G.season, G.snow, G.pack],
  },
  Apr: {
    name: "April",
    intro: "April is one of the best months for Nepal and for the rhododendron forests of Uttarakhand, Sikkim and the Singalila ridge. Days are long and mild, and the high Indian passes are still opening up.",
    expect: [
      "Clear mornings, with cloud or a shower building in the afternoon.",
      "Snow lingering on high ground, so ask about conditions on any pass.",
      "Busy trails on the Everest and Annapurna routes. Book rooms or an operator early.",
    ],
    guides: [G.season, G.weather, G.altitude],
  },
  May: {
    name: "May",
    intro: "May has the widest choice of the year. Meadow treks, temple treks, Nepal's classics and the first of the high passes are all in season, before the monsoon arrives.",
    expect: [
      "Warm days and cool nights. Snow can stay on the passes for most of the month.",
      "Haze lower down and storms in the afternoon: aim to be off high ground by early afternoon.",
      "School holidays and the Char Dham pilgrimage fill the roads and hotels in Uttarakhand. Book ahead.",
    ],
    guides: [G.season, G.weather, G.altitude],
  },
  Jun: {
    name: "June",
    intro: "June is summer trekking in Uttarakhand and Himachal Pradesh. The high passes are opening and the meadows are green. The first half of the month is the safer bet, because the monsoon can arrive in the second.",
    expect: [
      "Snowmelt streams that run higher in the afternoon, so cross them early in the day.",
      "Leftover snow on the high passes at the start of the month.",
      "Rain from the second half of the month. Pack for it and keep a buffer day.",
    ],
    guides: [G.season, G.monsoon, G.weather],
  },
  Jul: {
    name: "July",
    intro: "July is monsoon on the Himalaya's southern side. The best treks are in Ladakh and Kashmir, on the high crossings towards Lahaul and Spiti, and in the Valley of Flowers, which is at its best in the rain.",
    expect: [
      "In Uttarakhand and lower Himachal: rain, cloud, leeches lower down and slippery trails.",
      "Landslides that can block the road to a trailhead. Add a spare day or two at the end.",
      "Drier, sunnier days in the rain shadow, at altitudes that need proper acclimatisation.",
    ],
    guides: [G.monsoon, G.altitude, G.season],
  },
  Aug: {
    name: "August",
    intro: "August is peak monsoon, and also peak wildflowers. Go beyond the rain to Ladakh, Kashmir's lakes and the crossings into Spiti, or pack good rain gear for the flower meadows.",
    expect: [
      "Heavy rain on the southern slopes, with landslides and road closures likely.",
      "Meadows in flower, and full lakes and streams. Take care at water crossings.",
      "Trails in the rain shadow at their most reliable, with cold nights up high.",
    ],
    guides: [G.monsoon, G.altitude, G.season],
  },
  Sep: {
    name: "September",
    intro: "September starts wet and ends clear. As the monsoon pulls back, the hills are at their greenest and the views return, so the second half of the month is usually the better one.",
    expect: [
      "Rain and landslide risk into the middle of the month. Keep a buffer day.",
      "Clearer skies towards the end, with fewer people than October.",
      "Nights turning cold at the higher camps.",
    ],
    guides: [G.season, G.monsoon, G.weather],
  },
  Oct: {
    name: "October",
    intro: "October brings the clearest skies and steadiest weather of the year. High passes, Nepal's classics, Sikkim and the meadow treks are all in season at once.",
    expect: [
      "Long views and dry trails, with cold nights that often drop below freezing at high camps.",
      "The busiest weeks of the year in Nepal, and around the Dussehra and Diwali holidays in India. Book early.",
      "The first snow on the highest passes is possible late in the month.",
    ],
    guides: [G.season, G.altitude, G.pack],
  },
  Nov: {
    name: "November",
    intro: "November is cold, clear and quieter. Nepal's teahouse treks are still in season and the lower Indian treks have some of their sharpest mountain views. Most high passes in India are closing.",
    expect: [
      "Clear days and freezing nights, with less daylight to walk in.",
      "Early snow is possible, and it can close a high route at short notice.",
      "Kedarnath and the other high temples close for winter, usually in the first half of the month.",
    ],
    guides: [G.season, G.cold, G.pack],
  },
  Dec: {
    name: "December",
    intro: "December opens the winter season. The treks that work stay below about 4,000 m, with clear skies, cold camps and a good chance of snow that grows through the month.",
    expect: [
      "Snow isn't certain early in the month. If snow is why you're going, late December is a better bet.",
      "The shortest days of the year, and nights that can reach -10°C at the higher camps.",
      "Christmas and New Year departures fill first, so book those early.",
    ],
    guides: [G.snow, G.cold, G.pack],
  },
};

const treks = () => trekAdventures().filter((a) => a.type === "Trekking");
const EASY = ["Easy", "Moderate"];

/** Gentle enough for a first multi-day trek: nothing that asks for high stamina, altitude or a head for heights */
export function suitsBeginners(a: Adventure) {
  const s = getACE(a);
  return EASY.includes(difficultyOf(a)) && days(a) <= 5 && (maxAltitudeM(a) ?? Infinity) < 4000
    && s.stamina <= 3 && s.altitude <= 3 && s.focus <= 2 && s.nerve <= 2;
}

/** "India", or "India & Nepal" when both are on the list */
export const listPlace = (list: Adventure[]) => (list.some((a) => a.state.includes("Nepal")) ? "India & Nepal" : "India");

const SHORT_DAYS = 3;

function build(): TrekList[] {
  const months = MONTHS.map((m): TrekList => {
    const t = MONTH_TEXT[m];
    const list = treks().filter((a) => a.bestMonths.includes(m)).sort(byName);
    const kangra = ["Nov", "Dec", "Jan", "Feb", "Mar"].includes(m) ? list.filter((a) => a.slug === "triund" || a.slug === "kareri-lake") : [];
    return {
      slug: `in-${t.name.toLowerCase()}`,
      label: t.name,
      month: m,
      title: `Best Treks in ${t.name}: ${list.length} in ${listPlace(list)}`,
      heading: `Best treks in ${t.name}`,
      intro: t.intro,
      expect: t.expect,
      ...(kangra.length ? { notice: `${kangra.map((a) => a.name).join(" and ")}: ${KANGRA_WINTER.replace("Winter 2026–27: the", "in winter 2026–27, the").replace("this trek only", "trekking here only")}` } : {}),
      guides: t.guides,
      treks: list,
    };
  });
  const beginner = treks().filter(suitsBeginners).sort(byName);
  const short = treks().filter((a) => days(a) <= SHORT_DAYS).sort(byName);
  return [
    ...months,
    {
      slug: "for-beginners",
      label: "Beginners",
      title: `${beginner.length} Best Himalayan Treks for Beginners`,
      heading: "Best treks for beginners",
      intro: "These are good first Himalayan treks: rated Easy or Moderate, five days or fewer, below 4,000 m, and with no technical ground or big drops. Easy to start with doesn't mean effortless, so give yourself a few weeks to train.",
      expect: [
        "Several hours of uphill walking a day. Regular brisk walks, stairs or runs for about eight weeks make a big difference.",
        "Altitude can affect anyone, however fit. Go up slowly, and tell your guide early about a headache or nausea.",
        "Season changes everything: the same trek is much harder in deep snow. For a first trek, pick a month without it.",
      ],
      guides: [G.choose, G.fit, G.altitude, G.pack],
      treks: beginner,
    },
    {
      slug: "short",
      label: "Short treks",
      title: `Short Himalayan Treks: ${short.length} in ${SHORT_DAYS} Days or Less`,
      heading: "Short treks for a long weekend",
      intro: `Treks you can walk in ${SHORT_DAYS} days or fewer. The days are for the walk only: add your journey to the trailhead and back, which can take a day each way from the plains.`,
      expect: [
        "Short doesn't always mean easy. Check the difficulty: some of these climb fast.",
        "A quick climb leaves little time to get used to the height. Spend a night on the way up where you can.",
        "Keep a spare half-day for the drive home, especially in the monsoon and after snow.",
      ],
      guides: [G.choose, G.altitude, G.operator],
      treks: short,
    },
  ];
}

export const TREK_LISTS = build();
export const trekListBySlug = (slug: string) => TREK_LISTS.find((l) => l.slug === slug);
export const monthListHref = (m: Month) => `/treks/in-${MONTH_TEXT[m].name.toLowerCase()}`;
