"use client";

import { toast } from "sonner";
import { useState, useEffect, useRef } from "react";
import { loginHref, signupHref } from "@/lib/loginHref";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Menu, X, LogOut, Shield, User, ChevronDown, GitCompareArrows, Heart, Share2, Check, LayoutDashboard, Settings, UsersRound, Search, Home, Compass, Map as MapIcon, BadgeCheck, ArrowRight, Library } from "lucide-react";
import { MatchmakerMark } from "@/components/ui/custom/BrandMarks";
import { MountainSnow } from "@/lib/localIcons";
import Image from "next/image";
import { createClient } from "@/lib/supabase/client";
import { useCompare, MAX } from "@/contexts/CompareContext";
import { useWishlist } from "@/contexts/WishlistContext";
import type { Adventure } from "@/lib/data";
import NavAvatar from "@/components/ui/custom/NavAvatar";
import ThemeToggleButton from "@/components/ui/custom/ThemeToggleButton";
import SearchModal from "@/components/ui/custom/SearchModal";

const navLinks = [
  { href: "/", label: "Home", icon: Home, iconOnly: true },
  { href: "/explore", label: "Explore", icon: Compass },
  { href: "/map", label: "Map", icon: MapIcon },
  // Same icons as the hero's Fitness match / Verified operators pop-outs
  { href: "/matchmaker", label: "Matchmaker", icon: MatchmakerMark },
  { href: "/operators", label: "Operators", icon: BadgeCheck },
  // Learn goes straight to Adventurepedia, the guides library
  { href: "/adventurepedia", label: "Learn", icon: Library },
];

// Active on the page itself and anything under it (/adventurepedia/altitude-sickness lights Learn)
const isActiveLink = (path: string, href: string) => href === "/" ? path === "/" : path === href || path.startsWith(`${href}/`);

