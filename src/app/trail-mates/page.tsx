import type { Metadata } from "next";
import { redirect } from "next/navigation";
import Navbar from "@/components/layout/Navbar";
import Footer from "@/components/layout/Footer";
import AccountTabs from "@/components/ui/custom/AccountTabs";
import { createClient, createAdminClient } from "@/lib/supabase/server";
import { mateLists, privacyOf } from "@/lib/peopleServer";
import MatesClient from "./MatesClient";

export const metadata: Metadata = { title: "Trail Mates", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

export default async function TrailMatesPage() {
  const { data: { user } } = await (await createClient()).auth.getUser();
  if (!user) redirect("/auth/login?next=%2Ftrail-mates");
  const admin = createAdminClient();
  const [lists, privacy] = await Promise.all([
    mateLists(admin, user.id).catch((e) => { console.error("trail mates:", e); return null; }),
    privacyOf(admin, user.id),
  ]);
  return (
    <div className="min-h-screen" style={{ background: "var(--bg-page)" }}>
      <Navbar />
      <main className="max-w-3xl mx-auto px-5 lg:px-8 pt-32 pb-20">
        <div className="mb-6"><AccountTabs active="/trail-mates" /></div>
        <h1 className="text-3xl font-black tracking-tight" style={{ color: "var(--text-primary)" }}>Trail Mates</h1>
        <p className="text-sm mt-2 mb-8" style={{ color: "var(--text-secondary)" }}>The people you&apos;d share a tent with. Or at least a trail.</p>
        {lists ? <MatesClient lists={lists} isPrivate={privacy.visibility === "private"} />
          : <p role="alert" className="text-[14px]" style={{ color: "var(--text-secondary)" }}>We couldn&apos;t load your Trail Mates. Refresh the page to try again.</p>}
      </main>
      <Footer />
    </div>
  );
}
