"use client";

import { difficultyLabel } from "@/lib/ace";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import type L from "leaflet";
import type { GeoJsonObject } from "geojson";
import { adventures as allAdventures, type Adventure, type Month } from "@/lib/data";
import { lineBetweenKm, NO_TRACK, type Trail } from "@/lib/trails/shared";
import { typeIconSvg } from "@/lib/mapMarkerIcons";
import imageLoader from "@/lib/imageLoader";
import {
  BASE_LAYERS, LIGHT_BASE, createBaseLayer, INDIA_CENTER, INDIA_ZOOM, INDIA_BOUNDS, loadLeaflet, inSeason, esc,
  difficultyOf, difficultyColor, priceFrom, verifiedOperators,
  type Fit, type LayerKey,
} from "./mapShared";
import { inr } from "@/lib/utils";

// The Leaflet side of the map. Leaflet owns the DOM inside this div; React state comes in
// through props and is pushed onto layers and marker icons in effects.

export interface UserPhoto {
  id: string;
  slug: string;
  url: string;
  caption: string;
  created_at: string;
  lat: number;
  lng: number;
  adventureName: string;
}

export interface CompletedAdventure { adv: Adventure; date: string }

/** Imperative handles the page uses (search results, list clicks, Compass, Reset) */
export interface MapApi {
  flyTo: (lat: number, lng: number, zoom?: number) => void;
  focus: (slug: string) => void;
  fitTo: (slugs: string[]) => void;
  reset: () => void;
  placePin: (lat: number, lng: number, name: string) => void;
  /** Frames the drawn trail again in the map that's left visible (after a panel opens or closes) */
  frameTrail: () => void;
}

/** Screen space the overlays cover, so focusing and "in view" use the map you can actually see */
export interface Insets { left: number; bottom: number; top?: number }

interface Props {
  adventures: Adventure[];
  fits: Map<string, Fit | null>;
  month: Month | null;
  picks: Set<string>;
  selected: string | null;
  /** The selected adventure's trail, when it has one: drawn on the map and framed */
  trail: Trail | null;
  /** A list row under the pointer: its pin lights up */
  hovered: string | null;
  wishlist: Set<string>;
  insets: Insets;
  /** Near me's centre: your location, or a city you picked (name) */
  nearMe: { lat: number; lng: number; name?: string | null } | null;
  /** Near me radius in km, drawn as a ring around you */
  radiusKm: number | null;
  userPhotos: UserPhoto[];
  completed: CompletedAdventure[];
  /** The base map: the dark map or satellite imagery */
  base: LayerKey;
  /** The site is in its light theme: the map style is the light one */
  light?: boolean;
  apiRef: React.MutableRefObject<MapApi | null>;
  onSelect: (slug: string) => void;
  onViewChange: (inView: Set<string>) => void;
}

const TROPHY_SVG = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#1a1200" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6"/><path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18"/><path d="M4 22h16"/><path d="M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22"/><path d="M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22"/><path d="M18 2H6v7a6 6 0 0 0 12 0V2Z"/></svg>`;

// Module-level cache for the India outline (survives re-mounts)
let indiaGeoCache: GeoJsonObject | null = null;

// Pins are coloured by difficulty (the same colours as the cards), so the map reads as a
// heatmap of how hard each region is; the icon inside still says what kind of adventure it is.
function pinHtml(a: Adventure, s: { fit: Fit | null | undefined; off: boolean; pick: boolean; selected: boolean; hovered: boolean; saved: boolean }) {
  const c = difficultyColor(difficultyOf(a));
  const cls = ["tm-pin", s.fit ? "has-fit" : "", s.off ? "off" : "", s.pick ? "pick" : "", s.selected ? "sel" : "", s.hovered ? "hov" : ""].filter(Boolean).join(" ");
  return `<div class="${cls}" style="--g:${c};--glow:${c}73;--ring:${s.fit?.bucket.color ?? "transparent"}">
    <span class="tm-pin-core">${typeIconSvg(a.type, 13, "#ffffff")}</span>
    ${s.saved ? '<span class="tm-pin-saved"></span>' : ""}
  </div>`;
}

const DIFFICULTY_BY_LEVEL = ["Easy", "Moderate", "Hard", "Advanced", "Extreme"];

// Hovering a pin shows a small card, so the map can be scanned without opening each one
function peekHtml(a: Adventure) {
  const diff = difficultyOf(a);
  const price = priceFrom(a);
  const v = verifiedOperators(a).length;
  return `<div class="tm-peek">
    <img src="${esc(imageLoader({ src: a.heroImage, width: 160 }))}" alt="" loading="lazy" />
    <div class="tm-peek-body">
      <b>${esc(a.name)}</b>
      <span>${esc(a.type)} · ${esc(a.durationDays)} · <em style="color:${difficultyColor(diff)}">${esc(difficultyLabel(a))}</em></span>
      <span class="tm-peek-foot">${price !== null ? `from <strong>${inr(price)}</strong>` : ""}${v ? `<i>✓ ${v} checked ${v === 1 ? "listing" : "listings"}</i>` : ""}</span>
    </div>
  </div>`;
}

