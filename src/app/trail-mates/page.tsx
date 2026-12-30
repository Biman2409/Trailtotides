import type { Metadata } from "next";
import MatesShell, { Problem } from "@/components/mates/MatesShell";
import FindPeople from "@/components/mates/FindPeople";
import InviteLink from "@/components/mates/InviteLink";
import { mateExtras, peopleYouKnow } from "@/lib/matesServer";
import { isAdult } from "@/lib/people";
import { mateLists, privacyOf } from "@/lib/peopleServer";
import MatesClient from "./MatesClient";
import { orNull, viewer } from "./viewer";

export const metadata: Metadata = { title: "Trail Mates", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

const box = { background: "var(--bg-card)", border: "1px solid var(--border-subtle)" };

export default async function TrailMatesPage() {
  const { user, admin, counts } = await viewer("/trail-mates");
  const [lists, extras, known, link, privacy] = await Promise.all([orNull(mateLists(admin, user.id)), orNull(mateExtras(admin, user.id)), orNull(peopleYouKnow(admin, user.id)), admin.from("mate_links").select("code").eq("user_id", user.id).maybeSingle(), privacyOf(admin, user.id)]);
  return (
    <MatesShell active="mates" title="Trail Mates" line="The people you'd share a tent with. Or at least a trail." counts={counts}>
      {lists ? <MatesClient lists={lists} extras={extras ?? {}} isPrivate={privacy.visibility === "private"} adult={isAdult(user)}>
        <div className="grid md:grid-cols-2 gap-4 items-start">
          <section id="invite" className="scroll-mt-28 rounded-2xl p-5" style={box}><h2 className="text-lg font-bold tracking-tight mb-1.5" style={{ color: "var(--text-primary)" }}>Invite a friend</h2><InviteLink key={link.data?.code} code={link.data?.code ?? null} adult={isAdult(user)} isPrivate={privacy.visibility === "private"} /></section>
          <section id="find" className="scroll-mt-28 rounded-2xl p-5" style={box}><h2 className="text-lg font-bold tracking-tight mb-3" style={{ color: "var(--text-primary)" }}>Find people</h2><FindPeople known={known ?? []} /></section>
        </div>
      </MatesClient> : <Problem what="your Trail Mates" />}
    </MatesShell>
  );
}
