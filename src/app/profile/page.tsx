import type { Metadata } from "next";
import Link from "next/link";
import { createClient, createAdminClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import { Calendar, Shield, Package, Mail, Hash, Crown, Eye } from "lucide-react";
import { personHref } from "@/lib/people";
import { format } from "date-fns";
import Navbar from "@/components/layout/Navbar";
import Footer from "@/components/layout/Footer";
import ScrollToTop from "@/components/ui/custom/ScrollToTop";
import TripLogSection from "./TripLogSection";
import MyStories from "@/components/ui/custom/MyStories";
import WishlistSection from "./WishlistSection";
import TrekStreakCounter from "./TrekStreakCounter";
import ACEProfileSection from "./ACEProfileSection";
import AvatarPicker from "./AvatarPicker";
import TrophyCabinet from "./TrophyCabinet";
import ExpeditionProfile from "./ExpeditionProfile";
import Passport from "./Passport";
import AccountExtras from "./AccountExtras";
import GroupMatchSection from "./GroupMatchSection";
import { listMyGroups } from "@/lib/matchGroupsServer";
import { getOperatorProfile, getSubmissionsForOperator } from "@/app/auth/operator-actions";
import { adventures } from "@/lib/data";
import DashboardClient from "@/app/auth/operator-dashboard/DashboardClient";
import AccountTabs from "@/components/ui/custom/AccountTabs";
import { SITE_URL } from "@/lib/site";

export const metadata: Metadata = {
  title: "My Profile",
  description: "Manage your Trail to Tides profile — view your ACE™ score, trip log, achievements, and adventure history.",
  alternates: { canonical: `${SITE_URL}/profile` },
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

export default async function ProfilePage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) redirect("/auth/login?next=%2Fprofile");

  // Fetch profile
  let { data: profile } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", user.id)
    .single();

  // Create on the fly if missing
  if (!profile) {
    const adminClient = createAdminClient();
    const { data: newProfile, error: createError } = await adminClient
      .from("profiles")
      .insert({
        id: user.id,
        email: user.email,
        full_name: user.user_metadata?.full_name || user.email?.split("@")[0] || "Adventurer",
        role: "user",
      })
      .select()
      .single();

    profile = createError
      ? { id: user.id, email: user.email, full_name: user.user_metadata?.full_name || "Adventurer", role: "user", created_at: new Date().toISOString(), phone: null }
      : newProfile;
  }

  const isOperator = profile.role === "operator";

  // Fetch operator data if applicable
  let operatorProfile = null;
  let operatorListings: { adventure: typeof adventures[0]; submission: Awaited<ReturnType<typeof getSubmissionsForOperator>>[0] }[] = [];

  if (isOperator) {
    operatorProfile = await getOperatorProfile(user.id);
    if (operatorProfile) {
      const submissions = await getSubmissionsForOperator(user.id);
      const latestBySlug = new Map<string, typeof submissions[number]>();
      submissions.forEach(sub => {
        const existing = latestBySlug.get(sub.adventure_slug);
        if (!existing || new Date(sub.created_at) > new Date(existing.created_at)) {
          latestBySlug.set(sub.adventure_slug, sub);
        }
      });
      operatorListings = [...latestBySlug.entries()].flatMap(([slug, sub]) => {
        const adv = adventures.find(a => a.slug === slug);
        return adv ? [{ adventure: adv, submission: sub }] : [];
      });
    }
  }

  // Groups only matter to explorers; RLS returns just the ones this user belongs to
  const groups = isOperator ? [] : await listMyGroups(supabase, user.id).catch(() => []);

  const displayName = profile.full_name || user.user_metadata?.company_name || "Adventurer";
  const username = user.user_metadata?.username || profile.username;

  return (
    <div className="min-h-screen" style={{ background: "var(--bg-page)" }}>
      <ScrollToTop />
      <Navbar />

      {/* ── Hero banner ─────────────────────────────────────────── */}
      <div
        className="relative pt-32 pb-16 px-5 lg:px-8 overflow-hidden"
        style={{ borderBottom: "1px solid var(--border-subtle)" }}
      >
        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[600px] h-[300px] rounded-full soft-glow opacity-10 pointer-events-none" style={{ background: "radial-gradient(ellipse, #ff5100 0%, transparent 70%)" }} />

        <div className="max-w-4xl mx-auto relative">
          <div className="mb-6">
            <AccountTabs active="/profile" />
          </div>
          <div className="flex flex-col sm:flex-row items-start sm:items-end gap-6">

            {/* Avatar — admin gets an ornamented gradient frame around the
                photo itself instead of everyone else's plain color pill */}
            <div className="relative shrink-0">
              {profile.role === "admin" ? (
                <>
                  <div
                    className="relative rounded-[28px] p-[3px] overflow-hidden"
                    style={{ background: "linear-gradient(135deg, #a78bfa 0%, #c9a24d 100%)", boxShadow: "0 4px 20px rgba(167,139,250,0.4)" }}
                  >
                    <style>{`@keyframes admin-frame-shine { 0%,100%{background-position:200% center} 50%{background-position:-200% center} }`}</style>
                    <span
                      className="absolute inset-0 pointer-events-none z-10"
                      style={{ background: "linear-gradient(110deg, transparent 35%, rgba(255,255,255,0.5) 50%, transparent 65%)", backgroundSize: "220% 100%", animation: "admin-frame-shine 3.2s ease-in-out infinite" }}
                    />
                    <div className="rounded-3xl overflow-hidden" style={{ background: "#0e0e12" }}>
                      <AvatarPicker isAdmin />
                    </div>
                  </div>
                  <div
                    className="absolute -bottom-1.5 -right-1.5 z-20 w-6 h-6 rounded-full flex items-center justify-center pointer-events-none"
                    style={{ background: "linear-gradient(135deg, #a78bfa 0%, #c9a24d 100%)", boxShadow: "0 2px 8px rgba(0,0,0,0.4), 0 0 0 2px #0a0a0f" }}
                  >
                    <Crown className="w-3 h-3" style={{ color: "#241a12" }} fill="#241a12" />
                  </div>
                </>
              ) : (
                <>
                  <AvatarPicker />
                  {/* Only an operator needs telling apart: "user" on everyone else said nothing */}
                  {isOperator && (
                    <div
                      className="absolute -bottom-2 -right-2 px-2 py-0.5 rounded-full text-[9px] font-bold uppercase tracking-wider"
                      style={{ background: "rgba(16,185,129,0.15)", color: "#34d399", border: "1px solid rgba(16,185,129,0.25)" }}
                    >
                      Operator
                    </div>
                  )}
                </>
              )}
            </div>

            {/* Name + meta */}
            <div className="flex-1 min-w-0 pb-1">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="min-w-0 max-w-full text-2xl sm:text-3xl font-black tracking-tight leading-tight truncate" style={{ color: "var(--text-primary)" }}>
                  {displayName}
                </h1>
                {profile.public_id && (
                  <span
                    className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md text-[11px] font-bold shrink-0"
                    style={{ background: "var(--bg-card)", color: "var(--text-tertiary)", border: "1px solid var(--border-subtle)" }}
                  >
                    <Hash className="w-3 h-3" />
                    <span style={{ opacity: 0.6 }}>USER ID</span>
                    <span className="font-mono" style={{ color: "var(--text-secondary)" }}>{profile.public_id}</span>
                  </span>
                )}
              </div>
              {username && (
                <p className="text-[#ff5100]/70 text-sm font-medium mt-0.5">@{username}</p>
              )}
              <div className="flex flex-wrap items-center gap-4 mt-3">
                <span className="flex items-center gap-1.5 text-xs" style={{ color: "var(--text-tertiary)" }}>
                  <Calendar className="w-3.5 h-3.5" />
                  Joined {profile.created_at ? format(new Date(profile.created_at), "MMMM yyyy") : "Recently"}
                </span>
                <span className="flex items-center gap-1.5 text-xs min-w-0 break-all" style={{ color: "var(--text-tertiary)" }}>
                  <Mail className="w-3.5 h-3.5 shrink-0" />
                  {profile.email}
                </span>
              </div>
            </div>

            {username && !isOperator && (
              <Link href={personHref(username)} className="inline-flex items-center gap-1.5 h-10 px-4 rounded-full text-[13px] font-semibold shrink-0" style={{ border: "1px solid var(--border-default)", color: "var(--text-primary)" }}>
                <Eye className="w-4 h-4" /> What others see
              </Link>
            )}

            {/* Admin chip */}
            {profile.role === "admin" && (
              <div className="flex items-center gap-2 shrink-0">
                <a
                  href="/admin"
                  className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold transition-all hover:brightness-110"
                  style={{ background: "rgba(139,92,246,0.12)", color: "#a78bfa", border: "1px solid rgba(139,92,246,0.25)" }}
                >
                  <Shield className="w-3.5 h-3.5" /> Admin
                </a>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* ── Main content ────────────────────────────────────────── */}
      <section className="py-14 px-5 lg:px-8">
        <div className="max-w-4xl mx-auto space-y-10">

          {isOperator ? (
            /* ── Operator view ─────────────────────────────────── */
            <div>
              <div className="flex items-center gap-2 mb-1">
                <div className="w-1.5 h-5 rounded-full" style={{ background: "#34d399" }} />
                <h2 className="font-bold text-base uppercase tracking-widest" style={{ letterSpacing: "0.12em", color: "var(--text-primary)" }}>Operator Profile</h2>
              </div>
              <p className="text-sm ml-4 mb-6" style={{ color: "var(--text-tertiary)" }}>
                Manage your listed adventures, pricing, and departure dates.
              </p>

              {operatorProfile ? (
                <DashboardClient
                  profile={operatorProfile}
                  listings={operatorListings}
                  allAdventures={adventures}
                />
              ) : (
                <div
                  className="rounded-2xl p-6 flex flex-col items-center gap-3 text-center"
                  style={{ background: "rgba(16,185,129,0.06)", border: "1px solid rgba(16,185,129,0.15)" }}
                >
                  <Package className="w-8 h-8 text-emerald-400/40" />
                  <p className="text-sm" style={{ color: "var(--text-secondary)" }}>We couldn&apos;t find your operator profile. Set one up and you&apos;re in business.</p>
                  <a
                    href="/auth/operator-signup"
                    className="text-xs font-semibold px-4 py-2 rounded-xl transition-all hover:brightness-110"
                    style={{ background: "rgba(16,185,129,0.12)", color: "#34d399", border: "1px solid rgba(16,185,129,0.2)" }}
                  >
                    Set up operator profile
                  </a>
                </div>
              )}
            </div>
          ) : (
            /* ── Explorer view ─────────────────────────────────── */
            <>
              {/* Adventure Passport — the primary, shareable home for achievements */}
              <div>
                <SectionHead>Adventure Passport</SectionHead>
                <Passport />
              </div>

              {/* Badges — what's earned and what's next */}
              <div id="trophies">
                <SectionHead>Trophy Cabinet</SectionHead>
                <TrophyCabinet />
              </div>

              {/* My Adventures */}
              <div id="trips">
                <SectionHead>My Adventures</SectionHead>
                <TrekStreakCounter />
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <SubLabel>completed</SubLabel>
                    <TripLogSection />
                  </div>
                  <div>
                    <SubLabel>wishlisted</SubLabel>
                    <WishlistSection />
                  </div>
                </div>
              </div>

              {/* Stories they've sent in, waiting ones included */}
              <MyStories id="stories" heading={<SectionHead>My Stories</SectionHead>} />

              {/* Group Match: every group you're in, straight back to its match and wishlist */}
              <div id="groups">
                <SectionHead>Group Match</SectionHead>
                <GroupMatchSection groups={groups} />
              </div>

              {/* Level, XP and the activity behind them */}
              <div id="level">
                <SectionHead>Level &amp; XP</SectionHead>
                <ExpeditionProfile />
              </div>

              {/* ACE Profile */}
              <div>
                <SectionHead>Capability Profile</SectionHead>
                <ACEProfileSection />
              </div>

              {/* Saved: comparisons, map searches, quote requests */}
              <div>
                <SectionHead>Saved</SectionHead>
                <AccountExtras />
              </div>
            </>
          )}

        </div>
      </section>

      <Footer />
    </div>
  );
}

// One header style for every section — the single orange accent the cards use
function SectionHead({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex items-center gap-2 mb-4">
      <div className="w-1.5 h-5 rounded-full" style={{ background: "#ff5100" }} />
      <h2 className="font-bold text-[15px] uppercase tracking-[0.12em]" style={{ color: "var(--text-primary)" }}>{children}</h2>
    </div>
  );
}

function SubLabel({ children }: { children: React.ReactNode }) {
  return <p className="text-[12px] tracking-[0.1em] lowercase mb-2" style={{ color: "var(--text-secondary)", fontVariant: "small-caps" }}>{children}</p>;
}