export default function Navbar() {
  const [scrolled, setScrolled] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [user, setUser] = useState<{ name: string; email: string; role: string } | null>(null);
  const pathname = usePathname();
  const router = useRouter();
  const isHome = pathname === "/";
  const menuRef = useRef<HTMLDivElement>(null);
  const userMenuRef = useRef<HTMLDivElement>(null);

  const { selected, remove, clear, openDrawer } = useCompare();
  const [compareOpen, setCompareOpen] = useState(false);
  const compareRef = useRef<HTMLDivElement>(null);

  const { saved, toggle, clearAll } = useWishlist();
  const [wishlistOpen, setWishlistOpen] = useState(false);
  const wishlistRef = useRef<HTMLDivElement>(null);
  const [wishlistCopied, setWishlistCopied] = useState(false);
  // The adventure data is loaded only once something is saved, keeping it out of every page's
  // first download (most visitors have an empty wishlist)
  const [allAdventures, setAllAdventures] = useState<Adventure[] | null>(null);
  useEffect(() => {
    if (!saved.size || allAdventures) return;
    let live = true;
    import("@/lib/data").then((m) => { if (live) setAllAdventures(m.adventures); }).catch(() => {});
    return () => { live = false; };
  }, [saved.size, allAdventures]);
  const savedList = (allAdventures ?? []).filter(a => saved.has(a.slug));

  // Requests, unread messages and news at Trail Mates, for the dot on the menu
  const [waiting, setWaiting] = useState(0);
  const asksFor = user && user.role !== "operator" ? user.email : null;
  useEffect(() => {
    if (!asksFor) { setWaiting(0); return; }
    let live = true;
    const load = () => fetch("/api/people/waiting").then((r) => (r.ok ? r.json() : null)).then((d) => { if (live && d) setWaiting(d.waiting); }).catch(() => {});
    load();
    // Coming back to the tab is when someone wants to know
    const back = () => { if (!document.hidden) load(); };
    window.addEventListener("ttt:mates", load);
    document.addEventListener("visibilitychange", back);
    return () => { live = false; window.removeEventListener("ttt:mates", load); document.removeEventListener("visibilitychange", back); };
  }, [asksFor]);

  // Auth state
  useEffect(() => {
    const supabase = createClient();
    async function fetchUser() {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session?.user) { setUser(null); return; }
      const authUser = session.user;
      const { data: profile } = await supabase
        .from("profiles")
        .select("full_name, role")
        .eq("id", authUser.id)
        .single();
      // Operators are created via admin — their role lives in user_metadata, not profiles
      const metaRole = authUser.user_metadata?.role as string | undefined;
      setUser({
        name: profile?.full_name || authUser.user_metadata?.full_name || authUser.user_metadata?.company_name || authUser.email?.split("@")[0] || "User",
        email: authUser.email ?? "",
        role: metaRole ?? profile?.role ?? "user",
      });
    }
    fetchUser();
    const { data: listener } = supabase.auth.onAuthStateChange((_, session) => {
      if (session?.user) {
        const authUser = session.user;
        supabase.from("profiles").select("full_name, role").eq("id", authUser.id).single()
          .then(({ data: profile }) => {
            const metaRole = authUser.user_metadata?.role as string | undefined;
            setUser({
              name: profile?.full_name || authUser.user_metadata?.full_name || authUser.user_metadata?.company_name || authUser.email?.split("@")[0] || "User",
              email: authUser.email ?? "",
              role: metaRole ?? profile?.role ?? "user",
            });
          });
      } else {
        setUser(null);
      }
    });
    return () => listener.subscription.unsubscribe();
  }, []);

  useEffect(() => { setMenuOpen(false); setUserMenuOpen(false); }, [pathname]);

  useEffect(() => {
    const handleScroll = () => setScrolled(window.scrollY > 0);
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  // Escape closes search
  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setSearchOpen(false);
      }
    }
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, []);

  // Outside-click handlers
  useEffect(() => {
    if (!menuOpen) return;
    function h(e: MouseEvent) { if (menuRef.current && !menuRef.current.contains(e.target as Node)) setMenuOpen(false); }
    document.addEventListener("mousedown", h);
    return () => document.removeEventListener("mousedown", h);
  }, [menuOpen]);

  useEffect(() => {
    if (!userMenuOpen) return;
    function h(e: MouseEvent) { if (userMenuRef.current && !userMenuRef.current.contains(e.target as Node)) setUserMenuOpen(false); }
    document.addEventListener("mousedown", h);
    return () => document.removeEventListener("mousedown", h);
  }, [userMenuOpen]);

  useEffect(() => {
    if (!compareOpen) return;
    function h(e: MouseEvent) { if (compareRef.current && !compareRef.current.contains(e.target as Node)) setCompareOpen(false); }
    document.addEventListener("mousedown", h);
    return () => document.removeEventListener("mousedown", h);
  }, [compareOpen]);

  useEffect(() => {
    if (!wishlistOpen) return;
    function h(e: MouseEvent) { if (wishlistRef.current && !wishlistRef.current.contains(e.target as Node)) setWishlistOpen(false); }
    document.addEventListener("mousedown", h);
    return () => document.removeEventListener("mousedown", h);
  }, [wishlistOpen]);

  async function handleLogout() {
    const supabase = createClient();
    await supabase.auth.signOut();
    setUser(null);
    toast("Logged out. Happy trails until next time.");
    router.push("/");
    router.refresh();
  }

  const isTransparent = isHome && !scrolled && !menuOpen;

  // The orange pill sits under the active link and slides to the next one
  const linksRef = useRef<HTMLDivElement>(null);
  const [pill, setPill] = useState<{ left: number; width: number } | null>(null);
  useEffect(() => {
    const wrap = linksRef.current;
    if (!wrap) return;
    const place = () => {
      const el = wrap.querySelector<HTMLElement>("[data-active]");
      setPill(el ? { left: el.offsetLeft, width: el.offsetWidth } : null);
    };
    place();
    const ro = new ResizeObserver(place);
    ro.observe(wrap);
    return () => ro.disconnect();
  }, [pathname]);

  return (
    <nav
      ref={menuRef}
      className="fixed top-0 left-0 right-0 z-[1002] transition-all duration-200"
      style={
        isTransparent
          ? { background: "transparent", borderBottom: "none" }
          : { background: "var(--nav-bg)", borderBottom: "1px solid var(--nav-border)", boxShadow: "0 4px 24px rgba(var(--shadow-color), 0.12)" }
      }
    >
      <div className="max-w-7xl mx-auto px-6 lg:px-8 relative z-10">
        <div className={`flex lg:grid lg:grid-cols-[1fr_auto_1fr] lg:gap-3 items-center justify-between h-16 transition-[height] duration-300 ${scrolled ? "lg:h-16" : "lg:h-20"}`}>

          {/* Logo */}
          <Link href="/" className="flex items-center gap-2 group lg:justify-self-start">
            <div className="w-7 h-7 sm:w-9 sm:h-9 rounded-md sm:rounded-lg bg-[#ff5100] flex items-center justify-center group-hover:bg-[#ff7d47] transition-all duration-300 shadow-md shadow-[#ff5100]/30">
              <MountainSnow className="w-[14px] h-[14px] sm:w-[18px] sm:h-[18px] text-white" strokeWidth={2.5} />
            </div>
            {/* Wordmark and tagline are sized so both lines run the same width */}
            <span className="flex flex-col">
              <span className="text-[15px] sm:text-[19px] leading-none tracking-tight" style={{ color: isTransparent ? "#fff" : "var(--text-primary)" }}>
                <span className="font-black uppercase">TRAIL</span>
                <span style={{ fontFamily: "var(--font-script), cursive", fontWeight: 600, color: isTransparent ? "rgba(255,255,255,0.72)" : "var(--text-secondary)" }} className="text-[13px] sm:text-[17px] normal-case tracking-normal mx-[2px] sm:mx-[3px]">to</span>
                <span className="font-black uppercase">TIDES</span>
              </span>
              {/* Tagline tucked under the wordmark — small handwritten aside */}
              <span
                className="hidden sm:block text-[11px] leading-none mt-1 whitespace-nowrap"
                style={{ fontFamily: "var(--font-script), cursive", fontWeight: 600, color: isTransparent ? "rgba(255,255,255,0.72)" : "var(--text-secondary)" }}
              >
                India&apos;s adventure platform
              </span>
            </span>
          </Link>

          {/* Desktop nav links — centered on the page via the grid column, not just optically balanced */}
          <div ref={linksRef} className="hidden lg:flex items-center justify-self-center gap-0.5 p-1 rounded-full" style={{ position: "relative", background: isTransparent ? "rgba(0,0,0,0.28)" : "var(--bg-surface-2)", border: `1px solid ${isTransparent ? "rgba(255,255,255,0.12)" : "var(--border-subtle)"}`, backdropFilter: isTransparent ? "blur(10px)" : undefined }}>
            {pill && (
              <span aria-hidden className="absolute top-1 bottom-1 rounded-full transition-[left,width] duration-300 ease-out"
                style={{ left: pill.left, width: pill.width, background: "#ff5100", boxShadow: "0 4px 14px rgba(255,81,0,0.35)" }} />
            )}
            {navLinks.map((link) => {
              const isActive = isActiveLink(pathname, link.href);
              const Icon = link.icon;

              if (link.iconOnly) {
                return (
                  <Link
                    key={link.href}
                    href={link.href}
                    aria-label={link.label}
                    title={link.label}
                    data-active={isActive || undefined}
                    aria-current={isActive ? "page" : undefined}
                    className="relative flex items-center justify-center w-9 h-9 rounded-full transition-colors duration-200"
                    style={{ color: isActive ? "#fff" : isTransparent ? "rgba(255,255,255,0.75)" : "var(--nav-text)", background: "transparent" }}
                    onMouseEnter={(e) => { if (!isActive) e.currentTarget.style.background = "var(--nav-active-bg)"; }}
                    onMouseLeave={(e) => { if (!isActive) e.currentTarget.style.background = "transparent"; }}
                  >
                    <Icon className="w-4 h-4" />
                  </Link>
                );
              }

              return (
                <Link
                  key={link.href}
                  href={link.href}
                  data-active={isActive || undefined}
                  aria-current={isActive ? "page" : undefined}
                  // Between lg and xl the icons are dropped and padding tightened so the right-hand
                  // buttons (Log in / Sign up, or the account menu) still fit at 1024px
                  className="relative flex items-center gap-1.5 px-3 xl:px-3.5 py-2 text-sm font-semibold rounded-full transition-colors duration-200"
                  style={{ color: isActive ? "#fff" : isTransparent ? "rgba(255,255,255,0.78)" : "var(--nav-text)", background: "transparent" }}
                  onMouseEnter={(e) => { if (!isActive) e.currentTarget.style.background = "var(--nav-active-bg)"; }}
                  onMouseLeave={(e) => { if (!isActive) e.currentTarget.style.background = "transparent"; }}
                >
                  <Icon className={`hidden xl:block w-3.5 h-3.5 ${isActive ? "" : "opacity-70"}`} />
                  {link.label}
                </Link>
              );
            })}

            </div>

          {/* Desktop right side */}
          <div className="hidden lg:flex items-center gap-2 justify-self-end">

            {/* ── Search bar — appears when navbar is solid (on scroll) ── */}
            <button
              onClick={() => setSearchOpen(true)}
              // Only from xl up — between lg and xl it collided with the centred nav links
              className="hidden xl:flex items-center gap-1.5 px-2.5 py-1 rounded-full group cursor-pointer whitespace-nowrap transition-all duration-500"
              style={{
                background: "var(--bg-surface-2)",
                border: "1px solid var(--border-subtle)",
                opacity: isTransparent ? 0 : 1,
                visibility: isTransparent ? "hidden" : "visible",
                pointerEvents: isTransparent ? "none" : "auto",
              }}
            >
              <Search className="w-3 h-3 shrink-0" style={{ color: "var(--text-tertiary)" }} />
              <span className="text-xs whitespace-nowrap font-medium" style={{ color: "var(--text-tertiary)" }}>
                Search
              </span>
            </button>

            {/* ── Search icon — where the search bar isn't shown: below xl, or while the navbar is transparent ── */}
            <button
              onClick={() => setSearchOpen(true)}
              aria-label="Search"
              className={`${isTransparent ? "flex" : "flex xl:hidden"} items-center justify-center w-9 h-9 rounded-xl transition-colors hover:bg-white/5`}
              style={{ color: isTransparent ? "rgba(255,255,255,0.85)" : "var(--nav-text)" }}
            >
              <Search className="w-4 h-4" />
            </button>

            {/* ── Theme toggle ── */}
            <ThemeToggleButton />

            {/* ── Wishlist tray ── */}
            {savedList.length > 0 && (
              <div className="relative" ref={wishlistRef}>
                <button
                  onClick={() => { setWishlistOpen(o => !o); setCompareOpen(false); setUserMenuOpen(false); }}
                  className="flex items-center gap-2 px-3 py-2 rounded-xl transition-all"
                  style={{ background: "rgba(255,81,0,0.10)", border: "1px solid rgba(255,81,0,0.22)" }}
                >
                  <Heart className="w-4 h-4 fill-[#ff5100]" style={{ color: "var(--accent-ink)" }} />
                  <span className="text-[#ff5100] text-sm font-semibold">Wishlist</span>
                  <span className="w-5 h-5 rounded-full bg-[#ff5100] text-[#1c1814] text-[11px] font-bold flex items-center justify-center leading-none">
                    {savedList.length}
                  </span>
                </button>

                {wishlistOpen && (
                  <div
                    className="absolute right-0 top-full mt-2 w-80 rounded-2xl shadow-2xl overflow-hidden z-50"
                    style={{ background: "var(--bg-surface)", border: "1px solid var(--border-default)" }}
                  >
                    {/* Header */}
                    <div className="px-4 py-3 flex items-center justify-between" style={{ borderBottom: "1px solid var(--border-subtle)" }}>
                      <div className="flex items-center gap-2">
                        <Heart className="w-3.5 h-3.5 fill-[#ff5100]" style={{ color: "var(--accent-ink)" }} />
                        <span className="text-sm font-semibold" style={{ color: "var(--text-primary)" }}>
                          Saved · {savedList.length}
                        </span>
                      </div>
                      <Link
                        href="/explore"
                        onClick={() => setWishlistOpen(false)}
                        className="text-[#ff5100] text-xs font-semibold hover:underline"
                      >
                        Explore more →
                      </Link>
                    </div>

                    {/* Saved items */}
                    <div className="overflow-y-auto" style={{ maxHeight: "320px" }}>
                      {savedList.map((a) => (
                        <div
                          key={a.slug}
                          className="flex items-center gap-3 px-4 py-2.5 transition-colors hover:bg-[var(--bg-card-hover)]"
                          style={{ borderBottom: "1px solid var(--border-subtle)" }}
                        >
                          <Link
                            href={`/experiences/${a.slug}`}
                            onClick={() => setWishlistOpen(false)}
                            className="flex items-center gap-3 flex-1 min-w-0"
                          >
                            <div className="w-10 h-10 rounded-lg overflow-hidden shrink-0 relative">
                              <Image src={a.heroImage} alt={a.name} fill sizes="40px" quality={60} className="object-cover" />
                            </div>
                            <div className="flex-1 min-w-0">
                              <p className="text-sm font-medium leading-tight truncate hover:text-[#ff5100] transition-colors" style={{ color: "var(--text-secondary)" }}>
                                {a.name}
                              </p>
                              <p className="text-[10px] mt-0.5 truncate" style={{ color: "var(--text-muted)" }}>
                                {a.type} · {a.state}
                              </p>
                            </div>
                          </Link>
                          <button
                            onClick={() => toggle(a.slug)}
                            className="shrink-0 transition-colors hover:text-red-400"
                            style={{ color: "var(--text-muted)" }}
                            aria-label="Remove from wishlist"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                    <div className="px-4 py-2.5 flex items-center justify-between" style={{ borderTop: "1px solid var(--border-subtle)" }}>
                      <button onClick={() => { clearAll(); setWishlistOpen(false); }} className="text-xs hover:text-red-400 transition-colors" style={{ color: "var(--text-muted)" }}>
                        Clear all
                      </button>
                      <button
                        onClick={() => {
                          const slugs = savedList.map(a => a.slug).join(",");
                          const url = `${window.location.origin}/explore?saved=${slugs}`;
                          navigator.clipboard.writeText(url).then(() => {
                            setWishlistCopied(true);
                            setTimeout(() => setWishlistCopied(false), 2000);
                          });
                        }}
                        className="flex items-center gap-1 text-xs hover:text-[#ff5100] transition-colors" style={{ color: "var(--text-muted)" }}
                      >
                        {wishlistCopied ? <Check className="w-3 h-3 text-[#ff5100]" /> : <Share2 className="w-3 h-3" />}
                        {wishlistCopied ? "Copied!" : "Share list"}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* ── Compare tray ── */}
            {selected.length > 0 && (
              <div className="relative" ref={compareRef}>
                <button
                  onClick={() => { setCompareOpen(o => !o); setWishlistOpen(false); setUserMenuOpen(false); }}
                  aria-label={`Compare (${selected.length})`}
                  className="flex items-center gap-2 px-3 py-2 rounded-xl transition-colors"
                  style={{ background: "rgba(255,81,0,0.12)", border: "1px solid rgba(255,81,0,0.25)" }}
                >
                  <GitCompareArrows className="w-4 h-4 text-[#ff5100]" />
                  {/* Just the icon and count below 1280px, where the bar has no room for the word */}
                  <span className="hidden xl:inline text-[#ff5100] text-sm font-semibold">Compare</span>
                  <span className="w-5 h-5 rounded-full bg-[#ff5100] text-[#1c1814] text-[11px] font-bold flex items-center justify-center leading-none">
                    {selected.length}
                  </span>
                </button>

                {compareOpen && (
                  <div className="absolute right-0 top-full mt-2 w-80 rounded-2xl shadow-2xl overflow-hidden z-50" style={{ background: "var(--bg-surface)", border: "1px solid var(--border-default)" }}>
                    <div className="px-4 py-3 flex items-center justify-between" style={{ borderBottom: "1px solid var(--border-subtle)" }}>
                      <div className="flex items-center gap-2">
                        <GitCompareArrows className="w-3.5 h-3.5 text-[#ff5100]" />
                        <span className="text-sm font-semibold" style={{ color: "var(--text-primary)" }}>
                          Comparing · {selected.length}/{MAX}
                        </span>
                      </div>
                      <button
                        onClick={() => { setCompareOpen(false); openDrawer(); }}
                        className="text-[#ff5100] text-xs font-semibold hover:underline"
                      >
                        View →
                      </button>
                    </div>
                    <div className="overflow-y-auto" style={{ maxHeight: "320px" }}>
                      {selected.map((a) => (
                        <div key={a.id} className="flex items-center gap-3 px-4 py-2.5 transition-colors hover:bg-[var(--bg-card-hover)]" style={{ borderBottom: "1px solid var(--border-subtle)" }}>
                          <Link
                            href={`/experiences/${a.slug}`}
                            onClick={() => setCompareOpen(false)}
                            className="flex items-center gap-3 flex-1 min-w-0"
                          >
                            <div className="w-10 h-10 rounded-lg overflow-hidden shrink-0 relative">
                              <Image src={a.heroImage} alt={a.name} fill sizes="40px" quality={60} className="object-cover" />
                            </div>
                            <div className="flex-1 min-w-0">
                              <p className="text-sm font-medium leading-tight truncate hover:text-[#ff5100] transition-colors" style={{ color: "var(--text-secondary)" }}>
                                {a.name}
                              </p>
                              <p className="text-[10px] mt-0.5 truncate" style={{ color: "var(--text-muted)" }}>
                                {a.type} · {a.state}
                              </p>
                            </div>
                          </Link>
                          <button onClick={() => remove(a.id)} aria-label={`Remove ${a.name} from compare`} className="transition-colors shrink-0 hover:text-red-400" style={{ color: "var(--text-muted)" }}>
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                    <div className="px-4 py-2.5" style={{ borderTop: "1px solid var(--border-subtle)" }}>
                      <button onClick={() => { clear(); setCompareOpen(false); }} className="text-xs hover:text-red-400 transition-colors" style={{ color: "var(--text-muted)" }}>
                        Clear all
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* ── User menu ── */}
            {user ? (
              <div className="relative" ref={userMenuRef}>
                <button
                  onClick={() => { setUserMenuOpen(o => !o); setCompareOpen(false); setWishlistOpen(false); }}
                  className="flex items-center gap-2 px-3 py-2 rounded-xl transition-colors"
                  style={{ color: "var(--text-primary)" }}
                >
                  <span className="relative">
                    <NavAvatar fallback={user.name[0].toUpperCase()} role={user.role} />
                    {waiting > 0 && <span className="absolute -top-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-[#ff5100]" style={{ boxShadow: "0 0 0 2px var(--bg-surface)" }} />}
                  </span>
                  <span className="text-sm font-medium max-w-[120px] truncate" style={{ color: "var(--text-secondary)" }}>{user.name}</span>
                  <ChevronDown className={`w-3.5 h-3.5 transition-transform ${userMenuOpen ? "rotate-180" : ""}`} style={{ color: "var(--text-muted)" }} />
                </button>

                {userMenuOpen && (
                  <div className="absolute right-0 top-full mt-2 w-52 rounded-2xl shadow-xl overflow-hidden z-50" style={{ background: "var(--bg-surface)", border: "1px solid var(--border-default)" }}>
                    <div className="px-4 py-3" style={{ borderBottom: "1px solid var(--border-subtle)" }}>
                      <p className="text-sm font-medium truncate" style={{ color: "var(--text-primary)" }}>{user.name}</p>
                      <p className="text-xs truncate" style={{ color: "var(--text-tertiary)" }}>{user.email}</p>
                    </div>
                    {user.role === "admin" && (
                      <Link href="/admin" className="flex items-center gap-2.5 px-4 py-2.5 text-sm text-purple-400 hover:bg-[var(--bg-card-hover)] transition-colors">
                        <Shield className="w-4 h-4" />
                        Admin Dashboard
                      </Link>
                    )}
                    <Link href="/profile" className="flex items-center gap-2.5 px-4 py-2.5 text-sm transition-colors hover:bg-[var(--bg-card-hover)]" style={{ color: "var(--text-secondary)" }}>
                      <User className="w-4 h-4" />
                      Profile
                    </Link>
                    {user.role !== "operator" && (
                      <Link href="/trail-mates" className="flex items-center gap-2.5 px-4 py-2.5 text-sm transition-colors hover:bg-[var(--bg-card-hover)]" style={{ color: "var(--text-secondary)" }}>
                        <UsersRound className="w-4 h-4" />
                        Trail Mates
                        {waiting > 0 && <span className="ml-auto min-w-5 h-5 px-1.5 rounded-full bg-[#ff5100] text-[#1c1814] text-[11px] font-bold flex items-center justify-center" aria-label={`${waiting} waiting`}>{waiting}</span>}
                      </Link>
                    )}
                    <Link href="/settings" className="flex items-center gap-2.5 px-4 py-2.5 text-sm transition-colors hover:bg-[var(--bg-card-hover)]" style={{ color: "var(--text-secondary)" }}>
                      <Settings className="w-4 h-4" />
                      Settings
                    </Link>
                    {user.role === "operator" && (
                      <Link href="/auth/operator-dashboard" className="flex items-center gap-2.5 px-4 py-2.5 text-sm transition-colors hover:bg-[var(--bg-card-hover)]" style={{ color: "var(--text-secondary)" }}>
                        <LayoutDashboard className="w-4 h-4" />
                        Operator Dashboard
                      </Link>
                    )}
                    <button
                      onClick={handleLogout}
                      className="w-full flex items-center gap-2.5 px-4 py-2.5 text-sm transition-colors hover:bg-[var(--bg-card-hover)]"
                      style={{ color: "var(--text-tertiary)", borderTop: "1px solid var(--border-subtle)" }}
                    >
                      <LogOut className="w-4 h-4" />
                      Log out
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <>
                <Link href={loginHref(pathname)} className="text-xs font-medium px-3 py-1.5 rounded-lg whitespace-nowrap transition-colors duration-200" style={{ color: isTransparent ? "rgba(255,255,255,0.85)" : "var(--nav-text)" }}>
                  Log in
                </Link>
                <Link
                  href={signupHref(pathname)}
                  className="group flex items-center gap-2.5 pl-4 pr-1.5 py-1.5 rounded-full hover:-translate-y-0.5 transition-all duration-200"
                  style={{ background: "#ff5100", boxShadow: "0 4px 14px rgba(255,81,0,0.3)" }}
                >
                  <span className="text-[#1c1814] text-xs font-semibold whitespace-nowrap">Sign up</span>
                  <span className="w-6 h-6 rounded-full bg-black/20 group-hover:bg-black/30 flex items-center justify-center transition-colors shrink-0">
                    <ArrowRight className="w-3 h-3 text-[#1c1814]" />
                  </span>
                </Link>
              </>
            )}
          </div>

          {/* Theme toggle (mobile only) */}
          <div className="flex items-center gap-1 lg:hidden">
            <ThemeToggleButton />

          {/* Mobile toggle */}
          <button
            onClick={() => setMenuOpen(!menuOpen)}
            className="relative lg:hidden p-2 rounded-lg transition-colors"
            style={{ color: isTransparent ? "#fff" : "var(--text-primary)" }}
            aria-label="Toggle menu"
            aria-expanded={menuOpen}
          >
            <span className="block transition-all duration-300" style={{ transform: menuOpen ? "rotate(90deg)" : "rotate(0deg)" }}>
              {menuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </span>
            {waiting > 0 && !menuOpen && <span className="absolute top-1.5 right-1.5 w-2.5 h-2.5 rounded-full bg-[#ff5100]" />}
          </button>
          </div>
        </div>
      </div>

      {/* Mobile menu */}
      <div
        className={`lg:hidden overflow-y-auto transition-all duration-300 ease-out ${menuOpen ? "opacity-100 translate-y-0" : "opacity-0 -translate-y-2 pointer-events-none"}`}
        style={{ maxHeight: menuOpen ? "calc(100dvh - 64px)" : 0 }}
        aria-hidden={!menuOpen || undefined}
        inert={!menuOpen || undefined}
      >
        <div className="px-4 pt-3 pb-5 space-y-3" style={{ background: "var(--bg-surface)", borderTop: "1px solid var(--border-subtle)" }}>
          {/* Search first: it's the quickest way anywhere */}
          <button
            onClick={() => setSearchOpen(true)}
            className="w-full flex items-center gap-2.5 h-11 px-3.5 rounded-xl text-sm text-left"
            style={{ color: "var(--text-tertiary)", background: "var(--bg-surface-2)", border: "1px solid var(--border-subtle)" }}
          >
            <Search className="w-4 h-4" />
            Search adventures, places, guides
          </button>

          {/* The sections, as tiles: what each is, at a glance */}
          <div className="grid grid-cols-2 gap-2">
            {navLinks.map((link) => {
              const on = isActiveLink(pathname, link.href);
              const Icon = link.icon;
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  aria-current={on ? "page" : undefined}
                  className="flex items-center gap-2.5 p-2.5 rounded-xl transition-colors"
                  style={{ background: on ? "rgba(255,81,0,0.1)" : "var(--bg-surface-2)", border: `1px solid ${on ? "rgba(255,81,0,0.4)" : "var(--border-subtle)"}` }}
                >
                  <span className="w-9 h-9 rounded-lg grid place-items-center shrink-0" style={{ background: on ? "#ff5100" : "rgba(255,81,0,0.1)", color: on ? "#1c1814" : "var(--accent-ink)" }}>
                    <Icon className="w-4 h-4" />
                  </span>
                  <span className="min-w-0 text-[14px] font-semibold leading-tight truncate" style={{ color: "var(--text-primary)" }}>{link.label}</span>
                </Link>
              );
            })}
          </div>

          {/* Mobile wishlist row */}
          {savedList.length > 0 && (
            <Link href={`/explore?saved=${savedList.map(a => a.slug).join(",")}`} onClick={() => setMenuOpen(false)}
              className="flex items-center gap-2 py-3 px-3 rounded-xl transition-colors hover:bg-[var(--bg-card-hover)]"
              style={{ borderBottom: "1px solid var(--border-subtle)" }}>
              <Heart className="w-4 h-4 fill-[#ff5100] shrink-0" style={{ color: "var(--accent-ink)" }} />
              <span className="text-sm font-medium flex-1" style={{ color: "var(--text-secondary)" }}>
                Wishlist
              </span>
              <span className="w-5 h-5 rounded-full bg-[#ff5100] text-[#1c1814] text-[11px] font-bold flex items-center justify-center">
                {savedList.length}
              </span>
            </Link>
          )}

          {/* Mobile compare row */}
          {selected.length > 0 && (
            <button
              onClick={() => { setMenuOpen(false); openDrawer(); }}
              className="w-full flex items-center gap-2 py-3 px-3 rounded-xl transition-colors hover:bg-[var(--bg-card-hover)]"
              style={{ borderBottom: "1px solid var(--border-subtle)" }}>
              <GitCompareArrows className="w-4 h-4 shrink-0" style={{ color: "var(--accent-ink)" }} />
              <span className="text-sm font-medium flex-1 text-left" style={{ color: "var(--text-secondary)" }}>
                Compare
              </span>
              <span className="w-5 h-5 rounded-full bg-[#ff5100] text-[#1c1814] text-[11px] font-bold flex items-center justify-center">
                {selected.length}
              </span>
            </button>
          )}

          {user ? (
            <div className="pt-2 space-y-1">
              <div className="flex items-center gap-3 px-3 py-3" style={{ borderBottom: "1px solid var(--border-subtle)" }}>
                <div className="w-8 h-8 shrink-0">
                  <NavAvatar fallback={user.name[0].toUpperCase()} role={user.role} />
                </div>
                <div>
                  <p className="text-sm font-medium" style={{ color: "var(--text-primary)" }}>{user.name}</p>
                  <p className="text-xs" style={{ color: "var(--text-tertiary)" }}>{user.email}</p>
                </div>
              </div>
              {user.role === "admin" && (
                <Link href="/admin" className="flex items-center gap-2 py-3 px-3 text-sm font-medium text-purple-400 hover:bg-[var(--bg-card-hover)] rounded-xl transition-colors">
                  <Shield className="w-4 h-4" />Admin Dashboard
                </Link>
              )}
              <Link href="/profile" className="flex items-center gap-2 py-3 px-3 text-sm font-medium rounded-xl transition-colors" style={{ color: "var(--text-secondary)" }}>
                <User className="w-4 h-4" />Profile
              </Link>
              {user.role !== "operator" && (
                      <Link href="/trail-mates" className="flex items-center gap-2 py-3 px-3 text-sm font-medium rounded-xl transition-colors" style={{ color: "var(--text-secondary)" }}>
                        <UsersRound className="w-4 h-4" />
                        Trail Mates
                        {waiting > 0 && <span className="ml-auto min-w-5 h-5 px-1.5 rounded-full bg-[#ff5100] text-[#1c1814] text-[11px] font-bold flex items-center justify-center" aria-label={`${waiting} waiting`}>{waiting}</span>}
                      </Link>
                    )}
              <Link href="/settings" className="flex items-center gap-2 py-3 px-3 text-sm font-medium rounded-xl transition-colors" style={{ color: "var(--text-secondary)" }}>
                <Settings className="w-4 h-4" />Settings
              </Link>
              {user.role === "operator" && (
                <Link href="/auth/operator-dashboard" className="flex items-center gap-2 py-3 px-3 text-sm font-medium rounded-xl transition-colors" style={{ color: "var(--text-secondary)" }}>
                  <LayoutDashboard className="w-4 h-4" />Operator Dashboard
                </Link>
              )}
              <button onClick={handleLogout} className="w-full flex items-center gap-2 py-3 px-3 text-sm font-medium rounded-xl transition-colors" style={{ color: "var(--text-tertiary)" }}>
                <LogOut className="w-4 h-4" />Log out
              </button>
            </div>
          ) : (
            <div className="pt-2 flex flex-col gap-2">
              <Link href={loginHref(pathname)} className="block w-full text-center font-semibold py-3 rounded-xl transition-colors text-sm" style={{ border: "1px solid var(--border-default)", color: "var(--text-primary)" }}>
                Log in
              </Link>
              <Link href={signupHref(pathname)} className="block w-full text-center bg-[#ff5100] hover:bg-[#ff7d47] text-[#1c1814] font-semibold py-3 rounded-xl transition-colors text-sm">
                Sign up
              </Link>
            </div>
          )}
        </div>
      </div>

      <SearchModal open={searchOpen} onClose={() => setSearchOpen(false)} />
    </nav>
  );
}
