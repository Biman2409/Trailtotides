"use client";

import { useEffect, useState, useRef, useCallback } from "react";
import Image from "next/image";

/** Where a photo's adventure sits between summit and seabed, for the hero's altitude gauge */
export type HeroMark = { name: string; metres: number; href: string };
export type Slide = {
  src: string;
  alt: string;
  mark: HeroMark;
};

// The photo now on screen is announced on window, so the altitude gauge can follow it; the
// gauge asks for a photo the same way
export const HERO_SLIDE_EVENT = "hero:slide";
export const HERO_GOTO_EVENT = "hero:goto";

// Each photo, described as it is, and where in India you can do what it shows (its mark): the
// altitude gauge beside the headline sends people there. The photos are stock and not taken at
// those places, so the gauge names the adventure, not the photo. The marks are picked to sit
// roughly evenly up the gauge (about every 900 m), so no two stops crowd each other.
export const HERO_SLIDES: Slide[] = [
  {
    src: "https://images.unsplash.com/photo-1551632811-561732d1e306?w=1280&q=80",
    alt: "Two trekkers with packs on a mountain trail below snowy peaks",
    mark: { name: "Beas Kund", metres: 3615, href: "/experiences/beas-kund" },
  },
  {
    src: "https://images.unsplash.com/photo-1544551763-46a013bb70d5?w=1280&q=80",
    alt: "Scuba diver among a school of yellow fish on a reef wall",
    mark: { name: "Reef dive, Havelock", metres: -30, href: "/adventurepedia/activities/diving" },
  },
  {
    src: "https://images.unsplash.com/photo-1522163182402-834f871fd851?w=1280&q=80",
    alt: "Climber hanging from a sea-cliff overhang above turquoise water",
    mark: { name: "Rock climbing, Mount Abu", metres: 1220, href: "/adventurepedia/activities/rock-climbing" },
  },
  {
    src: "https://images.unsplash.com/photo-1502680390469-be75c86b636f?w=1280&q=80",
    alt: "Surfer riding inside a turquoise wave",
    mark: { name: "Surfing, Kovalam", metres: 0, href: "/adventurepedia/activities/surfing" },
  },
  {
    src: "https://images.unsplash.com/photo-1506905925346-21bda4d32df4?w=1280&q=80",
    alt: "Snow peaks above a sea of clouds at sunset",
    mark: { name: "Mera Peak", metres: 6476, href: "/experiences/mera-peak" },
  },
  {
    src: "https://images.unsplash.com/photo-1669255664788-61c668bd6fe8?w=1280&q=80",
    alt: "Motorcyclist riding through a Himalayan river crossing",
    mark: { name: "Manali–Leh ride", metres: 5359, href: "/experiences/manali-leh-bike-expedition" },
  },
  {
    src: "https://images.unsplash.com/photo-1551698618-1dfe5d97d256?w=1280&q=80",
    alt: "Skier carving down a groomed snow slope",
    mark: { name: "Skiing, Gulmarg", metres: 2650, href: "/adventurepedia/activities/skiing" },
  },
  {
    src: "https://images.unsplash.com/photo-1592208128295-5aaa34f1d72b?w=1280&q=80",
    alt: "Paraglider launching from a grassy hilltop at sunset",
    mark: { name: "Paragliding, Kamshet", metres: 857, href: "/adventurepedia/activities/paragliding" },
  },
  {
    src: "https://images.unsplash.com/photo-1668936132313-2c3105eef631?w=1280&q=80",
    alt: "Mountain biker on a high ridge trail beside a stone cairn",
    mark: { name: "Spiti by bicycle", metres: 4551, href: "/experiences/spiti-valley-cycling" },
  },
];

// The photos are served from public/photos: run scripts/build-photos.mjs after changing the list.
// Behind a dark overlay and always moving, 1920px is plenty, even on a high-density screen
const HERO_WIDTHS = [750, 1200, 1920];
export const heroLoader = ({ src, width }: { src: string; width: number }) =>
  `/photos/${new URL(src).pathname.slice(1)}-${HERO_WIDTHS.find((w) => w >= width) ?? 1920}.webp`;

