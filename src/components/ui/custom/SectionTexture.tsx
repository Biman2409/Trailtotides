import { TIDES_FILL } from "./heroTextures";

// Quiet section backdrops: the site's contour map ("trail", the same tile and scale as .topo in
// globals.css) and TIDES' wave lines ("tides"). They hold still and share one strength, so every
// section reads the same; only the hero words move. Each is a tinted fill masked by the line art,
// so one asset works in any colour and theme, and an outer radial mask fades it out toward the content.

const WAVES = TIDES_FILL.split(",url")[0]; // the bolder of the two wave tiles

const OPACITY = { trail: 0.2, tides: 0.14 };

type Props = {
  kind: "trail" | "tides";
  color: string;
  /** Where the texture pools: it fades out from here */
  at?: string;
  className?: string;
};

export default function SectionTexture({ kind, color, at = "80% 30%", className = "" }: Props) {
  const mask = kind === "trail" ? "url(/textures/contours.svg)" : WAVES;
  const size = kind === "trail" ? "1200px 800px" : "240px 180px";
  return (
    <div
      aria-hidden
      className={`absolute inset-0 pointer-events-none ${className}`}
      style={{
        opacity: OPACITY[kind],
        WebkitMaskImage: `radial-gradient(ellipse 70% 75% at ${at}, #000 0%, rgba(0,0,0,0.5) 45%, transparent 80%)`,
        maskImage: `radial-gradient(ellipse 70% 75% at ${at}, #000 0%, rgba(0,0,0,0.5) 45%, transparent 80%)`,
      }}
    >
      <div
        style={{
          position: "absolute",
          inset: 0,
          background: color,
          WebkitMaskImage: mask,
          maskImage: mask,
          WebkitMaskSize: size,
          maskSize: size,
          WebkitMaskPosition: "50% 0",
          maskPosition: "50% 0",
          WebkitMaskRepeat: "repeat",
          maskRepeat: "repeat",
        }}
      />
    </div>
  );
}
