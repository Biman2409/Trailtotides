"use client";

import { type CSSProperties, type ReactNode } from "react";
import Link from "next/link";
import { Download, ExternalLink } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { track } from "@/lib/analytics";

/** Opens the three steps that put a trek's trail on a phone for use without signal */
export default function TakeOffline({ slug, name, from, className, style, children }: {
  slug: string;
  name: string;
  from: "hero" | "glance";
  className?: string;
  style?: CSSProperties;
  children: ReactNode;
}) {
  const steps: { title: string; body: ReactNode }[] = [
    {
      title: "Get a free map app",
      body: <>Install <a href="https://organicmaps.app" target="_blank" rel="noopener" className="font-semibold underline underline-offset-2" style={{ color: "var(--accent-ink)" }}>Organic Maps <ExternalLink className="inline w-3 h-3" aria-hidden /></a>, then download the map of the trek&apos;s area inside it.</>,
    },
    {
      title: "Download the trail",
      body: (
        <>
          Open the file with the map app. It has the path and the stops.
          <a href={`/experiences/${slug}/trail.gpx`} download={`${slug}-trail-to-tides.gpx`} onClick={() => track("gpx_download", { slug, from: `offline_${from}` })}
            className="mt-2.5 flex items-center justify-center gap-2 h-11 px-5 rounded-full text-[14px] font-semibold text-[#1c1814] bg-[#ff5100] hover:bg-[#e64900]">
            <Download className="w-4 h-4" aria-hidden /> Download trail
          </a>
        </>
      ),
    },
    { title: "Test it before you leave", body: <>Turn on airplane mode and check that both the map and the trail still show. Your phone&apos;s GPS works without signal.</> },
  ];
  return (
    <Dialog onOpenChange={(open) => { if (open) track("offline_open", { slug, from }); }}>
      <DialogTrigger asChild><button type="button" className={className} style={style}>{children}</button></DialogTrigger>
      <DialogContent className="sm:max-w-md max-h-[90dvh] overflow-y-auto" style={{ background: "var(--bg-page)", color: "var(--text-primary)" }}>
        <DialogHeader>
          <DialogTitle className="text-left text-[20px] leading-tight pr-6">Take {name} offline</DialogTitle>
          <DialogDescription className="text-left text-[14px]" style={{ color: "var(--text-secondary)" }}>Do this at home, on Wi-Fi. Then follow the trail with no signal.</DialogDescription>
        </DialogHeader>
        <ol className="space-y-4">
          {steps.map((s, i) => (
            <li key={s.title} className="flex gap-3">
              <span className="w-7 h-7 rounded-full grid place-items-center text-[13px] font-bold shrink-0 text-[#1c1814] bg-[#ff5100]" aria-hidden>{i + 1}</span>
              <div className="min-w-0 flex-1 text-[14px] leading-[1.55]" style={{ color: "var(--text-secondary)" }}>
                <p className="font-semibold text-[15px]" style={{ color: "var(--text-primary)" }}>{s.title}</p>
                {s.body}
              </div>
            </li>
          ))}
        </ol>
        <p className="text-[13px] leading-[1.55]" style={{ color: "var(--text-tertiary)" }}>
          A phone can break or run out of charge, so it doesn&apos;t replace your trek leader.{" "}
          <Link href={`/adventurepedia/offline-maps?trek=${slug}`} className="font-semibold underline underline-offset-2" style={{ color: "var(--accent-ink)" }}>Full guide, with other apps and GPS watches</Link>
        </p>
      </DialogContent>
    </Dialog>
  );
}
