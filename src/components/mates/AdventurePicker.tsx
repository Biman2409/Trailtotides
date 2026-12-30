"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import { Mountain } from "lucide-react";
import type { AdventureCard } from "@/lib/mates";

/** Find an adventure by name. Enter picks the first match. */
export default function AdventurePicker({ onPick, onClose, label = "Find an adventure to share" }: { onPick: (a: AdventureCard) => void; onClose: () => void; label?: string }) {
  const [all, setAll] = useState<AdventureCard[] | null>(null);
  const [q, setQ] = useState("");
  useEffect(() => {
    let live = true;
    import("@/lib/data").then((d) => { if (live) setAll(d.adventures.map((a) => ({ slug: a.slug, name: a.name, image: a.heroImage, line: `${a.durationDays} · ${a.state}` }))); }).catch(() => { if (live) setAll([]); });
    return () => { live = false; };
  }, []);
  const found = (all ?? []).filter((a) => `${a.name} ${a.line}`.toLowerCase().includes(q.trim().toLowerCase())).slice(0, 30);
  return (
    <div className="p-2">
      <input autoFocus value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => { if (e.key === "Escape") onClose(); if (e.key === "Enter") { e.preventDefault(); if (found[0]) onPick(found[0]); } }} aria-label={label} placeholder={label}
        className="w-full h-11 rounded-xl px-3.5 text-[16px] sm:text-[14px] outline-none focus:ring-2 focus:ring-[#ff5100]/40" style={{ background: "var(--bg-page)", border: "1px solid var(--border-default)", color: "var(--text-primary)" }} />
      <ul className="mt-2 max-h-56 overflow-y-auto">
        {found.map((a) => (
          <li key={a.slug}><button type="button" onClick={() => onPick(a)} className="w-full flex items-center gap-3 p-2 rounded-xl text-left hover:bg-[var(--bg-card-hover)]">
            <span className="relative w-12 h-10 rounded-lg overflow-hidden shrink-0"><Image src={a.image} alt="" fill sizes="48px" className="object-cover" /></span>
            <span className="min-w-0"><span className="block text-[14px] font-semibold truncate" style={{ color: "var(--text-primary)" }}>{a.name}</span><span className="block text-[12.5px] truncate" style={{ color: "var(--text-tertiary)" }}>{a.line}</span></span>
          </button></li>
        ))}
        {all && !found.length && <li className="flex items-center gap-2 p-3 text-[14px]" style={{ color: "var(--text-secondary)" }}><Mountain className="w-4 h-4" />Nothing by that name. Try a shorter word.</li>}
      </ul>
    </div>
  );
}
