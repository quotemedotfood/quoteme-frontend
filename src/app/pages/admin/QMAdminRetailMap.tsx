// QM ADMIN RETAIL STORES MAP (S2, Moose 12-08; 12-10 list item 2). Every
// store and target from GET /api/v1/admin/retail_locations/map (QuoteMe
// #1225), filtered here by region, tier, delivery, target list, and stage
// (Target, Talking, Customer). Pins are colored by stage. A row with no
// coordinates is in the list only. Contacts are never here: they are on
// the store's own page, with Do not contact shown in the list.
// Read only.
//
// THE MAP IS LEAFLET WITH OPENSTREETMAP TILES (Moose 12-15): no key and no
// billing, so it draws while Google Cloud billing is overdue. The OSM
// attribution stays on the map, as the tile licence asks; the PairIt
// privacy page already names OpenStreetMap. Google Places address search
// elsewhere is not touched.
import type { ReactNode } from 'react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { getAdminRetailMap, AdminRetailMapRow, AdminRetailMap } from '../../services/adminApi';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { ADMIN_PAGE_FRAME, ADMIN_PAGE_FRAME_STYLE } from '../../components/admin/adminPageFrame';

export const STAGE_COLORS: Record<AdminRetailMapRow['stage'], string> = {
  Target: '#9CA3AF',
  Talking: '#F59E0B',
  Customer: '#16A34A',
};
const STAGES: AdminRetailMapRow['stage'][] = ['Target', 'Talking', 'Customer'];
const FILTER_KEYS = ['region', 'tier', 'delivery', 'target_list'] as const;
type FilterKey = (typeof FILTER_KEYS)[number] | 'stage';
const FILTER_LABELS: Record<FilterKey, string> = {
  stage: 'Stage', region: 'Region', tier: 'Tier', delivery: 'Delivery', target_list: 'Target list',
};
// Colorado, where every store and target is today.
const CENTER: [number, number] = [39.2, -105.4];
export const OSM_TILES = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
export const OSM_ATTRIBUTION = '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors';

export type MapFilters = Partial<Record<FilterKey, string>>;

/** The rows that pass every filter set. An empty filter passes all. */
export function filterRows(rows: AdminRetailMapRow[], filters: MapFilters): AdminRetailMapRow[] {
  return rows.filter((r) => (Object.keys(filters) as FilterKey[]).every((k) => !filters[k] || r[k] === filters[k]));
}

export const isPlaced = (r: AdminRetailMapRow) => r.latitude != null && r.longitude != null;

function options(rows: AdminRetailMapRow[], key: (typeof FILTER_KEYS)[number]): string[] {
  return [...new Set(rows.map((r) => r[key]).filter((v): v is string => !!v))].sort();
}

// small: the Dashboard's card. Shorter, and the page scrolls past it (the
// wheel does not zoom it).
export function StoresMap({ rows, small = false }: { rows: AdminRetailMapRow[]; small?: boolean }) {
  const navigate = useNavigate();
  const el = useRef<HTMLDivElement | null>(null);
  const map = useRef<L.Map | null>(null);
  const pins = useRef<L.LayerGroup | null>(null);
  const [ready, setReady] = useState(false);
  const [mapError, setMapError] = useState<string | null>(null);

  useEffect(() => {
    if (!el.current) return;
    try {
      const m = L.map(el.current, { center: CENTER, zoom: small ? 6 : 7, scrollWheelZoom: !small });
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
    };
  }, [small]);

  useEffect(() => {
    if (!ready || !pins.current) return;
    pins.current.clearLayers();
    rows.filter(isPlaced).forEach((r) => {
      L.circleMarker([r.latitude!, r.longitude!], {
        radius: 6, color: '#ffffff', weight: 1, fillColor: STAGE_COLORS[r.stage], fillOpacity: 0.9,
      })
        .bindTooltip(`${r.name} (${r.stage})`)
        .on('click', () => navigate(`/qm-admin/retail-locations/${r.id}`))
        .addTo(pins.current!);
    });
  }, [ready, rows, navigate]);

  if (mapError) {
    return (
      <p className="text-sm text-gray-500 bg-gray-50 border border-gray-200 rounded-lg px-4 py-6" data-testid="map-unavailable">
        The map did not load ({mapError}). Every store is still in {small ? 'Retail' : 'the list below'}.
      </p>
    );
  }
  // isolate: Leaflet's own layers stay under the page's menus.
  return <div ref={el} className={`w-full isolate rounded-lg border border-gray-200 ${small ? 'h-[260px]' : 'h-[480px]'}`} data-testid="stores-map" />;
}

