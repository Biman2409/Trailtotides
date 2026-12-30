import Link from "next/link";

/** Asked once, before someone first opens their profile or sends a Trail Mates request */
export default function AdultTick({ checked, onChange }: { checked: boolean; onChange: (on: boolean) => void }) {
  const link = "font-semibold underline underline-offset-2";
  return (
    <div className="text-[13.5px] leading-relaxed" style={{ color: "var(--text-secondary)" }}>
      <label className="flex items-center gap-2.5 min-h-11 cursor-pointer text-[14px] font-semibold" style={{ color: "var(--text-primary)" }}>
        <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="w-5 h-5 shrink-0 accent-[#ff5100]" />
        I&apos;m 18 or over
      </label>
      <p>Open profiles and Trail Mates are for adults. How they work is in our <Link href="/terms" target="_blank" className={link}>Terms</Link> and <Link href="/privacy" target="_blank" className={link}>Privacy Policy</Link>.</p>
    </div>
  );
}
