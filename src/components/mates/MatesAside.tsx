import { Suspense } from "react";
import Link from "next/link";
import type { SupabaseClient } from "@supabase/supabase-js";
import PersonFace from "@/components/people/PersonFace";
import { companyFor, groupsFor } from "@/lib/matesServer";
import { groupLine, GROUPS, monthLabel } from "@/lib/mates";

const box = { background: "var(--bg-card)", border: "1px solid var(--border-subtle)" };
const more = "inline-flex items-center min-h-9 text-[13.5px] font-semibold hover:underline underline-offset-2";

/** Beside the Campfire, chats and news: your groups, and who's looking for company. All of it is on Groups too. */
export default function MatesAside(props: { admin: SupabaseClient; me: string }) {
  return <Suspense fallback={<div className="h-40 rounded-2xl animate-pulse" style={box} />}><Inside {...props} /></Suspense>;
}

async function Inside({ admin, me }: { admin: SupabaseClient; me: string }) {
  const [mine, posts] = await Promise.all([groupsFor(admin, me), companyFor(admin, me, 20)])
    .catch((e) => { console.error("trail mates aside:", e); return [null, []] as const; });
  if (!mine) return null;
  const company = posts.filter((p) => !p.mine).slice(0, 3);
  return (
    <div className="space-y-4">
      <section className="rounded-2xl p-5" style={box}>
        <h2 className="font-bold text-[15px]" style={{ color: "var(--text-primary)" }}>Your groups</h2>
        {mine.groups.length ? (
          <ul className="mt-2 -mx-2">
            {mine.groups.slice(0, 3).map((g) => (
              <li key={g.code}><Link href={`/matchmaker/group/${g.code}`} className="block rounded-xl px-2 py-2 hover:bg-[var(--bg-card-hover)]">
                <span className="block text-[14px] font-semibold truncate" style={{ color: "var(--text-primary)" }}>{g.name}</span>
                <span className="block text-[13px] leading-snug" style={{ color: "var(--text-secondary)" }}>{groupLine(g)}</span>
              </Link></li>
            ))}
          </ul>
        ) : <p className="text-[13.5px] mt-1.5 leading-relaxed" style={{ color: "var(--text-secondary)" }}>Pick a few mates and see which adventures you&apos;re all ready for.</p>}
        <Link href={mine.groups.length ? GROUPS : `${GROUPS}#start`} className={`${more} mt-1`} style={{ color: "var(--accent-ink)" }}>{mine.groups.length ? "See all groups" : "Start a group"}</Link>
      </section>
      {company.length > 0 && (
        <section className="rounded-2xl p-5" style={box}>
          <h2 className="font-bold text-[15px] mb-2" style={{ color: "var(--text-primary)" }}>Looking for company</h2>
          <ul className="space-y-3">
            {company.map((c) => (
              <li key={c.id} className="flex items-start gap-3">
                <PersonFace {...c.who} size={34} />
                <span className="min-w-0 text-[13.5px] leading-snug" style={{ color: "var(--text-secondary)" }}>
                  <b style={{ color: "var(--text-primary)" }}>{c.who.name}</b>, <Link href={`/experiences/${c.adventure.slug}#company`} className="hover:text-[#ff5100]">{c.adventure.name}</Link>
                  <span className="block text-[12.5px]" style={{ color: "var(--text-tertiary)" }}>{monthLabel(c.month)}</span>
                </span>
              </li>
            ))}
          </ul>
          <Link href={`${GROUPS}#company`} className={`${more} mt-2`} style={{ color: "var(--accent-ink)" }}>See everyone</Link>
        </section>
      )}
    </div>
  );
}
