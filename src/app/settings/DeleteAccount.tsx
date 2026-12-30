"use client";

import { useState } from "react";
import { Loader2, Trash2 } from "lucide-react";
import { Section } from "@/app/profile/ProfileForm";
import { DELETE_WORD, type deletableBy } from "@/lib/deleteAccountRules";
import { flashNext } from "@/lib/flash";
import { SAY } from "@/lib/messages";
import { deleteMyAccount } from "./deleteAccountActions";

const field = "w-full max-w-sm h-11 rounded-xl px-3.5 text-[16px] sm:text-[14px] outline-none focus:ring-2 focus:ring-red-500/40";
const fieldLook = { background: "var(--bg-page)", border: "1px solid var(--border-default)", color: "var(--text-primary)" };

/** What this browser remembers about them goes too, except how the site looks */
function clearDevice() {
  try {
    const theme = localStorage.getItem("theme");
    localStorage.clear(); sessionStorage.clear();
    if (theme) localStorage.setItem("theme", theme);
  } catch { /* storage switched off: nothing was kept */ }
}

export default function DeleteAccount({ rule }: { rule: ReturnType<typeof deletableBy> }) {
  const [open, setOpen] = useState(false);
  const [word, setWord] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const needsPassword = rule.allowed && rule.needsPassword;
  const ready = word.trim().toUpperCase() === DELETE_WORD && (!needsPassword || !!password);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setError("");
    const res = await deleteMyAccount({ word, password: needsPassword ? password : undefined }).catch(() => ({ error: SAY.offline }));
    if (res.error) { setError(res.error); setBusy(false); return; }
    clearDevice();
    flashNext("Your account has been deleted. Thanks for travelling with us.");
    window.location.assign("/");
  }

  function cancel() { setOpen(false); setWord(""); setPassword(""); setError(""); }

  return (
    <div id="delete-account" className="scroll-mt-28">
      <Section title="Delete my account" subtitle="Close your account for good and remove what you've shared.">
        {!rule.allowed ? (
          <p className="text-[14px] leading-relaxed" style={{ color: "var(--text-secondary)" }}>{rule.why}</p>
        ) : !open ? (
          <button type="button" onClick={() => setOpen(true)} className="inline-flex items-center gap-2 h-11 px-5 rounded-full text-[14px] font-semibold text-red-500" style={{ border: "1px solid rgba(239,68,68,0.4)" }}>
            <Trash2 className="w-4 h-4" />Delete my account
          </button>
        ) : (
          <form onSubmit={submit} className="space-y-5 text-[14px] leading-relaxed" style={{ color: "var(--text-secondary)" }}>
            <div className="space-y-3">
              <p><b style={{ color: "var(--text-primary)" }}>This deletes, straight away and for good:</b></p>
              <ul className="list-disc pl-5 space-y-1">
                <li>your profile, passport, badges and capability scores, with any health answers</li>
                <li>your wishlist, trips, saved searches and comparisons</li>
                <li>your reviews, photos, stories and comments, with the likes and replies on them</li>
                <li>your Trail Mates, requests and posts, what you wrote in groups, and your chats, for both of you</li>
              </ul>
              <p>Group Match groups you run pass to another member. Operators keep any quote requests you&apos;ve already sent them, and we keep our email copies, any messages you sent through the contact form and any reports you made, with your name taken off the reports.</p>
              <p><b style={{ color: "var(--text-primary)" }}>We can&apos;t bring any of it back.</b></p>
            </div>
            {needsPassword && (
              <label className="block space-y-1.5">
                <span className="block font-semibold" style={{ color: "var(--text-primary)" }}>Your password</span>
                <input type="password" autoComplete="current-password" value={password} onChange={(e) => { setPassword(e.target.value); setError(""); }} className={field} style={fieldLook} />
              </label>
            )}
            <label className="block space-y-1.5">
              <span className="block font-semibold" style={{ color: "var(--text-primary)" }}>Type {DELETE_WORD} to confirm</span>
              <input type="text" autoComplete="off" autoCapitalize="characters" spellCheck={false} value={word} onChange={(e) => { setWord(e.target.value); setError(""); }} className={field} style={fieldLook} />
            </label>
            {error && <p role="alert" className="text-red-500">{error}</p>}
            <div className="flex flex-wrap gap-2">
              <button type="submit" disabled={!ready || busy} className="inline-flex items-center gap-2 h-11 px-5 rounded-full font-semibold text-white bg-red-600 disabled:opacity-50">
                {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Trash2 className="w-4 h-4" />}{busy ? "Deleting…" : "Delete for good"}
              </button>
              <button type="button" onClick={cancel} disabled={busy} className="h-11 px-5 rounded-full font-semibold" style={{ border: "1px solid var(--border-default)", color: "var(--text-secondary)" }}>Keep my account</button>
            </div>
          </form>
        )}
      </Section>
    </div>
  );
}
