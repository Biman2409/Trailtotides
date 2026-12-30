import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Lock, Stamp, Star } from "lucide-react";
import Navbar from "@/components/layout/Navbar";
import Footer from "@/components/layout/Footer";
import ScrollToTop from "@/components/ui/custom/ScrollToTop";
import ACERadar from "@/components/ui/custom/ACERadar";
import Passport from "@/app/profile/Passport";
import PersonFace from "@/components/people/PersonFace";
import ProfileControls from "@/components/people/ProfileControls";
import PersonActions from "@/components/people/PersonActions";
import { createClient, createAdminClient } from "@/lib/supabase/server";
import { personFor, privacyOf } from "@/lib/peopleServer";
import { personPosts } from "@/lib/personPage";
import { adventureCard, circleOf, togetherOf } from "@/lib/matesServer";
import { AskTogether, RemoveTogether } from "@/components/people/TogetherButton";
import { isAdult, personHref, type Section } from "@/lib/people";
import { AXES, AXIS_LABEL } from "@/lib/fitness";
import { getTier, getTierLabel } from "@/lib/tiers";
import type { Adventure } from "@/lib/data";

// A member's profile, for other members. Who may open it is decided in personFor (src/lib/peopleServer.ts);
// anyone who may not gets the same "not found" as a name that doesn't exist. The owner gets their
// controls, then a preview built from the very same data others get, so the two can't drift apart.

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Member profile", robots: { index: false, follow: false } };

const card = { background: "var(--bg-card)", border: "1px solid var(--border-subtle)" };

