"use client";

import Year from "@/components/ui/custom/Year";
import { SAY } from "@/lib/messages";
import { useState, useRef, useCallback, useEffect } from "react";
import { signUp } from "@/app/auth/actions";
import Link from "next/link";
import { Eye, EyeOff, ArrowLeft, Check, CheckCircle2, XCircle, Loader2, ChevronDown } from "lucide-react";
import Image from "next/image";
import Logo from "@/components/ui/custom/Logo";
import countries from "@/lib/countries.json";
import { MIN_PASSWORD } from "@/lib/password";
import TermsModal from "@/components/ui/custom/TermsModal";
import { AVATARS } from "@/lib/avatars";
import { CheckInbox } from "@/app/auth/ResendVerification";
import AuthContextNote from "@/app/auth/AuthContextNote";
import { USERNAME_RE, USERNAME_RULE_TEXT, checkUsernameAvailability } from "@/lib/username";
import GoogleSignInButton from "@/components/ui/custom/GoogleSignInButton";


// India first, then A to Z
const COUNTRIES = [
  ...countries.filter((c) => c.code === "IN"),
  ...countries.filter((c) => c.code !== "IN").sort((a, b) => a.name.localeCompare(b.name)),
];

const label = "block text-[13px] font-semibold text-white/80 mb-1.5";
const hint = "mt-1.5 text-[12px] leading-snug";
const field = "w-full min-w-0 h-12 bg-white/[0.04] border border-white/15 rounded-xl px-4 text-white text-[15px] placeholder-white/35 focus:outline-none focus:border-[#ff5100] focus:bg-white/[0.06] transition-colors";

