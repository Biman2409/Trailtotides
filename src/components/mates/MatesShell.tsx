import Link from "next/link";
import { Bell, Flame, MessageCircle, UsersRound } from "lucide-react";
import Navbar from "@/components/layout/Navbar";
import Footer from "@/components/layout/Footer";
import AccountTabs from "@/components/ui/custom/AccountTabs";
import type { MateCounts } from "@/lib/matesServer";

const TABS = [
  { key: "campfire", href: "/trail-mates/campfire", label: "Campfire", icon: Flame },
  { key: "chats", href: "/trail-mates/chat", label: "Chats", icon: MessageCircle },
  { key: "mates", href: "/trail-mates", label: "Mates", icon: UsersRound },
  { key: "news", href: "/trail-mates/news", label: "News", icon: Bell },
] as const;

/** The frame around every Trail Mates page */
export default function MatesShell({ active, title, line, counts, children }: {
  active: (typeof TABS)[number]["key"]; title: string; line: string; counts: MateCounts; children: React.ReactNode;
}) {
  const waiting = { campfire: 0, chats: counts.chats, mates: counts.requests, news: counts.news };
  return (
    <div className="min-h-screen" style={{ background: "var(--bg-page)" }}>
      <Navbar />
      <main className="max-w-3xl mx-auto px-5 lg:px-8 pt-32 pb-28">
        <div className="mb-6"><AccountTabs active="/trail-mates" /></div>
        <h1 className="text-3xl font-black tracking-tight" style={{ color: "var(--text-primary)" }}>{title}</h1>
        <p className="text-sm mt-2 mb-6" style={{ color: "var(--text-secondary)" }}>{line}</p>
        <nav aria-label="Trail Mates" className="grid grid-cols-4 mb-8" style={{ borderBottom: "1px solid var(--border-default)" }}>
          {TABS.map(({ key, href, label, icon: Icon }) => (
            <Link key={key} href={href} aria-current={key === active ? "page" : undefined}
              className="relative flex flex-col sm:flex-row items-center justify-center gap-1 sm:gap-2 min-h-12 py-2 text-[13px] sm:text-[14px] font-semibold -mb-px"
              style={{ color: key === active ? "var(--text-primary)" : "var(--text-secondary)", borderBottom: `2px solid ${key === active ? "#ff5100" : "transparent"}` }}>
              <Icon className="w-4 h-4" style={key === active ? { color: "var(--accent-ink)" } : undefined} />
              <span className="inline-flex items-center gap-1.5">{label}
                {waiting[key] > 0 && <span className="min-w-5 h-5 px-1.5 rounded-full bg-[#ff5100] text-[#1c1814] text-[11px] font-bold inline-flex items-center justify-center" aria-label={`${waiting[key]} new`}>{waiting[key]}</span>}
              </span>
            </Link>
          ))}
        </nav>
        {children}
      </main>
      <Footer />
    </div>
  );
}

export const Problem = ({ what }: { what: string }) => (
  <p role="alert" className="text-[14px]" style={{ color: "var(--text-secondary)" }}>We couldn&apos;t load {what}. Refresh the page to try again.</p>
);

export function Empty({ icon: Icon, title, children }: { icon: typeof Flame; title: string; children: React.ReactNode }) {
  return (
    <div className="rounded-2xl p-8 text-center" style={{ background: "var(--bg-card)", border: "1px solid var(--border-subtle)" }}>
      <Icon className="w-7 h-7 mx-auto mb-3" style={{ color: "var(--accent-ink)" }} />
      <p className="font-semibold" style={{ color: "var(--text-primary)" }}>{title}</p>
      <div className="text-[14px] mt-1 max-w-sm mx-auto leading-relaxed" style={{ color: "var(--text-secondary)" }}>{children}</div>
    </div>
  );
}