export default function MapCanvas(props: Props) {
  // onSelect and onViewChange are read through `live` by Leaflet handlers bound once
  const { adventures: advs, fits, month, picks, selected, trail, hovered, wishlist, insets, nearMe, radiusKm, userPhotos, completed, apiRef } = props;
  const router = useRouter();
  const elRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const leafletRef = useRef<typeof L | null>(null);
  const clusterRef = useRef<L.LayerGroup | null>(null);
  const markersRef = useRef<Map<string, L.Marker>>(new Map());
  const tileRefs = useRef<L.Layer[]>([]);
  const tileToken = useRef(0);
  const photoRef = useRef<L.LayerGroup | null>(null);
  const placeRef = useRef<L.LayerGroup | null>(null);
  const meRef = useRef<L.LayerGroup | null>(null);
  const trophyRef = useRef<L.LayerGroup | null>(null);
  const trailRef = useRef<L.LayerGroup | null>(null);
  const trailBoundsRef = useRef<import("leaflet").LatLngBounds | null>(null);
  /** Slug of the pin currently taken out of its cluster */
  const loose = useRef<string | null>(null);
  /** The map has loaded: effects that need it run again once it has */
  const [ready, setReady] = useState(false);

  // Latest props for Leaflet event handlers, which are bound once
  const live = useRef(props);
  live.current = props;

  // ── Helpers that need the live map ──────────────────────────────────────────

  function visibleBounds(map: L.Map, leaflet: typeof L): L.LatLngBounds {
    const size = map.getSize();
    const { left, bottom, top = 0 } = live.current.insets;
    const nw = map.containerPointToLatLng(leaflet.point(Math.min(left, size.x - 40), Math.min(top, size.y - 80)));
    const se = map.containerPointToLatLng(leaflet.point(size.x, Math.max(40, size.y - bottom)));
    return leaflet.latLngBounds(nw, se);
  }

  function reportView() {
    const map = mapRef.current, leaflet = leafletRef.current;
    if (!map || !leaflet) return;
    const b = visibleBounds(map, leaflet);
    live.current.onViewChange(new Set(live.current.adventures.filter((a) => b.contains([a.lat, a.lng])).map((a) => a.slug)));
  }

  /** Centre a point in the part of the map the overlays leave uncovered */
  function centreOn(lat: number, lng: number, zoom: number) {
    const map = mapRef.current, leaflet = leafletRef.current;
    if (!map || !leaflet) return;
    const { left, bottom, top = 0 } = live.current.insets;
    const p = map.project([lat, lng], zoom).subtract(leaflet.point(left / 2, (top - bottom) / 2));
    map.flyTo(map.unproject(p, zoom), zoom, { duration: 1 });
  }

  /** All of India, inside the part of the map the panel and sheet leave uncovered */
  function fitIndia(animate: boolean) {
    const map = mapRef.current;
    if (!map) return;
    const { left, bottom, top = 0 } = live.current.insets;
    const opts = { paddingTopLeft: [left + 16, top + 16] as [number, number], paddingBottomRight: [16, bottom + 16] as [number, number] };
    if (animate) map.flyToBounds(INDIA_BOUNDS, { ...opts, duration: 1.1 });
    else map.fitBounds(INDIA_BOUNDS, opts);
  }

  function iconFor(a: Adventure) {
    const p = live.current;
    const leaflet = leafletRef.current!;
    return leaflet.divIcon({
      className: "",
      html: pinHtml(a, {
        fit: p.fits.get(a.slug),
        off: !inSeason(a, p.month),
        pick: p.picks.has(a.slug),
        selected: p.selected === a.slug,
        hovered: p.hovered === a.slug,
        saved: p.wishlist.has(a.slug),
      }),
      iconSize: [34, 34],
      iconAnchor: [17, 17],
    });
  }

  // ── Imperative API ──────────────────────────────────────────────────────────

  useEffect(() => {
    apiRef.current = {
      flyTo: (lat, lng, zoom = 10) => centreOn(lat, lng, zoom),
      focus: (slug) => {
        // From the whole catalogue: an adventure opened from search may not be on the map until the next render
        const a = allAdventures.find((x) => x.slug === slug);
        const map = mapRef.current;
        if (!a || !map) return;
        centreOn(a.lat, a.lng, Math.max(map.getZoom(), 8));
      },
      fitTo: (slugs) => {
        const map = mapRef.current, leaflet = leafletRef.current;
        const pts = live.current.adventures.filter((a) => slugs.includes(a.slug)).map((a) => [a.lat, a.lng] as [number, number]);
        if (!map || !leaflet || !pts.length) return;
        const { left, bottom, top = 0 } = live.current.insets;
        map.flyToBounds(leaflet.latLngBounds(pts), {
          paddingTopLeft: [left + 60, top + 60], paddingBottomRight: [60, bottom + 60], maxZoom: 8, duration: 1.1,
        });
      },
      reset: () => fitIndia(true),
      frameTrail: () => {
        const map = mapRef.current, b = trailBoundsRef.current;
        if (!map || !b) return;
        const { left, bottom, top = 0 } = live.current.insets;
        map.flyToBounds(b, { paddingTopLeft: [left + 40, top + 40], paddingBottomRight: [40, bottom + 40], maxZoom: 13, duration: 0.8 });
      },
      placePin: (lat, lng, name) => {
        const leaflet = leafletRef.current, layer = placeRef.current;
        if (!leaflet || !layer) return;
        layer.clearLayers();
        const icon = leaflet.divIcon({ className: "", html: '<div class="tm-place"></div>', iconSize: [18, 18], iconAnchor: [9, 9] });
        leaflet.marker([lat, lng], { icon })
          .bindTooltip(esc(name), { direction: "top", offset: [0, -10], className: "tm-tip", permanent: true })
          .addTo(layer);
      },
    };
  });

  // ── Create the map once ─────────────────────────────────────────────────────

  useEffect(() => {
    const container = elRef.current;
    if (!container) return;
    const markers = markersRef.current;
    let cancelled = false;
    loadLeaflet().then((leaflet) => {
      if (cancelled || !container) return;
      leafletRef.current = leaflet;
      const map = leaflet.map(container, {
        // maxZoom up front: the cluster layer needs it before any tiles are added
        center: INDIA_CENTER, zoom: INDIA_ZOOM, minZoom: 4, maxZoom: 16,
        zoomControl: false, attributionControl: false, zoomSnap: 0.5,
      });
      leaflet.control.zoom({ position: "topright" }).addTo(map);
      // Map credits (required by OSM, OpenFreeMap and OpenTopoMap) behind a small ⓘ under the
      // zoom buttons, as on the adventure page's Nearby map: tap to show, tap again to hide.
      // Top right because the bottom corners hold the compare tray and, on phones, the results
      // sheet; Leaflet stacks top controls downward, so the credit opens below the button.
      const CreditToggle = leaflet.Control.extend({
        onAdd() {
          const btn = leaflet.DomUtil.create("button", "tm-credit-btn");
          btn.type = "button";
          btn.textContent = "i";
          btn.setAttribute("aria-label", "Map credits");
          btn.setAttribute("aria-expanded", "false");
          leaflet.DomEvent.disableClickPropagation(btn);
          leaflet.DomEvent.on(btn, "click", () => {
            const open = container.classList.toggle("tm-credits-open");
            btn.setAttribute("aria-expanded", String(open));
          });
          return btn;
        },
      });
      new CreditToggle({ position: "topright" }).addTo(map);
      leaflet.control.attribution({ position: "topright", prefix: false }).addTo(map);
      mapRef.current = map;
      setReady(true);
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const cluster = (leaflet as any).markerClusterGroup({
        maxClusterRadius: 44,
        spiderfyOnMaxZoom: true,
        showCoverageOnHover: false,
        // Handled below, so the zoom keeps the pins clear of the panel, the sheet and the edges
        zoomToBoundsOnClick: false,
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        iconCreateFunction: (c: any) => {
          const n = c.getChildCount();
          // On a phone's whole-India view neighbouring clusters can sit ~50 px apart, close enough
          // for full-size bubbles' glows to run together, so they shrink there. Phones and desktops
          // both open India at zoom 5, so it's the map's width that tells them apart.
          const small = map.getSize().x < 640 && map.getZoom() < 6;
          const size = small ? (n >= 20 ? 32 : 28) : n >= 20 ? 44 : 38;
          // The ring takes the average difficulty inside, so the zoomed-out map still reads as a difficulty map
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          const levels: number[] = c.getAllChildMarkers().map((m: any) => m.options.level ?? 3);
          const avg = Math.round(levels.reduce((s, l) => s + l, 0) / Math.max(1, levels.length));
          const ring = difficultyColor(DIFFICULTY_BY_LEVEL[avg - 1] ?? "Hard");
          // Leaflet copies the title onto the marker, so screen readers hear more than a bare number
          c.options.title = `${n} adventures here, zoom in`;
          return leaflet.divIcon({ className: "", html: `<div class="tm-cluster" style="width:${size}px;height:${size}px;--ring:${ring}${small ? ";font-size:11px" : ""}" aria-hidden="true">${n}</div>`, iconSize: [size, size], iconAnchor: [size / 2, size / 2] });
        },
      });
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      cluster.on("clusterclick", (e: any) => {
        const c = e.layer, b: L.LatLngBounds = c.getBounds();
        const { left, bottom, top = 0 } = live.current.insets;
        const opts = { paddingTopLeft: [left + 48, top + 48] as [number, number], paddingBottomRight: [48, bottom + 48] as [number, number] };
        // Pins on one spot, or already as close as the map goes: fan them out instead
        if (b.getNorthEast().equals(b.getSouthWest()) || map.getZoom() >= map.getMaxZoom() || map.getBoundsZoom(b, false, leaflet.point(left + 96, top + bottom + 96)) <= map.getZoom()) c.spiderfy();
        else map.flyToBounds(b, { ...opts, duration: 0.8 });
      });
      map.addLayer(cluster);
      // Icons are made once per cluster and reused; redraw them after a zoom so the bubble size
      // follows the zoom the map settled at (the first ones are drawn before India is fitted)
      map.on("zoomend", () => cluster.refreshClusters());
      clusterRef.current = cluster;
      photoRef.current = leaflet.layerGroup().addTo(map);
      trophyRef.current = leaflet.layerGroup().addTo(map);
      trailRef.current = leaflet.layerGroup().addTo(map);
      placeRef.current = leaflet.layerGroup().addTo(map);
      meRef.current = leaflet.layerGroup().addTo(map);

      const outline = (data: GeoJsonObject) =>
        leaflet.geoJSON(data, { style: { color: "#ffffff", weight: 1, opacity: 0.22, fillColor: "#ff5100", fillOpacity: 0.025 }, interactive: false }).addTo(map);
      if (indiaGeoCache) outline(indiaGeoCache);
      else fetch("/india-boundary.geojson").then((r) => r.json()).then((d) => { indiaGeoCache = d; if (mapRef.current === map) outline(d); }).catch(() => {});

      map.on("moveend", reportView);
      map.on("resize", reportView);

      setTiles();
      buildMarkers();
      fitIndia(false);
      reportView();
    });
    return () => {
      cancelled = true;
      mapRef.current?.remove();
      mapRef.current = null;
      clusterRef.current = null;
      markers.clear();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ── Tiles ───────────────────────────────────────────────────────────────────

  // The dark Default style, or satellite imagery
  function setTiles() {
    const map = mapRef.current, leaflet = leafletRef.current;
    if (!map || !leaflet) return;
    const cfg = live.current.base === "map" && live.current.light ? LIGHT_BASE : BASE_LAYERS[live.current.base];
    // The vector style loads MapLibre first, so only the latest request wins
    const token = ++tileToken.current;
    createBaseLayer(leaflet, cfg).then((base) => {
      if (token !== tileToken.current || mapRef.current !== map) return;
      tileRefs.current.forEach((t) => map.removeLayer(t));
      map.setMaxZoom(cfg.maxZoom);
      tileRefs.current = [base];
      base.addTo(map);
    });
  }


  // ── Adventure pins ──────────────────────────────────────────────────────────

  function buildMarkers() {
    const leaflet = leafletRef.current, cluster = clusterRef.current, map = mapRef.current;
    if (!leaflet || !cluster || !map) return;
    cluster.clearLayers();
    // A pin pulled out of its cluster for the selection is on the map directly
    markersRef.current.forEach((m) => { if (map.hasLayer(m)) map.removeLayer(m); });
    markersRef.current.clear();
    loose.current = null;
    // Adventures that share a start point (EBC and EBC + Gokyo, the Spiti ride and cycle) would
    // stack into one unclickable pin: fan each repeat out a little (~2 km) around the first
    const atSpot = new Map<string, number>();
    for (const a of live.current.adventures) {
      // level: 1 (Easy) to 5 (Extreme), read by the cluster icon
      const opts = { icon: iconFor(a), riseOnHover: true, level: DIFFICULTY_BY_LEVEL.indexOf(difficultyOf(a)) + 1 || 3 } as L.MarkerOptions;
      const spot = `${a.lat.toFixed(4)},${a.lng.toFixed(4)}`;
      const n = atSpot.get(spot) ?? 0;
      atSpot.set(spot, n + 1);
      const angle = n * 2.4; // golden-angle steps, so three or more don't line up
      const pos: [number, number] = n === 0 ? [a.lat, a.lng] : [a.lat + 0.018 * Math.sin(angle), a.lng + 0.018 * Math.cos(angle)];
      const m = leaflet.marker(pos, opts)
        .bindTooltip(peekHtml(a), { direction: "top", offset: [0, -18], className: "tm-tip tm-tip-peek", opacity: 1 });
      m.on("click", () => live.current.onSelect(a.slug));
      // Pins are buttons to a screen reader: give each its adventure's name
      m.on("add", () => m.getElement()?.setAttribute("aria-label", `${a.name}, ${difficultyLabel(a)}`));
      cluster.addLayer(m);
      markersRef.current.set(a.slug, m);
    }
  }

  useEffect(() => { setTiles(); }, [props.base, props.light]);

  // The set of pins changes: rebuild. Only their look changes: swap icons in place.
  useEffect(() => { buildMarkers(); reportView(); }, [advs]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    for (const a of advs) {
      const m = markersRef.current.get(a.slug);
      if (!m || !leafletRef.current) continue;
      m.setIcon(iconFor(a));
      m.setZIndexOffset(selected === a.slug || hovered === a.slug ? 1000 : picks.has(a.slug) ? 500 : inSeason(a, month) ? 0 : -500);
    }
  }, [fits, month, picks, selected, hovered, wishlist]); // eslint-disable-line react-hooks/exhaustive-deps

  // A hovered row whose pin is folded into a cluster lights up that cluster instead
  const hovCluster = useRef<HTMLElement | null>(null);
  useEffect(() => {
    hovCluster.current?.classList.remove("hov");
    hovCluster.current = null;
    const m = hovered ? markersRef.current.get(hovered) : null;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const parent = m && (clusterRef.current as any)?.getVisibleParent?.(m);
    if (parent && parent !== m) {
      const el = (parent as L.Marker).getElement()?.querySelector<HTMLElement>(".tm-cluster") ?? null;
      el?.classList.add("hov");
      hovCluster.current = el;
    }
  }, [hovered]);

  // The selected pin leaves its cluster so it's always on show; it goes back when deselected
  useEffect(() => {
    const map = mapRef.current, cluster = clusterRef.current;
    if (!map || !cluster) return;
    if (loose.current && loose.current !== selected) {
      const m = markersRef.current.get(loose.current);
      if (m) { map.removeLayer(m); cluster.addLayer(m); }
      loose.current = null;
    }
    if (selected && loose.current !== selected) {
      const m = markersRef.current.get(selected);
      if (m) { cluster.removeLayer(m); m.addTo(map); loose.current = selected; }
    }
  }, [selected, advs]);

  // Overlays covering a different share of the map change what "in view" means
  useEffect(() => { reportView(); }, [insets.left, insets.bottom]); // eslint-disable-line react-hooks/exhaustive-deps

  // ── You are here ────────────────────────────────────────────────────────────

  // The ring follows the radius slider as it moves; the camera reframes it once the slider rests
  const ringFly = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => {
    const leaflet = leafletRef.current, layer = meRef.current;
    if (!leaflet || !layer) return;
    layer.clearLayers();
    if (ringFly.current) clearTimeout(ringFly.current);
    if (!nearMe) return;
    if (radiusKm) {
      const ring = leaflet.circle([nearMe.lat, nearMe.lng], {
        radius: radiusKm * 1000, color: "var(--tm-sky)", weight: 1.5, opacity: 0.7, dashArray: "4 6",
        fillColor: "var(--tm-sky)", fillOpacity: 0.06, interactive: false,
      }).addTo(layer);
      // Frame the whole ring in the uncovered part of the map
      ringFly.current = setTimeout(() => {
        const map = mapRef.current;
        const { left, bottom, top = 0 } = live.current.insets;
        map?.flyToBounds(ring.getBounds(), { paddingTopLeft: [left + 24, top + 24], paddingBottomRight: [24, bottom + 24], duration: 0.9 });
      }, 350);
    }
    const icon = leaflet.divIcon({ className: "", html: '<div class="tm-me"><i></i></div>', iconSize: [22, 22], iconAnchor: [11, 11] });
    leaflet.marker([nearMe.lat, nearMe.lng], { icon, zIndexOffset: 2000 })
      .bindTooltip(nearMe.name ? esc(nearMe.name) : "You are here", { direction: "top", offset: [0, -10], className: "tm-tip" })
      .addTo(layer);
  }, [nearMe, radiusKm]);

  // ── The selected adventure's trail ──────────────────────────────────────────
  // Drawn under the pins, drawn on from the start, with numbered stops; the view frames it
  // in the part of the map the panels leave uncovered.

  useEffect(() => {
    const map = mapRef.current, leaflet = leafletRef.current, layer = trailRef.current;
    if (!map || !leaflet || !layer) return;
    layer.clearLayers();
    trailBoundsRef.current = null;
    if (!trail) return;
    const pts = trail.line.map(([la, lo]) => [la, lo] as [number, number]);
    leaflet.polyline(pts, { color: "#000", weight: 7, opacity: 0.5, interactive: false }).addTo(layer);
    const line = leaflet.polyline(pts, { color: "#ff5100", weight: 4, opacity: 1, interactive: false, className: "tm-trail" }).addTo(layer);

    const stopIcon = (label: string, cls = "") => leaflet.divIcon({ className: "", html: `<div class="tm-stop ${cls}">${label}</div>`, iconSize: [18, 18], iconAnchor: [9, 9] });
    trail.stops.forEach((st, i) => {
      leaflet.marker([st.lat, st.lng], { icon: stopIcon(String(i + 1), i === 0 ? "start" : ""), zIndexOffset: -100 })
        .bindTooltip(`<b>${esc(st.name)}</b><span>km ${st.km}${st.ele != null ? ` · ${st.ele.toLocaleString("en-IN")} m` : ""}</span>`, { direction: "top", offset: [0, -10], className: "tm-tip" })
        .addTo(layer);
    });
    // Days that leave the main line, side trips (dashed teal) and unmapped stretches (white dashes)
    (trail.detours ?? []).forEach((dt) => {
      leaflet.polyline(dt.line.map(([la, lo]) => [la, lo] as [number, number]), { color: "#ff5100", weight: 4, opacity: 0.9 })
        .bindTooltip(`<b>${esc(dt.from)} → ${esc(dt.to)}</b><span>${dt.km} km, a different way from the main line</span>`, { sticky: true, className: "tm-tip" }).addTo(layer);
    });
    (trail.sideTrips ?? []).forEach((s) => {
      const sp = s.line.map(([la, lo]) => [la, lo] as [number, number]);
      leaflet.polyline(sp, { color: "#000", weight: 6, opacity: 0.4, interactive: false }).addTo(layer);
      leaflet.polyline(sp, { color: "#0e7c86", weight: 3.5, opacity: 1, dashArray: "6 5" })
        .bindTooltip(`<b>Side trip: ${esc(s.name)}</b><span>${s.km} km each way from ${esc(s.from)}, out and back</span>`, { sticky: true, className: "tm-tip" }).addTo(layer);
    });
    // Road stretches between treks (a circuit): dashed blue, said so
    (trail.drives ?? []).forEach((d) => {
      const seg = lineBetweenKm(trail.line, d.fromKm, d.toKm);
      if (seg.length > 1) leaflet.polyline(seg, { color: "#3b82f6", weight: 4, opacity: 1, dashArray: "8 6" })
        .bindTooltip(`<b>By road: ${esc(d.from)} → ${esc(d.to)}</b><span>${Math.round(d.toKm - d.fromKm)} km by road between the treks</span>`, { sticky: true, className: "tm-tip" }).addTo(layer);
    });
    [
      ...(trail.unmapped ?? []).map((u) => ({ u, l: trail.line, where: `km ${u.fromKm.toFixed(1)}–${u.toKm.toFixed(1)}` })),
      ...(trail.sideTrips ?? []).flatMap((s) => (s.unmapped ?? []).map((u) => ({ u, l: s.line, where: `side trip to ${s.name}` }))),
      ...(trail.detours ?? []).flatMap((s) => (s.unmapped ?? []).map((u) => ({ u, l: s.line, where: `${s.from} → ${s.to}` }))),
    ].forEach(({ u, l, where }) => {
      const seg = lineBetweenKm(l, u.fromKm, u.toKm);
      if (seg.length > 1) leaflet.polyline(seg, { color: "#fff", weight: 4, opacity: 0.95, dashArray: "2 7" })
        .bindTooltip(`<b>${NO_TRACK}</b><span>${esc(where)}: drawn as a straight line</span>`, { sticky: true, className: "tm-tip" }).addTo(layer);
    });
    trail.side.forEach((st) => {
      leaflet.marker([st.lat, st.lng], { icon: stopIcon("▲", "side"), zIndexOffset: -100 })
        .bindTooltip(`<b>${esc(st.name)}</b><span>Side trip${st.ele != null ? ` · ${st.ele.toLocaleString("en-IN")} m` : ""}</span>`, { direction: "top", offset: [0, -10], className: "tm-tip" })
        .addTo(layer);
    });

    trailBoundsRef.current = line.getBounds();
    const { left, bottom, top = 0 } = live.current.insets;
    map.flyToBounds(line.getBounds(), { paddingTopLeft: [left + 40, top + 40], paddingBottomRight: [40, bottom + 40], maxZoom: 13, duration: 1.1 });

    // Draw the line on after the camera arrives, unless the visitor prefers less motion
    const path = line.getElement() as SVGPathElement | undefined;
    if (path && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      const draw = () => {
        const len = path.getTotalLength();
        path.style.transition = "none";
        path.style.strokeDasharray = `${len}`;
        path.style.strokeDashoffset = `${len}`;
        path.getBoundingClientRect();
        path.style.transition = "stroke-dashoffset 1.6s ease-in-out";
        path.style.strokeDashoffset = "0";
        // The dash is sized to the line at this zoom; a zoom redraws it at another length and would
        // leave part of it hidden. So the line ends whole when the animation does, or at any zoom.
        const whole = () => { path.style.transition = ""; path.style.strokeDasharray = ""; path.style.strokeDashoffset = ""; };
        path.addEventListener("transitionend", whole, { once: true });
        map.once("zoomstart", whole);
      };
      map.once("moveend", draw);
    }
    // ready: a trail that arrives before the map has loaded (an adventure opened from a link) is
    // drawn and framed once it has
  }, [trail, ready]);

  // ── Trip photos ─────────────────────────────────────────────────────────────

  useEffect(() => {
    const leaflet = leafletRef.current, layer = photoRef.current;
    if (!leaflet || !layer) return;
    layer.clearLayers();
    for (const photo of userPhotos) {
      const alt = esc(photo.caption || photo.adventureName);
      const icon = leaflet.divIcon({
        className: "",
        html: `<div class="tm-photo"><img src="${esc(imageLoader({ src: photo.url, width: 96 }))}" alt="${alt}" /></div>`,
        iconSize: [44, 44], iconAnchor: [22, 22],
      });
      const html = `<div class="tm-pop">
          <img src="${esc(imageLoader({ src: photo.url, width: 480 }))}" alt="${alt}" />
          <div class="tm-pop-body">
            <b>${esc(photo.adventureName)}</b>
            ${photo.caption ? `<span>${esc(photo.caption)}</span>` : ""}
            <button data-nav="/experiences/${esc(photo.slug)}">See the adventure →</button>
          </div>
        </div>`;
      const m = leaflet.marker([photo.lat, photo.lng], { icon }).bindPopup(html, { className: "tm-popup", maxWidth: 240, minWidth: 240 });
      // Popups are raw HTML outside React; route through Next's router instead of a full reload
      m.on("popupopen", () => {
        const el = m.getPopup()?.getElement()?.querySelector<HTMLElement>("[data-nav]");
        if (el) el.onclick = () => router.push(el.dataset.nav!);
      });
      layer.addLayer(m);
    }
  }, [userPhotos, router]);

  // ── Adventure Passport: completed adventures as gold trophies ───────────────

  useEffect(() => {
    const leaflet = leafletRef.current, layer = trophyRef.current;
    if (!leaflet || !layer) return;
    layer.clearLayers();
    for (const { adv, date } of completed) {
      const dateStr = new Date(date + "T00:00:00").toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
      const icon = leaflet.divIcon({ className: "", html: `<div class="tm-trophy">${TROPHY_SVG}</div>`, iconSize: [34, 34], iconAnchor: [17, 17] });
      const m = leaflet.marker([adv.lat, adv.lng], { icon, zIndexOffset: 1500 })
        .bindTooltip(`<b>${esc(adv.name)}</b><span>Completed ${dateStr}</span>`, { direction: "top", offset: [0, -16], className: "tm-tip" });
      m.on("click", () => live.current.onSelect(adv.slug));
      layer.addLayer(m);
    }
  }, [completed]);

  return (
    <>
      <div ref={elRef} className="tm-map w-full h-full" />
      <style>{MAP_CSS}</style>
    </>
  );
}

const MAP_CSS = `
  .tm-map { background: var(--tm-page); }
  /* Leaflet's corner controls (zoom, ⓘ, credits) sit under the page's own overlays, so menus
     like Map style open over them instead of the ⓘ poking through */
  .tm-map .leaflet-top, .tm-map .leaflet-bottom { z-index: 990; }
  /* Map credits: hidden behind the ⓘ until tapped, then small and quiet, but readable */
  .tm-map .leaflet-control-attribution { display: none; background: rgba(var(--tm-bg),0.82) !important; color: rgba(var(--tm-ink),0.55) !important; font-size: 9.5px !important; line-height: 1.4; padding: 3px 8px !important; border-radius: 8px; margin: 6px 12px 0 0 !important; max-width: min(70vw, 420px); text-align: right; }
  .tm-map.tm-credits-open .leaflet-control-attribution { display: block; }
  .tm-map .leaflet-control-attribution a { color: rgba(var(--tm-ink),0.75) !important; }
  .tm-credit-btn { width: 20px; height: 20px; margin: 8px 12px 0 0 !important; border-radius: 9999px; display: flex; align-items: center; justify-content: center;
    font: italic 600 11px/1 Georgia, serif; cursor: pointer; background: rgba(var(--tm-bg),0.6); color: rgba(var(--tm-ink),0.6); border: 1px solid rgba(var(--tm-ink),0.14); }
  .tm-credit-btn:hover, .tm-map.tm-credits-open .tm-credit-btn { color: #ff5100; border-color: rgba(255,81,0,0.5); }
  /* Small to look at, finger-sized to tap */
  .tm-credit-btn { position: relative; }
  .tm-credit-btn::after { content: ""; position: absolute; inset: -12px; }
  /* Phones and tablets: the filter dock and Layers button cover the top-right corner, so sit below them */
  @media (max-width: 1023px) { .tm-credit-btn { margin-top: 108px !important; } }

  .tm-pin { position: relative; width: 34px; height: 34px; display: grid; place-items: center; transition: transform .25s cubic-bezier(.2,1.4,.4,1), opacity .35s, filter .35s; }
  .tm-pin-core { width: 26px; height: 26px; border-radius: 50%; display: grid; place-items: center;
                 /* a light sheen only, so the white icon keeps its contrast */
                 background: radial-gradient(circle at 35% 30%, color-mix(in srgb, var(--g) 82%, #fff), var(--g) 70%);
                 box-shadow: 0 0 0 2px rgba(var(--tm-bg),0.92), 0 0 16px var(--glow), 0 4px 10px rgba(0,0,0,0.55); }
  .tm-pin.has-fit::before { content: ""; position: absolute; inset: 0; border-radius: 50%; border: 2.5px solid var(--ring); box-shadow: 0 0 10px color-mix(in srgb, var(--ring) 60%, transparent); }
  .tm-pin:hover, .tm-pin.sel, .tm-pin.hov { transform: scale(1.22); }
  .tm-pin.hov .tm-pin-core { box-shadow: 0 0 0 2px rgba(var(--tm-ink),0.85), 0 0 24px var(--glow), 0 4px 12px rgba(0,0,0,0.6); }
  .tm-pin.off.hov { opacity: 0.9; filter: none; }
  .tm-pin.sel .tm-pin-core { box-shadow: 0 0 0 2px #fff, 0 0 22px var(--glow), 0 4px 12px rgba(0,0,0,0.6); }
  .tm-pin.off { opacity: 0.32; filter: grayscale(0.85); }
  .tm-pin.off:hover, .tm-pin.off.sel { opacity: 0.9; filter: none; }
  /* Compass picks breathe an orange halo */
  .tm-pin.pick::after { content: ""; position: absolute; inset: -6px; border-radius: 50%; border: 2px solid var(--tm-orange); animation: tmPick 1.8s ease-out infinite; }
  @keyframes tmPick { from { transform: scale(0.8); opacity: 0.9; } to { transform: scale(1.6); opacity: 0; } }
  .tm-pin-saved { position: absolute; top: 1px; right: 1px; width: 9px; height: 9px; border-radius: 50%; background: #ff5100; box-shadow: 0 0 0 1.5px var(--tm-page); }

  /* Clusters: dark glass with a warm ring, so they group pins without shouting over the map */
  .tm-cluster { border-radius: 50%; display: grid; place-items: center; color: #fff; font: 800 12.5px var(--font-dm-sans, 'DM Sans'), sans-serif;
                background: radial-gradient(circle at 35% 30%, rgba(40,44,50,0.96), rgba(17,20,24,0.96));
                border: 2px solid var(--ring, var(--tm-peach));
                box-shadow: 0 0 0 5px color-mix(in srgb, var(--ring, var(--tm-peach)) 16%, transparent), 0 0 18px color-mix(in srgb, var(--ring, var(--tm-peach)) 40%, transparent), 0 6px 18px rgba(0,0,0,0.55);
                transition: transform .2s; }
  .tm-cluster:hover { transform: scale(1.08); }
  .tm-cluster.hov { transform: scale(1.18); border-color: #fff; box-shadow: 0 0 0 6px rgba(var(--tm-ink),0.15), 0 0 26px rgba(255,154,102,0.6), 0 6px 18px rgba(0,0,0,0.55); }

  .tm-me { position: relative; width: 22px; height: 22px; }
  .tm-me::before { content: ""; position: absolute; inset: 0; border-radius: 50%; background: rgba(56,189,248,0.35); animation: tmPulse 2s ease-out infinite; }
  .tm-me i { position: absolute; inset: 5px; border-radius: 50%; background: var(--tm-sky); border: 2px solid #fff; }
  @keyframes tmPulse { from { transform: scale(0.6); opacity: 0.8; } to { transform: scale(2.3); opacity: 0; } }
  .tm-stop { width: 18px; height: 18px; border-radius: 50%; background: #ff5100; border: 2px solid #fff; color: #fff; font: 700 9.5px/14px system-ui, sans-serif; text-align: center; box-shadow: 0 1px 5px rgba(0,0,0,0.5); }
  .tm-stop.start { background: #16a34a; }
  .tm-stop.side { background: #0e7c86; font-size: 8px; }
  .tm-place { width: 18px; height: 18px; border-radius: 50%; background: var(--tm-sky); border: 3px solid #fff; box-shadow: 0 0 0 6px rgba(56,189,248,0.25), 0 3px 10px rgba(0,0,0,0.5); }
  .tm-trophy { width: 34px; height: 34px; border-radius: 50%; display: grid; place-items: center; background: linear-gradient(135deg,#f7cd3a,#eab308);
               box-shadow: 0 0 0 2px #fff, 0 0 18px rgba(234,179,8,0.6); }
  .tm-photo { width: 44px; height: 44px; border-radius: 50%; overflow: hidden; border: 3px solid #ff5100; box-shadow: 0 4px 12px rgba(0,0,0,0.5); }
  .tm-photo img, .tm-pop img { width: 100%; height: 100%; object-fit: cover; display: block; }

  .tm-tip { background: rgba(var(--tm-bg),0.94) !important; border: 1px solid rgba(var(--tm-ink),0.12) !important; color: rgb(var(--tm-fg)) !important; border-radius: 10px !important;
            padding: 6px 10px !important; box-shadow: 0 8px 24px rgba(0,0,0,0.45) !important; font: 600 11px var(--font-dm-sans, 'DM Sans'), sans-serif !important; }
  .tm-tip b { display: block; font-size: 12px; }
  .tm-tip span { display: block; color: rgba(var(--tm-ink),0.5); font-weight: 500; margin-top: 1px; }
  .tm-tip::before { border-top-color: rgba(var(--tm-bg),0.94) !important; }
  .tm-tip-peek { padding: 0 !important; overflow: hidden; border-radius: 14px !important; }
  .tm-peek { display: flex; width: 250px; }
  .tm-peek img { width: 74px; height: 78px; object-fit: cover; flex-shrink: 0; }
  .tm-peek-body { min-width: 0; padding: 8px 10px; display: flex; flex-direction: column; justify-content: center; gap: 2px; white-space: normal; }
  .tm-peek-body b { font-size: 12.5px; line-height: 1.25; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
  .tm-peek-body span { font-size: 10.5px; color: rgba(var(--tm-ink),0.5); margin: 0; }
  .tm-peek-body em { font-style: normal; font-weight: 700; }
  .tm-peek-foot { display: flex; gap: 8px; align-items: baseline; margin-top: 2px !important; }
  .tm-peek-foot strong { color: #fff; font-size: 12px; }
  .tm-peek-foot i { font-style: normal; color: var(--tm-mint); font-weight: 600; margin-left: 2px; }

  .tm-popup .leaflet-popup-content-wrapper { padding: 0; border-radius: 16px; overflow: hidden; background: var(--tm-card); border: 1px solid rgba(var(--tm-ink),0.1); box-shadow: 0 20px 50px rgba(0,0,0,0.55); }
  .tm-popup .leaflet-popup-content { margin: 0; width: 240px !important; }
  .tm-popup .leaflet-popup-tip-container { display: none; }
  .tm-pop img { height: 140px; }
  .tm-pop-body { padding: 10px 12px 12px; font-family: var(--font-dm-sans, 'DM Sans'), sans-serif; color: #fff; }
  .tm-pop-body b { display: block; font-size: 13px; }
  .tm-pop-body span { display: block; font-size: 11px; color: rgba(var(--tm-ink),0.5); margin-top: 2px; }
  .tm-pop-body button { margin-top: 10px; width: 100%; padding: 8px; border-radius: 10px; border: 0; cursor: pointer; color: #fff; font-weight: 700; font-size: 11px; background: linear-gradient(135deg,#ff5100,var(--tm-orange)); }

  .tm-map .leaflet-control-zoom { border: 1px solid rgba(var(--tm-ink),0.1) !important; border-radius: 12px !important; overflow: hidden; box-shadow: 0 8px 24px var(--tm-shadow, rgba(0,0,0,0.45)) !important; margin-top: 12px !important; margin-right: 12px !important; }
  .tm-map .leaflet-control-zoom a { background: rgba(var(--tm-bg),0.92) !important; color: rgba(var(--tm-ink),0.75) !important; border: 0 !important; width: 32px !important; height: 32px !important; line-height: 32px !important; }
  .tm-map .leaflet-control-zoom a:hover { background: rgba(255,81,0,0.25) !important; color: rgb(var(--tm-fg)) !important; }
  .tm-map .leaflet-control-zoom-in { border-bottom: 1px solid rgba(var(--tm-ink),0.08) !important; }

  @media (prefers-reduced-motion: reduce) { .tm-pin.pick::after, .tm-me::before { animation: none; } }
`;