export function QMAdminRetailMap({ tabs }: { tabs?: ReactNode } = {}) {
  const [data, setData] = useState<AdminRetailMap | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [filters, setFilters] = useState<MapFilters>({});

  useEffect(() => {
    let live = true;
    getAdminRetailMap().then((res) => {
      if (!live) return;
      if (res.data) setData(res.data);
      else setError(res.error || 'Could not load the stores');
    });
    return () => { live = false; };
  }, []);

  const all = data?.stores ?? [];
  const rows = useMemo(() => filterRows(all, filters), [all, filters]);
  const placed = rows.filter(isPlaced).length;

  const select = (key: FilterKey, values: string[]) => (
    <label key={key} className="text-xs text-gray-600 flex flex-col gap-1">
      {FILTER_LABELS[key]}
      <select
        aria-label={FILTER_LABELS[key]}
        className="border border-gray-200 rounded-md h-8 px-2 text-sm bg-white"
        value={filters[key] ?? ''}
        onChange={(e) => setFilters((f) => ({ ...f, [key]: e.target.value || undefined }))}
      >
        <option value="">All</option>
        {values.map((v) => <option key={v} value={v}>{v}</option>)}
      </select>
    </label>
  );

  return (
    <div className={ADMIN_PAGE_FRAME} style={ADMIN_PAGE_FRAME_STYLE}>
      <h1 className="text-2xl font-bold text-[#2A2A2A] mb-6" style={{ fontFamily: "'Playfair Display', serif" }}>Retail</h1>

      {tabs}

      {error && <p className="text-sm text-red-500" role="alert">{error}</p>}
      {!data && !error && <p className="text-sm text-gray-400">Loading…</p>}

      {data && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-end gap-3">
            {select('stage', STAGES)}
            {FILTER_KEYS.map((k) => select(k, options(all, k)))}
            <div className="flex items-center gap-3 text-xs text-gray-600 pb-1">
              {STAGES.map((s) => (
                <span key={s} className="inline-flex items-center gap-1">
                  <span className="inline-block w-3 h-3 rounded-full" style={{ background: STAGE_COLORS[s] }} /> {s}
                </span>
              ))}
            </div>
          </div>

          <p className="text-xs text-gray-500" data-testid="map-counts">
            {rows.length} shown: {placed} on the map, {rows.length - placed} in the list only (no coordinates yet)
          </p>

          <StoresMap rows={rows} />

          <div className="bg-white border border-gray-200 rounded-xl overflow-x-auto">
            <table className="w-full text-sm" data-testid="map-list">
              <thead className="bg-gray-50 text-xs text-gray-600">
                <tr>
                  <th className="text-left px-3 py-2">Name</th>
                  <th className="text-left px-3 py-2">City</th>
                  <th className="text-left px-3 py-2">Stage</th>
                  <th className="text-left px-3 py-2">Region</th>
                  <th className="text-left px-3 py-2">Tier</th>
                  <th className="text-left px-3 py-2">Delivery</th>
                  <th className="text-left px-3 py-2">Target list</th>
                  <th className="text-left px-3 py-2">On map</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {rows.map((r) => (
                  <tr key={r.id}>
                    <td className="px-3 py-2">
                      <Link to={`/qm-admin/retail-locations/${r.id}`} className="text-[#2A2A2A] hover:text-[#7FAEC2] hover:underline">{r.name}</Link>
                      {r.do_not_contact && <span className="ml-2 text-xs text-red-600 font-medium">Do not contact</span>}
                      {r.license_expired && <span className="ml-2 text-xs text-gray-500">License expired</span>}
                    </td>
                    <td className="px-3 py-2 text-gray-600">{r.city || '-'}</td>
                    <td className="px-3 py-2">
                      <span className="inline-flex items-center gap-1">
                        <span className="inline-block w-2.5 h-2.5 rounded-full" style={{ background: STAGE_COLORS[r.stage] }} />
                        {r.stage}
                      </span>
                    </td>
                    <td className="px-3 py-2 text-gray-600">{r.region || '-'}</td>
                    <td className="px-3 py-2 text-gray-600">{r.tier || '-'}</td>
                    <td className="px-3 py-2 text-gray-600">{r.delivery || '-'}</td>
                    <td className="px-3 py-2 text-gray-600">{r.target_list || '-'}</td>
                    <td className="px-3 py-2 text-gray-600">{isPlaced(r) ? 'Yes' : 'List only'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
