import type { Metadata } from "next";
import Link from "next/link";
import { Flame } from "lucide-react";
import MatesShell, { Empty, Problem } from "@/components/mates/MatesShell";
import { campfire } from "@/lib/matesServer";
import { mateLists } from "@/lib/peopleServer";
import { orNull, viewer } from "../viewer";
import CampfireCard from "./CampfireCard";

export const metadata: Metadata = { title: "Campfire", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

export default async function CampfirePage({ searchParams }: { searchParams: Promise<{ with?: string }> }) {
  const { user, admin, counts } = await viewer("/trail-mates/campfire");
  const asked = (await searchParams).with;
  // Nobody to sit with yet: start with everyone
  const scope = asked === "everyone" || asked === "mates" ? asked : (await orNull(mateLists(admin, user.id)))?.mates.length ? "mates" : "everyone";
  const items = await orNull(campfire(admin, user.id, scope));
  return (
    <MatesShell active="campfire" title="Campfire" line="Who's been where, and who's off somewhere next." counts={counts}>
      <div className="flex gap-2 mb-6">
        {([["mates", "Trail Mates"], ["everyone", "Everyone"]] as const).map(([key, label]) => (
          <Link key={key} href={`/trail-mates/campfire?with=${key}`} aria-current={scope === key ? "true" : undefined} className="inline-flex items-center h-10 px-4 rounded-full text-[13.5px] font-semibold"
            style={scope === key ? { background: "var(--text-primary)", color: "var(--bg-page)" } : { border: "1px solid var(--border-default)", color: "var(--text-secondary)" }}>{label}</Link>
        ))}
      </div>
      {!items ? <Problem what="the Campfire" /> : items.length ? (
        <ul className="space-y-4">{items.map((i) => <CampfireCard key={`${i.kind}-${i.id}`} item={i} />)}</ul>
      ) : (
        <Empty icon={Flame} title="The fire's just been lit">
          {scope === "mates"
            ? <>When you or your Trail Mates finish an adventure, share a photo or write a review, it shows up here.</>
            : <>When members with open profiles finish an adventure, share a photo or look for company, it shows up here.</>}{" "}
          <Link href="/explore" className="font-semibold underline underline-offset-2" style={{ color: "var(--accent-ink)" }}>Find an adventure</Link>
        </Empty>
      )}
    </MatesShell>
  );
}