export default function SignUpPage() {
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<{ type: "error" | "success"; text: string } | null>(null);
  const [username, setUsername] = useState("");
  const [usernameState, setUsernameState] = useState<"idle" | "checking" | "available" | "taken" | "invalid" | "error">("idle");
  const [showTermsModal, setShowTermsModal] = useState(false);
  const [termsAccepted, setTermsAccepted] = useState(false);
  const [selectedAvatarId, setSelectedAvatarId] = useState<number | null>(null);
  const debounceTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  // Bumped on every keystroke so a slow answer for an earlier name can't overwrite the current one
  const checkSeq = useRef(0);
  // Where they were headed before signing up (e.g. a group link); read on the client so the
  // page stays static. Only same-site paths are honoured.
  const [next, setNext] = useState<string | null>(null);
  // Set once the account is created: the page becomes "Check your inbox"
  const [sentTo, setSentTo] = useState<string | null>(null);
  useEffect(() => {
    const n = new URLSearchParams(window.location.search).get("next");
    if (n && n.startsWith("/") && !n.startsWith("//")) setNext(n);
  }, []);

  const checkUsername = useCallback((value: string) => {
    if (debounceTimer.current) clearTimeout(debounceTimer.current);
    const seq = ++checkSeq.current;
    if (!value) { setUsernameState("idle"); return; }
    if (!USERNAME_RE.test(value)) { setUsernameState("invalid"); return; }
    setUsernameState("checking");
    debounceTimer.current = setTimeout(async () => {
      const result = await checkUsernameAvailability(value);
      if (seq === checkSeq.current) setUsernameState(result);
    }, 500);
  }, []);

  const [password, setPassword] = useState("");
  const blocker =
    usernameState === "checking" ? "Checking if your username is free…"
    : usernameState !== "available" ? "Pick a username that's free to continue."
    : password.length < MIN_PASSWORD ? SAY.passwordShort(MIN_PASSWORD)
    : !termsAccepted ? "Last thing: accept the Terms and Privacy Policy."
    : null;

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setLoading(true);
    setMessage(null);
    const formData = new FormData(e.currentTarget);
    // The verification link brings them back to where they were going
    if (next) formData.set("next", next);
    const result: Awaited<ReturnType<typeof signUp>> = await signUp(formData).catch(() => ({ error: SAY.offline }));

    if (result?.error) {
      setLoading(false);
      setMessage({ type: "error", text: result.error });
    } else if (result?.success) {
      if (selectedAvatarId !== null) {
        localStorage.setItem("ttt_avatar_id", String(selectedAvatarId));
      }
      setSentTo(result.email ?? String(formData.get("email")));
      setLoading(false);
    }
  }

  return (
    <div className="h-dvh bg-[var(--bg-page)] flex overflow-hidden">
      {showTermsModal && (
        <TermsModal
          onAccept={() => setTermsAccepted(true)}
          onClose={() => setShowTermsModal(false)}
        />
      )}
      {/* Left panel — image */}
      <div
        className="hidden lg:flex lg:w-1/2 relative bg-cover bg-center"
        style={{ backgroundImage: "url('https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?w=2560&q=80')" }}
      >
        <div className="absolute inset-0 bg-gradient-to-tr from-black/80 via-black/20 to-transparent" />
        <div className="relative z-10 flex flex-col justify-between p-12 w-full">
          <Logo size="lg" />

          <div className="max-w-md">
            <h2 className="text-6xl font-black text-white leading-[1.1] mb-6 tracking-tight">
              Wild is calling, <br />
              <span className="text-[#ff5100] font-black">answer it.</span>
            </h2>
            <p className="text-white/70 text-lg font-medium leading-relaxed max-w-sm">
              Save the adventures you like, see which ones fit you with ACE<sup className="tm">™</sup>, and compare operators side by side.
            </p>
          </div>

          <div className="flex items-center gap-6 text-white/30 text-[11px] font-bold uppercase tracking-[0.15em]">
            <span>© <Year /> TRAIL TO TIDES</span>
            <div className="w-1.5 h-px bg-white/20" />
            <Link href="/privacy" className="hover:text-white transition-colors">Privacy</Link>
            <div className="w-1.5 h-px bg-white/20" />
            <Link href="/terms" className="hover:text-white transition-colors">Terms</Link>
          </div>
        </div>
      </div>

      {/* Right panel — form */}
      <div className="flex-1 flex flex-col px-5 sm:px-6 py-8 lg:px-16 xl:px-24 auth-themed bg-[var(--bg-page)] relative overflow-y-auto overflow-x-hidden">
        <div className="absolute top-0 right-0 w-64 h-64 bg-[#ff5100]/5 soft-glow rounded-full -translate-y-1/2 translate-x-1/2" />
        <div className="absolute bottom-0 left-0 w-64 h-64 bg-[#ff5100]/5 soft-glow rounded-full translate-y-1/2 -translate-x-1/2" />

        <div className="max-w-md w-full m-auto relative z-10">
          {/* Mobile logo */}
          <div className="mb-6 lg:hidden">
            <Logo size="sm" />
          </div>

          <Link href="/" className="hidden lg:inline-flex items-center gap-1 text-white/60 hover:text-white text-sm mb-6 transition-colors group">
            <ArrowLeft className="w-4 h-4 group-hover:-translate-x-1 transition-transform" />
            Back to home
          </Link>

          {sentTo && <CheckInbox email={sentTo} next={next} onRestart={() => setSentTo(null)} />}
          {/* Hidden rather than removed, so "Start over" brings back what they typed */}
          <div hidden={!!sentTo}>
          <div className="mb-5">
            <h1 className="text-[32px] font-black text-white mb-1.5 tracking-tight leading-tight">
              Create your <span className="text-[#ff5100]">free account.</span>
            </h1>
            <p className="text-white/60 text-[15px] leading-relaxed">
              Save trips, see which adventures fit you, and plan with friends.
            </p>
          </div>
          <AuthContextNote next={next} />

          {message && (
            <div role={message.type === "error" ? "alert" : "status"} className={`mb-4 px-4 py-3 rounded-xl text-[13px] font-semibold flex items-center gap-2 ${
              message.type === "error"
                ? "bg-red-500/10 border border-red-500/20 text-red-400"
                : "bg-green-500/10 border border-green-500/20 text-green-400"
            }`}>
              {message.text}
            </div>
          )}

          <div className="mb-5"><GoogleSignInButton next={next ?? "/"} label="Sign up with Google" />
            <p className="mt-2 text-[12.5px] text-white/60 leading-5 text-center">Using Google? Your profile starts open to logged-in members. If you&apos;re under 18, or would rather not, make it private in Settings.</p></div>

          <form onSubmit={handleSubmit} className="space-y-4">
            {/* What an account needs */}
            <div className="grid sm:grid-cols-2 gap-x-3 gap-y-4">
              <div>
                <label htmlFor="signup-name" className={label}>Full name</label>
                <input id="signup-name" name="full_name" type="text" required autoComplete="name" placeholder="Rahul Sharma" className={field} />
              </div>

              <div>
                <label htmlFor="signup-username" className={label}>Username</label>
                <div className="relative">
                  <span aria-hidden className="absolute left-4 top-1/2 -translate-y-1/2 text-white/50 text-[15px]">@</span>
                  <input
                    id="signup-username"
                    name="username"
                    type="text"
                    required
                    autoComplete="username"
                    autoCapitalize="none"
                    spellCheck={false}
                    aria-describedby="signup-username-status"
                    aria-invalid={usernameState === "taken" || usernameState === "invalid"}
                    value={username}
                    onChange={(e) => {
                      const val = e.target.value.toLowerCase();
                      setUsername(val);
                      checkUsername(val);
                    }}
                    placeholder="rahul_explorer"
                    className={field.replace("px-4", "pl-9 pr-10").replace("border-white/15", usernameState === "available" ? "border-emerald-500/60" : usernameState === "taken" || usernameState === "invalid" ? "border-red-500/60" : "border-white/15")}
                  />
                  <div className="absolute right-3.5 top-1/2 -translate-y-1/2">
                    {usernameState === "checking" && <Loader2 className="w-4 h-4 text-white/50 animate-spin" />}
                    {usernameState === "available" && <CheckCircle2 className="w-4 h-4 text-[var(--accent-green)]" />}
                    {(usernameState === "taken" || usernameState === "invalid") && <XCircle className="w-4 h-4 text-red-400" />}
                  </div>
                </div>
              </div>

              {/* Always mounted so screen readers hear each status change */}
              <p id="signup-username-status" aria-live="polite" className={`sm:col-span-2 -mt-2.5 text-[12px] leading-snug ${usernameState === "idle" ? "hidden" : ""} ${
                usernameState === "available" ? "text-[var(--accent-green)]" :
                usernameState === "taken" ? "text-red-400" :
                usernameState === "invalid" || usernameState === "error" ? "text-amber-400" :
                "text-white/60"
              }`}>
                {usernameState === "checking" && "Asking around…"}
                {usernameState === "available" && SAY.usernameFree(username)}
                {usernameState === "taken" && SAY.usernameTaken(username)}
                {usernameState === "invalid" && USERNAME_RULE_TEXT}
                {usernameState === "error" && SAY.usernameUnchecked}
              </p>
            </div>

            <div>
              <label htmlFor="signup-email" className={label}>Email</label>
              <input id="signup-email" name="email" type="email" required autoComplete="email" placeholder="rahul@email.com" className={field} />
            </div>

            <div>
              <label htmlFor="signup-password" className={label}>Password</label>
              <div className="relative">
                <input
                  id="signup-password"
                  name="password"
                  type={showPassword ? "text" : "password"}
                  required
                  minLength={MIN_PASSWORD}
                  autoComplete="new-password"
                  aria-describedby="signup-password-hint"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className={field.replace("px-4", "pl-4 pr-14")}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  aria-pressed={showPassword}
                  className="absolute right-1 top-1/2 -translate-y-1/2 w-10 h-10 flex items-center justify-center rounded-lg text-white/50 hover:text-white transition-colors"
                >
                  {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                </button>
              </div>
              <p id="signup-password-hint" className={`${hint} ${password.length >= MIN_PASSWORD ? "text-[var(--accent-green)]" : "text-white/60"}`}>
                {password.length >= MIN_PASSWORD ? "Good length" : `At least ${MIN_PASSWORD} characters`}
              </p>
            </div>

            {/* Everything optional, together and one after the other */}
            <section aria-labelledby="signup-optional" className="rounded-2xl border border-white/10 bg-white/[0.02] px-4 pt-3.5 pb-4">
              <h2 id="signup-optional" className="text-[14px] font-semibold text-white">Optional</h2>
              <p className="text-[12px] text-white/60 mt-0.5">Skip these if you like. You can add them later in your profile.</p>

              <fieldset className="mt-4">
                <legend className={label}>Profile picture</legend>
                {/* Tap to pick, tap again to clear */}
                <div className="grid grid-cols-5 gap-2.5">
                  {AVATARS.map((av) => {
                    const on = selectedAvatarId === av.id;
                    return (
                      <button key={av.id} type="button" onClick={() => setSelectedAvatarId(on ? null : av.id)} aria-pressed={on} aria-label={av.label} title={av.label}
                        className="relative justify-self-center w-full max-w-[60px] aspect-square rounded-full transition-shadow"
                        style={{ boxShadow: on ? "0 0 0 2px var(--bg-page), 0 0 0 4px #ff5100" : "none" }}>
                        <Image src={av.src} alt="" fill sizes="60px" className="object-cover rounded-full" />
                        {on && <span className="absolute -right-0.5 -bottom-0.5 w-5 h-5 rounded-full bg-[#ff5100] flex items-center justify-center"><Check className="w-3 h-3 text-[#1c1814]" strokeWidth={3.5} /></span>}
                      </button>
                    );
                  })}
                </div>
                {selectedAvatarId !== null && <input type="hidden" name="avatar_id" value={selectedAvatarId} />}
              </fieldset>

              <div className="mt-4 pt-4 border-t border-white/10">
                <label htmlFor="signup-phone" className={label}>Phone</label>
                <div className="flex gap-2">
                  <div className="relative shrink-0">
                    <select name="country_code" aria-label="Country code" autoComplete="tel-country-code" defaultValue="+91"
                      className={`${field.replace("w-full", "w-[112px]").replace("px-4", "pl-3.5 pr-8")} appearance-none cursor-pointer`}>
                      {COUNTRIES.map((c) => (
                        <option key={`${c.code}-${c.dial_code}`} value={c.dial_code} className="bg-[var(--bg-surface)] text-[var(--text-primary)]">
                          {c.flag} {c.dial_code}
                        </option>
                      ))}
                    </select>
                    <ChevronDown aria-hidden className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 pointer-events-none text-white/50" />
                  </div>
                  <input id="signup-phone" name="phone" type="tel" autoComplete="tel-national" placeholder="9876543210" aria-describedby="signup-phone-hint" className={field} />
                </div>
                <p id="signup-phone-hint" className={`${hint} text-white/60`}>Only if you&apos;d like an operator to call you about a trip you ask about. Never shown on your profile.</p>
              </div>
            </section>

            <div className="flex items-start gap-3">
              <input
                id="terms"
                name="terms"
                type="checkbox"
                required
                checked={termsAccepted}
                onChange={() => {
                  if (!termsAccepted) setShowTermsModal(true);
                  else setTermsAccepted(false);
                }}
                className="w-5 h-5 shrink-0 cursor-pointer accent-[#ff5100]"
              />
              <label htmlFor="terms" className="text-[13px] text-white/70 leading-5">
                I agree to the{" "}
                {["Terms", "Privacy Policy"].map((t, i) => (
                  <span key={t}>
                    {i > 0 && " and "}
                    <button type="button" onClick={() => setShowTermsModal(true)} className="text-[#ff5100] underline underline-offset-2">{t}</button>
                  </span>
                ))}
              </label>
            </div>
            <label className="flex items-start gap-3 cursor-pointer">
              <input type="checkbox" name="private_profile" className="w-5 h-5 shrink-0 accent-[#ff5100]" />
              <span className="text-[13px] text-white/70 leading-5">Keep my profile private. Otherwise logged-in members can open it: passport, badges, capability scores and what you post. Under 18? Please tick this. You can change it any time in Settings.</span>
            </label>

            <div>
              <button
                type="submit"
                disabled={loading || blocker !== null}
                aria-describedby={blocker ? "signup-blocker" : undefined}
                className="w-full h-12 bg-[#ff5100] hover:bg-[#ff7d47] disabled:opacity-50 disabled:cursor-not-allowed text-[#1c1814] font-bold rounded-xl transition-colors text-[15px]"
              >
                {loading ? "Creating your account…" : "Create free account"}
              </button>
              {/* A disabled button says why, instead of leaving people guessing */}
              {blocker && !loading && <p id="signup-blocker" className={`${hint} text-center text-white/60`}>{blocker}</p>}
            </div>
          </form>

          <p className="mt-5 text-center text-white/60 text-[14px]">
            Already have an account?{" "}
            <Link href={next ? `/auth/login?next=${encodeURIComponent(next)}` : "/auth/login"} className="text-[#ff5100] hover:text-[#ff7d47] font-bold transition-colors">
              Log in
            </Link>
          </p>
          </div>

          <div className="mt-4 pt-4 border-t border-white/10">
            <p className="text-center text-white/60 text-[13px]">
              Adventure operator?{" "}
              <Link href="/auth/operator-signup" className="text-white/80 hover:text-[#ff7d47] transition-colors font-semibold">
                Create your operator account →
              </Link>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
