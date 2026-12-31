"use client";

import { SAY } from "@/lib/messages";
import { useState, useRef, useCallback } from "react";
import Image from "next/image";
import {
  User, Mail, Phone, Save, Loader2, CheckCircle2, AtSign,
  Eye, EyeOff, Lock, XCircle,
} from "lucide-react";
import { updateProfile, changePassword } from "./actions";
import { MIN_PASSWORD } from "@/lib/password";
import { AVATARS } from "@/lib/avatars";
import { AvatarPickerModal, useAvatarState, AceBadge } from "./AvatarPicker";
import { USERNAME_RE, USERNAME_RULE_TEXT, checkUsernameAvailability } from "@/lib/username";
import { tm } from "@/lib/tm";

type Profile = {
  id: string;
  full_name: string | null;
  email: string | null;
  phone: string | null;
  username: string | null;
  role: string;
  created_at: string;
};


export function Section({ title, subtitle, children }: { title: string; subtitle?: string; children: React.ReactNode }) {
  return (
    <div className="rounded-2xl p-6" style={{ background: "var(--bg-card)", border: "1px solid var(--border-subtle)" }}>
      <div className="mb-5">
        <h2 className="text-base font-bold" style={{ color: "var(--text-primary)" }}>{title}</h2>
        {subtitle && <p className="text-xs mt-0.5" style={{ color: "var(--text-tertiary)" }}>{tm(subtitle)}</p>}
      </div>
      {children}
    </div>
  );
}