// Ken Burns variants — distinct pan+zoom combos so each slide moves differently
// "from" scale must stay above ~1/(1 - 2*|translate%|) or the pan can shift the
// image past the container edge and expose a sliver of raw background colour
// (visible as a flickering seam at the hero/StatsBar boundary).
const panVariants = [
  { from: "scale(1.12) translateY(4%)",      to: "scale(1.2) translateY(-4%)" },
  { from: "scale(1.11) translateX(-4%)",     to: "scale(1.19) translateX(4%)" },
  { from: "scale(1.12) translateY(-4%)",     to: "scale(1.2) translateY(4%)" },
  { from: "scale(1.11) translateX(4%)",      to: "scale(1.19) translateX(-4%)" },
  { from: "scale(1.1) translate(-3%,-3%)",   to: "scale(1.18) translate(3%,3%)" },
];

export const SLIDE_DURATION = 6000;
const TRANSITION_MS  = 1200;

function shuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// Opens on HERO_SLIDES[start]; the rest are shuffled after mount. The first slide stays put so the
// photo the server preloaded is the one on screen, with no swap after hydration.
export default function HeroSlider({ start = 0, blur }: { start?: number; /** The opening photo, tiny and blurred, shown until it's in */ blur?: string }) {
  const [shuffled, setShuffled] = useState<Slide[]>(() => {
    const s = start % HERO_SLIDES.length;
    return [...HERO_SLIDES.slice(s), ...HERO_SLIDES.slice(0, s)];
  });
  const [mixed, setMixed] = useState(false); // the order is final, so the next photo is worth fetching
  const [current,     setCurrent]     = useState(0);
  const [prev,        setPrev]        = useState<number | null>(null);
  const [animating,   setAnimating]   = useState(false);
  const [progressKey, setProgressKey] = useState(0);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Bumped each time a slide is (re)activated, so its <Image> remounts and the
  // Ken Burns animation restarts from 0% instead of resuming a paused mid-flight state.
  const activationCounter = useRef(0);
  const activationKey = useRef<Record<number, number>>({ 0: 0 });

  useEffect(() => {
    setShuffled((order) => [order[0], ...shuffle(order.slice(1))]);
    setMixed(true);
  }, []);

  const goTo = useCallback((index: number, byUser = false) => {
    if (index === current) return;
    if (animating && !byUser) return;
    if (timerRef.current) clearTimeout(timerRef.current);
    activationCounter.current += 1;
    activationKey.current[index] = activationCounter.current;
    setPrev(current);
    setCurrent(index);
    setAnimating(true);
    setProgressKey((k) => k + 1);
    setTimeout(() => { setPrev(null); setAnimating(false); }, TRANSITION_MS);
  }, [current, animating]);

  // Tell the gauge which photo is up (on mount too: it opens on the server's pick)
  useEffect(() => {
    window.dispatchEvent(new CustomEvent<HeroMark>(HERO_SLIDE_EVENT, { detail: shuffled[current].mark }));
  }, [current, shuffled]);
  // …and take it to a photo when one of the gauge's stops is clicked
  useEffect(() => {
    const on = (e: Event) => {
      const i = shuffled.findIndex((sl) => sl.mark.name === (e as CustomEvent<string>).detail);
      if (i >= 0) goTo(i, true);
    };
    window.addEventListener(HERO_GOTO_EVENT, on);
    return () => window.removeEventListener(HERO_GOTO_EVENT, on);
  }, [shuffled, goTo]);

  useEffect(() => {
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(
      () => goTo((current + 1) % shuffled.length),
      SLIDE_DURATION
    );
    return () => { if (timerRef.current) clearTimeout(timerRef.current); };
  }, [current, goTo, shuffled.length]);

  const kenBurnsCSS = panVariants.map((p, i) => `
    @keyframes kb${i} {
      from { transform: ${p.from}; }
      to   { transform: ${p.to};   }
    }
  `).join("");

  return (
    <div className="absolute inset-0 overflow-hidden bg-[#0e0c0b]" style={{ contain: "strict" }}>

      <style>{`
        ${kenBurnsCSS}
        /* Large desktops: the altitude gauge beside the headline moves through the photos */
        @media (min-width: 1024px) and (min-height: 561px) { .hero-dots { display: none !important; } }
        @keyframes progressFill {
          from { transform: scaleX(0); }
          to   { transform: scaleX(1); }
        }
      `}</style>

      {shuffled.map((slide, i) => {
        const isActive     = i === current;
        const isPrev       = i === prev;
        const next         = (current + 1) % shuffled.length;
        const shouldRender = isActive || isPrev || (mixed && i === next);
        const panIdx       = i % panVariants.length;

        return (
          <div
            key={slide.src}
            className="absolute inset-0"
            style={{
              zIndex:        isActive ? 2 : isPrev ? 1 : 0,
              opacity:       isActive ? 1 : isPrev ? 1 : 0,
              transition:    `opacity ${TRANSITION_MS}ms cubic-bezier(0.4,0,0.2,1)`,
              visibility:    shouldRender ? "visible" : "hidden",
              pointerEvents: "none",
            }}
          >
              {/* Hidden photos aren't mounted: they still sit in view, so the browser downloaded all nine */}
              {shouldRender && <Image
                key={activationKey.current[i] ?? 0}
                src={slide.src}
                alt={slide.alt}
                fill
                priority={i === 0}
                {...(i === 0 && blur ? { placeholder: "blur" as const, blurDataURL: blur } : {})}
                loader={heroLoader}
                sizes="100vw"
                className="photo-grade object-cover"
                  style={{
                    objectFit:  "cover",
                    // One shared grade (.photo-grade) for every slide instead of per-slide filters
                    willChange: "transform",
                    // Always keep the animation attached — pause it (freezing the
                    // current pan/zoom in place) instead of removing it, so the
                    // outgoing slide doesn't snap back to its unzoomed start
                    // position while it's still fading out.
                    // (Longhand properties, not the `animation` shorthand — mixing
                    // shorthand with animationPlayState across rerenders triggers
                    // a React style-diffing warning.)
                    animationName: `kb${panIdx}`,
                    animationDuration: `${SLIDE_DURATION + TRANSITION_MS}ms`,
                    animationTimingFunction: "cubic-bezier(0.22,0.61,0.36,1)",
                    animationFillMode: "forwards",
                    animationPlayState: isActive ? "running" : "paused",
                  }}
              />}
          </div>
        );
      })}

      {/* Overlay stack */}
      <div className="absolute inset-0 pointer-events-none" style={{ zIndex: 3 }}>
        <div className="absolute inset-0 bg-gradient-to-t from-black/88 via-black/48 to-black/15" />
        <div className="absolute inset-x-0 top-0 h-36 bg-gradient-to-b from-black/45 to-transparent" />
        <div
          className="absolute inset-0"
          style={{
            background: "radial-gradient(ellipse 120% 100% at 50% 50%, transparent 35%, rgba(0,0,0,0.38) 100%)",
          }}
        />
      </div>

      {/* Progress dots */}
      <div
        className="hero-dots absolute bottom-3 left-1/2 -translate-x-1/2 hidden sm:flex items-center"
        style={{ zIndex: 5 }}
      >
        {shuffled.map((_, i) => (
          <button
            key={i}
            onClick={() => goTo(i, true)}
            aria-label={`Go to slide ${i + 1}`}
            aria-current={i === current ? "true" : undefined}
            // The bar is tiny; the button around it is a comfortable target
            className="group py-3 px-[5px] cursor-pointer"
          >
            <span
              className="relative block overflow-hidden rounded-full group-hover:!bg-white/50"
              style={{
                width:      i === current ? 36 : 6,
                height:     4,
                background: "rgba(255,255,255,0.32)",
                transition: "width 0.4s cubic-bezier(0.4,0,0.2,1)",
              }}
            >
            {i === current && (
              <span
                key={progressKey}
                className="absolute inset-y-0 left-0 w-full rounded-full bg-white/80"
                style={{
                  transform:       "scaleX(0)",
                  transformOrigin: "left",
                  animation:       `progressFill ${SLIDE_DURATION}ms linear forwards`,
                }}
              />
            )}
            </span>
          </button>
        ))}
      </div>    </div>
  );
}
