import type { Metadata } from "next";
import { Bell } from "lucide-react";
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
    <MatesShell active="news" title="News" line="What you missed while you were out of signal." counts={counts}>
      {!news ? <Problem what="your news" /> : news.length ? <NewsClient items={news} />
        : <Empty icon={Bell} title="All quiet on the trail">Likes, comments, kudos and new Trail Mates show up here.</Empty>}
    </MatesShell>
  );
}
