"use client";

import { kmAway } from "@/lib/utils";
import { useEffect, useRef, useState } from "react";
import { useTheme } from "next-themes";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ArrowRight, ChevronDown, Download, Play } from "lucide-react";
import FlyTrail from "@/app/map/FlyTrail";
import { track } from "@/lib/analytics";
import type { Adventure } from "@/lib/data";
import { getACE, computeDifficulty, difficultyLabel } from "@/lib/ace";
import { haversineKm } from "@/lib/geo";
import { typeIconSvg } from "@/lib/mapMarkerIcons";
import { BASE_LAYERS, BASE_KEY, LIGHT_BASE, createBaseLayer, loadLeaflet, type LayerKey } from "@/app/map/mapShared";
import { lineBetweenKm, NO_GPX_NOTE, NO_TRACK, TRAIL_END_NOTES, trailRoute, trailWalkKm, type Trail } from "@/lib/trails/shared";

interface Props {
  current: Adventure;
  nearby: Adventure[];
  /** The adventure's mapped trail: drawn on the map, with its GPX download under it */
  trail?: Trail | null;
  /** Phones: a shorter map, one-line header and download row, and the nearby list folded away */
  compact?: boolean;
}

const DIFF_COLORS: Record<string, string> = {
  Easy: "#10b981",
  Moderate: "#38bdf8",
  Hard: "#a78bfa",
  Advanced: "#ff5100",
  Extreme: "#ef4444",
};

