"use client";

import { preconnect, preload } from "react-dom";
import { LEAFLET_CSS, CLUSTER_CSS, LEAFLET_JS, CLUSTER_JS, MAPLIBRE_CSS, MAPLIBRE_JS, BRIDGE_JS, DARK_STYLE, PLANET_TILEJSON } from "./mapAssets";

/**
 * Asks for the map's files up front. A client component on purpose: called from the server page,
 * these hints travel with the prefetch of every link to /map, so the home page and others
 * downloaded the whole map library for a map nobody had opened.
 */
export default function MapPreloads() {
  // The map loads in a chain (Leaflet, then its clusters, then MapLibre, its bridge, the style and
  // the tile index), each step waiting on the last. Asking for every file up front lets them all
  // download at once; the loaders then find them already here.
  for (const href of [LEAFLET_CSS, CLUSTER_CSS, MAPLIBRE_CSS]) preload(href, { as: "style" });
  for (const href of [LEAFLET_JS, CLUSTER_JS, MAPLIBRE_JS, BRIDGE_JS]) preload(href, { as: "script" });
  // MapLibre fetches these itself (cross-origin, without credentials)
  for (const href of [DARK_STYLE, PLANET_TILEJSON]) preload(href, { as: "fetch", crossOrigin: "anonymous" });
  // Tiles, fonts and the relief come from these two hosts once the style is read
  preconnect("https://tiles.openfreemap.org", { crossOrigin: "anonymous" });
  preconnect("https://s3.amazonaws.com", { crossOrigin: "anonymous" });
  return null;
}
