import { createClient, createAdminClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import type { Metadata } from "next";
import Navbar from "@/components/layout/Navbar";
import Footer from "@/components/layout/Footer";
import ScrollToTop from "@/components/ui/custom/ScrollToTop";
import ProfileForm from "@/app/profile/ProfileForm";
import DeleteAceDataButton from "./DeleteAceDataButton";
import DeleteAccount from "./DeleteAccount";
import { deletableBy } from "@/lib/deleteAccountRules";
import AlertPrefs from "./AlertPrefs";
import PrivacySettings from "./PrivacySettings";
import { isAdult } from "@/lib/people";
import { privacyOf } from "@/lib/peopleServer";
import { prefsOf } from "@/lib/apiUser";
import AccountTabs from "@/components/ui/custom/AccountTabs";

export const metadata: Metadata = {
  title: "Settings",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

export default async function SettingsPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) redirect("/auth/login?next=%2Fsettings");

  let { data: profile } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", user.id)
    .single();

  if (!profile) {
    const adminClient = createAdminClient();
    const { data: newProfile } = await adminClient
      .from("profiles")
      .insert({
        id: user.id,
        email: user.email,
        full_name: user.user_metadata?.full_name || user.email?.split("@")[0] || "Adventurer",
        role: "user",
      })
      .select()
      .single();
    profile = newProfile ?? {
      id: user.id, email: user.email,
      full_name: user.user_metadata?.full_name || "Adventurer",
      role: "user", created_at: new Date().toISOString(), phone: null,
    };
  }

  const isOperator = profile.role === "operator";
  const privacy = await privacyOf(createAdminClient(), user.id);

  return (
    <div className="min-h-screen" style={{ background: "var(--bg-page)" }}>
      <ScrollToTop />
      <Navbar />

      {/* Hero banner — matches profile page */}
      <div
        className="relative pt-32 pb-12 px-5 lg:px-8 overflow-hidden"
        style={{ borderBottom: "1px solid var(--border-subtle)" }}
      >
        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[500px] h-[240px] rounded-full soft-glow opacity-8 pointer-events-none" style={{ background: "radial-gradient(ellipse, #ff5100 0%, transparent 70%)" }} />
        <div className="max-w-4xl mx-auto relative">
          <div className="mb-6">
            <AccountTabs active="/settings" />
          </div>
          <p className="text-[#ff5100] text-[10px] font-bold tracking-[0.3em] uppercase mb-2">Account</p>
          <h1 className="text-3xl font-black tracking-tight" style={{ color: "var(--text-primary)" }}>Settings</h1>
          <p className="text-sm mt-2" style={{ color: "var(--text-tertiary)" }}>Your picture, your details, and who gets to see them.</p>
        </div>
      </div>

      <section className="py-12 px-5 lg:px-8">
        <div className="max-w-2xl mx-auto">
          <ProfileForm profile={{
            ...profile,
            username: user.user_metadata?.username || profile.username || null,
            phone: profile.phone || user.user_metadata?.phone || null,
          }} />

          {/* Operators have a company listing instead of a member profile */}
          {!isOperator && (
            <div className="mt-8">
              <PrivacySettings initial={privacy} adult={isAdult(user)} username={profile.username || null} />
            </div>
          )}

          <div className="mt-8">
            <AlertPrefs initial={prefsOf(user)} username={user.user_metadata?.username || profile.username || null} />
          </div>

          <div className="mt-8">
            <DeleteAceDataButton />
          </div>

          <div className="mt-8">
            <DeleteAccount rule={deletableBy(profile.role, user.identities)} />
          </div>
        </div>
      </section>

      <Footer />
    </div>
  );
}