function AccountDetails({ profile }: { profile: Profile }) {
  const [editing, setEditing] = useState(false);
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [fullName, setFullName] = useState(profile.full_name || "");
  const [username, setUsername] = useState(profile.username || "");
  const [email, setEmail] = useState(profile.email || "");
  const [phone, setPhone] = useState(profile.phone || "");

  const [usernameState, setUsernameState] = useState<"idle" | "checking" | "available" | "taken" | "invalid" | "error" | "unchanged">("unchanged");
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  // Bumped on every keystroke so a slow answer for an earlier name can't overwrite the current one
  const checkSeq = useRef(0);

  const isDirty =
    fullName !== (profile.full_name || "") ||
    username !== (profile.username || "") ||
    email !== (profile.email || "") ||
    phone !== (profile.phone || "");

  const checkUsername = useCallback((val: string) => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    const seq = ++checkSeq.current;
    if (!val || val === profile.username) { setUsernameState("unchanged"); return; }
    if (!USERNAME_RE.test(val)) { setUsernameState("invalid"); return; }
    setUsernameState("checking");
    debounceRef.current = setTimeout(async () => {
      const result = await checkUsernameAvailability(val);
      if (seq === checkSeq.current) setUsernameState(result);
    }, 500);
  }, [profile.username]);

  function handleCancel() {
    setFullName(profile.full_name || "");
    setUsername(profile.username || "");
    setEmail(profile.email || "");
    setPhone(profile.phone || "");
    setUsernameState("unchanged");
    setError(null);
    setEditing(false);
  }

  async function handleSubmit(formData: FormData) {
    setLoading(true); setSuccess(false); setError(null); setNotice(null);
    try {
      const res = await updateProfile(formData);
      if (res.error) { setError(res.error); return; }
      // The new address isn't theirs until they confirm it: show the one still in use
      if (res.notice) { setNotice(res.notice); setEmail(profile.email || ""); }
      setSuccess(true);
      setUsernameState("unchanged");
      setEditing(false);
      setTimeout(() => setSuccess(false), 3000);
    } catch (e) {
      console.error(e);
      setError(SAY.offline);
    } finally { setLoading(false); }
  }

  const canSave = isDirty && usernameState !== "taken" && usernameState !== "checking" && usernameState !== "invalid";

  const fieldClass = (editable: boolean) =>
    `w-full bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-2xl pl-11 pr-4 py-3 text-sm transition-all ${
      editable
        ? "text-[var(--text-primary)] placeholder-[var(--text-tertiary)] focus:outline-none focus:border-[#ff5100]/50 cursor-text"
        : "text-[var(--text-tertiary)] cursor-default select-none pointer-events-none"
    }`;

  return (
    <Section title="Account Details" subtitle="Your personal information.">
      <form action={handleSubmit} className="space-y-4">
        <div className="space-y-1.5">
          <label htmlFor="set-fullName" className="text-[10px] font-bold uppercase tracking-widest pl-1" style={{ color: "var(--text-tertiary)" }}>Full Name</label>
          <div className="relative group">
            <User className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 transition-colors" style={{ color: "var(--text-muted)" }} />
            <input id="set-fullName" name="fullName" type="text" value={fullName} onChange={e => editing && setFullName(e.target.value)}
              readOnly={!editing} placeholder="Your full name" required className={fieldClass(editing)} />
          </div>
        </div>

        <div className="space-y-1.5">
          <label htmlFor="set-username" className="text-[10px] font-bold uppercase tracking-widest pl-1" style={{ color: "var(--text-tertiary)" }}>Username</label>
          <div className="relative group">
            <AtSign className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 transition-colors" style={{ color: "var(--text-muted)" }} />
            <input id="set-username" name="username" type="text" value={username} readOnly={!editing}
              onChange={(e) => { if (!editing) return; const v = e.target.value.toLowerCase(); setUsername(v); checkUsername(v); }}
              placeholder="your_username"
              className={`w-full bg-[var(--bg-surface)] border rounded-2xl pl-11 pr-10 py-3 text-sm transition-all text-[var(--text-primary)] ${
                !editing ? "cursor-default select-none pointer-events-none border-[var(--border-default)] text-[var(--text-tertiary)]" :
                usernameState === "available" ? "border-emerald-500/50 focus:outline-none" :
                usernameState === "taken" || usernameState === "invalid" ? "border-red-500/40 focus:outline-none" :
                "border-[var(--border-default)] focus:outline-none focus:border-[#ff5100]/50"
              }`} />
            {editing && (
              <div className="absolute right-4 top-1/2 -translate-y-1/2">
                {usernameState === "checking"  && <Loader2      className="w-4 h-4 animate-spin" style={{ color: "var(--text-tertiary)" }} />}
                {usernameState === "available" && <CheckCircle2 className="w-4 h-4 text-emerald-500" />}
                {(usernameState === "taken" || usernameState === "invalid") && <XCircle className="w-4 h-4 text-red-400" />}
              </div>
            )}
          </div>
          {editing && usernameState !== "idle" && usernameState !== "unchanged" && (
            <p className={`text-[10px] ml-1 ${
              usernameState === "available" ? "text-emerald-500" :
              usernameState === "taken" ? "text-red-400" :
              usernameState === "checking" ? "text-[var(--text-tertiary)]" : "text-amber-400"
            }`}>
              {usernameState === "checking"  && "Asking around…"}
              {usernameState === "available" && SAY.usernameFree(username)}
              {usernameState === "taken"     && SAY.usernameTaken(username)}
              {usernameState === "invalid"   && USERNAME_RULE_TEXT}
              {usernameState === "error"     && SAY.usernameUnchecked}
            </p>
          )}
        </div>

        <div className="space-y-1.5">
          <label htmlFor="set-email" className="text-[10px] font-bold uppercase tracking-widest pl-1" style={{ color: "var(--text-tertiary)" }}>Email Address</label>
          <div className="relative group">
            <Mail className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 transition-colors" style={{ color: "var(--text-muted)" }} />
            <input id="set-email" name="email" type="email" value={email} readOnly={!editing}
              onChange={e => editing && setEmail(e.target.value)} placeholder="your@email.com"
              className={fieldClass(editing)} />
          </div>
        </div>

        <div className="space-y-1.5">
          <label htmlFor="set-phone" className="text-[10px] font-bold uppercase tracking-widest pl-1" style={{ color: "var(--text-tertiary)" }}>Phone Number</label>
          <div className="relative group">
            <Phone className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 transition-colors" style={{ color: "var(--text-muted)" }} />
            <input id="set-phone" name="phone" type="tel" value={phone} readOnly={!editing}
              onChange={e => editing && setPhone(e.target.value)} placeholder="+91 9876543210"
              className={fieldClass(editing)} />
          </div>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between pt-2 gap-3">
          <div className="empty:hidden">
            {error   && <p role="alert" className="text-red-400 text-xs font-medium">{error}</p>}
            {success && <p className="text-emerald-400 text-xs font-medium flex items-center gap-1.5"><CheckCircle2 className="w-3.5 h-3.5" />Saved. Looking good.</p>}
            {notice  && <p role="status" className="text-xs font-medium leading-relaxed" style={{ color: "var(--text-secondary)" }}>{notice}</p>}
          </div>
          <div className="flex items-center gap-2 ml-auto">
            {!editing ? (
              <button type="button" onClick={() => setEditing(true)}
                className="flex items-center gap-2 bg-[#ff5100] hover:bg-[#ff7d47] text-[#1c1814] px-5 py-2.5 rounded-xl text-sm font-bold transition-all active:scale-95">
                Edit details
              </button>
            ) : (
              <>
                <button type="button" onClick={handleCancel} disabled={loading}
                  className="px-4 py-2.5 rounded-xl text-sm font-medium transition-colors"
                  style={{ color: "var(--text-tertiary)" }}>
                  Cancel
                </button>
                {canSave && (
                  <button type="submit" disabled={loading}
                    className="flex items-center gap-2 bg-[#ff5100] hover:bg-[#ff7d47] disabled:opacity-40 text-[#1c1814] px-6 py-2.5 rounded-xl text-sm font-bold transition-all active:scale-95">
                    {loading ? <><Loader2 className="w-4 h-4 animate-spin" />Saving…</> : <><Save className="w-4 h-4" />Save Changes</>}
                  </button>
                )}
              </>
            )}
          </div>
        </div>
      </form>
    </Section>
  );
}

