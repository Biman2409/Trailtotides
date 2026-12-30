import type { Metadata } from "next";
import Link from "next/link";
import { Flame } from "lucide-react";
import MatesAside from "@/components/mates/MatesAside";
import MatesShell, { Empty, Problem } from "@/components/mates/MatesShell";
import { campfire } from "@/lib/matesServer";
import { orNull, viewer } from "../viewer";
import Feed from "./Feed";

export const metadata: Metadata = { title: "Campfire", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

export default async function CampfirePage() {
  const { user, admin, counts } = await viewer("/trail-mates/campfire");
  const page = await orNull(campfire(admin, user.id));
  return (
    <MatesShell active="campfire" title="Campfire" line="What you and your Trail Mates have been up to, and who's off somewhere next." counts={counts} aside={<MatesAside admin={admin} me={user.id} />}>
      {!page ? <Problem what="the Campfire" /> : page.items.length || page.next ? <Feed first={page} /> : (
        <Empty icon={Flame} title="The fire's just been lit">
          When you or your Trail Mates finish an adventure, share a photo or write a review, it shows up here.{" "}
          <Link href="/explore" className="font-semibold underline underline-offset-2" style={{ color: "var(--accent-ink)" }}>Find an adventure</Link>
        </Empty>
      )}
    </MatesShell>
  );
}
