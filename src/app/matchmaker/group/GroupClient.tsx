"use client";

import { SAY } from "@/lib/messages";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Users, Link2, Check, X, ArrowRight, UserPlus, Share2, RefreshCw, LogOut, Lock, Crown, ChevronRight, Save, Map as MapIcon, ThumbsUp, ThumbsDown, Plus, Heart, Search } from "lucide-react";
import Image from "next/image";
import { MatchmakerMark } from "@/components/ui/custom/BrandMarks";
import { adventures } from "@/lib/data";
import { useFitnessProfile } from "@/lib/useFitnessProfile";
import { getACE, READY_MIN, STRETCH_MIN, type ACE } from "@/lib/ace";
import { matchesSearch } from "@/lib/exploreHelpers";
import {
  AXES, AXIS_LABEL, MAX_GROUP, PENDING_GROUP_KEY, bucketFor, gapsFor, groupFloor, groupMatches, matchScore, memberTag, weeksToReady,
  type GroupMember, type GroupRow,
} from "@/lib/fitness";
import { TIER_LIST } from "@/lib/tiers";
import ACERadar from "@/components/ui/custom/ACERadar";
import { aceToLevels, type GroupPick, type GroupPreview, type GroupSummary, type StoredGroup } from "@/lib/matchGroups";
import AdventureCard from "@/components/ui/custom/AdventureCard";
import InviteMates from "@/components/mates/InviteMates";
import GroupChat from "./GroupChat";
import { DatePoll, Packing, TripBanner } from "./TripPlan";
import { usePlan } from "./usePlan";
import { GROUPS, type Invitee } from "@/lib/mates";
import SectionTexture from "@/components/ui/custom/SectionTexture";
import { tm } from "@/lib/tm";

const NAME_KEY = "ttt_group_name";
// Names from an old link that was saved as a stored group, shown once so the owner can re-invite them
const REINVITE_KEY = (code: string) => `ttt_group_reinvite_${code}`;
const SEEN_KEY = (id: string) => `ttt_group_seen_${id}`;
// One colour per seat, so a person keeps their colour across chips and results
const SEAT_COLORS = ["#5fe0d4", "#ff7d47", "#60a5fa", "#c4b5fd", "#ffc46b", "#f472b6", "#4ade80", "#f87171"];

type View =
  /** /matchmaker/group — your groups, start one; `legacy` holds an old ?m= link's members */
  | { kind: "home"; groups: GroupSummary[]; legacy: GroupMember[] }
  /** /matchmaker/group/<code> as a member */
  | { kind: "stored"; group: StoredGroup; mates: Invitee[] }
  /** /matchmaker/group/<code> before joining — name and head count only; null when the link is dead */
  | { kind: "invite"; code: string; preview: GroupPreview | null };

