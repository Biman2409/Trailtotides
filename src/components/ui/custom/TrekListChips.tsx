import Link from "next/link";
import { TREK_LISTS } from "@/lib/trekLists";

/** Links to every trek list: the twelve months, beginners and short treks */
export default function TrekListChips({ current }: { current?: string }) {
  return (
    <ul className="flex flex-wrap gap-2">
      {TREK_LISTS.filter((l) => l.slug !== current).map((l) => (
        <li key={l.slug}>
          <Link href={`/treks/${l.slug}`} className="inline-flex items-center gap-1.5 h-9 px-4 rounded-full text-[13px] font-semibold transition-colors hover:bg-[#ff5100]/[0.06]" style={{ border: "1px solid var(--border-default)", color: "var(--text-secondary)" }}>
            {l.month ? `Treks in ${l.label}` : l.slug === "for-beginners" ? "Treks for beginners" : l.label} <span style={{ color: "var(--text-tertiary)" }}>· {l.treks.length}</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
