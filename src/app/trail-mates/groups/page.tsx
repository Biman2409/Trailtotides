import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { CalendarDays, Crown, Mountain, UsersRound } from "lucide-react";
import MatesShell, { Problem } from "@/components/mates/MatesShell";
import PersonFace from "@/components/people/PersonFace";
import ReportButton from "@/components/people/ReportButton";
import { adventureCard, companyFor, groupsFor, inviteesFor } from "@/lib/matesServer";
import { askHref, chatHref, groupLine, GROUPS, monthLabel, type CompanyPost, type GroupInvite, type MateGroup } from "@/lib/mates";
import { challengesFor } from "@/lib/challengesServer";
import { todayHere } from "@/lib/tripsServer";
import { aceOf } from "@/lib/personPage";
import { personHref } from "@/lib/people";
import { MAX_GROUP } from "@/lib/fitness";
import { timeAgo } from "@/lib/community";
import { orNull, viewer } from "../viewer";
import Challenges from "./Challenges";
import Decline from "./Decline";
import SeenInvites from "./SeenInvites";
import StartGroup from "./StartGroup";

/** An email about an unread message waits a little after the page has answered (lib/mateEmails) */
export const maxDuration = 60;
export const metadata: Metadata = { title: "Groups", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

const card = { background: "var(--bg-card)", border: "1px solid var(--border-subtle)" };
const strong = { color: "var(--text-primary)" }, soft = { color: "var(--text-secondary)" }, faint = { color: "var(--text-tertiary)" };
const h2 = "text-xl font-bold tracking-tight";
const pill = "inline-flex items-center justify-center h-10 px-4 rounded-full text-[13.5px] font-semibold";

export default async function GroupsPage({ searchParams }: { searchParams: Promise<{ with?: string; about?: string }> }) {
  const { user, admin, counts } = await viewer(GROUPS);
  const asked = await searchParams;
  const [mine, mates, company, challenges] = await Promise.all([orNull(groupsFor(admin, user.id)), orNull(inviteesFor(admin, user.id)), orNull(companyFor(admin, user.id, 24)), orNull(challengesFor(admin, user.id))]);
  const picked = mates?.some((m) => m.face.username === asked.with) ? [asked.with!] : [];
  return (
    <MatesShell active="groups" title="Groups" line="Group Match with your Trail Mates: pick who's coming, see what you're all ready for, then pick a day and go." counts={counts}>
      {counts.groups > 0 && <SeenInvites />}
      <div className="grid lg:grid-cols-[minmax(0,1fr)_340px] gap-x-8 gap-y-10 items-start">
        <div className="space-y-10 min-w-0">
          {!!mine?.invites.length && (
            <section>
              <h2 className={h2} style={strong}>You&apos;re invited</h2>
              <ul className="mt-4 space-y-3">{mine.invites.map((i) => <Invite key={i.code} i={i} />)}</ul>
            </section>
          )}
          <section>
            <h2 className={h2} style={strong}>Your groups</h2>
            <div className="mt-4">
              {!mine ? <Problem what="your groups" /> : mine.groups.length ? (
                <ul className="grid sm:grid-cols-2 gap-4">{mine.groups.map((g) => <Group key={g.code} g={g} />)}</ul>
              ) : (
                <div className="rounded-2xl p-6 flex items-start gap-4" style={card}>
                  <Mountain className="w-7 h-7 shrink-0" style={{ color: "var(--accent-ink)" }} />
                  <p className="text-[14.5px] leading-relaxed" style={soft}><b className="block" style={strong}>No groups yet</b>A group goes as far as its least-ready member. Start one and you&apos;ll see every adventure that suits all of you, then vote on a favourite.</p>
                </div>
              )}
            </div>
          </section>
        </div>

        <section id="start" className="scroll-mt-28 lg:row-span-3 lg:sticky lg:top-28 rounded-2xl p-5" style={card}>
          <h2 className={h2} style={strong}>Start a group</h2>
          <StartGroup key={`${asked.with}-${asked.about}`} mates={mates ?? []} picked={picked} about={adventureCard(asked.about) ?? null} hasAce={!!aceOf(user.user_metadata)} />
        </section>

        <section id="challenges" className="scroll-mt-28 min-w-0">
          <h2 className={h2} style={strong}>Mate challenges</h2>
          {challenges ? <Challenges list={challenges} mates={mates ?? []} today={todayHere()} /> : <div className="mt-4"><Problem what="your challenges" /></div>}
        </section>

        <section id="company" className="scroll-mt-28 min-w-0">
          <h2 className={h2} style={strong}>Looking for company</h2>
          <p className="text-[14px] mt-1" style={soft}>Members who&apos;d like someone to go with.</p>
          <div className="mt-4">
            {!company ? <Problem what="who's looking" /> : company.length ? <ul className="space-y-3">{company.map((c) => <Company key={c.id} c={c} />)}</ul> : (
              <p className="rounded-2xl p-5 text-[14.5px] leading-relaxed" style={{ ...card, ...soft }}>
                Nobody right now. Have a trek in mind? Open its page, find &ldquo;Go with someone&rdquo; and say when you&apos;d like to go.{" "}
                <Link href="/explore" className="font-semibold underline underline-offset-2" style={{ color: "var(--accent-ink)" }}>Find an adventure</Link>
              </p>
            )}
          </div>
        </section>
      </div>
    </MatesShell>
  );
}

const tag = "h-7 px-3 rounded-full inline-flex items-center text-[12.5px] font-bold text-[#1c1814]";

function Invite({ i }: { i: GroupInvite }) {
  return (
    <li className="rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center gap-3" style={{ background: "rgba(255,81,0,0.08)", border: "1px solid rgba(255,81,0,0.3)" }}>
      <div className="flex items-center gap-3 min-w-0 flex-1">
        <PersonFace {...i.from} size={44} />
        <p className="min-w-0 text-[14.5px] leading-snug break-words" style={soft}>
          <b style={strong}>{i.from.name}</b> asked you to join <b style={strong}>{i.name}</b>
          <span className="block text-[13px] mt-0.5" style={faint}>{i.people} of {MAX_GROUP} in · {timeAgo(i.at)}</span>
        </p>
      </div>
      <div className="flex items-center gap-2 shrink-0">
        {i.full ? <span className="text-[13.5px] font-semibold" style={soft}>It&apos;s full now</span>
          : <Link href={`/matchmaker/group/${i.code}`} className={`${pill} text-[#1c1814]`} style={{ background: "#ff5100" }}>See the group</Link>}
        <Decline code={i.code} group={i.name} />
      </div>
    </li>
  );
}

function Group({ g }: { g: MateGroup }) {
  const pic = g.trip ?? g.lead;
  return (
    <li>
      <Link href={`/matchmaker/group/${g.code}`} className="group flex flex-col h-full rounded-2xl overflow-hidden transition-colors hover:border-[#ff5100]/50" style={card}>
        <span className="relative block aspect-[2/1] overflow-hidden" style={{ background: "linear-gradient(135deg, rgba(255,81,0,0.28), rgba(255,81,0,0.06))" }}>
          {pic ? <Image src={pic.image} alt="" fill sizes="(max-width: 640px) 100vw, 320px" className="object-cover transition-transform duration-500 group-hover:scale-105" />
            : <Mountain aria-hidden className="absolute inset-0 m-auto w-9 h-9" style={{ color: "var(--accent-ink)" }} />}
          <span className="absolute top-3 left-3 right-3 flex flex-wrap gap-1.5">
            {g.trip ? !g.trip.over && <span className={tag} style={{ background: "#ff5100" }}>{g.trip.when}</span> : g.toVote > 0 && <span className={tag} style={{ background: "#ff5100" }}>{g.toVote} to vote on</span>}
            {g.unread > 0 && <span className={tag} style={{ background: "#fff" }}>{g.unread} new {g.unread === 1 ? "message" : "messages"}</span>}
          </span>
        </span>
        <span className="flex flex-col flex-1 p-4">
          <span className="flex items-center gap-1.5 font-semibold text-[16px] leading-snug" style={strong}><span className="min-w-0 break-words">{g.name}</span>{g.mine && <Crown className="w-3.5 h-3.5 shrink-0 text-amber-400" aria-label="You run this group" />}</span>
          <span className="text-[14px] mt-1 leading-snug" style={soft}>{groupLine(g)}</span>
          <span className="flex items-center justify-between gap-3 mt-auto pt-4">
            <span className="flex -space-x-2" role="img" aria-label={g.people.map((p) => p.name).join(", ")}>
              {g.people.slice(0, 5).map((p, n) => <span key={n} className="inline-flex rounded-full" style={{ boxShadow: "0 0 0 2px var(--bg-card)", background: "var(--bg-surface)" }}><PersonFace name={p.name} avatarId={p.face?.avatarId ?? null} avatarUrl={p.face?.avatarUrl ?? null} size={30} /></span>)}
              {g.people.length > 5 && <span className="h-[30px] pl-3.5 inline-flex items-center text-[13px] font-semibold" style={soft}>+{g.people.length - 5}</span>}
            </span>
            {g.people.length > 1 && <span className="text-[13px] text-right" style={faint}>{g.ready ? `${g.ready} you're all ready for` : "Nothing for all of you yet"}</span>}
          </span>
        </span>
      </Link>
    </li>
  );
}

function Company({ c }: { c: CompanyPost }) {
  return (
    <li className="rounded-2xl p-3 flex gap-4" style={card}>
      <Link href={`/experiences/${c.adventure.slug}`} tabIndex={-1} aria-hidden className="relative shrink-0 w-24 sm:w-36 rounded-xl overflow-hidden"><Image src={c.adventure.image} alt="" fill sizes="144px" className="object-cover" /></Link>
      <div className="min-w-0 flex-1 py-1">
        <div className="flex items-start gap-2">
          <Link href={`/experiences/${c.adventure.slug}`} className="min-w-0 flex-1 font-semibold text-[15.5px] leading-snug hover:text-[#ff5100]" style={strong}>{c.adventure.name}</Link>
          {!c.mine && <ReportButton kind="company" target={c.id} />}
        </div>
        <p className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[13.5px]" style={soft}>
          <span className="inline-flex items-center gap-1.5"><PersonFace {...c.who} size={20} />{c.mine ? "You" : <Link href={personHref(c.who.username)} className="font-semibold underline decoration-[#ff5100]/40 underline-offset-[3px]" style={strong}>{c.who.name}</Link>}</span>
          <span className="inline-flex items-center gap-1.5"><CalendarDays className="w-3.5 h-3.5" />{monthLabel(c.month)}</span>
          {c.mates && <span className="inline-flex items-center gap-1.5"><UsersRound className="w-3.5 h-3.5" />Trail Mate</span>}
        </p>
        {c.note && <p className="mt-2 text-[14px] leading-relaxed break-words" style={soft}>{c.note}</p>}
        <Link href={c.mine ? `/experiences/${c.adventure.slug}#company` : c.mates ? `${chatHref(c.who.username)}?about=${c.adventure.slug}` : askHref(c.who.username, c.adventure.slug, "company")}
          className={`${pill} mt-3 ${c.mine ? "" : "text-[#1c1814]"}`} style={c.mine ? { border: "1px solid var(--border-default)", ...soft } : { background: "#ff5100" }}>{c.mine ? "Change or remove" : "Say you're interested"}</Link>
      </div>
    </li>
  );
}