export default async function PersonPage({ params, searchParams }: { params: Promise<{ username: string }>; searchParams: Promise<{ done?: string; company?: string; as?: string }> }) {
  const { username } = await params;
  const { data: { user } } = await (await createClient()).auth.getUser();
  if (!user) redirect(`/auth/login?next=${encodeURIComponent(personHref(username))}`);

  const admin = createAdminClient();
  const person = await personFor(admin, user.id, decodeURIComponent(username));
  if (!person) notFound();

  const self = person.relation === "self", shows = (s: Section) => person.privacy.shown.includes(s);
  const { done, company, as } = await searchParams;
  // Your own profile is drawn for whoever would be looking, never for you
  const hidden = self && person.privacy.visibility === "private", stranger = self && person.privacy.visibility === "mates" && as === "member";
  const full = person.access === "full" && !hidden && !stranger;
  // They came from "Ask about it" or "Say you're interested" on an adventure
  const about = adventureCard(done ?? company);
  const opener = !about ? "" : done ? `Hi! I saw you've done ${about.name}. Could I ask you a few things about it?` : `Hi! I saw you're looking for company on ${about.name}. I'd love to hear more.`;
  const [posts, mine, together] = await Promise.all([
    full ? personPosts(admin, person, { id: user.id, meta: user.user_metadata }) : null,
    self ? person.privacy : privacyOf(admin, user.id),
    self || (full && shows("together")) ? circleOf(admin, user.id).then((c) => togetherOf(admin, person.user.id, c)).catch((e) => { console.error("done together:", e); return []; }) : [],
  ]);
  // In the preview, names only as someone who isn't in the trip would see them
  const stamps = !full || !shows("together") ? [] : !self ? together : await circleOf(admin, user.id).then((c) => togetherOf(admin, person.user.id, { ...c, me: "", mates: new Set() })).catch(() => []);
  const empty: Section[] = !posts ? [] : ([["together", together.length], ["ace", posts.ace], ["photos", posts.photos.length], ["reviews", posts.reviews.length], ["stories", posts.stories.length], ["wishlist", posts.wishlist?.length]] as const).flatMap(([k, v]) => (v ? [] : [k]));
  const first = person.name.split(/\s+/)[0];
  const total = posts?.ace ? AXES.reduce((n, ax) => n + posts.ace![ax], 0) : 0;
  const rank = getTier(getTierLabel(total));
  const common = posts?.common;
  const hasCommon = !!common && (common.done.length > 0 || common.wished.length > 0 || common.ready.length > 0);

  const bare = !!posts && !hasCommon && !stamps.length && !shows("passport") && !posts.ace && !posts.photos.length && !posts.reviews.length && !posts.stories.length && !posts.wishlist?.length;

  const profile = (
    <>
        <header className="flex flex-col sm:flex-row gap-5 sm:gap-7 items-start">
          <PersonFace name={person.name} avatarId={person.avatarId} avatarUrl={person.avatarUrl} size={96} />
          <div className="flex-1 min-w-0 space-y-4 w-full">
            <div>
              <h1 className="text-3xl sm:text-4xl leading-tight break-words" style={{ color: "var(--text-primary)", fontFamily: "var(--font-display), Georgia, serif", fontWeight: 600 }}>{person.name}</h1>
              <p className="text-[14px] mt-1" style={{ color: "var(--text-secondary)" }}>
                @{person.username}{posts?.ace && <> · <span className="font-semibold" style={{ color: "var(--accent-ink)" }}>{rank.label}</span></>}
              </p>
            </div>
            {!self && <PersonActions username={person.username} name={person.name} relation={person.relation} mateId={person.mate?.id ?? null} note={person.relation === "received" ? person.mate?.note ?? "" : ""} myProfilePrivate={mine.visibility === "private"} adult={isAdult(user)} opener={opener} />}
          </div>
        </header>
        {!posts ? (
          <div className="rounded-2xl p-8 text-center" style={card}>
            <Lock className="w-6 h-6 mx-auto mb-3" style={{ color: "var(--accent-ink)" }} />
            <p className="font-semibold" style={{ color: "var(--text-primary)" }}>{first} keeps this for Trail Mates</p>
            <p className="text-[14px] mt-1" style={{ color: "var(--text-secondary)" }}>Once you&apos;re mates, you&apos;ll see each other&apos;s adventures.</p>
          </div>
        ) : (
          <>
            {hasCommon && (
              <Block title="What you share">
                <div className="rounded-2xl p-5 space-y-4" style={{ background: "rgba(255,81,0,0.07)", border: "1px solid rgba(255,81,0,0.22)" }}>
                  <Shared label="You've both done" list={common.done} />
                  <Shared label="On both your wishlists" list={common.wished} />
                  <Shared label="You're both ready for" list={common.ready} />
                  {person.relation === "mates" && common.done.some((a) => !together.some((t) => t.slug === a.slug && t.with === "you")) && (
                    <div className="flex flex-wrap gap-2">
                      {common.done.filter((a) => !together.some((t) => t.slug === a.slug && t.with === "you")).slice(0, 6).map((a) => <AskTogether key={a.slug} username={person.username} slug={a.slug} adventure={a.name} first={first} />)}
                    </div>
                  )}
                </div>
              </Block>
            )}

            {stamps.length > 0 && (
              <Block title="Done together" count={stamps.length}>
                <ul className="grid sm:grid-cols-2 gap-2.5">
                  {stamps.map((t) => (
                    <li key={t.id} className="rounded-2xl p-4 flex items-center gap-3" style={{ border: "2px dashed rgba(255,81,0,0.35)", background: "var(--bg-card)" }}>
                      <Stamp className="w-6 h-6 shrink-0" style={{ color: "var(--accent-ink)" }} />
                      <div className="min-w-0 flex-1">
                        <Link href={`/experiences/${t.slug}`} className="block font-semibold text-[14.5px] hover:text-[#ff5100]" style={{ color: "var(--text-primary)" }}>{t.name}</Link>
                        <p className="text-[13px]" style={{ color: "var(--text-secondary)" }}>with {t.handle ? <Link href={personHref(t.handle)} className="underline decoration-[#ff5100]/40 underline-offset-[3px]">{t.with}</Link> : t.with}</p>
                      </div>
                      {!self && t.with === "you" && <RemoveTogether id={t.id} adventure={t.name} />}
                    </li>
                  ))}
                </ul>
              </Block>
            )}

            {/* The passport loads its own data, so it starts over when what it may include changes */}
            {shows("passport") && <Block title="Adventure Passport"><Passport key={person.privacy.shown.join()} publicUsername={person.username} /></Block>}

            {posts.ace && <Block title="ACE profile">
                <div className="rounded-2xl p-5 grid sm:grid-cols-[240px_1fr] gap-6 items-center" style={card}>
                  <div className="flex justify-center"><ACERadar ace={posts.ace} size={230} /></div>
                  <div>
                    <p className="mb-4 text-[15px]" style={{ color: "var(--text-primary)" }}><b>{rank.label}</b> <span style={{ color: "var(--text-secondary)" }}>· {total} of 40</span></p>
                    <dl className="grid grid-cols-2 gap-x-6 gap-y-2.5 text-[13.5px]">
                      {AXES.map((ax) => (
                        <div key={ax} className="flex justify-between" style={{ borderBottom: "1px solid var(--border-subtle)" }}>
                          <dt style={{ color: "var(--text-secondary)" }}>{AXIS_LABEL[ax]}</dt>
                          <dd className="font-semibold tabular-nums" style={{ color: "var(--text-primary)" }}>{posts.ace![ax]}/5</dd>
                        </div>
                      ))}
                    </dl>
                  </div>
                </div>
            </Block>}

            {bare && <Quiet>Nothing to see here for now.</Quiet>}

            {posts.photos.length > 0 && (
              <Block title="Photos" count={posts.photos.length}>
                <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
                  {posts.photos.map((p) => (
                    <Link key={p.id} href={`/experiences/${p.slug}#community`} className="relative aspect-square rounded-xl overflow-hidden group">
                      <Image src={p.url} alt={p.caption || `Photo by ${person.name}`} fill sizes="(max-width: 640px) 33vw, 200px" className="object-cover transition-transform duration-500 group-hover:scale-105" />
                    </Link>
                  ))}
                </div>
              </Block>
            )}

            {posts.reviews.length > 0 && (
              <Block title="Reviews" count={posts.reviews.length}>
                <ul className="space-y-3">
                  {posts.reviews.map((r) => (
                    <li key={r.id} className="rounded-2xl p-4" style={card}>
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <Link href={`/experiences/${r.adventure.slug}#community`} className="font-semibold text-[15px] hover:text-[#ff5100]" style={{ color: "var(--text-primary)" }}>{r.adventure.name}</Link>
                        <span className="inline-flex items-center gap-1 text-[13px] font-semibold" style={{ color: "var(--text-primary)" }}><Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />{r.rating} of 5</span>
                      </div>
                      <p className="mt-1.5 text-[14px] leading-relaxed whitespace-pre-line break-words" style={{ color: "var(--text-secondary)" }}>{r.body}</p>
                    </li>
                  ))}
                </ul>
              </Block>
            )}

            {posts.stories.length > 0 && (
              <Block title="Stories" count={posts.stories.length}>
                <ul className="space-y-3">
                  {posts.stories.map((s) => (
                    <li key={s.slug}><Link href={`/stories/${s.slug}`} className="block rounded-2xl p-4 transition-colors hover:border-[#ff5100]/50" style={card}>
                      <p className="font-semibold text-[15px]" style={{ color: "var(--text-primary)" }}>{s.title}</p>
                      <p className="mt-1 text-[14px] line-clamp-2" style={{ color: "var(--text-secondary)" }}>{s.excerpt}</p>
                    </Link></li>
                  ))}
                </ul>
              </Block>
            )}

            {!!posts.wishlist?.length && (
              <Block title="Wishlist" count={posts.wishlist.length}><Chips list={posts.wishlist} /></Block>
            )}
          </>
        )}
    </>
  );

  return (
    <div className="min-h-screen" style={{ background: "var(--bg-page)" }}>
      <ScrollToTop />
      <Navbar />
      <main className="max-w-4xl mx-auto px-5 lg:px-8 pt-28 pb-20 space-y-12">
        {!self ? profile : (
          <>
            <ProfileControls visibility={person.privacy.visibility} shown={person.privacy.shown} empty={empty} linkOn={user.user_metadata?.passport_public === true} />
            {together.length > 0 && (
              <details className="rounded-2xl px-5 py-3" style={card}>
                <summary className="min-h-9 flex items-center cursor-pointer text-[14px] font-semibold" style={{ color: "var(--text-primary)" }}>Manage your shared stamps ({together.length})</summary>
                <ul>{together.map((t) => <li key={t.id} className="flex items-center justify-between gap-3 min-h-11 text-[14px]" style={{ color: "var(--text-secondary)" }}><span>{t.name} with {t.with}</span><RemoveTogether id={t.id} adventure={t.name} /></li>)}</ul>
              </details>
            )}
            <section aria-label="Preview">
              <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 mb-3">
                <h2 className="text-lg font-bold tracking-tight" style={{ color: "var(--text-primary)" }}>What {hidden ? "others" : person.privacy.visibility === "public" ? "members" : stranger ? "other members" : "your Trail Mates"} see</h2>
                {person.privacy.visibility === "mates" && (
                  <nav aria-label="Preview as" className="flex gap-1 text-[13.5px] font-semibold">
                    {[["Trail Mates", false], ["Other members", true]].map(([label, m]) => (
                      <Link key={String(label)} href={personHref(person.username) + (m ? "?as=member" : "")} scroll={false} aria-current={stranger === m ? "page" : undefined} className="inline-flex items-center h-10 px-3.5 rounded-full" style={stranger === m ? { background: "rgba(255,81,0,0.12)", color: "var(--accent-ink)" } : { color: "var(--text-secondary)" }}>{label}</Link>
                    ))}
                  </nav>
                )}
              </div>
              <div className="rounded-3xl p-4 sm:p-7 space-y-12" style={{ border: "2px dashed var(--border-default)" }}>
                {hidden ? (
                  <div className="py-10 text-center">
                    <Lock className="w-6 h-6 mx-auto mb-3" style={{ color: "var(--accent-ink)" }} />
                    <p className="font-semibold" style={{ color: "var(--text-primary)" }}>Nothing at all</p>
                    <p className="text-[14px] mt-1 max-w-md mx-auto leading-relaxed" style={{ color: "var(--text-secondary)" }}>Your profile can&apos;t be opened or found in search. Your name still shows on things you post, and your Trail Mates keep you in their list.</p>
                  </div>
                ) : profile}
              </div>
            </section>
          </>
        )}
      </main>
      <Footer />
    </div>
  );
}

