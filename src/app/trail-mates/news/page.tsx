import type { Metadata } from "next";
import { Bell } from "lucide-react";
import MatesAside from "@/components/mates/MatesAside";
import MatesShell, { Empty, Problem } from "@/components/mates/MatesShell";
import { newsFor } from "@/lib/matesServer";
import { orNull, viewer } from "../viewer";
import NewsClient from "./NewsClient";

export const metadata: Metadata = { title: "News", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

export default async function NewsPage() {
  const { user, admin, counts } = await viewer("/trail-mates/news");
  const news = await orNull(newsFor(admin, user.id));
  return (
    <MatesShell active="news" title="News" line="What you missed while you were out of signal." counts={counts} aside={<MatesAside admin={admin} me={user.id} />}>
      {!news ? <Problem what="your news" /> : news.length ? <NewsClient items={news} />
        : <Empty icon={Bell} title="All quiet on the trail">Likes, comments, kudos, new Trail Mates and what your groups are up to show up here.</Empty>}
    </MatesShell>
  );
}
