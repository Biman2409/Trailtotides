"use client";

import { useState } from "react";
import Link from "next/link";
import { Loader2, Search } from "lucide-react";
import PersonFace from "@/components/people/PersonFace";
import { searchPeople } from "@/app/people/actions";
import type { Found } from "@/lib/mates";
import { personHref } from "@/lib/people";
import { SAY } from "@/lib/messages";

const SAYS = { none: "Say hello", sent: "Request sent", received: "Wants to be mates", mates: "Trail Mate" };

/** Search for a member by name, and people already in a group with you */
export default function FindPeople({ known }: { known: Found[] }) {
  const [text, setText] = useState("");
  const [found, setFound] = useState<Found[] | null>(null);
  const [asked, setAsked] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function search(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    setBusy(true); setError("");
    const res: { error?: string; people?: Found[] } = await searchPeople(text).catch(() => ({ error: SAY.offline }));
    setBusy(false);
    if (res.error) { setError(res.error); return; }
    setAsked(text.trim()); setFound(res.people ?? []);
  }

  return (
    <div>
      <form onSubmit={search} role="search" className="flex items-center gap-1 rounded-xl pl-3.5 pr-1 h-12 focus-within:ring-2 focus-within:ring-[#ff5100]/40" style={{ background: "var(--bg-page)", border: "1px solid var(--border-default)" }}>
        <input value={text} onChange={(e) => { setText(e.target.value); setError(""); if (!e.target.value) setFound(null); }} maxLength={40} aria-label="Find someone by name or username" placeholder="Name or username" autoComplete="off"
          className="flex-1 min-w-0 bg-transparent text-[16px] sm:text-[14.5px] outline-none" style={{ color: "var(--text-primary)" }} />
        <button type="submit" disabled={busy} aria-label="Search" className="shrink-0 w-10 h-10 grid place-items-center rounded-lg" style={{ color: "var(--accent-ink)" }}>{busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Search className="w-4 h-4" />}</button>
      </form>
      {error && <p role="alert" className="mt-2 text-[13.5px] text-red-500">{error}</p>}
      <div aria-live="polite">
        {found && (found.length ? <People list={found} />
          : <p className="mt-3 text-[14px] leading-relaxed" style={{ color: "var(--text-secondary)" }}>Nobody called &ldquo;{asked}&rdquo; with an open profile. If you know them, send them your invite link.</p>)}
      </div>
      {!found && known.length > 0 && <><h3 className="mt-5 text-[14px] font-semibold" style={{ color: "var(--text-primary)" }}>In a group with you</h3><People list={known} /></>}
    </div>
  );
}

function People({ list }: { list: Found[] }) {
  return (
    <ul className="mt-2 -mx-2">
      {list.map((p) => (
        <li key={p.face.username}>
          <Link href={personHref(p.face.username)} className="flex items-center gap-3 min-h-14 px-2 py-1.5 rounded-xl hover:bg-[var(--bg-card-hover)]">
            <PersonFace {...p.face} size={38} />
            <span className="min-w-0 flex-1"><span className="block text-[14.5px] font-semibold truncate" style={{ color: "var(--text-primary)" }}>{p.face.name}</span><span className="block text-[13px] truncate" style={{ color: "var(--text-tertiary)" }}>{p.group ?? `@${p.face.username}`}</span></span>
            <span className="shrink-0 text-[13px] font-semibold" style={{ color: p.relation === "none" || p.relation === "received" ? "var(--accent-ink)" : "var(--text-tertiary)" }}>{SAYS[p.relation]}</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
