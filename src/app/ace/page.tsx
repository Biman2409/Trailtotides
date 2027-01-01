import Navbar from "@/components/layout/Navbar";
import Footer from "@/components/layout/Footer";
import { adventures } from "@/lib/data";
import { ACE_AXES, difficultyLabel, getACE } from "@/lib/ace";
import AceContent, { type AceTrek } from "./AceContent";
import { SITE_URL } from "@/lib/site";

export const metadata = {
  title: "How ACE™ rates adventures",
  description: "ACE™ scores every adventure on 8 things it asks of you, from stamina to nerve, so you can see what you're ready for before you book.",
  openGraph: {
    title: "How ACE™ rates adventures — Trail to Tides",
    description: "Every adventure scored on 8 things it asks of you, so you can see what fits.",
    url: `${SITE_URL}/ace`,
    images: [{ url: "https://images.unsplash.com/photo-1526139334526-f591a54b477c?w=1200&q=90", width: 1200, height: 630, alt: "How ACE™ rates adventures" }],
  },
  alternates: { canonical: `${SITE_URL}/ace` },
};

// One trek each at Moderate, Hard and Extreme. Their scores and difficulty come from the adventures
// themselves, so this page always says the same as the trek's own.
const EXAMPLE_TREKS = [
  { slug: "kedarkantha-trek", blurb: "Steady climbing on clear trails to a 3,800 m summit." },
  { slug: "rupin-pass",       blurb: "Harder footing and more exposure: loose snow, steep descents." },
  { slug: "pin-parvati-pass", blurb: "A 5,319 m pass, glaciers and remote crossings." },
];

/** The difficulty level whose colour the trek wears */
const TONE: Record<string, AceTrek["tone"]> = { Moderate: 3, Hard: 4 };

/** Everything the page needs from one adventure; values run stamina … nerve */
function example(slug: string) {
  const adv = adventures.find((a) => a.slug === slug);
  if (!adv) throw new Error(`ACE page example not found: ${slug}`);
  const ace = getACE(adv);
  return { slug, name: adv.name, image: adv.heroImage, grade: difficultyLabel(adv), values: ACE_AXES.map((k) => ace[k]) };
}

export default function ACEPage() {
  // Look the treks up here so the full adventure list stays out of the client bundle
  const treks: AceTrek[] = EXAMPLE_TREKS.map((t) => {
    const e = example(t.slug);
    return { ...e, blurb: t.blurb, tone: TONE[e.grade] ?? 5 };
  });
  const { image, grade, values } = example("rishikesh-river-rafting");

  return (
    <div className="min-h-screen" style={{ background: "var(--bg-page)" }}>
      <Navbar />
      <AceContent treks={treks} rafting={{ image, grade, values }} />
      <Footer />
    </div>
  );
}
