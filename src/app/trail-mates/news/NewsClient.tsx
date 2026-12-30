"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Heart, UsersRound } from "lucide-react";
import { toast } from "sonner";
import PersonFace from "@/components/people/PersonFace";
import { newsText, type NewsItem } from "@/lib/mates";
import { timeAgo } from "@/lib/community";
import { announceEarned } from "@/lib/awardXP";
import { SAY } from "@/lib/messages";
import { answerTogether, seenNews } from "../actions";

const btn = "inline-flex items-center h-10 px-4 rounded-full text-[13.5px] font-semibold disabled:opacity-60";

export default function NewsClient({ items }: { items: NewsItem[] }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const fresh = items.some((i) => i.fresh);
  // Seen once it's on screen; the highlight stays until they leave
  useEffect(() => { if (fresh) seenNews().then(() => window.dispatchEvent(new Event("ttt:mates"))).catch(() => {}); }, [fresh]);

  async function answer(id: string, yes: boolean) {
    setBusy(true);
    const res = await answerTogether(id, yes).catch(() => ({ error: SAY.offline }));
    setBusy(false);
    if (res.error) toast.error(res.error); else { toast.success(yes ? "Stamped. It's on both your profiles." : "No problem. We won't tell them."); announceEarned(); }
    router.refresh();
  }

  return (
    <ul className="space-y-2">
      {items.map((i) => {
        const body = (
          <>
            {i.face ? <PersonFace {...i.face} size={42} /> : <span className="shrink-0 w-[42px] h-[42px] rounded-full grid place-items-center" style={{ background: "rgba(255,81,0,0.15)", color: "var(--accent-ink)" }}>{i.kind.endsWith("_like") ? <Heart className="w-4 h-4" /> : <UsersRound className="w-4 h-4" />}</span>}
            <span className="min-w-0 text-[14.5px] leading-relaxed" style={{ color: "var(--text-secondary)" }}>
              <b style={{ color: "var(--text-primary)" }}>{i.who}</b> {newsText(i.kind, i.adventure, i.group)}
              <span className="block text-[12.5px]" style={{ color: "var(--text-tertiary)" }}>{timeAgo(i.at)}</span>
            </span>
          </>
        );
        return (
          <li key={i.id} className="rounded-2xl p-4" style={{ background: i.fresh ? "rgba(255,81,0,0.08)" : "var(--bg-card)", border: `1px solid ${i.fresh ? "rgba(255,81,0,0.3)" : "var(--border-subtle)"}` }}>
            {i.answer ? (
              <><div className="flex items-start gap-3">{body}</div>
                <div className="flex gap-2 mt-3 pl-[54px]">
                  <button type="button" disabled={busy} onClick={() => answer(i.answer!, true)} className={`${btn} text-[#1c1814]`} style={{ background: "#ff5100" }}>Yes, we did</button>
                  <button type="button" disabled={busy} onClick={() => answer(i.answer!, false)} className={btn} style={{ border: "1px solid var(--border-default)", color: "var(--text-secondary)" }}>No</button>
                </div></>
            ) : <Link href={i.href} className="flex items-start gap-3">{body}</Link>}
          </li>
        );
      })}
    </ul>
  );
}
