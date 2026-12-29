// EVERY PLACE ON ONE MAP (Moose 12-26, filters 12-29): stores, restaurants,
// and hotels, colored by stage and sized by the last 7 days. Shared by the Map
// page and the Dashboard's card, so both use the same pins and colors.
//
// READERS: QMAdminMap, _placeMapCard. The rows come from GET /api/v1/admin/map_places.
// Read only.
import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import type { AdminMapPlace } from '../../services/adminApi';
import { OSM_ATTRIBUTION, OSM_TILES } from './QMAdminRetailMap';

export type PlaceKind = AdminMapPlace['kind'];
export type PlaceStage = AdminMapPlace['stage'];

export const PLACE_KINDS: { key: PlaceKind; label: string; one: string; page: string }[] = [
  { key: 'store', label: 'Retail', one: 'Store', page: '/qm-admin/retail-locations' },
  { key: 'restaurant', label: 'Restaurants', one: 'Restaurant', page: '/qm-admin/restaurants' },
  { key: 'hotel', label: 'Hotels', one: 'Hotel', page: '/qm-admin/hotels' },
];

// Moose's six stages, 12-29, in his order. Later ones are drawn on top.
export const PLACE_STAGES: { key: PlaceStage; label: string; color: string }[] = [
  { key: 'target', label: 'Target', color: '#9CA3AF' },
  { key: 'onboarding', label: 'Onboarding', color: '#F59E0B' },
  { key: 'paired', label: 'Paired', color: '#3B82F6' },
  { key: 'paying', label: 'Paying', color: '#16A34A' },
  { key: 'active', label: 'Active', color: '#7C3AED' },
  { key: 'out_for_now', label: 'Out for now', color: '#DC2626' },
];

const kindOf = (p: AdminMapPlace) => PLACE_KINDS.find((k) => k.key === p.kind)!;
export const stageOf = (p: AdminMapPlace) => PLACE_STAGES.find((s) => s.key === p.stage)!;
export const kindName = (p: AdminMapPlace) => kindOf(p).one;

/** The place's own admin page, by id. */
export const placePath = (p: AdminMapPlace) => `${kindOf(p).page}/${p.id}`;

export const isOnMap = (p: AdminMapPlace) => p.latitude != null && p.longitude != null;

/** Pairings and scans, last 7 days. Scans are null where they are not counted. */
export const weekTotal = (p: AdminMapPlace) => p.pairings_7d + (p.scans_7d ?? 0);

/** 4 for a quiet place, growing with the square root, so a pin's area follows its count. Never over 20. */
export const pinRadius = (p: AdminMapPlace) => Math.min(20, 4 + Math.sqrt(weekTotal(p)));

export const pickPlaces = (places: AdminMapPlace[], kinds: PlaceKind[], stages: PlaceStage[]) =>
  places.filter((p) => kinds.includes(p.kind) && stages.includes(p.stage));

const plural = (n: number, one: string) => `${n.toLocaleString()} ${one}${n === 1 ? '' : 's'}`;

export function placeLine(p: AdminMapPlace): string {
  const week = p.scans_7d == null
    ? `${plural(p.pairings_7d, 'pairing')} in 7 days, scans not counted`
    : `${plural(p.pairings_7d, 'pairing')} and ${plural(p.scans_7d, 'scan')} in 7 days`;
  return `${p.name} (${kindName(p)}, ${stageOf(p).label}): ${week}`;
}

// A name is typed by people or read from a website, and Leaflet reads a string
// as HTML, so the pin's label is set as plain text.
function label(p: AdminMapPlace): HTMLElement {
  const el = document.createElement('span');
  el.textContent = placeLine(p);
  return el;
}

const stageRank = (p: AdminMapPlace) => PLACE_STAGES.findIndex((s) => s.key === p.stage);

// small: the Dashboard's card. Shorter, and the page scrolls past it.
export function PlaceMap({ places, small = false }: { places: AdminMapPlace[]; small?: boolean }) {
  const navigate = useNavigate();
  const el = useRef<HTMLDivElement | null>(null);
  const map = useRef<L.Map | null>(null);
  const pins = useRef<L.LayerGroup | null>(null);
  const framed = useRef(false);
  const [ready, setReady] = useState(false);
  const [mapError, setMapError] = useState<string | null>(null);

  useEffect(() => {
    if (!el.current) return;
    try {
      // One canvas, not a page element per pin: there are over 11,000 restaurants.
      const m = L.map(el.current, { center: [39.2, -105.4], zoom: small ? 6 : 7, scrollWheelZoom: !small, preferCanvas: true });
      L.tileLayer(OSM_TILES, { maxZoom: 19, attribution: OSM_ATTRIBUTION }).addTo(m);
      pins.current = L.layerGroup().addTo(m);
      map.current = m;
      setReady(true);
    } catch (e) {
      setMapError(e instanceof Error ? e.message : 'the map could not start');
    }
    return () => {
      map.current?.remove();
      map.current = null;
      pins.current = null;
      framed.current = false;
    };
  }, [small]);

  useEffect(() => {
    if (!ready || !pins.current || !map.current) return;
    pins.current.clearLayers();
    // Within a stage the big pins go down first, so a small one is never buried.
    const placed = places.filter(isOnMap).sort((a, b) => stageRank(a) - stageRank(b) || weekTotal(b) - weekTotal(a));
    placed.forEach((p) => {
      L.circleMarker([p.latitude!, p.longitude!], {
        radius: pinRadius(p), color: '#ffffff', weight: 1, fillColor: stageOf(p).color, fillOpacity: 0.85,
      })
        .bindTooltip(label(p))
        .on('click', () => navigate(placePath(p)))
        .addTo(pins.current!);
    });
    // Frame every place once. A filter never moves the map under someone.
    if (!framed.current && placed.length > 0) {
      framed.current = true;
      map.current.fitBounds(placed.map((p) => [p.latitude!, p.longitude!] as [number, number]), { padding: [24, 24], maxZoom: 12 });
    }
  }, [ready, places, navigate]);

  if (mapError) {
    return (
      <p className="text-sm text-gray-500 bg-gray-50 border border-gray-200 rounded-lg px-4 py-6" data-testid="map-unavailable">
        The map did not load ({mapError}). {small ? 'Every place is still on the Map page.' : 'The places are still in the list below.'}
      </p>
    );
  }
  // isolate: Leaflet's own layers stay under the page's menus.
  return <div ref={el} className={`w-full isolate rounded-lg border border-gray-200 ${small ? 'h-[260px]' : 'h-[520px]'}`} data-testid="place-map" />;
}
