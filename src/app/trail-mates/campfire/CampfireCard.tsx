"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { CalendarDays, Heart, Mountain, Star } from "lucide-react";
import { toast } from "sonner";
import CommunityBar from "@/components/ui/custom/CommunityBar";
import PersonFace from "@/components/people/PersonFace";
import ReportButton from "@/components/people/ReportButton";
import { chatHref, monthLabel, type CampfireItem } from "@/lib/mates";
import { personHref } from "@/lib/people";
import { timeAgo } from "@/lib/community";
import { SAY } from "@/lib/messages";
import { giveKudos } from "../actions";

const strong = { color: "var(--text-primary)" }, soft = { color: "var(--text-secondary)" };
const nameLink = "font-semibold underline decoration-[#ff5100]/40 underline-offset-[3px] hover:decoration-[#ff5100]";

function Headline({ i }: { i: CampfireItem }) {
  const trek = i.adventure && <Link href={`/experiences/${i.adventure.slug}`} className="font-semibold hover:text-[#ff5100]" style={strong}>{i.adventure.name}</Link>;
  switch (i.kind) {
    case "trip": return <>finished {trek}</>;
    case "together": return <>and {i.with?.username ? <Link href={personHref(i.with.username)} className={nameLink} style={strong}>{i.with.name}</Link> : <b style={strong}>{i.with?.name}</b>} did {trek} together</>;
    case "photo": return <>shared {i.images && i.images.length > 1 ? `${i.images.length} photos` : "a photo"} from {trek}</>;
    case "review": return <>reviewed {trek}</>;
    case "story": return <>wrote a story</>;
    case "company": return <>{i.mine ? "are" : "is"} looking for company on {trek}</>;
  }
}

export default function CampfireCard({ item: i }: { item: CampfireItem }) {
  const [cheers, setCheers] = useState(i.cheers);
  const [busy, setBusy] = useState(false);
  const [said, setSaid] = useState(i.comments ?? 0);
  const isKudos = i.kind === "trip" || i.kind === "together";

  async function cheer() {
    if (!cheers?.target || busy) return;
    const before = cheers, on = !cheers.on;
    setBusy(true); setCheers({ ...cheers, on, count: cheers.count + (on ? 1 : -1) });
    const res: { error?: string } = isKudos
      ? await giveKudos(cheers.target, on).catch(() => ({ error: SAY.offline }))
      : await fetch("/api/community/likes", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ kind: i.kind, id: cheers.target, on }) }).then((r) => r.json()).catch(() => ({ error: SAY.offline }));
    setBusy(false);
    if (res.error) { setCheers(before); toast.error(res.error); }
  }

  const word = isKudos ? "Kudos" : "Like";
  const cheering = cheers && (cheers.target ? (
    <button type="button" onClick={cheer} aria-pressed={cheers.on} className="inline-flex items-center gap-2 h-10 px-4 rounded-full text-[13.5px] font-semibold"
      style={cheers.on ? { background: "rgba(255,81,0,0.14)", color: "var(--accent-ink)" } : { border: "1px solid var(--border-default)", ...soft }}>
      <Heart className={`w-4 h-4 ${cheers.on ? "fill-current" : ""}`} />{word}{cheers.count > 0 && <span className="tabular-nums">{cheers.count}</span>}
    </button>
  ) : cheers.count > 0 && <span className="inline-flex items-center gap-2 text-[13.5px]" style={soft}><Heart className="w-4 h-4" />{cheers.count} {isKudos ? "kudos" : cheers.count === 1 ? "like" : "likes"}</span>);
  return (
    <li className="rounded-2xl overflow-hidden" style={{ background: "var(--bg-card)", border: "1px solid var(--border-subtle)" }}>
      <div className="p-4 sm:p-5">
        <div className="flex items-start gap-3">
          <Link href={personHref(i.who.username)} tabIndex={-1} aria-hidden><PersonFace {...i.who} size={42} /></Link>
          <div className="min-w-0 flex-1 text-[14.5px] leading-relaxed" style={soft}>
            <p className="break-words">{i.mine ? <b style={strong}>You</b> : <Link href={personHref(i.who.username)} className={nameLink} style={strong}>{i.who.name}</Link>} <Headline i={i} /></p>
            <p className="text-[12.5px]" style={{ color: "var(--text-tertiary)" }}>{timeAgo(i.at)}</p>
          </div>
          {i.kind === "company" && !i.mine && <ReportButton kind="company" target={i.id} />}
        </div>
        {i.rating && <p className="mt-3 inline-flex items-center gap-1 text-[13.5px] font-semibold" style={strong}><Star className="w-4 h-4 fill-amber-400 text-amber-400" />{i.rating} of 5</p>}
        {i.title && <Link href={i.href} className="block mt-3 text-lg font-semibold leading-snug hover:text-[#ff5100]" style={strong}>{i.title}</Link>}
        {i.month && <p className="mt-3 inline-flex items-center gap-1.5 text-[14px] font-semibold" style={strong}><CalendarDays className="w-4 h-4" style={{ color: "var(--accent-ink)" }} />{monthLabel(i.month)}</p>}
        {i.text && <p className="mt-2 text-[14.5px] leading-relaxed break-words whitespace-pre-line line-clamp-4" style={soft}>{i.text}</p>}
      </div>

      {!!i.images?.length && (
        <Link href={i.href} className={`grid gap-0.5 ${i.images.length > 1 ? "grid-cols-2" : ""}`} aria-label={i.title ?? `Photos of ${i.adventure?.name}`}>
          {i.images.slice(0, 4).map((src, n) => (
            <span key={src} className={`relative block ${i.images!.length === 1 ? "aspect-[16/10]" : i.images!.length === 3 && n === 0 ? "col-span-2 aspect-[2/1]" : "aspect-[4/3]"}`}>
              <Image src={src} alt="" fill sizes="(max-width: 768px) 100vw, 700px" className="object-cover" />
              {n === 3 && i.images!.length > 4 && <span className="absolute inset-0 grid place-items-center bg-black/50 text-white text-xl font-bold">+{i.images!.length - 4}</span>}
            </span>
          ))}
        </Link>
      )}
      {isKudos && i.adventure && (
        <Link href={i.href} className="relative block aspect-[21/9]" tabIndex={-1} aria-hidden>
          <Image src={i.adventure.image} alt="" fill sizes="(max-width: 768px) 100vw, 700px" className="object-cover" />
          <span className="absolute inset-0 bg-gradient-to-t from-black/70 to-transparent" />
          <span className="absolute left-4 bottom-3 inline-flex items-center gap-1.5 text-white text-[13px] font-semibold"><Mountain className="w-4 h-4" />{i.adventure.line}</span>
        </Link>
      )}

      {i.comments !== undefined ? (
        <div className="px-4 sm:px-5 py-3">
          <CommunityBar kind={isKudos ? "moment" : i.kind as "photo" | "review"} id={i.id} mine={i.mine} signedIn next="/trail-mates/campfire" lead={cheering || <></>}
            counts={{ likes: 0, liked: false, comments: said }} onCounts={(c) => setSaid(c.comments)} />
        </div>
      ) : i.kind === "company" && !i.mine && i.adventure && (
        <div className="px-4 sm:px-5 py-3">
          <Link href={`${chatHref(i.who.username)}?about=${i.adventure.slug}`} className="inline-flex items-center h-10 px-4 rounded-full text-[13.5px] font-semibold text-[#1c1814]" style={{ background: "#ff5100" }}>Say you&apos;re interested</Link>
        </div>
      )}
    </li>
  );
}
