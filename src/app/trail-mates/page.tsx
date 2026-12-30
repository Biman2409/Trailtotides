import type { Metadata } from "next";
import MatesShell, { Problem } from "@/components/mates/MatesShell";
import { mateLists, privacyOf } from "@/lib/peopleServer";
import MatesClient from "./MatesClient";
import { orNull, viewer } from "./viewer";

export const metadata: Metadata = { title: "Trail Mates", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

export default async function TrailMatesPage() {
  const { user, admin, counts } = await viewer("/trail-mates");
  const [lists, privacy] = await Promise.all([orNull(mateLists(admin, user.id)), privacyOf(admin, user.id)]);
  return (
    <MatesShell active="mates" title="Trail Mates" line="The people you'd share a tent with. Or at least a trail." counts={counts}>
      {lists ? <MatesClient lists={lists} isPrivate={privacy.visibility === "private"} /> : <Problem what="your Trail Mates" />}
    </MatesShell>
  );
}
