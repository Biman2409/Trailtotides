"use client";

import { startTransition, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { House, RotateCcw } from "lucide-react";
import Navbar from "@/components/layout/Navbar";
import Footer from "@/components/layout/Footer";

// Shown when a page crashes, on the server or in the browser. The layout around it still works.
export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const router = useRouter();
  useEffect(() => { console.error(error); }, [error]);

  return (
    <div className="min-h-screen flex flex-col" style={{ background: "var(--bg-page)" }}>
      <title>Something went wrong | Trail to Tides</title>
      <Navbar />
      <main className="flex-1 px-4 sm:px-6 pt-28 lg:pt-36 pb-20">
        <div className="max-w-2xl mx-auto">
          <p className="font-mono text-[11px] font-bold uppercase tracking-[0.22em] text-[#ff5100] mb-3">Trail blocked</p>
          <h1 className="text-4xl sm:text-5xl font-semibold tracking-tight leading-tight mb-4" style={{ color: "var(--text-primary)" }}>
            Something went wrong on our side
          </h1>
          <p className="text-[16px] leading-relaxed mb-8" style={{ color: "var(--text-secondary)" }}>
            It isn&apos;t anything you did. Try again, and if it keeps happening, give it a few minutes.
          </p>
          <div className="flex flex-wrap gap-3">
            {/* Fetch the page again as well: the crash may have been on the server */}
            <button type="button" onClick={() => startTransition(() => { router.refresh(); reset(); })}
              className="inline-flex items-center gap-2 h-12 px-6 rounded-full text-[15px] font-semibold bg-[#ff5100] hover:bg-[#ff7d47] text-[#1c1814] transition-colors">
              <RotateCcw className="w-4 h-4" aria-hidden /> Try again
            </button>
            <Link href="/" className="inline-flex items-center gap-2 h-12 px-6 rounded-full text-[15px] font-semibold" style={{ border: "1px solid var(--border-default)", color: "var(--text-primary)" }}>
              <House className="w-4 h-4" aria-hidden /> Back to home
            </Link>
          </div>
          <p className="mt-8 text-[14px]" style={{ color: "var(--text-secondary)" }}>
            Still stuck? <Link href="/contact" className="font-semibold underline" style={{ color: "var(--text-primary)" }}>Tell us</Link>
            {error.digest ? <> and mention code {error.digest}</> : null}.
          </p>
        </div>
      </main>
      <Footer />
    </div>
  );
}
