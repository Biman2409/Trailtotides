import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Navbar from "@/components/layout/Navbar";
import { adventureCard, chatWith } from "@/lib/matesServer";
import { chatHref } from "@/lib/mates";
import { aceOf } from "@/lib/personPage";
import { viewer } from "../../viewer";
import ChatClient from "./ChatClient";

export const metadata: Metadata = { title: "Chat", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

export default async function ChatPage({ params, searchParams }: { params: Promise<{ username: string }>; searchParams: Promise<{ about?: string }> }) {
  const username = decodeURIComponent((await params).username);
  const { user, admin } = await viewer(chatHref(username));
  const thread = await chatWith(admin, user.id, username);
  if (!thread) notFound();
  return (
    <div className="min-h-screen" style={{ background: "var(--bg-page)" }}>
      <Navbar />
      <ChatClient initial={{ other: thread.other, mates: thread.mates, open: thread.open, messages: thread.messages }} about={adventureCard((await searchParams).about) ?? null} hasAce={!!aceOf(user.user_metadata)} />
    </div>
  );
}
