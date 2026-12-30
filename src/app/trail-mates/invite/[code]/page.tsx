import type { Metadata } from "next";
import Link from "next/link";
import { Link2Off } from "lucide-react";
import Navbar from "@/components/layout/Navbar";
import Footer from "@/components/layout/Footer";
import SectionTexture from "@/components/ui/custom/SectionTexture";
import PersonFace from "@/components/people/PersonFace";
import { createAdminClient, createClient } from "@/lib/supabase/server";
import { linkOwner } from "@/lib/mateLinks";
import { chatHref, inviteHref } from "@/lib/mates";
import { isAdult } from "@/lib/people";
import { mateRow, privacyOf } from "@/lib/peopleServer";
import { loginHref, signupHref } from "@/lib/loginHref";
import Accept from "./Accept";

export const metadata: Metadata = { title: "Be Trail Mates", description: "A friend wants you as a Trail Mate on Trail to Tides.", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

const main = "inline-flex items-center justify-center h-12 px-6 rounded-full text-[15px] font-semibold";
const strong = { color: "var(--text-primary)" }, soft = { color: "var(--text-secondary)" };

/** Where someone's personal invite link leads, signed up or not */
export default async function InvitePage({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const { data: { user } } = await (await createClient()).auth.getUser();
  const admin = createAdminClient();
  const owner = await linkOwner(admin, code, user?.id).catch((e) => { console.error("invite page:", e); return null; });
  const first = owner?.face.name.split(/\s+/)[0] ?? "", here = inviteHref(code), own = !!user && owner?.id === user.id;
  const [row, privacy] = owner && user && !own ? await Promise.all([mateRow(admin, user.id, owner.id), privacyOf(admin, user.id)]) : [null, null];

  return (
    <div className="min-h-screen flex flex-col" style={{ background: "var(--bg-page)" }}>
      <Navbar />
      <main className="flex-1 grid place-items-center px-5 pt-28 pb-24">
        <section className="relative overflow-hidden w-full max-w-lg rounded-[28px] border px-6 py-10 sm:px-10 text-center" style={{ background: "linear-gradient(165deg, var(--bg-surface), var(--bg-card))", borderColor: "var(--border-subtle)" }}>
          <SectionTexture kind="trail" color="#ff5100" at="50% 0%" />
          <div className="relative">
            {!owner ? (
              <>
                <Link2Off className="w-8 h-8 mx-auto" style={{ color: "var(--accent-ink)" }} />
                <h1 className="mt-4 text-2xl font-bold tracking-tight" style={strong}>This link has gone off the trail</h1>
                <p className="mt-2 text-[15px] leading-relaxed" style={soft}>It may have been replaced by a newer one. Ask your friend to send it again.</p>
                <Link href="/explore" className={`${main} mt-6 text-[#1c1814]`} style={{ background: "#ff5100" }}>Explore adventures</Link>
              </>
            ) : (
              <>
                <span className="inline-flex"><PersonFace {...owner.face} size={88} /></span>
                <h1 className="mt-5 text-[26px] sm:text-3xl font-bold tracking-tight leading-tight" style={strong}>
                  {own ? "This is your invite link" : row?.status === "accepted" ? `You and ${first} are Trail Mates` : `${owner.face.name} wants you as a Trail Mate`}
                </h1>
                {own ? (
                  <><p className="mt-3 text-[15px] leading-relaxed" style={soft}>It works. Friends who open it see your name and picture, and a button to become your mate.</p>
                    <Link href="/trail-mates" className={`${main} mt-6 text-[#1c1814]`} style={{ background: "#ff5100" }}>Back to Trail Mates</Link></>
                ) : row?.status === "accepted" ? (
                  <Link href={chatHref(owner.face.username)} className={`${main} mt-6 text-[#1c1814]`} style={{ background: "#ff5100" }}>Say hello</Link>
                ) : (
                  <>
                    <p className="mt-3 text-[15px] leading-relaxed" style={soft}>Trail Mates chat, see each other&apos;s adventures, and find treks they&apos;re both ready for.</p>
                    {user ? <Accept code={code} first={first} username={owner.face.username} adult={isAdult(user)} isPrivate={privacy?.visibility === "private"} /> : (
                      <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:justify-center">
                        <Link href={signupHref(here)} className={`${main} text-[#1c1814]`} style={{ background: "#ff5100" }}>Sign up and join {first}</Link>
                        <Link href={loginHref(here)} className={main} style={{ border: "1px solid var(--border-default)", ...strong }}>Log in</Link>
                      </div>
                    )}
                  </>
                )}
              </>
            )}
          </div>
        </section>
      </main>
      <Footer />
    </div>
  );
}