async function api(url: string, method: string, body?: unknown) {
  const res = await fetch(url, {
    method,
    headers: body ? { "Content-Type": "application/json" } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(json.error || SAY.oops);
  return json;
}

const sameLevels = (a: ACE, b: ACE) => aceToLevels(a).every((v, i) => v === aceToLevels(b)[i]);

/**
 * Group match. Groups are stored server-side (match_groups): the invite link only carries a
 * code, members are real accounts, and only members can see anyone's levels. Only the eight
 * capability levels are shared — never health answers. Old link-only groups (?m=...) still
 * open, read-only, with an offer to save them as a private group.
 */
export default function GroupClient({ viewer, view }: { viewer: { id: string; name: string }; view: View }) {
  const router = useRouter();
  const { ace, ready } = useFitnessProfile();
  const [name, setName] = useState(viewer.name);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // A name typed for an earlier group beats the account name (people often use a nickname)
  useEffect(() => { try { const n = localStorage.getItem(NAME_KEY); if (n) setName(n); } catch {} }, []);

  const displayName = () => {
    const n = name.trim() || viewer.name || "Me";
    try { localStorage.setItem(NAME_KEY, n); localStorage.removeItem(PENDING_GROUP_KEY); } catch {}
    return n;
  };

  async function run(fn: () => Promise<void>) {
    setBusy(true);
    setError(null);
    try { await fn(); } catch (e) { setError(e instanceof TypeError ? SAY.offline : e instanceof Error ? e.message : SAY.oops); } finally { setBusy(false); }
  }

  function quizThenReturn() {
    // Results show a "Your group is waiting" card; from an invite it comes back with ?join=1,
    // which joins straight away so a friend never has to find the button again
    const back = window.location.pathname.startsWith("/matchmaker/group/") ? `${window.location.pathname}?join=1` : window.location.pathname + window.location.search;
    try { localStorage.setItem(PENDING_GROUP_KEY, back); } catch {}
    router.push("/matchmaker?mode=quick");
  }

  const ctx: Ctx = { viewer, ace, ready, name, setName, busy, error, run, displayName, quizThenReturn, router };

  if (view.kind === "stored") return <StoredView ctx={ctx} group={view.group} mates={view.mates} />;
  if (view.kind === "invite") return <InviteView ctx={ctx} code={view.code} preview={view.preview} />;
  if (view.legacy.length > 0) return <LegacyView ctx={ctx} members={view.legacy} />;
  return <HomeView ctx={ctx} groups={view.groups} />;
}

interface Ctx {
  viewer: { id: string; name: string };
  ace: ACE | null;
  ready: boolean;
  name: string;
  setName: (n: string) => void;
  busy: boolean;
  error: string | null;
  run: (fn: () => Promise<void>) => Promise<void>;
  displayName: () => string;
  quizThenReturn: () => void;
  router: ReturnType<typeof useRouter>;
}

// ─── Views ───────────────────────────────────────────────────────────────────

function HomeView({ ctx, groups }: { ctx: Ctx; groups: GroupSummary[] }) {
  const [groupName, setGroupName] = useState("");

  function create() {
    if (!ctx.ace) return;
    const ace = ctx.ace;
    return ctx.run(async () => {
      const { code } = await api("/api/match-groups", "POST", { name: groupName.trim() || undefined, displayName: ctx.displayName(), ace });
      ctx.router.push(`/matchmaker/group/${code}`);
    });
  }

  return (
    <Shell step={1} subtitle="Start a private group, invite friends with a link, and see which adventures you're all ready for. Only members can see anyone's levels.">
      <div className="grid lg:grid-cols-[minmax(0,1fr)_360px] gap-5 mt-5">
        <div className="flex flex-col gap-5 min-w-0">
          <Panel>
            <h2 className="t-text text-lg font-bold flex items-center gap-2"><UserPlus className="w-4 h-4 text-[#ff7d47]" /> Start a group</h2>
            <p className="text-sm mt-1 mb-4" style={{ color: "var(--text-secondary)" }}>You&apos;re its first member. Invite friends with a link next, and remove people any time.</p>
            <ProfileGate ctx={ctx}>
              {/* Labelled, stacked fields: easier to read than three boxes in a row */}
              <div className="grid sm:grid-cols-2 gap-3">
                <Field label="Group name" hint="Optional, e.g. Kedarkantha crew">
                  <TextInput value={groupName} onChange={setGroupName} placeholder="Weekend trekkers" label="Group name" max={40} full />
                </Field>
                <Field label="Your name in the group" hint="What your friends will see">
                  <TextInput value={ctx.name} onChange={ctx.setName} placeholder="Your first name" label="Your name in this group" max={24} full />
                </Field>
              </div>
              <div className="mt-4">
                <PrimaryButton onClick={create} disabled={ctx.busy} full><UserPlus className="w-4 h-4" /> Start group and get the invite link</PrimaryButton>
              </div>
            </ProfileGate>
            <ErrorLine error={ctx.error} />
          </Panel>

          {/* What a group gets: a sample result, so the payoff is clear before starting */}
          <Panel>
            <h2 className="t-text text-lg font-bold">What you&apos;ll see</h2>
            <p className="text-sm mt-1" style={{ color: "var(--text-secondary)" }}>Every adventure is rated for each person, and the group goes with its least-ready member.</p>
            <div className="mt-4 grid sm:grid-cols-3 gap-2.5">
              {[
                { trek: "Dayara Bugyal Trek", people: ["Ready", "Ready", "Ready"], verdict: "Everyone's ready", tone: "#10b981" },
                { trek: "Kedarkantha Summit Trek", people: ["Ready", "Ready", "Stretch"], verdict: "A stretch for Meera", tone: "#f59e0b" },
                { trek: "Rupin Pass Trek", people: ["Stretch", "Not yet", "Not yet"], verdict: "Not yet for 2", tone: "#f43f5e" },
              ].map((r) => (
                <div key={r.trek} className="rounded-2xl p-3" style={{ background: "var(--bg-card)", border: `1px solid ${r.tone}35` }}>
                  <p className="text-[13px] font-semibold t-text leading-snug">{r.trek}</p>
                  <ul className="mt-2 space-y-1">
                    {["You", "Aarav", "Meera"].map((n, i) => {
                      const s = r.people[i];
                      return (
                        <li key={n} className="flex items-center justify-between text-[12px]">
                          <span style={{ color: "var(--text-tertiary)" }}>{n}</span>
                          <span className="font-semibold" style={{ color: s === "Ready" ? "#10b981" : s === "Stretch" ? "#f59e0b" : "#f43f5e" }}>{s}</span>
                        </li>
                      );
                    })}
                  </ul>
                  <p className="text-[12px] font-bold mt-2 pt-2" style={{ color: r.tone, borderTop: "1px dashed var(--border-default)" }}>{r.verdict}</p>
                </div>
              ))}
            </div>
            <p className="text-[12px] mt-3 flex items-center gap-1.5" style={{ color: "var(--text-tertiary)" }}>
              <Lock className="w-3.5 h-3.5" /> Members see each other&apos;s eight capability levels only, never health answers.
            </p>
          </Panel>
        </div>

        <Panel>
          <h2 className="t-text text-lg font-bold">Your groups</h2>
          {groups.length === 0 ? (
            <div className="mt-3 rounded-2xl px-4 py-6 text-center" style={{ background: "var(--bg-card)", border: "1px dashed var(--border-default)" }}>
              <Users className="w-6 h-6 mx-auto text-[#ff7d47]" />
              <p className="text-sm font-semibold t-text mt-2">No groups yet</p>
              <p className="text-[12.5px] mt-1" style={{ color: "var(--text-tertiary)" }}>Groups you start, or join from a friend&apos;s link, show up here.</p>
            </div>
          ) : (
            <ul className="mt-3 flex flex-col gap-2">
              {groups.map((g) => (
                <li key={g.code}>
                  <Link href={`/matchmaker/group/${g.code}`} className="flex items-center gap-3 rounded-2xl px-3 py-2.5 transition-colors hover:bg-[var(--bg-card-hover)]" style={{ background: "var(--bg-card)", border: "1px solid var(--border-subtle)" }}>
                    <Users className="w-4 h-4 shrink-0 text-[#ff7d47]" />
                    <span className="flex-1 min-w-0">
                      <span className="flex items-center gap-1.5 text-sm font-semibold t-text truncate">
                        {g.name}{g.isOwner && <Crown className="w-3 h-3 text-amber-400" aria-label="You own this group" />}
                      </span>
                      <span className="block text-[11px] tabular-nums" style={{ color: "var(--text-tertiary)" }}>{g.memberCount} / {MAX_GROUP} people</span>
                    </span>
                    <ChevronRight className="w-4 h-4" style={{ color: "var(--text-tertiary)" }} />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>
    </Shell>
  );
}

/** An old link-only group (?m=): read-only, with an offer to save it as a private stored group. */
function LegacyView({ ctx, members }: { ctx: Ctx; members: GroupMember[] }) {
  const myTag = useMemo(() => memberTag(ctx.viewer.id), [ctx.viewer.id]);
  const mine = members.find((m) => m.id === myTag);
  // Save with your seat from the link, or your current profile if you weren't in it yet
  const saveAce = ctx.ace ?? mine?.ace ?? null;

  function save() {
    if (!saveAce) return;
    const ace = saveAce;
    return ctx.run(async () => {
      const { code } = await api("/api/match-groups", "POST", { displayName: ctx.displayName(), ace });
      const others = members.filter((m) => m !== mine).map((m) => m.name);
      try { if (others.length) sessionStorage.setItem(REINVITE_KEY(code), JSON.stringify(others)); } catch {}
      ctx.router.push(`/matchmaker/group/${code}`);
    });
  }

  return (
    <Shell step={members.length < 2 ? 2 : 3} subtitle="This is an old-style group link: the link itself holds everyone's levels, so anyone who has it can see them.">
      <div className="grid lg:grid-cols-[1fr_340px] gap-5 mt-5">
        <Panel>
          <MembersHeader count={members.length} />
          <ul className="grid sm:grid-cols-2 gap-2">
            {members.map((m, i) => (
              <MemberChip key={`${m.name}-${i}`} name={m.name} ace={m.ace} color={SEAT_COLORS[i % SEAT_COLORS.length]} isMe={m.id === myTag} />
            ))}
          </ul>
        </Panel>

        <Panel>
          <h2 className="t-text text-lg font-bold flex items-center gap-2"><Lock className="w-4 h-4 text-[#ff7d47]" /> Make it private</h2>
          <p className="text-sm mt-1" style={{ color: "var(--text-secondary)" }}>
            Save this as a stored group. You become its owner, only members can see levels, and you get a new invite link to send everyone else.
          </p>
          <div className="mt-4">
            {!ctx.ready ? <Skeleton /> : saveAce ? (
              <PrimaryButton onClick={save} disabled={ctx.busy} full><Save className="w-4 h-4" /> Save this group</PrimaryButton>
            ) : (
              <ProfileGate ctx={ctx}>{null}</ProfileGate>
            )}
          </div>
          <ErrorLine error={ctx.error} />
        </Panel>
      </div>
      <GroupResults members={members} />
    </Shell>
  );
}

function InviteView({ ctx, code, preview }: { ctx: Ctx; code: string; preview: GroupPreview | null }) {
  const joining = useRef(false);
  function join() {
    if (!ctx.ace || joining.current) return;
    joining.current = true;
    const ace = ctx.ace;
    return ctx.run(async () => {
      try {
        await api(`/api/match-groups/${code}/join`, "POST", { displayName: ctx.displayName(), ace });
        ctx.router.replace(`/matchmaker/group/${code}`);
        ctx.router.refresh();
      } finally { joining.current = false; }
    });
  }

  // Back from the assessment (?join=1) with a profile: join without another click
  const full = !!preview && preview.memberCount >= MAX_GROUP;
  const autoJoin = useRef(false);
  useEffect(() => {
    if (autoJoin.current || !ctx.ready || !ctx.ace || !preview || full) return;
    if (new URLSearchParams(window.location.search).get("join") !== "1") return;
    autoJoin.current = true;
    join();
  });

  if (!preview) {
    return (
      <Shell step={1} subtitle="Invite friends with a link and see which adventures suit all of you.">
        <Panel className="mt-5">
          <h2 className="t-text text-lg font-bold">This invite link doesn&apos;t work any more</h2>
          <p className="text-sm mt-1" style={{ color: "var(--text-secondary)" }}>
            The group may have been deleted, or its owner reset the link. Ask them for a new one — or start your own group.
          </p>
          <Link href="/matchmaker/group" className="mt-4 inline-flex items-center gap-2 text-sm font-semibold text-[#ff7d47] hover:underline">Go to Group Match <ArrowRight className="w-4 h-4" /></Link>
        </Panel>
      </Shell>
    );
  }

  const steps = [
    { label: `Logged in as ${ctx.viewer.name || "you"}`, done: true },
    { label: ctx.ace ? "Your ACE™ profile is ready" : "Take the 2-minute Adventure Matchmaker", done: !!ctx.ace },
    { label: "Join and see what you can all do", done: false },
  ];
  return (
    <Shell step={1} subtitle="You've been invited to a private group. Join to see everyone's match. Members only see the eight capability levels, never health answers.">
      <Panel className="mt-5">
        <p className="text-xs font-semibold uppercase tracking-[0.18em]" style={{ color: "var(--text-tertiary)" }}>You&apos;re invited to</p>
        <h2 className="t-text text-2xl font-bold mt-1">{preview.name}</h2>
        <p className="text-sm mt-1 tabular-nums" style={{ color: "var(--text-secondary)" }}>
          {preview.ownerName ? `Started by ${preview.ownerName} · ` : ""}{preview.memberCount} / {MAX_GROUP} people
        </p>
        <ol className="mt-5 grid sm:grid-cols-3 gap-2">
          {steps.map((st, i) => (
            <li key={st.label} className="flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-[13px] font-semibold"
              style={{ background: "var(--bg-card)", border: `1px solid ${st.done ? "rgba(16,185,129,0.35)" : "var(--border-subtle)"}`, color: st.done ? "var(--text-primary)" : "var(--text-secondary)" }}>
              <span className="w-6 h-6 rounded-full grid place-items-center text-[11px] font-bold shrink-0"
                style={{ background: st.done ? "rgba(16,185,129,0.15)" : "rgba(255,81,0,0.12)", color: st.done ? "#10b981" : "var(--accent-ink-soft)" }}>
                {st.done ? <Check className="w-3.5 h-3.5" /> : i + 1}
              </span>
              {tm(st.label)}
            </li>
          ))}
        </ol>
        <div className="mt-5 pt-5" style={{ borderTop: "1px solid var(--border-subtle)" }}>
          {full ? (
            <p className="text-sm" style={{ color: "var(--text-secondary)" }}>This group is full ({MAX_GROUP} people). Ask the owner to make room, or start a new group.</p>
          ) : (
            <ProfileGate ctx={ctx}>
              <div className="flex flex-col sm:flex-row sm:items-center gap-3">
                <TextInput value={ctx.name} onChange={ctx.setName} placeholder="Your first name" label="Your name in this group" max={24} />
                <PrimaryButton onClick={join} disabled={ctx.busy}><UserPlus className="w-4 h-4" /> Join this group</PrimaryButton>
              </div>
            </ProfileGate>
          )}
          <ErrorLine error={ctx.error} />
        </div>
      </Panel>
    </Shell>
  );
}

function StoredView({ ctx, group, mates }: { ctx: Ctx; group: StoredGroup; mates: Invitee[] }) {
  const { viewer, ace, router } = ctx;
  const isOwner = group.ownerId === viewer.id;
  const me = group.members.find((m) => m.userId === viewer.id);
  const outdated = !!me && !!ace && !sameLevels(ace, me.ace);
  const members: GroupMember[] = useMemo(() => group.members.map((m) => ({ name: m.name, ace: m.ace })), [group.members]);
  const [copied, setCopied] = useState<"copied" | "failed" | null>(null);
  const [lastSeen, setLastSeen] = useState<string | null>(null);
  const [reinvite, setReinvite] = useState<string[]>([]);
  const [removedNote, setRemovedNote] = useState<string | null>(null);
  const inviteUrl = typeof window !== "undefined" ? `${window.location.origin}/matchmaker/group/${group.code}` : "";

  // Who joined since you last looked — remembered per browser, so a first visit shows nothing new
  useEffect(() => {
    try {
      setLastSeen(localStorage.getItem(SEEN_KEY(group.id)));
      localStorage.setItem(SEEN_KEY(group.id), new Date().toISOString());
      const r = sessionStorage.getItem(REINVITE_KEY(group.code));
      if (r) setReinvite(JSON.parse(r));
    } catch {}
  }, [group.id, group.code]);

  // Pick up friends joining while the page is open
  useEffect(() => {
    const refresh = () => { if (document.visibilityState === "visible") router.refresh(); };
    const t = setInterval(refresh, 30_000);
    document.addEventListener("visibilitychange", refresh);
    return () => { clearInterval(t); document.removeEventListener("visibilitychange", refresh); };
  }, [router]);

  const picks = useGroupPicks(group.code, viewer.id);
  const state = usePlan(group.code), trip = state.plan?.trip ?? null;
  const seats = useMemo(() => group.members.map((m) => ({ id: m.userId, name: m.name })), [group.members]);
  const ranked = useMemo(() => rankPicks(picks.list ?? [], members, viewer.id).map((r) => r.adventure.slug), [picks.list, members, viewer.id]);
  const planned = group.members.length > 1;
  const planning = { state, me: viewer.id, runs: isOwner, seats, picks: ranked };

  const isNew = (joinedAt: string, userId: string) => !!lastSeen && userId !== viewer.id && joinedAt > lastSeen;
  const newcomers = group.members.filter((m) => isNew(m.joinedAt, m.userId)).map((m) => m.name);

  const updateLevels = () => ace && ctx.run(async () => {
    await api(`/api/match-groups/${group.code}/me`, "PATCH", { displayName: ctx.displayName(), ace });
    router.refresh();
  });

  const leave = () => {
    const heir = group.members.find((m) => m.userId !== viewer.id);
    const msg = !heir ? `Leave ${group.name}? You're its only member, so the group and its wishlist will be deleted.`
      : isOwner ? `Leave ${group.name}? ${heir.name} will become its owner.` : `Leave ${group.name}?`;
    if (!window.confirm(msg)) return;
    return ctx.run(async () => {
      await api(`/api/match-groups/${group.code}/me`, "DELETE");
      router.push("/matchmaker/group");
      router.refresh();
    });
  };

  const remove = (userId: string, who: string) => {
    if (!window.confirm(`Remove ${who} from ${group.name}?`)) return;
    return ctx.run(async () => {
      await api(`/api/match-groups/${group.code}/members/${userId}`, "DELETE");
      setRemovedNote(who);
      router.refresh();
    });
  };

  const resetLink = () => {
    if (!window.confirm("Reset the invite link? The current link stops working; members keep their seats.")) return;
    return ctx.run(async () => {
      const { code } = await api(`/api/match-groups/${group.code}`, "PATCH", { resetInvite: true });
      setRemovedNote(null);
      router.replace(`/matchmaker/group/${code}`);
    });
  };

  async function copy() {
    try { await navigator.clipboard.writeText(inviteUrl); setCopied("copied"); } catch { setCopied("failed"); }
    setTimeout(() => setCopied(null), 2500);
  }
  async function share() {
    const text = `Join "${group.name}" on Trail to Tides: log in, take the 2-minute quick match, and we'll see which adventures we can all do together.`;
    if (navigator.share) {
      try { await navigator.share({ title: "Group Match", text, url: inviteUrl }); return; } catch { /* dismissed — fall through to copy */ }
    }
    copy();
  }

  const [renaming, setRenaming] = useState<string | null>(null);
  const rename = () => {
    const next = renaming?.trim();
    if (!next || next === group.name) { setRenaming(null); return; }
    return ctx.run(async () => {
      await api(`/api/match-groups/${group.code}`, "PATCH", { name: next });
      setRenaming(null);
      router.refresh();
    });
  };

  return (
    <Shell title={group.name} step={trip ? 4 : group.members.length < 2 ? 2 : 3} subtitle="A private group: only its members can see anyone's levels. Only the eight capability levels are shared, never health answers.">
      {newcomers.length > 0 && (
        <Banner tone="good">{listNames(newcomers)} joined since your last visit.</Banner>
      )}
      {reinvite.length > 0 && (
        <Banner onDismiss={() => { setReinvite([]); try { sessionStorage.removeItem(REINVITE_KEY(group.code)); } catch {} }}>
          Saved. Send the new invite link to {listNames(reinvite)}. They need to join again so their own account holds their seat.
        </Banner>
      )}

      {/* What's next always comes first: the trip once it's set, and until then the next thing to decide */}
      {trip ? <TripBanner state={state} runs={isOwner} seats={seats} picks={ranked} /> : <GroupPlan group={group} viewerId={viewer.id} members={members} picks={picks} />}

      <div className="grid lg:grid-cols-[minmax(0,1fr)_360px] gap-5 mt-5 items-start">
        <div className="space-y-5 min-w-0">
        <Panel>
          <MembersHeader count={group.members.length} />
          <ul className="grid sm:grid-cols-2 gap-2">
            {group.members.map((m, i) => {
              const isMe = m.userId === viewer.id;
              return (
                <MemberChip
                  key={m.userId}
                  name={m.name}
                  ace={m.ace}
                  color={SEAT_COLORS[i % SEAT_COLORS.length]}
                  isMe={isMe}
                  isOwner={m.userId === group.ownerId}
                  isNew={isNew(m.joinedAt, m.userId)}
                  action={isMe ? (
                    <IconButton onClick={leave} label="Leave this group" disabled={ctx.busy}><LogOut className="w-3.5 h-3.5" /></IconButton>
                  ) : isOwner ? (
                    <IconButton onClick={() => remove(m.userId, m.name)} label={`Remove ${m.name}`} disabled={ctx.busy}><X className="w-3.5 h-3.5" /></IconButton>
                  ) : null}
                />
              );
            })}
          </ul>

          <div className="mt-5 pt-5" style={{ borderTop: "1px solid var(--border-subtle)" }}>
            {!ctx.ready ? <Skeleton /> : !ace ? (
              <p className="flex items-center gap-2 text-sm" style={{ color: "var(--text-secondary)" }}>
                <Check className="w-4 h-4 text-emerald-400" /> You&apos;re in this group.
                <button type="button" onClick={ctx.quizThenReturn} className="font-semibold text-[#ff7d47] hover:underline">Retake the quick match</button> to update your levels.
              </p>
            ) : outdated ? (
              <div className="flex flex-col sm:flex-row sm:items-center gap-3">
                <TextInput value={ctx.name} onChange={ctx.setName} placeholder="Your first name" label="Your name in this group" max={24} />
                <PrimaryButton onClick={updateLevels} disabled={ctx.busy}><RefreshCw className="w-4 h-4" /> Update my levels</PrimaryButton>
                <span className="text-xs" style={{ color: "var(--text-tertiary)" }}>Your profile changed since you joined.</span>
              </div>
            ) : (
              <p className="flex items-center gap-2 text-sm" style={{ color: "#10b981" }}>
                <Check className="w-4 h-4" /> You&apos;re in this group with your latest profile.
              </p>
            )}
            {removedNote && (
              <p className="text-xs mt-3" style={{ color: "var(--text-tertiary)" }}>
                {removedNote} was removed. Anyone with the invite link can still join, so reset it if you don&apos;t want them back.
              </p>
            )}
            <ErrorLine error={ctx.error} />
          </div>
        </Panel>
        {planned && (state.failed && !state.plan
          ? <Panel><p className="text-sm" style={{ color: "var(--text-secondary)" }}>We couldn&apos;t load the dates and chat. <button type="button" onClick={state.load} className="font-semibold underline underline-offset-2">Try again</button></p></Panel>
          : !state.plan ? <Panel><Skeleton /></Panel> : trip ? <Packing {...planning} /> : <DatePoll {...planning} />)}
        </div>

        <div className="space-y-5 min-w-0">
        <aside id="invite" className="scroll-mt-24 rounded-[24px] border p-5 sm:p-6 h-fit" style={{ background: "var(--bg-surface)", borderColor: "var(--border-subtle)" }}>
          {mates.length > 0 && group.members.length < MAX_GROUP && <InviteMates code={group.code} mates={mates} room={MAX_GROUP - group.members.length} />}
          <h2 className="t-text text-lg font-bold">{mates.length > 0 && group.members.length < MAX_GROUP ? "Or send a link" : "Invite friends"}</h2>
          <p className="text-sm mt-1" style={{ color: "var(--text-secondary)" }}>
            {group.members.length >= MAX_GROUP
              ? `The group is full (${MAX_GROUP} people).`
              : "Send this link. Each friend signs in, takes the 2-minute quick match, and joins. They appear here as soon as they do."}
          </p>
          {group.members.length < MAX_GROUP && (
            <div className="mt-4 flex items-center gap-1.5 rounded-xl pl-3 pr-1 py-1" style={{ background: "var(--bg-card-hover)", border: "1px solid var(--border-default)" }}>
              <input readOnly value={inviteUrl} onFocus={(e) => e.currentTarget.select()} aria-label="Invite link"
                className="flex-1 min-w-0 bg-transparent text-xs outline-none" style={{ color: "var(--text-secondary)" }} />
              <button type="button" onClick={copy} className="shrink-0 inline-flex items-center gap-1 h-8 px-2.5 rounded-lg text-xs font-semibold transition-colors hover:bg-[var(--bg-card)]" style={{ color: "var(--text-primary)" }}>
                {copied === "copied" ? <><Check className="w-3.5 h-3.5 text-emerald-400" /> Copied</> : <><Link2 className="w-3.5 h-3.5" /> Copy</>}
              </button>
            </div>
          )}
          <button
            onClick={share}
            disabled={group.members.length >= MAX_GROUP}
            className="mt-2 w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold transition-colors disabled:opacity-40 disabled:cursor-not-allowed hover:bg-[var(--bg-card-hover)]"
            style={{ border: "1px solid var(--border-default)", color: "var(--text-primary)" }}
          >
            <Share2 className="w-4 h-4" /> Share the invite link
          </button>
          {copied === "failed" && (
            <div className="mt-3">
              <p className="text-xs" style={{ color: "var(--text-tertiary)" }}>Couldn&apos;t copy automatically. Select the link above and copy it.</p>
            </div>
          )}
          <p className="flex items-start gap-2 text-[11px] mt-4" style={{ color: "var(--text-tertiary)" }}>
            <Link2 className="w-3.5 h-3.5 shrink-0 mt-px" />
            The link lets people join; it doesn&apos;t show anyone&apos;s levels until they do.
          </p>
          {isOwner && (
            <div className="mt-4 pt-4" style={{ borderTop: "1px solid var(--border-subtle)" }}>
              {renaming !== null ? (
                <form className="flex items-center gap-2" onSubmit={(e) => { e.preventDefault(); rename(); }}>
                  <TextInput value={renaming} onChange={setRenaming} placeholder="Group name" label="New group name" max={40} full />
                  <button type="submit" disabled={ctx.busy} className="shrink-0 h-10 px-3 rounded-xl text-xs font-semibold text-[#1c1814] bg-[#ff5100] disabled:opacity-50">Save</button>
                  <IconButton onClick={() => setRenaming(null)} label="Cancel renaming"><X className="w-3.5 h-3.5" /></IconButton>
                </form>
              ) : (
                <p className="flex flex-wrap gap-x-4 gap-y-1 text-[11.5px] font-semibold">
                  <button type="button" onClick={() => setRenaming(group.name)} className="text-[#ff7d47] hover:underline">Rename group</button>
                  <button type="button" onClick={resetLink} disabled={ctx.busy} className="text-[#ff7d47] hover:underline disabled:opacity-40">Reset invite link</button>
                </p>
              )}
            </div>
          )}
        </aside>
        {planned && !(state.failed && !state.plan) && <GroupChat state={state} me={viewer.id} seats={seats} colors={SEAT_COLORS} />}
        </div>
      </div>

      {/* Then the shortlist, ideas to add, and the detail */}
      <GroupWishlist group={group} viewerId={viewer.id} members={members} picks={picks} />
      <GroupResults members={members} code={group.code} pick={{ picked: picks.slugs, onPick: picks.add }} />
      <GroupCapability members={members} meIndex={group.members.findIndex((m) => m.userId === viewer.id)} />
    </Shell>
  );
}

// ─── Pieces ──────────────────────────────────────────────────────────────────

function Shell({ title, subtitle, step, children }: { title?: string; subtitle: string; step: number; children: ReactNode }) {
  return (
    <div className="max-w-6xl mx-auto px-5 lg:px-8 pt-24 sm:pt-28 pb-16">
      <div className="relative overflow-hidden rounded-[28px] border p-6 sm:p-8" style={{ background: "linear-gradient(165deg, var(--bg-surface), var(--bg-card))", borderColor: "var(--border-subtle)" }}>
        <SectionTexture kind="trail" color="#ff5100" at="90% 10%" />
        <div className="relative">
          {title && <Link href={GROUPS} className="inline-flex items-center gap-1.5 min-h-9 mb-2 text-[13px] font-semibold hover:text-[#ff5100]" style={{ color: "var(--text-secondary)" }}><ArrowRight className="w-3.5 h-3.5 rotate-180" /> All your groups</Link>}
          <p className="text-[#ff5100] text-xs font-semibold tracking-[0.22em] uppercase mb-2 flex items-center gap-1.5">
            <Users className="w-3.5 h-3.5" /> Group match
          </p>
          <h1 className="t-text text-3xl lg:text-4xl font-bold tracking-tight max-w-2xl">{title ?? "Find adventures your whole group is ready for"}</h1>
          <p className="text-sm sm:text-base mt-2 max-w-2xl" style={{ color: "var(--text-secondary)" }}>{subtitle}</p>

          <ol className="grid grid-cols-3 gap-2 mt-6 max-w-2xl">
            {["Add yourself", "Invite friends", "Pick a trek together"].map((label, i) => {
              const n = i + 1, done = step > n, on = step === n;
              return (
                <li key={label} className="rounded-xl px-3 py-2.5" style={{ background: on ? "rgba(255,81,0,0.1)" : "var(--bg-card)", border: `1px solid ${on ? "rgba(255,81,0,0.4)" : "var(--border-subtle)"}` }}>
                  <span className="flex items-center gap-1.5 text-[11px] font-bold" style={{ color: done ? "#10b981" : on ? "var(--accent-ink-soft)" : "var(--text-tertiary)" }}>
                    {done ? <Check className="w-3.5 h-3.5" /> : <span className="tabular-nums">0{n}</span>}
                  </span>
                  <span className="block text-[12px] font-semibold mt-0.5 leading-tight" style={{ color: on || done ? "var(--text-primary)" : "var(--text-tertiary)" }}>{label}</span>
                </li>
              );
            })}
          </ol>
        </div>
      </div>
      {children}
    </div>
  );
}

function Panel({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <section className={`rounded-[24px] border p-5 sm:p-6 ${className}`} style={{ background: "var(--bg-surface)", borderColor: "var(--border-subtle)" }}>
      {children}
    </section>
  );
}

function MembersHeader({ count }: { count: number }) {
  return (
    <div className="flex items-center justify-between mb-4">
      <h2 className="t-text text-lg font-bold">In this group</h2>
      <span className="text-xs font-semibold tabular-nums" style={{ color: "var(--text-tertiary)" }}>{count} / {MAX_GROUP}</span>
    </div>
  );
}

function MemberChip({ name, ace, color, isMe, isOwner, isNew, action }: {
  name: string; ace: ACE; color: string; isMe: boolean; isOwner?: boolean; isNew?: boolean; action?: ReactNode;
}) {
  const total = Object.values(ace).reduce((a, b) => a + b, 0);
  return (
    <li className="flex items-center gap-3 rounded-2xl px-3 py-2.5" style={{ background: "var(--bg-card)", border: `1px solid ${isMe ? `${color}66` : "var(--border-subtle)"}` }}>
      <span className="w-9 h-9 rounded-full grid place-items-center text-sm font-bold shrink-0" style={{ background: `${color}22`, color }}>
        {name.charAt(0).toUpperCase()}
      </span>
      <span className="flex-1 min-w-0">
        <span className="flex items-center gap-1.5 text-sm font-semibold t-text truncate">
          {name}
          {isOwner && <Crown className="w-3 h-3 shrink-0 text-amber-400" aria-label="Owner" />}
          {isMe && <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full" style={{ background: `${color}22`, color }}>You</span>}
          {isNew && <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full" style={{ background: "rgba(16,185,129,0.15)", color: "#10b981" }}>New</span>}
        </span>
        <span className="block text-[11px] tabular-nums" style={{ color: "var(--text-tertiary)" }}>ACE<sup className="tm">™</sup> score {total}/40</span>
      </span>
      {action}
    </li>
  );
}

/** Children when there's a fitness profile; otherwise the "take the quick match" prompt. */
function ProfileGate({ ctx, children }: { ctx: Ctx; children: ReactNode }) {
  if (!ctx.ready) return <Skeleton />;
  if (ctx.ace) return <>{children}</>;
  return (
    <div className="flex flex-col sm:flex-row sm:items-center gap-3">
      <span className="flex items-start gap-2.5 flex-1 text-sm" style={{ color: "var(--text-secondary)" }}>
        <MatchmakerMark className="w-4 h-4 mt-0.5 shrink-0 text-[#ff5100]" />
        First, the 2-minute quick match, so the group can see what you&apos;re ready for. You&apos;ll come straight back here.
      </span>
      <PrimaryButton onClick={ctx.quizThenReturn}>Take the quick match <ArrowRight className="w-4 h-4" /></PrimaryButton>
    </div>
  );
}

function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <label className="block">
      <span className="block text-[12px] font-semibold mb-1.5" style={{ color: "var(--text-secondary)" }}>{label}</span>
      {children}
      {hint && <span className="block text-[11.5px] mt-1" style={{ color: "var(--text-tertiary)" }}>{hint}</span>}
    </label>
  );
}

function TextInput({ value, onChange, placeholder, label, max, full }: { value: string; onChange: (v: string) => void; placeholder: string; label: string; max: number; full?: boolean }) {
  return (
    <input
      value={value}
      onChange={(e) => onChange(e.target.value)}
      placeholder={placeholder}
      maxLength={max}
      aria-label={label}
      className={`px-3.5 py-2.5 rounded-xl text-sm ${full ? "w-full" : "sm:w-48"}`}
      style={{ background: "var(--bg-card-hover)", border: "1px solid var(--border-default)", color: "var(--text-primary)", outline: "none" }}
    />
  );
}

function PrimaryButton({ onClick, disabled, full, children }: { onClick: () => void; disabled?: boolean; full?: boolean; children: ReactNode }) {
  return (
    <button onClick={onClick} disabled={disabled} className={`inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold text-[#1c1814] bg-[#ff5100] hover:bg-[#ff6a24] transition-colors shrink-0 disabled:opacity-50 ${full ? "w-full" : ""}`}>
      {children}
    </button>
  );
}

function IconButton({ onClick, label, disabled, children }: { onClick: () => void; label: string; disabled?: boolean; children: ReactNode }) {
  return (
    <button onClick={onClick} disabled={disabled} aria-label={label} title={label} className="w-7 h-7 rounded-full grid place-items-center transition-colors hover:bg-[var(--bg-card-hover)] disabled:opacity-40" style={{ color: "var(--text-tertiary)" }}>
      {children}
    </button>
  );
}

function Banner({ children, tone, onDismiss }: { children: ReactNode; tone?: "good"; onDismiss?: () => void }) {
  const color = tone === "good" ? "#10b981" : "#ff7d47";
  return (
    <div className="mt-5 flex items-start gap-3 rounded-2xl px-4 py-3 text-sm" style={{ background: `${color}14`, border: `1px solid ${color}55`, color: "var(--text-primary)" }}>
      <span className="flex-1">{children}</span>
      {onDismiss && <IconButton onClick={onDismiss} label="Dismiss"><X className="w-3.5 h-3.5" /></IconButton>}
    </div>
  );
}

function ErrorLine({ error }: { error: string | null }) {
  return error ? <p role="alert" className="text-xs mt-3 text-rose-400">{error}</p> : null;
}

function Skeleton() {
  return <div className="h-11 rounded-xl animate-pulse" style={{ background: "var(--bg-card)" }} />;
}

function listNames(names: string[]) {
  return names.length <= 1 ? names.join("") : `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;
}

// ─── Group capability ────────────────────────────────────────────────────────

/**
 * The group as one profile: on each capability it can go as far as its least-ready member,
 * so the radar is the group's floor, with your own shape over it. Each row says who sets it.
 */
function GroupCapability({ members, meIndex }: { members: GroupMember[]; meIndex: number }) {
  const { floor, average, setBy } = useMemo(() => groupFloor(members), [members]);
  if (members.length < 2) return null;
  const total = AXES.reduce((n, ax) => n + floor[ax], 0);
  const tier = [...TIER_LIST].reverse().find((t) => total >= t.minScore) ?? TIER_LIST[0];
  const me = meIndex >= 0 ? members[meIndex] : null;
  // The capability holding the group back most: lowest floor, then furthest below the average
  const limiting = [...AXES].sort((a, b) => floor[a] - floor[b] || (floor[a] - average[a]) - (floor[b] - average[b]))[0];
  const names = (idx: number[]) => listNames(idx.map((i) => members[i].name));

  return (
    <section id="capability" className="mt-12 scroll-mt-24">
      <h2 className="t-text text-2xl font-bold tracking-tight">Your group&apos;s ACE<sup className="tm">™</sup></h2>
      <p className="text-sm mt-1 mb-6 max-w-2xl" style={{ color: "var(--text-secondary)" }}>
        A group moves at its least-ready member, so on each capability this is as far as all {members.length} of you can go together.
      </p>
      <div className="grid lg:grid-cols-[300px_1fr] gap-5">
        <Panel className="flex flex-col items-center text-center">
          <ACERadar ace={floor} size={230} showLabels userAce={me?.ace} userColor={SEAT_COLORS[meIndex % SEAT_COLORS.length]} />
          <p className="text-[11px] font-bold uppercase tracking-[0.18em] mt-3" style={{ color: "var(--text-tertiary)" }}>Group ACE<sup className="tm">™</sup> rank</p>
          <p className="text-xl font-bold mt-0.5" style={{ color: tier.color }}>{tier.label}</p>
          <p className="text-xs tabular-nums" style={{ color: "var(--text-tertiary)" }}>{total}/40 together{me ? " · your shape is the outline" : ""}</p>
        </Panel>
        <Panel>
          <p className="text-sm mb-4" style={{ color: "var(--text-secondary)" }}>
            Holding the group back most: <b className="t-text">{AXIS_LABEL[limiting]}</b> ({floor[limiting]}/5, set by {names(setBy[limiting])}).
          </p>
          <ul className="grid sm:grid-cols-2 gap-x-6 gap-y-3">
            {AXES.map((ax) => (
              <li key={ax} className="min-w-0">
                <div className="flex items-baseline justify-between gap-2">
                  <span className="text-[13px] font-semibold t-text">{AXIS_LABEL[ax]}</span>
                  <span className="text-xs tabular-nums" style={{ color: "var(--text-tertiary)" }}>
                    <b className="t-text">{floor[ax]}</b>/5 · avg {average[ax].toFixed(1)}
                  </span>
                </div>
                <div className="flex gap-1 mt-1.5" aria-hidden>
                  {[1, 2, 3, 4, 5].map((lvl) => (
                    <span key={lvl} className="flex-1 h-1.5 rounded-full" style={{ background: lvl <= floor[ax] ? "#ff7d47" : lvl <= Math.round(average[ax]) ? "rgba(255,125,71,0.28)" : "var(--border-subtle)" }} />
                  ))}
                </div>
                <p className="text-[11px] mt-1 truncate" style={{ color: "var(--text-tertiary)" }}>
                  {setBy[ax].length === members.length ? "Everyone level" : <>Set by {setBy[ax].map((i, k) => (
                    <span key={i}>{k > 0 && ", "}<span style={{ color: SEAT_COLORS[i % SEAT_COLORS.length] }}>{members[i].name}</span></span>
                  ))}</>}
                </p>
              </li>
            ))}
          </ul>
        </Panel>
      </div>
    </section>
  );
}

// ─── Group wishlist ──────────────────────────────────────────────────────────

type Picks = ReturnType<typeof useGroupPicks>;

/** The group's shared wishlist: load it, keep it fresh while the page is open, and change it */
function useGroupPicks(code: string, viewerId: string) {
  const [list, setList] = useState<GroupPick[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const url = `/api/match-groups/${code}/picks`;

  useEffect(() => {
    let alive = true;
    const load = () => {
      if (document.visibilityState !== "visible") return;
      fetch(url).then((r) => (r.ok ? r.json() : null)).then((d) => { if (alive && d) setList(d.picks); }).catch(() => {});
    };
    load();
    const t = setInterval(load, 30_000);
    document.addEventListener("visibilitychange", load);
    return () => { alive = false; clearInterval(t); document.removeEventListener("visibilitychange", load); };
  }, [url]);

  const slugs = useMemo(() => new Set((list ?? []).map((p) => p.slug)), [list]);
  // Each change shows straight away, then settles on the server's list; if it fails, the list
  // goes back to how it was and says why
  const change = (method: string, guess: (l: GroupPick[]) => GroupPick[], body?: unknown, query = "") => {
    setError(null);
    const before = list;
    if (before) setList(guess(before));
    return api(url + query, method, body)
      .then((d: { picks: GroupPick[] }) => setList(d.picks))
      .catch((e) => { setList(before); setError(e instanceof TypeError ? SAY.offline : e instanceof Error ? e.message : SAY.oops); });
  };
  const withVote = (p: GroupPick, vote: 1 | -1 | 0): GroupPick => {
    const votes = { ...p.votes };
    if (vote === 0) delete votes[viewerId]; else votes[viewerId] = vote;
    return { ...p, votes };
  };
  return {
    list,
    error,
    slugs,
    add: (slug: string) => { change("POST", (l) => l.some((p) => p.slug === slug) ? l
      : [...l, { slug, addedBy: viewerId, createdAt: new Date().toISOString(), votes: { [viewerId]: 1 } }], { slug }); },
    vote: (slug: string, vote: 1 | -1 | 0) => { change("PATCH", (l) => l.map((p) => (p.slug === slug ? withVote(p, vote) : p)), { slug, vote }); },
    remove: (slug: string) => { change("DELETE", (l) => l.filter((p) => p.slug !== slug), undefined, `?slug=${encodeURIComponent(slug)}`); },
  };
}

/**
 * Adventures the group is considering, each with everyone's vote. Sorted by how many are in,
 * then by fewest "not for me", then by how ready the whole group is for it.
 */
/**
 * The wishlist in the group's order of preference: most people in, then fewest "not for me",
 * then how ready the whole group is (its least-ready member's match).
 */
function rankPicks(list: GroupPick[], members: GroupMember[], viewerId: string) {
  return list.flatMap((p) => {
    const adventure = adventures.find((a) => a.slug === p.slug);
    if (!adventure) return [];
    const votes = Object.entries(p.votes);
    return [{
      p,
      adventure,
      yes: votes.filter(([, v]) => v === 1).map(([u]) => u),
      no: votes.filter(([, v]) => v === -1).map(([u]) => u),
      mine: (p.votes[viewerId] ?? 0) as 1 | -1 | 0,
      fit: members.length ? Math.min(...members.map((m) => matchScore(m.ace, adventure))) : 0,
    }];
  }).sort((a, b) => b.yes.length - a.yes.length || a.no.length - b.no.length || b.fit - a.fit);
}

/**
 * Where the group is in deciding, and the one thing to do next: invite people, start a shortlist,
 * get the last votes in, or go and book the trek everyone is in for.
 */
function GroupPlan({ group, viewerId, members, picks }: { group: StoredGroup; viewerId: string; members: GroupMember[]; picks: Picks }) {
  const count = group.members.length;
  const rows = rankPicks(picks.list ?? [], members, viewerId);
  const top = rows[0];
  const myPending = rows.filter((r) => r.mine === 0).length;
  const go = (id: string) => document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });

  let tone = "#ff7d47", title: string, body: string;
  let action: ReactNode = null;
  const btn = "inline-flex items-center gap-1.5 h-10 px-4 rounded-xl text-sm font-semibold transition-colors";
  const primary = { background: "#ff5100", color: "#1c1814" };
  const secondary = { border: "1px solid var(--border-default)", color: "var(--text-primary)" };

  if (count < 2) {
    title = "Invite your friends";
    body = "You're the only one here. Share the invite link; each friend joins in about two minutes, and the matches appear as soon as one does.";
    action = <button type="button" onClick={() => go("invite")} className={btn} style={primary}><Share2 className="w-4 h-4" /> Get the invite link</button>;
  } else if (picks.list === null) {
    title = "Loading your shortlist…";
    body = "";
  } else if (!top) {
    title = "Start a shortlist";
    body = "Search a trek you have in mind, or add one from the matches below. Then everyone votes.";
    action = <>
      <button type="button" onClick={() => go("wishlist")} className={btn} style={primary}><Search className="w-4 h-4" /> Search a trek</button>
      <button type="button" onClick={() => go("matches")} className={btn} style={secondary}>See your matches</button>
    </>;
  } else if (top.yes.length === count) {
    tone = "#10b981";
    title = `Everyone's in for ${top.adventure.name}`;
    body = top.fit >= READY_MIN ? "And all of you are ready for it. Time to pick a day."
      : `The least-ready of you is at ${top.fit}%, so plan some training before you go.`;
    action = <>
      <button type="button" onClick={() => go("dates")} className={btn} style={primary}>Pick a day <ArrowRight className="w-4 h-4" /></button>
      <Link href={`/experiences/${top.adventure.slug}`} className={btn} style={secondary}>Dates and operators</Link>
      <button type="button" onClick={() => go("wishlist")} className={btn} style={secondary}>See who&apos;s ready</button>
    </>;
  } else {
    const waiting = count - top.yes.length - top.no.length;
    title = top.yes.length ? `${top.adventure.name} is leading` : "Your shortlist is waiting for votes";
    body = [
      top.yes.length ? `${top.yes.length} of ${count} in` : "",
      waiting ? `${waiting} still to vote` : "",
      myPending ? `you haven't voted on ${myPending === 1 ? "one trek" : `${myPending} treks`}` : "",
    ].filter(Boolean).join(" · ") + ".";
    action = <button type="button" onClick={() => go("wishlist")} className={btn} style={primary}><ThumbsUp className="w-4 h-4" /> {myPending ? "Vote now" : "See the shortlist"}</button>;
  }

  return (
    <Panel className="mt-5">
      <div className="flex flex-col md:flex-row md:items-center gap-4">
        <div className="flex-1 min-w-0">
          <p className="text-[11px] font-bold uppercase tracking-[0.18em]" style={{ color: tone }}>Where your group is</p>
          <h2 className="t-text text-xl font-bold mt-1">{title}</h2>
          {body && <p className="text-sm mt-1" style={{ color: "var(--text-secondary)" }}>{body}</p>}
        </div>
        {action && <div className="flex flex-wrap gap-2 shrink-0">{action}</div>}
      </div>
      {/* Jump links: the page is long once a group gets going */}
      {count >= 2 && (
        <nav aria-label="On this page" className="flex flex-wrap gap-1.5 mt-4 pt-4" style={{ borderTop: "1px solid var(--border-subtle)" }}>
          {[["wishlist", `Wishlist${rows.length ? ` (${rows.length})` : ""}`], ["dates", "Dates"], ["chat", "Chat"], ["matches", "Your matches"], ["capability", "Group capability"]].map(([id, label]) => (
            <button key={id} type="button" onClick={() => go(id)} className="text-[12px] font-semibold px-3 h-8 rounded-full transition-colors hover:bg-[var(--bg-card-hover)]"
              style={{ border: "1px solid var(--border-subtle)", color: "var(--text-secondary)" }}>{label}</button>
          ))}
        </nav>
      )}
    </Panel>
  );
}

function GroupWishlist({ group, viewerId, members, picks }: { group: StoredGroup; viewerId: string; members: GroupMember[]; picks: Picks }) {
  // The trek the group is checking itself against; kept in ?trek= so the comparison can be shared
  const [checking, setChecking] = useState<string | null>(null);
  const panel = useRef<HTMLDivElement>(null);
  const seat = (userId: string) => group.members.findIndex((m) => m.userId === userId);

  useEffect(() => {
    const t = new URLSearchParams(window.location.search).get("trek");
    if (t && adventures.some((a) => a.slug === t)) setChecking(t);
  }, []);
  function check(slug: string | null, scroll = false) {
    setChecking(slug);
    const p = new URLSearchParams(window.location.search);
    if (slug) p.set("trek", slug); else p.delete("trek");
    const s = p.toString();
    window.history.replaceState(null, "", s ? `?${s}` : window.location.pathname);
    if (slug && scroll) setTimeout(() => panel.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 0);
  }
  const checked = checking ? adventures.find((a) => a.slug === checking) : undefined;

  const rows = rankPicks(picks.list ?? [], members, viewerId);

  return (
    <section id="wishlist" className="mt-12 scroll-mt-24">
      <div className="mb-5">
        <h2 className="t-text text-2xl font-bold tracking-tight flex items-center gap-2"><Heart className="w-5 h-5 text-[#ff5100]" /> Group wishlist</h2>
        <p className="text-sm mt-1 max-w-2xl" style={{ color: "var(--text-secondary)" }}>
          Already have a trek in mind? Search it to see how ready each of you is. Add it to the list, vote, and the one most of you are in for rises to the top.
        </p>
      </div>
      <TrekSearch members={members} onList={picks.slugs} onPick={(slug) => check(slug)} onAdd={picks.add} />
      <ErrorLine error={picks.error} />

      {checked && (
        <div ref={panel} className="scroll-mt-24 mt-4">
          <TrekCheck adventure={checked} members={members} onList={picks.slugs.has(checked.slug)}
            onAdd={() => picks.add(checked.slug)} onClose={() => check(null)} />
        </div>
      )}
      <div className="mt-6" />

      {picks.list === null ? <Skeleton /> : rows.length === 0 ? (
        <Panel>
          <p className="text-sm" style={{ color: "var(--text-secondary)" }}>
            Nothing here yet. Search a trek above, or tap <b className="t-text">+ Wishlist</b> on any match below.
          </p>
        </Panel>
      ) : (
        <ul className="flex flex-col gap-3">
          {rows.map((r, i) => {
            const b = bucketFor(r.fit);
            const waiting = group.members.length - r.yes.length - r.no.length;
            const canRemove = r.p.addedBy === viewerId || group.ownerId === viewerId;
            const top = i === 0 && r.yes.length > 0;
            return (
              <li key={r.p.slug} className="flex flex-col sm:flex-row sm:items-center gap-3 rounded-2xl p-3"
                style={{ background: "var(--bg-surface)", border: `1px solid ${top ? "rgba(255,81,0,0.45)" : "var(--border-subtle)"}` }}>
                <Link href={`/experiences/${r.adventure.slug}`} className="flex items-center gap-3 flex-1 min-w-0">
                  <span className="relative w-20 h-14 rounded-xl overflow-hidden shrink-0">
                    <Image src={r.adventure.heroImage} alt="" fill sizes="80px" className="object-cover" />
                  </span>
                  <span className="min-w-0">
                    <span className="flex items-center gap-1.5 min-w-0">
                      {top && <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full shrink-0" style={{ background: "rgba(255,81,0,0.14)", color: "var(--accent-ink-soft)" }}>Group favourite</span>}
                      <span className="text-sm font-semibold t-text truncate">{r.adventure.name}</span>
                    </span>
                    <span className="block text-[11px] mt-0.5" style={{ color: b.color }}>
                      {r.fit >= READY_MIN ? "Everyone ready" : r.fit >= STRETCH_MIN ? "A stretch for someone" : "Not yet for everyone"} · lowest {r.fit}%
                    </span>
                    <span className="flex items-center gap-1 mt-1.5 flex-wrap">
                      {r.yes.map((u) => <Avatar key={u} name={group.members[seat(u)]?.name ?? "?"} color={SEAT_COLORS[Math.max(0, seat(u)) % SEAT_COLORS.length]} />)}
                      <span className="text-[11px] tabular-nums ml-0.5" style={{ color: "var(--text-tertiary)" }}>
                        {r.yes.length} in{r.no.length ? ` · ${r.no.length} not for me` : ""}{waiting > 0 ? ` · ${waiting} to vote` : ""}
                      </span>
                    </span>
                  </span>
                </Link>
                <span className="flex items-center gap-1.5 shrink-0 flex-wrap">
                  <VoteButton on={checking === r.p.slug} onClick={() => check(checking === r.p.slug ? null : r.p.slug, true)} tone="#60a5fa"><Users className="w-3.5 h-3.5" /> Compare</VoteButton>
                  <VoteButton on={r.mine === 1} onClick={() => picks.vote(r.p.slug, r.mine === 1 ? 0 : 1)} tone="#10b981"><ThumbsUp className="w-3.5 h-3.5" /> I&apos;m in</VoteButton>
                  <VoteButton on={r.mine === -1} onClick={() => picks.vote(r.p.slug, r.mine === -1 ? 0 : -1)} tone="#f87171"><ThumbsDown className="w-3.5 h-3.5" /> Not for me</VoteButton>
                  {canRemove && <IconButton onClick={() => {
                    const others = r.yes.length + r.no.length - (r.mine ? 1 : 0);
                    if (others === 0 || window.confirm(`Remove ${r.adventure.name} from the wishlist? ${others} other vote${others === 1 ? "" : "s"} on it will go too.`)) picks.remove(r.p.slug);
                  }} label={`Remove ${r.adventure.name}`}><X className="w-3.5 h-3.5" /></IconButton>}
                </span>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

/**
 * Search every adventure by name, place or type. Each result shows how ready the whole group is
 * (its least-ready member's match), so a trek someone has already set their heart on can be
 * checked in a couple of keystrokes. Keyboard: ↑ ↓ to move, Enter to pick, Esc to close.
 */
function TrekSearch({ members, onList, onPick, onAdd }: { members: GroupMember[]; onList: Set<string>; onPick: (slug: string) => void; onAdd: (slug: string) => void }) {
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const wrap = useRef<HTMLDivElement>(null);

  const results = useMemo(() => {
    const term = q.trim();
    const found = term ? adventures.filter((a) => matchesSearch(a, term)) : adventures;
    const lowest = (a: (typeof adventures)[number]) => (members.length ? Math.min(...members.map((m) => matchScore(m.ace, a))) : 0);
    return found
      .map((a) => ({ a, fit: lowest(a), nameHit: term ? a.name.toLowerCase().includes(term.toLowerCase()) : false }))
      // Name matches first, then the ones the group is most ready for
      .sort((x, y) => Number(y.nameHit) - Number(x.nameHit) || y.fit - x.fit)
      .slice(0, 8);
  }, [q, members]);

  useEffect(() => { setActive(0); }, [q]);
  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => { if (!wrap.current?.contains(e.target as Node)) setOpen(false); };
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, [open]);

  function pick(slug: string) {
    onPick(slug);
    setQ("");
    setOpen(false);
  }
  function onKey(e: React.KeyboardEvent) {
    if (e.key === "ArrowDown") { e.preventDefault(); setOpen(true); setActive((i) => Math.min(i + 1, results.length - 1)); }
    else if (e.key === "ArrowUp") { e.preventDefault(); setActive((i) => Math.max(i - 1, 0)); }
    else if (e.key === "Enter") { e.preventDefault(); if (results[active]) pick(results[active].a.slug); }
    else if (e.key === "Escape") setOpen(false);
  }

  return (
    <div ref={wrap} className="relative max-w-2xl">
      <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 pointer-events-none" style={{ color: "var(--text-tertiary)" }} />
      <input
        role="combobox" aria-expanded={open} aria-controls="trek-search-list" aria-autocomplete="list"
        aria-activedescendant={open && results[active] ? `trek-opt-${active}` : undefined}
        aria-label="Search a trek to compare your group against"
        value={q} onChange={(e) => { setQ(e.target.value); setOpen(true); }} onFocus={() => setOpen(true)} onKeyDown={onKey}
        placeholder="Search a trek: Hampta Pass, Kedarkantha, Ladakh…" autoComplete="off"
        className="w-full pl-10 pr-4 py-3 rounded-xl text-[15px] focus:outline-none focus:ring-2 focus:ring-[#ff5100]/20"
        style={{ background: "var(--bg-card-hover)", border: "1px solid var(--border-default)", color: "var(--text-primary)" }}
      />
      {open && (
        <ul id="trek-search-list" role="listbox" className="absolute z-30 left-0 right-0 mt-2 max-h-[360px] overflow-y-auto rounded-xl py-1.5 shadow-2xl"
          style={{ background: "var(--bg-surface)", border: "1px solid var(--border-default)" }}>
          {results.length === 0 && <li className="px-4 py-3 text-sm" style={{ color: "var(--text-tertiary)" }}>No trek matches &ldquo;{q}&rdquo;. Try a place or a type, like &ldquo;Uttarakhand&rdquo; or &ldquo;rafting&rdquo;.</li>}
          {results.map(({ a, fit }, i) => {
            const b = bucketFor(fit);
            return (
              <li key={a.slug} id={`trek-opt-${i}`} role="option" aria-selected={i === active}
                onMouseDown={(e) => e.preventDefault()} onClick={() => pick(a.slug)} onMouseEnter={() => setActive(i)}
                className="flex items-center gap-3 px-3 py-2 cursor-pointer" style={{ background: i === active ? "var(--bg-card-hover)" : "transparent" }}>
                <span className="relative w-12 h-9 rounded-lg overflow-hidden shrink-0"><Image src={a.heroImage} alt="" fill sizes="48px" className="object-cover" /></span>
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-semibold t-text truncate">{a.name}</span>
                  <span className="block text-[11.5px] truncate" style={{ color: "var(--text-tertiary)" }}>{a.type} · {a.state} · {a.durationDays}</span>
                </span>
                {onList.has(a.slug)
                  ? <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full shrink-0" style={{ background: "rgba(16,185,129,0.15)", color: "#10b981" }}>On list</span>
                  : (
                    // Straight onto the wishlist, without opening the comparison first
                    <button type="button" aria-label={`Add ${a.name} to the group wishlist`}
                      onClick={(e) => { e.stopPropagation(); onAdd(a.slug); }}
                      className="inline-flex items-center gap-0.5 text-[10.5px] font-bold px-2 py-1 rounded-full shrink-0 transition-colors hover:brightness-110"
                      style={{ background: "rgba(255,81,0,0.12)", color: "var(--accent-ink-soft)" }}>
                      <Plus className="w-3 h-3" /> Add
                    </button>
                  )}
                {members.length > 0 && <span className="text-[11px] font-semibold tabular-nums shrink-0" style={{ color: b.color }}>{members.length > 1 ? "Lowest " : ""}{fit}%</span>}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

/**
 * The group held up against one trek: what it asks on each capability against what all of you can
 * do together, then each person's match, what they're short on and roughly how long to train.
 */
function TrekCheck({ adventure, members, onList, onAdd, onClose }: {
  adventure: (typeof adventures)[number]; members: GroupMember[]; onList: boolean; onAdd: () => void; onClose: () => void;
}) {
  const need = getACE(adventure);
  const { floor } = useMemo(() => groupFloor(members), [members]);
  const rows = members.map((m, i) => {
    const score = matchScore(m.ace, adventure);
    const gaps = gapsFor(m.ace, adventure);
    return { m, i, score, gaps, weeks: weeksToReady(gaps) };
  });
  const lowest = rows.length ? Math.min(...rows.map((r) => r.score)) : 0;
  const notReady = rows.filter((r) => r.score < READY_MIN);
  const longest = Math.max(0, ...rows.map((r) => r.weeks));
  const b = bucketFor(lowest);
  // Capabilities where the trek asks more than the whole group can give together
  const short = AXES.filter((ax) => need[ax] > floor[ax]);

  return (
    <Panel>
      <div className="flex items-start gap-4">
        <span className="relative w-24 h-16 sm:w-28 sm:h-20 rounded-xl overflow-hidden shrink-0"><Image src={adventure.heroImage} alt="" fill sizes="112px" className="object-cover" /></span>
        <div className="min-w-0 flex-1">
          <p className="text-[11px] font-bold uppercase tracking-[0.16em]" style={{ color: "var(--text-tertiary)" }}>Your group vs</p>
          <h3 className="t-text text-xl font-bold leading-tight">{adventure.name}</h3>
          <p className="text-[12.5px] mt-0.5" style={{ color: "var(--text-tertiary)" }}>{adventure.type} · {adventure.state} · {adventure.durationDays}</p>
        </div>
        <IconButton onClick={onClose} label="Close comparison"><X className="w-3.5 h-3.5" /></IconButton>
      </div>

      {/* Verdict in one line */}
      <p className="mt-4 rounded-xl px-4 py-3 text-sm font-semibold" style={{ background: b.bg, color: b.color }}>
        {members.length < 2
          ? `You're at ${lowest}%. Invite friends to see how the group compares.`
          : notReady.length === 0
            ? `All ${members.length} of you are ready (lowest ${lowest}%).`
            : `${listNames(notReady.map((r) => r.m.name))} ${notReady.length === 1 ? "isn't" : "aren't"} ready yet${longest ? `: about ${longest} week${longest === 1 ? "" : "s"} of training to close the gap` : ""}.`}
      </p>

      <div className="grid md:grid-cols-[240px_1fr] gap-6 mt-5">
        <div className="flex flex-col items-center text-center">
          <ACERadar ace={need} size={210} showLabels userAce={floor} userColor="#5fe0d4" />
          <p className="text-[11.5px] mt-2 leading-snug" style={{ color: "var(--text-tertiary)" }}>
            Filled: what the trek asks. <span style={{ color: "#5fe0d4" }}>Outline</span>: what all of you can do together.
          </p>
          {short.length > 0 && (
            <p className="text-[12px] mt-2" style={{ color: "var(--text-secondary)" }}>
              Short on <b className="t-text">{listNames(short.map((ax) => AXIS_LABEL[ax]))}</b>
            </p>
          )}
        </div>

        <ul className="flex flex-col gap-3">
          {rows.sort((x, y) => x.score - y.score).map((r) => {
            const rb = bucketFor(r.score);
            const color = SEAT_COLORS[r.i % SEAT_COLORS.length];
            return (
              <li key={r.i} className="rounded-xl p-3" style={{ background: "var(--bg-card)", border: "1px solid var(--border-subtle)" }}>
                <div className="flex items-center gap-2.5">
                  <Avatar name={r.m.name} color={color} />
                  <span className="text-sm font-semibold t-text truncate flex-1">{r.m.name}</span>
                  <span className="text-[11px] font-bold px-2 py-0.5 rounded-full" style={{ background: rb.bg, color: rb.color }}>{rb.label}</span>
                  <span className="text-sm font-bold tabular-nums w-11 text-right" style={{ color: rb.color }}>{r.score}%</span>
                </div>
                <div className="h-1.5 rounded-full mt-2 overflow-hidden" style={{ background: "var(--border-subtle)" }}>
                  <div className="h-full rounded-full" style={{ width: `${r.score}%`, background: color }} />
                </div>
                {r.gaps.length > 0 ? (
                  <p className="text-[12px] mt-2" style={{ color: "var(--text-secondary)" }}>
                    {r.score >= READY_MIN ? "Ready, with a small gap in " : "Needs "}{r.gaps.slice(0, 3).map((g) => `${AXIS_LABEL[g.axis]} ${g.have}→${g.need}`).join(", ")}
                    {r.score < READY_MIN && r.weeks > 0 && <span style={{ color: "var(--text-tertiary)" }}> · ~{r.weeks} weeks</span>}
                    {r.gaps.some((g) => g.axis === "altitude") && <span style={{ color: "var(--text-tertiary)" }}> · altitude comes from acclimatising, not training</span>}
                  </p>
                ) : (
                  <p className="text-[12px] mt-2" style={{ color: "#10b981" }}>Meets everything this trek asks.</p>
                )}
              </li>
            );
          })}
        </ul>
      </div>

      <div className="flex flex-wrap items-center gap-2 mt-5 pt-5" style={{ borderTop: "1px solid var(--border-subtle)" }}>
        {onList
          ? <span className="inline-flex items-center gap-1.5 h-10 px-4 rounded-xl text-sm font-semibold" style={{ background: "rgba(16,185,129,0.12)", color: "#10b981" }}><Check className="w-4 h-4" /> On the group wishlist</span>
          : <PrimaryButton onClick={onAdd}><Plus className="w-4 h-4" /> Add to group wishlist</PrimaryButton>}
        <Link href={`/experiences/${adventure.slug}`} className="inline-flex items-center gap-1.5 h-10 px-4 rounded-xl text-sm font-semibold transition-colors hover:bg-[var(--bg-card-hover)]"
          style={{ border: "1px solid var(--border-default)", color: "var(--text-primary)" }}>
          View trek <ChevronRight className="w-4 h-4" />
        </Link>
      </div>
    </Panel>
  );
}

function Avatar({ name, color }: { name: string; color: string }) {
  return (
    <span title={name} className="w-5 h-5 rounded-full grid place-items-center text-[10px] font-bold" style={{ background: `${color}26`, color }}>
      {name.charAt(0).toUpperCase()}
    </span>
  );
}

function VoteButton({ on, onClick, tone, children }: { on: boolean; onClick: () => void; tone: string; children: ReactNode }) {
  return (
    <button type="button" onClick={onClick} aria-pressed={on}
      className="inline-flex items-center gap-1.5 h-8 px-3 rounded-full text-xs font-semibold transition-colors"
      style={{ background: on ? `${tone}22` : "var(--bg-card)", border: `1px solid ${on ? `${tone}88` : "var(--border-subtle)"}`, color: on ? tone : "var(--text-secondary)" }}>
      {children}
    </button>
  );
}

// ─── Results ─────────────────────────────────────────────────────────────────

type PickProps = { picked: Set<string>; onPick: (slug: string) => void };

function GroupResults({ members, code, pick }: { members: GroupMember[]; code?: string; pick?: PickProps }) {
  const { everyone, someStretch } = useMemo(
    () => (members.length >= 2 ? groupMatches(members, adventures) : { everyone: [], someStretch: [] }),
    [members]
  );

  if (members.length < 2) {
    return (
      <p id="matches" className="text-sm mt-10 scroll-mt-24" style={{ color: "var(--text-tertiary)" }}>
        Once at least two people have joined, the adventures you&apos;re all ready for appear here.
      </p>
    );
  }

  return (
    <>
      <section id="matches" className="mt-12 scroll-mt-24">
        <div className="flex flex-wrap items-end justify-between gap-3 mb-6">
          <div>
            <h2 className="t-text text-2xl font-bold tracking-tight">Everyone&apos;s ready <span className="text-emerald-400 tabular-nums">({everyone.length})</span></h2>
            <p className="text-sm mt-1" style={{ color: "var(--text-secondary)" }}>All {members.length} of you are at 80% match or higher.</p>
          </div>
          {/* The map rates every adventure for this group, so you can see what's near and when */}
          {code && (
            <Link href={`/map?group=${code}&only=suggested`} className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-full text-[13px] font-semibold transition-colors hover:bg-[var(--bg-card-hover)]"
              style={{ border: "1px solid var(--border-default)", color: "var(--text-primary)" }}>
              <MapIcon className="w-4 h-4 text-[#5fb873]" /> See these on the map
            </Link>
          )}
        </div>
        {everyone.length === 0 ? (
          <p className="text-sm" style={{ color: "var(--text-tertiary)" }}>No adventure fits everyone comfortably yet — check the stretch list below.</p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {everyone.slice(0, 9).map((r) => (
              <AdventureCard key={r.adventure.id} adventure={r.adventure} badge={<GroupNote row={r} members={members} pick={pick} />} />
            ))}
          </div>
        )}
      </section>

      {someStretch.length > 0 && (
        <section className="mt-12">
          <h2 className="t-text text-2xl font-bold tracking-tight">A stretch for someone <span className="text-amber-400 tabular-nums">({someStretch.length})</span></h2>
          <p className="text-sm mt-1 mb-6" style={{ color: "var(--text-secondary)" }}>Possible if the person it&apos;s a stretch for trains for it first — each card says who and what.</p>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {someStretch.slice(0, 6).map((r) => (
              <AdventureCard key={r.adventure.id} adventure={r.adventure} badge={<GroupNote row={r} members={members} pick={pick} />} />
            ))}
          </div>
        </section>
      )}
    </>
  );
}

/** Each member's match as a small coloured bar, and — when it's a stretch — who and what */
function GroupNote({ row, members, pick }: { row: GroupRow; members: GroupMember[]; pick?: PickProps }) {
  const onList = !!pick?.picked.has(row.adventure.slug);
  const b = bucketFor(row.min);
  const weakest = members[row.weakest];
  const gaps = row.weakestGaps.slice(0, 2).map((g) => `${AXIS_LABEL[g.axis]} +${g.need - g.have}`).join(", ");
  return (
    <span className="flex flex-col gap-1.5 w-full">
      <span className="flex items-center gap-1" aria-label="Each member's match">
        {row.scores.map((s, i) => (
          <span key={i} className="flex-1 h-1.5 rounded-full overflow-hidden" title={`${members[i].name}: ${s}%`} style={{ background: "var(--border-subtle)" }}>
            <span className="block h-full rounded-full" style={{ width: `${s}%`, background: SEAT_COLORS[i % SEAT_COLORS.length] }} />
          </span>
        ))}
      </span>
      <span className="flex items-center justify-between gap-2">
        <span className="text-[10px] font-semibold leading-snug min-w-0 truncate" style={{ color: b.color }}>
          {row.min >= READY_MIN
            ? <>Everyone ready · lowest {row.min}%</>
            : <>Waiting on {weakest.name} ({row.min}%){gaps ? ` — ${gaps}` : ""}</>}
        </span>
        {pick && (
          <button type="button" onClick={() => { if (!onList) pick.onPick(row.adventure.slug); }} disabled={onList}
            className="shrink-0 inline-flex items-center gap-0.5 text-[10px] font-bold px-1.5 py-0.5 rounded-full transition-colors disabled:cursor-default"
            style={{ background: onList ? "rgba(16,185,129,0.15)" : "rgba(255,81,0,0.12)", color: onList ? "#10b981" : "var(--accent-ink-soft)" }}>
            {onList ? <><Check className="w-2.5 h-2.5" /> On wishlist</> : <><Plus className="w-2.5 h-2.5" /> Wishlist</>}
          </button>
        )}
      </span>
    </span>
  );
}
