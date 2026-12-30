import type { Metadata } from "next";
import Link from "next/link";
import Navbar from "@/components/layout/Navbar";
import Footer from "@/components/layout/Footer";
import LegalText from "@/components/ui/custom/LegalText";
import type { LegalSection } from "@/lib/legal";
import { SITE_URL } from "@/lib/site";

export const metadata: Metadata = {
  title: "TrailToTidesBot",
  description: "What the Trail to Tides bot reads on trek operators' websites, how often, how to check it's really us, and how to stop it.",
  alternates: { canonical: `${SITE_URL}/bot` },
};

// The bot's public documentation: Vercel's and Cloudflare's verified-bot lists ask for it, and
// operators who see it in their logs land here. Keep it true to scripts/operators/collect.mjs.
const SECTIONS: LegalSection[] = [
  {
    title: "What it does",
    content: `TrailToTidesBot reads the public trek pages of trek operators so that Trail to Tides can show trekkers each operator's current fee, open dates and what's included. Every listing links to the operator's own page, where trekkers book. We don't sell treks or take bookings.

It reads the trek pages we list. It doesn't sign in, fill in forms, make bookings or collect anyone's personal details, and what it reads isn't used to train AI.`,
  },
  {
    title: "How often",
    content: `Once a day, one page at a time, with at least four seconds between pages. A visitor can also ask for the latest price on one trek; that reading is shared by everyone for 15 minutes.

If a site asks for a longer gap in robots.txt (Crawl-delay), the daily run keeps to it.`,
  },
  {
    title: "How to recognise it",
    content: `Its user agent is TrailToTidesBot/1.0. Its requests are signed with Web Bot Auth (HTTP Message Signatures, Ed25519), with the signature agent ${SITE_URL}. Our public key is at ${SITE_URL}/.well-known/http-message-signatures-directory.

A request that uses our name without a valid signature may not be ours.`,
  },
  {
    title: "How to stop it",
    content: `Add these two lines to your robots.txt and the daily run will stop reading your site: "User-agent: TrailToTidesBot" and "Disallow: /".

If your site turns it away, it stops there and doesn't try another way in.`,
  },
];

export default function BotPage() {
  return (
    <div className="min-h-screen">
      <Navbar />
      <section className="pt-32 pb-14 px-6 lg:px-8 t-bg-surface2">
        <div className="max-w-3xl mx-auto">
          <p className="text-[#ff5100] text-xs font-semibold tracking-[0.2em] uppercase mb-4">For website owners</p>
          <h1 className="text-[var(--text-primary)] text-[34px] sm:text-5xl font-bold tracking-tight">TrailToTidesBot</h1>
        </div>
      </section>
      <section className="py-16 px-6 lg:px-8">
        <div className="max-w-3xl mx-auto break-words">
          <LegalText sections={SECTIONS} />
          <p className="mt-10 text-base leading-relaxed" style={{ color: "var(--text-secondary)" }}>
            Wrong price, or a question about the bot? <Link href="/contact" className="underline" style={{ color: "var(--text-primary)" }}>Tell us</Link>.
          </p>
        </div>
      </section>
      <Footer />
    </div>
  );
}
