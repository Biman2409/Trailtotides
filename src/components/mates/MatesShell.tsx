import Link from "next/link";
import { Bell, Flame, MessageCircle, Mountain, UsersRound } from "lucide-react";
import Navbar from "@/components/layout/Navbar";
import Footer from "@/components/layout/Footer";
import AccountTabs from "@/components/ui/custom/AccountTabs";
import EarnedNews from "@/components/ui/custom/EarnedNews";
import SectionTexture from "@/components/ui/custom/SectionTexture";
import type { MateCounts } from "@/lib/matesServer";

const TABS = [
  { key: "mates", href: "/trail-mates", label: "Mates", icon: UsersRound },
  { key: "groups", href: "/trail-mates/groups", label: "Groups", icon: Mountain },
  { key: "campfire", href: "/trail-mates/campfire", label: "Campfire", icon: Flame },
  { key: "chats", href: "/trail-mates/chat", label: "Chats", icon: MessageCircle },
  { key: "news", href: "/trail-mates/news", label: "News", icon: Bell },
] as const;

/** The frame around every Trail Mates page. `aside` sits beside the page on wide screens only, so
 *  nothing may live there alone. */
export default function MatesShell({ active, title, line, counts, aside, children }: {
  active: (typeof TABS)[number]["key"]; title: string; line: string; counts: MateCounts; aside?: React.ReactNode; children: React.ReactNode;
}) {
  const waiting = { campfire: 0, groups: counts.groups + counts.groupChat, chats: counts.chats, mates: counts.requests, news: counts.news };
  return (
    <div className="min-h-screen" style={{ background: "var(--bg-page)" }}>
      <Navbar />
      <EarnedNews />
      <main className="max-w-5xl mx-auto px-5 lg:px-8 pt-28 sm:pt-32 pb-28">
        <div className="mb-5"><AccountTabs active="/trail-mates" /></div>
        <header className="relative overflow-hidden rounded-[24px] border" style={{ background: "linear-gradient(165deg, var(--bg-surface), var(--bg-card))", borderColor: "var(--border-subtle)" }}>
          <SectionTexture kind="trail" color="#ff5100" at="90% 10%" />
          <div className="relative px-5 sm:px-8 pt-6 sm:pt-8">
            <h1 className="text-3xl sm:text-4xl font-black tracking-tight" style={{ color: "var(--text-primary)" }}>{title}</h1>
            <p className="text-[15px] mt-2 max-w-xl leading-relaxed" style={{ color: "var(--text-secondary)" }}>{line}</p>
          </div>
          <nav aria-label="Trail Mates" className="relative grid grid-cols-5 sm:flex sm:gap-2 mt-5 sm:mt-7 px-1.5 sm:px-6">
            {TABS.map(({ key, href, label, icon: Icon }) => (
              <Link key={key} href={href} aria-current={key === active ? "page" : undefined}
                className="relative flex flex-col sm:flex-row items-center justify-center gap-1 sm:gap-2 min-h-14 sm:min-h-12 sm:px-3 py-2 text-[12.5px] sm:text-[14px] font-semibold transition-colors hover:text-[var(--text-primary)]"
                style={{ color: key === active ? "var(--text-primary)" : "var(--text-secondary)", borderBottom: `3px solid ${key === active ? "#ff5100" : "transparent"}` }}>
                <Icon className="w-[18px] h-[18px] sm:w-4 sm:h-4" style={key === active ? { color: "var(--accent-ink)" } : undefined} />
                  {waiting[key] > 0 && <span className="absolute top-1 left-1/2 ml-1.5 sm:static sm:order-last sm:ml-0 min-w-[18px] h-[18px] px-1 rounded-full bg-[#ff5100] text-[#1c1814] text-[11px] leading-none font-bold inline-flex items-center justify-center" style={{ boxShadow: "0 0 0 2px var(--bg-card)" }} aria-label={`${waiting[key]} new`}>{waiting[key] > 99 ? "99+" : waiting[key]}</span>}
                <span>{label}</span>
              </Link>
            ))}
          </nav>
        </header>
        {aside ? (
          <div className="mt-8 grid lg:grid-cols-[minmax(0,1fr)_300px] gap-8 items-start">
            <div className="min-w-0">{children}</div>
            <aside className="hidden lg:block sticky top-28">{aside}</aside>
          </div>
        ) : <div className="mt-8">{children}</div>}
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
