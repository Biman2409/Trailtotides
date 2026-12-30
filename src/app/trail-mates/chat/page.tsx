import type { Metadata } from "next";
import Link from "next/link";
import { MessageCircle } from "lucide-react";
import MatesAside from "@/components/mates/MatesAside";
import MatesShell, { Empty, Problem } from "@/components/mates/MatesShell";
import PersonFace from "@/components/people/PersonFace";
import { chatsFor } from "@/lib/matesServer";
import { chatHref } from "@/lib/mates";
import { timeAgo } from "@/lib/community";
import { orNull, viewer } from "../viewer";

export const metadata: Metadata = { title: "Chats", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

export default async function ChatsPage() {
  const { user, admin, counts } = await viewer("/trail-mates/chat");
  const chats = await orNull(chatsFor(admin, user.id));
  return (
    <MatesShell active="chats" title="Chats" line="Just you and your Trail Mates." counts={counts} aside={<MatesAside admin={admin} me={user.id} />}>
      {!chats ? <Problem what="your chats" /> : chats.length ? (
        <ul className="space-y-2">
          {chats.map((c) => (
            <li key={c.other.username}>
              <Link href={chatHref(c.other.username)} className="flex items-center gap-3.5 rounded-2xl p-4 hover:border-[#ff5100]/50" style={{ background: "var(--bg-card)", border: "1px solid var(--border-subtle)" }}>
                <PersonFace {...c.other} size={46} />
                <span className="min-w-0 flex-1">
                  <span className="flex items-baseline justify-between gap-3">
                    <span className="font-semibold text-[15px] truncate" style={{ color: "var(--text-primary)" }}>{c.other.name}</span>
                    {c.at && <span className="shrink-0 text-[12px]" style={{ color: "var(--text-tertiary)" }}>{timeAgo(c.at)}</span>}
                  </span>
                  <span className={`block text-[14px] truncate ${c.unread ? "font-semibold" : ""}`} style={{ color: c.unread ? "var(--text-primary)" : "var(--text-secondary)" }}>{c.last || "Say hello"}</span>
                </span>
                {c.unread > 0 && <span className="shrink-0 min-w-6 h-6 px-2 rounded-full bg-[#ff5100] text-[#1c1814] text-[12px] font-bold grid place-items-center" aria-label={`${c.unread} unread`}>{c.unread}</span>}
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <Empty icon={MessageCircle} title="Nobody to chat with yet">
          Once someone&apos;s your Trail Mate, you can chat, swap adventures and plan one together.{" "}
          <Link href="/trail-mates" className="font-semibold underline underline-offset-2" style={{ color: "var(--accent-ink)" }}>See your mates</Link>
        </Empty>
      )}
    </MatesShell>
  );
}
