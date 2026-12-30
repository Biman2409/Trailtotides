"use client";

import { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import type { MyStory } from "@/lib/storyView";

const WHERE: Record<MyStory["status"], { label: string; color: string; more: string }> = {
  pending: { label: "In review", color: "var(--accent-ink)", more: "We're reading it. Usually a few days." },
  published: { label: "Live", color: "var(--ready-ink)", more: "Out there for everyone." },
  draft: { label: "Not published", color: "var(--text-tertiary)", more: "" },
};

/** The stories someone has sent in and where each stands. Shows nothing, heading included, until there's one. */
export default function MyStories({ heading, id }: { heading: ReactNode; id?: string }) {
  const [stories, setStories] = useState<MyStory[]>([]);
  useEffect(() => {
    let here = true;
    fetch("/api/stories/mine").then((r) => (r.ok ? r.json() : null)).then((d) => { if (here && d) setStories(d.stories); }).catch(() => {});
    return () => { here = false; };
  }, []);
  // It wasn't on the page yet when the link that points here was followed
  useEffect(() => { if (id && stories.length && location.hash === `#${id}`) document.getElementById(id)?.scrollIntoView(); }, [id, stories.length]);
  if (!stories.length) return null;

  return (
    <div id={id} className="scroll-mt-28">
      {heading}
      <ul className="rounded-xl overflow-hidden" style={{ border: "1px solid var(--border-subtle)", background: "var(--bg-surface)" }}>
        {stories.map((s, i) => {
          const at = WHERE[s.status];
          return (
            <li key={s.slug} className="flex items-center gap-3 px-4 py-3" style={i ? { borderTop: "1px solid var(--border-subtle)" } : undefined}>
              <div className="min-w-0 flex-1">
                {s.status === "published"
                  ? <Link href={`/stories/${s.slug}`} className="group inline-flex items-center gap-1.5 max-w-full text-[14.5px] font-semibold hover:text-[#ff5100] transition-colors" style={{ color: "var(--text-primary)" }}><span className="truncate">{s.title}</span><ArrowRight className="w-3.5 h-3.5 shrink-0" /></Link>
                  : <p className="text-[14.5px] font-semibold truncate" style={{ color: "var(--text-primary)" }}>{s.title}</p>}
                <p className="text-[12.5px]" style={{ color: "var(--text-tertiary)" }}>
                  {at.more || <>This one isn&apos;t up. <Link href="/contact" className="underline hover:text-[#ff5100]">Ask us why</Link></>}
                </p>
              </div>
              <span className="shrink-0 text-[12px] font-semibold" style={{ color: at.color }}>{at.label}</span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