export default function NearbyAdventuresMap({ current, nearby, trail, compact = false }: Props) {
  const mapRef = useRef<HTMLDivElement>(null);
  const mapInstanceRef = useRef<import("leaflet").Map | null>(null);
  // With a trail the map opens on it; "Region" pulls back to show the nearby adventures too
  const [view, setView] = useState<"trail" | "region">("trail");
  const [listOpen, setListOpen] = useState(!compact);
  const boundsRef = useRef<{ trail?: import("leaflet").LatLngBounds; region?: import("leaflet").LatLngBounds }>({});
  const { resolvedTheme } = useTheme();
  // resolvedTheme is unknown to the server — stay in a fixed default until
  // mounted so the first client render matches the server's HTML, then
  // switch to the real theme (see ThemeToggleButton for the same pattern).
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  const isDark = mounted && resolvedTheme !== "light";
  const router = useRouter();
  // Map or satellite, remembered across pages; mapGen ticks each time the map is (re)built
  const [base, setBase] = useState<LayerKey>("map");
  useEffect(() => { try { if (localStorage.getItem(BASE_KEY) === "satellite") setBase("satellite"); } catch {} }, []);
  const [mapGen, setMapGen] = useState(0);

  // Leaflet and its tiles load only once the map is about to scroll into view
  const [nearView, setNearView] = useState(false);
  useEffect(() => {
    const el = mapRef.current;
    if (!el || nearView) return;
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) setNearView(true); }, { rootMargin: "300px" });
    io.observe(el);
    return () => io.disconnect();
  }, [nearView]);

  useEffect(() => {
    if (!nearView || !mapRef.current) return;
    const el = mapRef.current;
    let cancelled = false;

    // The same Leaflet as the Adventure Map, so the MapLibre bridge attaches to one copy
    loadLeaflet().then((L) => {
      if (cancelled || !mapRef.current) return;

      const container = mapRef.current as HTMLElement & { _leaflet_id?: number };
      if (container._leaflet_id) {
        mapInstanceRef.current?.remove();
        mapInstanceRef.current = null;
        container._leaflet_id = undefined;
      }
      if (mapInstanceRef.current) return;


      delete (L.Icon.Default.prototype as unknown as Record<string, unknown>)._getIconUrl;
      L.Icon.Default.mergeOptions({
        iconRetinaUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png",
        iconUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png",
        shadowUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png",
      });

      let style = document.getElementById("ttt-nearby-map-style") as HTMLStyleElement | null;
      if (!style) {
        style = document.createElement("style");
        style.id = "ttt-nearby-map-style";
        document.head.appendChild(style);
      }
      style.textContent = `
        .ttt-nearby-map .leaflet-control-zoom a {
          background: ${isDark ? "rgba(9,16,31,0.9)" : "rgba(255,255,255,0.92)"} !important;
          border-color: ${isDark ? "rgba(255,255,255,0.1)" : "rgba(15,23,31,0.12)"} !important;
          color: ${isDark ? "rgba(255,255,255,0.7)" : "rgba(15,23,31,0.65)"} !important;
        }
        .ttt-nearby-map .leaflet-control-zoom a:hover {
          background: rgba(255,81,0,0.25) !important;
          color: #ff7d47 !important;
        }
        .ttt-marker-glow {
          filter: drop-shadow(0 0 3px var(--glow)) drop-shadow(0 0 ${isDark ? 9 : 5}px var(--glow));
          transition: transform 0.15s ease-out;
        }
        .ttt-nearby-map .leaflet-marker-icon {
          cursor: pointer;
        }
        .ttt-nearby-map .leaflet-marker-icon:hover .ttt-marker-glow {
          transform: scale(1.18);
        }
        .ttt-marker-pulse {
          position: absolute;
          inset: 0;
          border-radius: 9999px;
          animation: ttt-marker-pulse-anim 2.4s cubic-bezier(0.4,0,0.6,1) infinite;
        }
        @keyframes ttt-marker-pulse-anim {
          0% { transform: scale(0.5); opacity: 0.6; }
          100% { transform: scale(2.6); opacity: 0; }
        }
        .ttt-nearby-tooltip {
          background: ${isDark ? "rgba(4,7,14,0.92)" : "rgba(255,255,255,0.97)"} !important;
          border: 1px solid ${isDark ? "rgba(255,255,255,0.14)" : "rgba(15,23,31,0.12)"} !important;
          color: ${isDark ? "#fff" : "#1c1814"} !important;
          font-family: sans-serif !important;
          font-size: 11px !important;
          font-weight: 600 !important;
          padding: 4px 9px !important;
          border-radius: 8px !important;
          box-shadow: 0 4px 14px rgba(0,0,0,0.25) !important;
        }
        .ttt-nearby-tooltip::before {
          border-top-color: ${isDark ? "rgba(4,7,14,0.92)" : "rgba(255,255,255,0.97)"} !important;
        }
        .ttt-nearby-map .leaflet-control-attribution {
          display: none;
          background: ${isDark ? "rgba(9,16,31,0.88)" : "rgba(255,255,255,0.94)"} !important;
          color: ${isDark ? "rgba(255,255,255,0.6)" : "rgba(15,23,31,0.6)"} !important;
          font-size: 9.5px !important;
          line-height: 1.4;
          padding: 3px 8px !important;
          margin: 0 6px 4px 0 !important;
          border-radius: 8px;
          max-width: 92%;
        }
        .ttt-nearby-map.ttt-credits-open .leaflet-control-attribution { display: block; }
        .ttt-credit-btn {
          width: 20px; height: 20px; margin: 0 6px 6px 0 !important;
          border-radius: 9999px; display: flex; align-items: center; justify-content: center;
          font: italic 600 11px/1 Georgia, serif; cursor: pointer;
          background: ${isDark ? "rgba(9,16,31,0.75)" : "rgba(255,255,255,0.88)"};
          color: ${isDark ? "rgba(255,255,255,0.7)" : "rgba(15,23,31,0.65)"};
          border: 1px solid ${isDark ? "rgba(255,255,255,0.14)" : "rgba(15,23,31,0.14)"};
        }
        .ttt-credit-btn:hover, .ttt-nearby-map.ttt-credits-open .ttt-credit-btn { color: #ff5100; border-color: rgba(255,81,0,0.5); }
        .ttt-nearby-map .leaflet-control-attribution a {
          color: ${isDark ? "rgba(255,255,255,0.7)" : "rgba(15,23,31,0.75)"} !important;
        }
      `;

      const map = L.map(mapRef.current, {
        zoomControl: false,
        scrollWheelZoom: false,
        attributionControl: false,
        maxZoom: 16,
      });
      mapInstanceRef.current = map;
      // OSM / OpenFreeMap credits (the licences require them) sit behind a small ⓘ in
      // the corner: tap to show, tap again to hide. Leaflet stacks bottom controls
      // upward in the order added, so the button goes in first and the credit opens above it.
      const mapEl = mapRef.current;
      const CreditToggle = L.Control.extend({
        onAdd() {
          const btn = L.DomUtil.create("button", "ttt-credit-btn");
          btn.type = "button";
          btn.textContent = "i";
          btn.setAttribute("aria-label", "Map credits");
          btn.setAttribute("aria-expanded", "false");
          L.DomEvent.disableClickPropagation(btn);
          L.DomEvent.on(btn, "click", () => {
            const open = mapEl.classList.toggle("ttt-credits-open");
            btn.setAttribute("aria-expanded", String(open));
          });
          return btn;
        },
      });
      new CreditToggle({ position: "bottomright" }).addTo(map);
      const credits = L.control.attribution({ position: "bottomright", prefix: false }).addTo(map);
      if (trail) credits.addAttribution("Trail: © OpenStreetMap contributors, via BRouter");

      // The base map goes on in its own effect, so Map ⇄ Satellite doesn't rebuild the rest
      setMapGen((g) => g + 1);

      function makeIcon(color: string, size: number, type: string, isActive = false) {
        const iconSize = Math.round(size * 0.42);
        const svgIcon = typeIconSvg(type, iconSize, "white");
        const html = `<div style="position:relative;width:${size}px;height:${size}px;display:flex;align-items:center;justify-content:center;">
          ${isActive ? `<span class="ttt-marker-pulse" style="background:${color};"></span>` : ""}
          <div class="ttt-marker-glow" style="--glow:${color};position:relative;width:${isActive ? 22 : 16}px;height:${isActive ? 22 : 16}px;border-radius:50%;background:${color};display:flex;align-items:center;justify-content:center;border:2px solid #fff;box-shadow:inset 0 1px 0 rgba(255,255,255,0.35);">
            ${svgIcon}
          </div>
        </div>`;
        return L.divIcon({
          html,
          className: "",
          iconSize: [size, size],
          iconAnchor: [size / 2, size / 2],
          popupAnchor: [0, -(size / 2) - 4],
        });
      }

      // The trail, when there is one, stands in for this adventure's own pin
      if (trail) {
        const pts = trail.line.map(([la, lo]) => [la, lo] as [number, number]);
        L.polyline(pts, { color: isDark ? "#000" : "#fff", weight: 6, opacity: 0.55, interactive: false }).addTo(map);
        const line = L.polyline(pts, { color: "#ff5100", weight: 3.5, opacity: 1, interactive: false }).addTo(map);
        // Days that leave the main line (another way down): the same orange, it is the walk too
        (trail.detours ?? []).forEach((dt) => {
          L.polyline(dt.line.map(([la, lo]) => [la, lo] as [number, number]), { color: "#ff5100", weight: 3.5, opacity: 0.9 })
            .bindTooltip(`${dt.from} → ${dt.to} · ${dt.km} km, a different way from the main line`, { sticky: true, opacity: 0.95, className: "ttt-nearby-tooltip" }).addTo(map);
        });
        // Side trips: out and back from a camp, dashed teal, named as side trips
        (trail.sideTrips ?? []).forEach((s) => {
          const sp = s.line.map(([la, lo]) => [la, lo] as [number, number]);
          L.polyline(sp, { color: isDark ? "#000" : "#fff", weight: 5, opacity: 0.5, interactive: false }).addTo(map);
          L.polyline(sp, { color: "#0e7c86", weight: 3, opacity: 1, dashArray: "6 5" })
            .bindTooltip(`Side trip: ${s.name} · ${s.km} km each way from ${s.from}, out and back`, { sticky: true, opacity: 0.95, className: "ttt-nearby-tooltip" }).addTo(map);
        });
        // Road stretches between treks (a circuit): dashed blue, said so
        (trail.drives ?? []).forEach((d) => {
          const seg = lineBetweenKm(trail.line, d.fromKm, d.toKm);
          if (seg.length < 2) return;
          L.polyline(seg, { color: "#3b82f6", weight: 3.5, opacity: 1, dashArray: "8 6" })
            .bindTooltip(`By road: ${d.from} → ${d.to} · ${Math.round(d.toKm - d.fromKm)} km`, { sticky: true, opacity: 0.95, className: "ttt-nearby-tooltip" }).addTo(map);
        });
        // Unmapped stretches: drawn over the line in white dashes, and said so
        const unmapped = [
          ...(trail.unmapped ?? []).map((u) => ({ u, l: trail.line, where: `km ${u.fromKm.toFixed(1)}–${u.toKm.toFixed(1)}` })),
          ...(trail.sideTrips ?? []).flatMap((s) => (s.unmapped ?? []).map((u) => ({ u, l: s.line, where: `on the side trip to ${s.name}` }))),
          ...(trail.detours ?? []).flatMap((s) => (s.unmapped ?? []).map((u) => ({ u, l: s.line, where: `${s.from} → ${s.to}` }))),
        ];
        unmapped.forEach(({ u, l, where }) => {
          const seg = lineBetweenKm(l, u.fromKm, u.toKm);
          if (seg.length < 2) return;
          L.polyline(seg, { color: "#fff", weight: 3.5, opacity: 0.95, dashArray: "2 6" })
            .bindTooltip(`${NO_TRACK} (${where}): drawn as a straight line`, { sticky: true, opacity: 0.95, className: "ttt-nearby-tooltip" }).addTo(map);
        });
        // An 18px dot inside a 32px clear square, so the stop is easy to tap without looking bigger
        const stop = (label: string, bg: string) => L.divIcon({
          className: "",
          html: `<div style="width:32px;height:32px;display:flex;align-items:center;justify-content:center"><div style="width:18px;height:18px;border-radius:50%;background:${bg};border:2px solid #fff;color:#fff;font:700 9.5px/14px system-ui,sans-serif;text-align:center;box-shadow:0 1px 4px rgba(0,0,0,.45)">${label}</div></div>`,
          iconSize: [32, 32],
          iconAnchor: [16, 16],
        });
        trail.stops.forEach((st, i) => {
          // title names the marker for screen readers (Leaflet gives it role="button")
          L.marker([st.lat, st.lng], { icon: stop(String(i + 1), i === 0 ? "#16a34a" : "#ff5100"), zIndexOffset: 900, title: `Stop ${i + 1}: ${st.name}, km ${st.km}` })
            .bindTooltip(`${st.name} · km ${st.km}${st.ele != null ? ` · ${st.ele.toLocaleString("en-IN")} m` : ""}`, { direction: "top", offset: [0, -10], opacity: 0.95, className: "ttt-nearby-tooltip" })
            .addTo(map);
        });
        trail.side.forEach((st) => {
          L.marker([st.lat, st.lng], { icon: stop("▲", "#0e7c86"), zIndexOffset: 900, title: `Side trip: ${st.name}` })
            .bindTooltip(`${st.name} (side trip)${st.ele != null ? ` · ${st.ele.toLocaleString("en-IN")} m` : ""}`, { direction: "top", offset: [0, -10], opacity: 0.95, className: "ttt-nearby-tooltip" })
            .addTo(map);
        });
        boundsRef.current.trail = line.getBounds();
      } else {
        const currentMarker = L.marker([current.lat, current.lng], {
          icon: makeIcon("#ff5100", 36, current.type, true),
          zIndexOffset: 1000,
          title: `${current.name} (this adventure)`,
        }).addTo(map);

        currentMarker.bindTooltip(`${current.name} · You are here`, {
          direction: "top",
          offset: [0, -22],
          opacity: 0.95,
          className: "ttt-nearby-tooltip",
        });
      }

      const allPoints: [number, number][] = [[current.lat, current.lng]];

      nearby.forEach((a) => {
        const diff = computeDifficulty(getACE(a));
        const color = DIFF_COLORS[diff] ?? "#38bdf8";
        const km = Math.round(haversineKm(current.lat, current.lng, a.lat, a.lng));
        const marker = L.marker([a.lat, a.lng], {
          icon: makeIcon(color, 32, a.type),
          title: `${a.name}, ${kmAway(km).toLowerCase()}. Open its page`,
        }).addTo(map);

        marker.bindTooltip(`${a.name} · ${km} km`, {
          direction: "top",
          offset: [0, -16],
          opacity: 0.95,
          className: "ttt-nearby-tooltip",
        });

        marker.on("click", () => router.push(`/experiences/${a.slug}`));

        allPoints.push([a.lat, a.lng]);
      });

      if (trail) boundsRef.current.region = L.latLngBounds(allPoints).extend(boundsRef.current.trail!);
      else if (allPoints.length > 1) boundsRef.current.region = L.latLngBounds(allPoints);
      const start = trail ? boundsRef.current.trail : boundsRef.current.region;
      if (start) map.fitBounds(start, { padding: [28, 28], maxZoom: trail ? 13 : 10 });
      else map.setView([current.lat, current.lng], 9);

      L.control.zoom({ position: "bottomright" }).addTo(map);
    });

    return () => {
      cancelled = true;
      if (mapInstanceRef.current) {
        mapInstanceRef.current.remove();
        mapInstanceRef.current = null;
      }
      if (el) {
        (el as HTMLElement & { _leaflet_id?: number })._leaflet_id = undefined;
      }
    };
  }, [current, nearby, trail, isDark, router, nearView]);

  // OpenStreetMap via OpenFreeMap, as on the Adventure Map (its dark style with hillshade in dark
  // mode, the light "positron" style in light mode), or satellite imagery
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map) return;
    const cfg = base === "satellite" ? BASE_LAYERS.satellite : isDark ? BASE_LAYERS.map : LIGHT_BASE;
    let stale = false, layer: import("leaflet").Layer | null = null;
    loadLeaflet().then((L) => createBaseLayer(L, cfg)).then((l) => {
      if (stale || mapInstanceRef.current !== map) return;
      layer = l;
      map.setMaxZoom(cfg.maxZoom);
      l.addTo(map);
    });
    return () => {
      stale = true;
      if (layer && mapInstanceRef.current === map) map.removeLayer(layer);
    };
  }, [mapGen, base, isDark]);

  function pickBase(b: LayerKey) {
    setBase(b);
    try { localStorage.setItem(BASE_KEY, b); } catch {}
  }

  function show(v: "trail" | "region") {
    setView(v);
    const b = boundsRef.current[v];
    if (b) mapInstanceRef.current?.flyToBounds(b, { padding: [28, 28], maxZoom: v === "trail" ? 13 : 10, duration: 0.8 });
  }

  return (
    <div
      className="rounded-2xl overflow-hidden"
      style={{ border: "1px solid var(--border-default)", background: "var(--bg-surface)" }}
    >
      {/* Header — same small-caps label + plain line as the booking card */}
      {compact ? (
        <div className="px-4 py-2.5 flex items-baseline justify-between gap-2">
          <p className="text-[12px] tracking-[0.1em] lowercase" style={{ color: "var(--text-secondary)", fontVariant: "small-caps" }}>{trail ? "trail map" : "nearby"}</p>
          <p className="text-[12.5px] tabular-nums" style={{ color: "var(--text-secondary)" }}>
            {trail ? <>{trailRoute(trail)} · {trailWalkKm(trail)} km</> : <>{nearby.length} adventures</>}
          </p>
        </div>
      ) : (
        <div className="px-4 pt-3 pb-2.5">
          <p className="text-[12px] tracking-[0.1em] lowercase" style={{ color: "var(--text-secondary)", fontVariant: "small-caps" }}>{trail ? "the trail and nearby" : "nearby"}</p>
          <p className="text-[14px] font-medium" style={{ color: "var(--text-primary)" }}>
            {trail ? <>{trailRoute(trail)}, {trailWalkKm(trail)} km in all · {nearby.length} adventures nearby</> : <>{nearby.length} adventures in the region</>}
          </p>
        </div>
      )}

      {/* Map. Leaflet stacks its layers up to 1000; "isolate" keeps them inside this box, so they
          never cover the bottom menu or the sticky section tabs while scrolling */}
      <div className="relative isolate">
        <div ref={mapRef} className={`ttt-nearby-map w-full ${compact ? "h-52" : trail ? "h-72" : "h-44"}`} style={{ background: isDark ? "#0e0c0b" : "#e5e3dc" }} />
        {trail && (
          <div className="absolute top-2 left-2 z-[500] flex rounded-lg overflow-hidden text-[11px] font-semibold shadow" role="group" aria-label="Map view">
            {(["trail", "region"] as const).map((v) => (
              <button key={v} type="button" onClick={() => show(v)} aria-pressed={view === v}
                className="px-2.5 h-7 capitalize transition-colors"
                style={view === v ? { background: "#ff5100", color: "#1c1814" } : { background: isDark ? "rgba(9,16,31,0.85)" : "rgba(255,255,255,0.92)", color: isDark ? "rgba(255,255,255,0.75)" : "rgba(15,23,31,0.7)" }}>
                {v}
              </button>
            ))}
          </div>
        )}
        <div className="absolute top-2 right-2 z-[500] flex rounded-lg overflow-hidden text-[11px] font-semibold shadow" role="group" aria-label="Map style">
          {(["map", "satellite"] as const).map((b) => (
            <button key={b} type="button" onClick={() => pickBase(b)} aria-pressed={base === b}
              className="px-2.5 h-7 capitalize transition-colors"
              style={base === b ? { background: "#ff5100", color: "#1c1814" } : { background: isDark ? "rgba(9,16,31,0.85)" : "rgba(255,255,255,0.92)", color: isDark ? "rgba(255,255,255,0.75)" : "rgba(15,23,31,0.7)" }}>
              {b}
            </button>
          ))}
        </div>
        <div
          className="absolute inset-0 pointer-events-none"
          style={{ boxShadow: `inset 0 0 20px 0px rgba(0,0,0,${isDark ? 0.35 : 0.1})` }}
        />
        {/* The same trail in 3D, from the map that shows it */}
        {trail && (
          <FlyTrail name={current.name} trail={trail} onOpen={() => track("fly_trail_open", { slug: current.slug, from: "adventure_map" })}
            className="absolute bottom-3 left-3 z-[500] inline-flex items-center gap-1.5 h-9 px-3.5 rounded-xl text-[12.5px] font-bold text-white transition-[filter] hover:brightness-110"
            style={{ background: "linear-gradient(135deg,#ff5100,#ff7d47)", boxShadow: "0 6px 20px -6px rgba(255,81,0,0.7), 0 2px 8px rgba(0,0,0,0.3)" }}>
            <Play className="w-3.5 h-3.5 fill-current" /> Fly the trail in 3D
          </FlyTrail>
        )}
      </div>

      {/* Take the trail offline */}
      {trail && compact && (
        <div className="px-4 py-2.5 flex items-center gap-3" style={{ borderTop: "1px solid var(--border-subtle)" }}>
          <a href={`/experiences/${current.slug}/trail.gpx`} download={`${current.slug}-trail-to-tides.gpx`}
            className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-lg text-[12.5px] font-bold text-[#1c1814] shrink-0" style={{ background: "#ff5100" }}>
            <Download className="w-3.5 h-3.5" />GPX
          </a>
          <p className="text-[12px] leading-snug" style={{ color: "var(--text-secondary)" }}>
            For offline use: <Link href={`/adventurepedia/offline-maps?trek=${current.slug}`} className="font-semibold text-[#ff5100]">offline guide</Link>
          </p>
        </div>
      )}
      {trail && !compact && (
        <div className="px-4 py-3 space-y-2" style={{ borderTop: "1px solid var(--border-subtle)" }}>
          <a href={`/experiences/${current.slug}/trail.gpx`} download={`${current.slug}-trail-to-tides.gpx`}
            className="flex items-center justify-center gap-2 h-10 rounded-xl text-[13px] font-bold text-[#1c1814] transition-colors hover:brightness-110" style={{ background: "#ff5100" }}>
            <Download className="w-4 h-4" />Download trail (GPX)
          </a>
          <p className="text-[12px] leading-snug" style={{ color: "var(--text-secondary)" }}>
            No signal? Your GPS still works.{" "}
            <Link href={`/adventurepedia/offline-maps?trek=${current.slug}`} className="inline-flex items-center min-h-11 -my-3 font-semibold text-[#ff5100] hover:underline underline-offset-2 whitespace-nowrap">Take this trail offline →</Link>
          </p>
        </div>
      )}

      {/* Where accurate GPS data stops short of the trek, or a trek has none at all */}
      {trail && TRAIL_END_NOTES[current.slug] && (
        <p className="px-4 pb-3 text-[12px] leading-snug" style={{ color: "var(--text-secondary)" }}>{TRAIL_END_NOTES[current.slug]}</p>
      )}
      {!trail && current.type === "Trekking" && (
        <p className="px-4 py-3 text-[12px] leading-snug" style={{ borderTop: "1px solid var(--border-subtle)", color: "var(--text-secondary)" }}>{NO_GPX_NOTE}</p>
      )}

      {/* List (folded away on phones until asked for) */}
      {compact && nearby.length > 0 && (
        <button type="button" onClick={() => setListOpen((o) => !o)} aria-expanded={listOpen}
          className="w-full flex items-center justify-between px-4 h-10 text-[12.5px] font-semibold" style={{ borderTop: "1px solid var(--border-subtle)", color: "var(--text-secondary)" }}>
          {nearby.length} adventures nearby
          <ChevronDown className={`w-4 h-4 transition-transform ${listOpen ? "rotate-180" : ""}`} />
        </button>
      )}
      {listOpen && <div className="divide-y" style={{ borderTop: "1px solid var(--border-subtle)", borderColor: "var(--border-subtle)" }}>
        {nearby.slice(0, 4).map((a) => {
          const diff = computeDifficulty(getACE(a));
          const color = DIFF_COLORS[diff] ?? "#38bdf8";
          const km = Math.round(haversineKm(current.lat, current.lng, a.lat, a.lng));
          return (
            <Link
              key={a.id}
              href={`/experiences/${a.slug}`}
              className="flex items-center gap-3 px-4 py-2 hover:bg-black/[0.03] dark:hover:bg-white/[0.03] transition-colors group"
            >
              <div className="w-1.5 h-1.5 rounded-full shrink-0" style={{ background: color }} />
              <div className="flex-1 min-w-0">
                <p className="text-[13px] font-medium truncate leading-tight group-hover:text-[#ff5100] transition-colors" style={{ color: "var(--text-primary)" }}>{a.name}</p>
                <p className="text-[12px] leading-tight mt-0.5" style={{ color: "var(--text-secondary)" }}>{difficultyLabel(a)} · {a.type}</p>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                <span className="text-[12px] tabular-nums" style={{ color: "var(--text-secondary)" }}>{km} km</span>
                <ArrowRight className="w-3 h-3 text-black/20 dark:text-white/15 group-hover:text-black/50 dark:group-hover:text-white/40 transition-colors" />
              </div>
            </Link>
          );
        })}
      </div>}
    </div>
  );
}
