"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Loader2, Mountain, X } from "lucide-react";
import { toast } from "sonner";
import AdventurePicker from "@/components/mates/AdventurePicker";
import MatePicker from "@/components/mates/MatePicker";
import { MAX_GROUP, PENDING_GROUP_KEY } from "@/lib/fitness";
import type { AdventureCard, Invitee } from "@/lib/mates";
import { SAY } from "@/lib/messages";
import { startGroup } from "../actions";

const label = "block text-[14px] font-semibold mb-1.5";
const main = "w-full inline-flex items-center justify-center gap-2 h-12 rounded-full text-[14.5px] font-semibold text-[#1c1814] bg-[#ff5100] disabled:opacity-60";
const optional = <span className="font-normal" style={{ color: "var(--text-tertiary)" }}>(optional)</span>;

export default function StartGroup({ mates, picked, about, hasAce }: { mates: Invitee[]; picked: string[]; about: AdventureCard | null; hasAce: boolean }) {
  const router = useRouter();
  const [chosen, setChosen] = useState(picked);
  const [adventure, setAdventure] = useState(about);
  const [picking, setPicking] = useState(false);
  const [title, setTitle] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  if (!hasAce) {
    return (
      <div className="mt-2 text-[14.5px] leading-relaxed" style={{ color: "var(--text-secondary)" }}>
        <p>A group compares what everyone&apos;s ready for, so it needs your fitness profile first. It takes about two minutes.</p>
        <Link href="/matchmaker?mode=quick" onClick={() => { try { localStorage.setItem(PENDING_GROUP_KEY, window.location.pathname + window.location.search + "#start"); } catch {} }} className={`${main} mt-4`}>Take the quick match</Link>
      </div>
    );
  }

  async function start(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    setBusy(true); setError("");
    const res: { error?: string; code?: string; missed?: number } = await startGroup({ to: chosen, slug: adventure?.slug, title }).catch(() => ({ error: SAY.offline }));
    if (!res.code) { setBusy(false); setError(res.error ?? SAY.oops); return; }
    if (res.missed) toast.error("Your group is ready, but some invites didn't go. Send them again from here.");
    else toast.success(chosen.length ? "Group started. The invites are in your chats." : "Group started. Now bring some people in.");
    router.push(`/matchmaker/group/${res.code}`);
  }

  return (
    <form onSubmit={start} className="mt-4 space-y-5">
      <fieldset>
        <legend className={label} style={{ color: "var(--text-primary)" }}>Who&apos;s coming?</legend>
        {mates.length ? <MatePicker mates={mates} chosen={chosen} onChange={setChosen} room={MAX_GROUP - 1} />
          : <p className="text-[14px] leading-relaxed" style={{ color: "var(--text-secondary)" }}>You don&apos;t have Trail Mates yet. Start the group anyway and share its link with friends.</p>}
      </fieldset>

      <div>
        <p className={label} style={{ color: "var(--text-primary)" }}>Where to? {optional}</p>
        {adventure ? (
          <div className="flex items-center gap-3 rounded-xl p-2" style={{ border: "1px solid var(--border-default)" }}>
            <span className="relative w-14 h-11 rounded-lg overflow-hidden shrink-0"><Image src={adventure.image} alt="" fill sizes="56px" className="object-cover" /></span>
            <span className="min-w-0 flex-1 text-[14px] font-semibold leading-snug" style={{ color: "var(--text-primary)" }}>{adventure.name}</span>
            <button type="button" onClick={() => setAdventure(null)} aria-label={`Take ${adventure.name} off`} className="w-11 h-11 shrink-0 grid place-items-center rounded-full" style={{ color: "var(--text-secondary)" }}><X className="w-4 h-4" /></button>
          </div>
        ) : picking ? (
          <div className="rounded-xl" style={{ border: "1px solid var(--border-default)" }}><AdventurePicker label="Search adventures" onPick={(a) => { setAdventure(a); setPicking(false); }} onClose={() => setPicking(false)} /></div>
        ) : (
          <button type="button" onClick={() => setPicking(true)} className="w-full flex items-center gap-2.5 h-12 px-3.5 rounded-xl text-[14px] text-left" style={{ border: "1px dashed var(--border-default)", color: "var(--text-secondary)" }}><Mountain className="w-4 h-4" style={{ color: "var(--accent-ink)" }} />Suggest an adventure</button>
        )}
      </div>

      <div>
        <label htmlFor="group-title" className={label} style={{ color: "var(--text-primary)" }}>Group name {optional}</label>
        <input id="group-title" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={40} placeholder={adventure?.name.slice(0, 40) ?? "Our next adventure"}
          className="w-full h-12 rounded-xl px-3.5 text-[16px] sm:text-[14.5px] outline-none focus:ring-2 focus:ring-[#ff5100]/40" style={{ background: "var(--bg-page)", border: "1px solid var(--border-default)", color: "var(--text-primary)" }} />
      </div>

      <button type="submit" disabled={busy} className={main}>{busy && <Loader2 className="w-4 h-4 animate-spin" />}{chosen.length ? `Start and invite ${chosen.length}` : "Start the group"}</button>
      {error && <p role="alert" className="text-[13.5px] text-red-500">{error}</p>}
      <p className="text-[13px] leading-relaxed" style={{ color: "var(--text-tertiary)" }}>Everyone in a group sees each other&apos;s eight fitness levels, never health answers.</p>
    </form>
  );
}