function ChangePasswordSection() {
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);

  // onSubmit, not a form action: an action empties the boxes even when the password was refused
  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    setLoading(true); setSuccess(false); setError(null);
    try {
      const res = await changePassword(formData);
      if (res.error) { setError(res.error); return; }
      setSuccess(true);
      formRef.current?.reset();
      setTimeout(() => setSuccess(false), 3000);
    } catch (e) {
      console.error(e);
      setError(SAY.offline);
    } finally { setLoading(false); }
  }

  return (
    <Section title="Change Password" subtitle="Verify your current password before setting a new one.">
      <form ref={formRef} onSubmit={handleSubmit} className="space-y-4">
        <div className="space-y-1.5">
          <label htmlFor="set-currentPassword" className="text-[10px] font-bold uppercase tracking-widest pl-1" style={{ color: "var(--text-tertiary)" }}>Current Password</label>
          <div className="relative group">
            <Lock className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 transition-colors" style={{ color: "var(--text-muted)" }} />
            <input id="set-currentPassword" name="currentPassword" type={showCurrent ? "text" : "password"} placeholder="Your current password" required
              className="w-full bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-2xl pl-11 pr-11 py-3 text-sm text-[var(--text-primary)] placeholder-[var(--text-tertiary)] focus:outline-none focus:border-[#ff5100]/50 transition-all" />
            <button type="button" onClick={() => setShowCurrent(v => !v)} aria-label={showCurrent ? "Hide password" : "Show password"} className="absolute right-4 top-1/2 -translate-y-1/2 transition-colors" style={{ color: "var(--text-muted)" }}>
              {showCurrent ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          </div>
        </div>

        <div className="space-y-1.5">
          <label htmlFor="set-newPassword" className="text-[10px] font-bold uppercase tracking-widest pl-1" style={{ color: "var(--text-tertiary)" }}>New Password</label>
          <div className="relative group">
            <Lock className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 transition-colors" style={{ color: "var(--text-muted)" }} />
            <input id="set-newPassword" name="newPassword" type={showNew ? "text" : "password"} placeholder={`Min. ${MIN_PASSWORD} characters`} minLength={MIN_PASSWORD} required
              className="w-full bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-2xl pl-11 pr-11 py-3 text-sm text-[var(--text-primary)] placeholder-[var(--text-tertiary)] focus:outline-none focus:border-[#ff5100]/50 transition-all" />
            <button type="button" onClick={() => setShowNew(v => !v)} aria-label={showNew ? "Hide password" : "Show password"} className="absolute right-4 top-1/2 -translate-y-1/2 transition-colors" style={{ color: "var(--text-muted)" }}>
              {showNew ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          </div>
        </div>

        <div className="space-y-1.5">
          <label htmlFor="set-confirmPassword" className="text-[10px] font-bold uppercase tracking-widest pl-1" style={{ color: "var(--text-tertiary)" }}>Confirm New Password</label>
          <div className="relative group">
            <Lock className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 transition-colors" style={{ color: "var(--text-muted)" }} />
            <input id="set-confirmPassword" name="confirmPassword" type={showConfirm ? "text" : "password"} placeholder="Repeat new password" required
              className="w-full bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-2xl pl-11 pr-11 py-3 text-sm text-[var(--text-primary)] placeholder-[var(--text-tertiary)] focus:outline-none focus:border-[#ff5100]/50 transition-all" />
            <button type="button" onClick={() => setShowConfirm(v => !v)} aria-label={showConfirm ? "Hide password" : "Show password"} className="absolute right-4 top-1/2 -translate-y-1/2 transition-colors" style={{ color: "var(--text-muted)" }}>
              {showConfirm ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between pt-2 gap-3">
          <div className="empty:hidden">
            {error   && <p role="alert" className="text-red-400 text-xs font-medium">{error}</p>}
            {success && <p className="text-emerald-400 text-xs font-medium flex items-center gap-1.5"><CheckCircle2 className="w-3.5 h-3.5" />New password saved</p>}
          </div>
          <button type="submit" disabled={loading}
            className="self-end sm:self-auto shrink-0 flex items-center gap-2 bg-[#ff5100] hover:bg-[#ff7d47] disabled:opacity-40 text-[#1c1814] px-6 py-2.5 rounded-xl text-sm font-bold transition-all active:scale-95">
            {loading ? <><Loader2 className="w-4 h-4 animate-spin" />Updating…</> : <><Lock className="w-4 h-4" />Update Password</>}
          </button>
        </div>
      </form>
    </Section>
  );
}

function AvatarSection() {
  // Shared with the profile-hero avatar (AvatarPicker.tsx) — one source of
  // truth for avatar state so the two can never drift out of sync.
  const { selectedId, avatarUrl, rankName, rankColor, saveSelection, uploadPhoto, removePhoto, uploading, uploadError } = useAvatarState();
  const [open, setOpen] = useState(false);

  const selected = selectedId !== null ? AVATARS.find(a => a.id === selectedId) ?? null : null;

  return (
    <Section title="Profile Picture" subtitle="Upload your own photo, choose a character, or display your ACE™ rank.">
      <div className="flex items-center gap-5">
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label="Change your profile picture"
          className="group w-[72px] h-[72px] rounded-2xl relative overflow-hidden shrink-0 focus:outline-none"
          style={{
            border: `1.5px solid ${selected || avatarUrl ? "var(--border-subtle)" : rankColor + "30"}`,
            background: selected || avatarUrl ? "transparent" : `linear-gradient(145deg,${rankColor}1a,${rankColor}08)`,
          }}
        >
          {avatarUrl
            // eslint-disable-next-line @next/next/no-img-element
            ? <img src={avatarUrl} alt="Your photo" className="w-full h-full object-cover" />
            : selected
            ? <Image src={selected.src} alt={selected.label} fill sizes="72px" className="object-cover" />
            : <AceBadge rankName={rankName} rankColor={rankColor} size={72} />
          }
          <span className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity rounded-2xl" style={{ background: "var(--bg-card)" }}>
            <svg className="w-4 h-4" style={{ color: "var(--text-secondary)" }} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/>
              <circle cx="12" cy="13" r="4"/>
            </svg>
          </span>
        </button>

        <div className="flex-1">
          <p className="text-sm font-semibold" style={{ color: "var(--text-secondary)" }}>
            {avatarUrl ? "Your photo" : selected ? selected.label : tm(`${rankName} — ACE™ Rank`)}
          </p>
          {!selected && !avatarUrl && (
            <p className="text-xs mt-0.5 mb-3" style={{ color: "var(--text-tertiary)" }}>
              Tier badge displayed by default
            </p>
          )}
          <button
            type="button"
            onClick={() => setOpen(true)}
            className="text-xs font-bold px-4 py-2 rounded-xl transition-all hover:brightness-110 active:scale-95"
            style={{ background: "rgba(255,81,0,0.1)", color: "var(--accent-ink-soft)", border: "1px solid rgba(255,81,0,0.18)" }}
          >
            Change picture
          </button>
        </div>
      </div>

      {open && (
        <AvatarPickerModal
          selectedId={selectedId}
          avatarUrl={avatarUrl}
          rankName={rankName}
          rankColor={rankColor}
          onSelect={saveSelection}
          onUpload={uploadPhoto}
          onRemovePhoto={removePhoto}
          uploading={uploading}
          uploadError={uploadError}
          onClose={() => setOpen(false)}
        />
      )}
    </Section>
  );
}

export default function ProfileForm({ profile }: { profile: Profile }) {
  return (
    <div className="space-y-6">
      <AvatarSection />
      <AccountDetails profile={profile} />
      <ChangePasswordSection />
    </div>
  );
}