function Block({ title, count, children }: { title: string; count?: number; children: React.ReactNode }) {
  return (
    <section>
      <div className="flex items-center gap-2 mb-4">
        <div className="w-1.5 h-5 rounded-full" style={{ background: "#ff5100" }} />
        <h2 className="font-bold text-[15px] uppercase tracking-[0.12em]" style={{ color: "var(--text-primary)" }}>{title}</h2>
        {count !== undefined && <span className="text-[13px] tabular-nums" style={{ color: "var(--text-tertiary)" }}>{count}</span>}
      </div>
      {children}
    </section>
  );
}

const Quiet = ({ children }: { children: React.ReactNode }) => <p className="rounded-2xl p-5 text-[14px]" style={{ ...card, color: "var(--text-secondary)" }}>{children}</p>;

function Chips({ list }: { list: Adventure[] }) {
  return (
    <ul className="flex flex-wrap gap-2">
      {list.map((a) => (
        <li key={a.slug}><Link href={`/experiences/${a.slug}`} className="inline-flex items-center min-h-9 px-3.5 rounded-full text-[13.5px] font-medium hover:border-[#ff5100]/60" style={{ background: "var(--bg-surface)", border: "1px solid var(--border-default)", color: "var(--text-primary)" }}>{a.name}</Link></li>
      ))}
    </ul>
  );
}

function Shared({ label, list }: { label: string; list: Adventure[] }) {
  if (!list.length) return null;
  return (
    <div>
      <p className="text-[14px] mb-2" style={{ color: "var(--text-secondary)" }}>{label}</p>
      <Chips list={list} />
    </div>
  );
}
