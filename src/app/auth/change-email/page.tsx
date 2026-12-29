import type { Metadata } from "next";
import Link from "next/link";
import { MailCheck } from "lucide-react";
import Logo from "@/components/ui/custom/Logo";
import { createClient } from "@/lib/supabase/server";
import { readEmailChangeToken } from "@/lib/emailChange";
import { confirmEmailChange } from "./actions";

export const metadata: Metadata = { title: "Confirm your new email", referrer: "no-referrer" };
export const dynamic = "force-dynamic";

type Props = { searchParams: Promise<{ token?: string; result?: string }> };

const RESULTS: Record<string, { title: string; body: string }> = {
  done: { title: "Email changed", body: "Your new address is confirmed. Use it the next time you log in." },
  taken: { title: "That email is in use", body: "Another account already uses this address, so yours hasn't changed." },
  failed: { title: "That didn't work", body: "Your email hasn't changed. Please try again in a moment." },
  expired: { title: "This link has expired", body: "It was already used, or it's more than an hour old. Change your email again from your settings to get a fresh one." },
};

const BUTTON = "block text-center w-full bg-[#ff5100] hover:bg-[#ff7d47] text-[#1c1814] font-bold py-3.5 rounded-2xl transition-colors shadow-lg shadow-[#ff5100]/20";

/**
 * Where the link in a "confirm your new email" message lands. Opening it changes nothing (mail
 * scanners open every link): the button does, and only for someone signed in to that account.
 */
export default async function ChangeEmailPage({ searchParams }: Props) {
  const { token = "", result } = await searchParams;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  const change = result ? null : readEmailChangeToken(token, process.env.SUPABASE_SERVICE_ROLE_KEY!);

  let title: string, body: string, action: React.ReactNode;
  if (!change || (user?.id === change.userId && (user.email ?? "") !== change.from)) {
    ({ title, body } = (result && Object.hasOwn(RESULTS, result) && RESULTS[result]) || RESULTS.expired);
    const settings = user?.user_metadata?.role === "operator" ? "/auth/operator-settings" : "/settings";
    action = <Link href={user ? settings : "/auth/login"} className={BUTTON}>{user ? "Go to settings" : "Log in"}</Link>;
  } else if (!user) {
    title = "Log in to confirm";
    body = "Log in with your current email and we'll bring you back here to confirm the new one.";
    action = <Link href={`/auth/login?next=${encodeURIComponent(`/auth/change-email?token=${token}`)}`} className={BUTTON}>Log in</Link>;
  } else if (user.id !== change.userId) {
    title = "This link is for another account";
    body = "Log out, log in to the account that asked for the change, then open the link again.";
    action = <Link href="/" className={BUTTON}>Back to the site</Link>;
  } else {
    title = "Confirm your new email";
    body = `Your account's email will change from ${change.from || "none"} to ${change.to}.`;
    action = (
      <form action={confirmEmailChange}>
        <input type="hidden" name="token" value={token} />
        <button type="submit" className={BUTTON}>Confirm new email</button>
      </form>
    );
  }

  return (
    <main className="min-h-screen auth-themed bg-[var(--bg-page)] flex items-center justify-center px-6">
      <div className="max-w-sm w-full">
        <div className="mb-10"><Logo size="sm" /></div>
        <div className="w-12 h-12 rounded-2xl flex items-center justify-center mb-5" style={{ background: "rgba(255,81,0,0.12)" }}>
          <MailCheck className="w-6 h-6 text-[#ff5100]" />
        </div>
        <h1 className="text-3xl font-black text-white tracking-tight mb-3">{title}</h1>
        <p className="text-white/60 text-sm leading-relaxed mb-8 break-words">{body}</p>
        {action}
      </div>
    </main>
  );
}
