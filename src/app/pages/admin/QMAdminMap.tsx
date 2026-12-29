// QM ADMIN MAP (Moose 12-26, filters 12-29). Stores, restaurants, and hotels on
// one map, with Kind and Stage as multi-selects. A pin's color is the stage, its
// size is the last 7 days of pairings and scans, and a click opens the place.
//
// Reader of GET /api/v1/admin/map_places. Read only: a stage is never set here.
import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router';
import { getAdminMap, type AdminMapPlace } from '../../services/adminApi';
import { ADMIN_PAGE_FRAME, ADMIN_PAGE_FRAME_STYLE } from '../../components/admin/adminPageFrame';
import {
  PLACE_KINDS, PLACE_STAGES, PlaceMap, isOnMap, kindName, pickPlaces, placePath, stageOf, weekTotal,
  type PlaceKind, type PlaceStage,
} from './_placeMap';

const ALL_KINDS = PLACE_KINDS.map((k) => k.key);
const ALL_STAGES = PLACE_STAGES.map((s) => s.key);
/** The list under the map shows the busiest places only. */
export const LIST_ROWS = 100;

type Option<K> = { key: K; label: string; color?: string };

function MultiSelect<K extends string>({ title, options, picked, counts, onChange }: {
  title: string; options: Option<K>[]; picked: K[]; counts: Record<string, number>; onChange: (next: K[]) => void;
}) {
  const all = options.map((o) => o.key);
  const toggle = (key: K) => onChange(all.filter((k) => (k === key ? !picked.includes(k) : picked.includes(k))));
  return (
    <fieldset className="text-xs text-gray-600">
      <legend>{title}</legend>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 mt-1 border border-gray-300 rounded-md px-3 py-1.5 text-sm bg-white">
        {options.map((o) => (
          // On a phone the whole label is the 48px touch target, not the box.
          <label key={o.key} className="inline-flex items-center gap-1.5 cursor-pointer max-md:min-h-12">
            <input type="checkbox" className="min-h-0 min-w-0 shrink-0" aria-label={o.label} checked={picked.includes(o.key)} onChange={() => toggle(o.key)} />
            {o.color && <span className="inline-block w-3 h-3 rounded-full" style={{ background: o.color }} />}
            {o.label}
            <span className="text-xs text-gray-500">{(counts[o.key] ?? 0).toLocaleString()}</span>
          </label>
        ))}
        <span className="inline-flex gap-3 text-xs text-gray-600">
          <button type="button" className="underline" aria-label={`${title}: all`} onClick={() => onChange(all)}>All</button>
          <button type="button" className="underline" aria-label={`${title}: clear`} onClick={() => onChange([])}>Clear</button>
        </span>
      </div>
    </fieldset>
  );
}

function tally(places: AdminMapPlace[], by: (p: AdminMapPlace) => string): Record<string, number> {
  const out: Record<string, number> = {};
  places.forEach((p) => { out[by(p)] = (out[by(p)] ?? 0) + 1; });
  return out;
}

export function QMAdminMap() {
  const [places, setPlaces] = useState<AdminMapPlace[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [kinds, setKinds] = useState<PlaceKind[]>(ALL_KINDS);
  const [stages, setStages] = useState<PlaceStage[]>(ALL_STAGES);

  useEffect(() => {
    let live = true;
    getAdminMap().then((res) => {
      if (!live) return;
      if (res.data) setPlaces(res.data.places);
      else setError(res.error || 'The map did not load.');
    });
    return () => { live = false; };
  }, []);

  const all = useMemo(() => places ?? [], [places]);
  const shown = useMemo(() => pickPlaces(all, kinds, stages), [all, kinds, stages]);
  const busiest = useMemo(
    () => [...shown].sort((a, b) => weekTotal(b) - weekTotal(a) || a.name.localeCompare(b.name)).slice(0, LIST_ROWS),
    [shown],
  );
  // Each filter's numbers follow the other one, so they say what a tick would show.
  const kindCounts = useMemo(() => tally(pickPlaces(all, ALL_KINDS, stages), (p) => p.kind), [all, stages]);
  const stageCounts = useMemo(() => tally(pickPlaces(all, kinds, ALL_STAGES), (p) => p.stage), [all, kinds]);
  const uncounted = useMemo(() => PLACE_KINDS.filter((k) => {
    const rows = all.filter((p) => p.kind === k.key);
    return rows.length > 0 && rows.every((p) => p.scans_7d == null);
  }).map((k) => k.label), [all]);

  const placed = shown.filter(isOnMap).length;

  return (
    <div className={ADMIN_PAGE_FRAME} style={ADMIN_PAGE_FRAME_STYLE}>
      <h1 className="text-2xl font-bold text-[#2A2A2A] mb-2" style={{ fontFamily: "'Playfair Display', serif" }}>Map</h1>
      <p className="text-sm text-gray-500 mb-4">
        Color is the stage. A bigger pin had more pairings and scans in the last 7 days. Click one to open the place.
        {uncounted.length > 0 && ` Scans are not counted yet for: ${uncounted.join(', ')}.`}
      </p>

      {error && <p className="text-sm text-red-500" role="alert">{error}</p>}
      {!places && !error && <p className="text-sm text-gray-400">Loading...</p>}

      {places && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-end gap-3">
            <MultiSelect title="Kind" options={PLACE_KINDS} picked={kinds} counts={kindCounts} onChange={setKinds} />
            <MultiSelect title="Stage" options={PLACE_STAGES} picked={stages} counts={stageCounts} onChange={setStages} />
          </div>

          <p className="text-xs text-gray-500" data-testid="map-counts">
            Showing {shown.length.toLocaleString()} of {all.length.toLocaleString()} places: {placed.toLocaleString()} on the map, {(shown.length - placed).toLocaleString()} with no coordinates yet
          </p>

          <PlaceMap places={shown} />

          {shown.length === 0 ? (
            <p className="text-sm text-gray-500">No places match. Tick at least one Kind and one Stage.</p>
          ) : (
            <div className="bg-white border border-gray-200 rounded-xl overflow-x-auto">
              <p className="px-3 pt-3 text-xs text-gray-500">
                Busiest first{shown.length > busiest.length && `, the top ${LIST_ROWS} of ${shown.length.toLocaleString()}`}
              </p>
              <table className="w-full text-sm" data-testid="map-list">
                <thead className="text-xs text-gray-600">
                  <tr>
                    {['Name', 'Kind', 'City', 'Stage'].map((h) => <th key={h} className="text-left px-3 py-2">{h}</th>)}
                    <th className="text-right px-3 py-2">Pairings, 7 days</th>
                    <th className="text-right px-3 py-2">Scans, 7 days</th>
                    <th className="text-left px-3 py-2">On map</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {busiest.map((p) => (
                    <tr key={`${p.kind}-${p.id}`}>
                      <td className="px-3 py-2">
                        <Link to={placePath(p)} className="text-[#2A2A2A] hover:text-[#7FAEC2] hover:underline">{p.name}</Link>
                      </td>
                      <td className="px-3 py-2 text-gray-600">{kindName(p)}</td>
                      <td className="px-3 py-2 text-gray-600">{p.city || '-'}</td>
                      <td className="px-3 py-2">
                        <span className="inline-flex items-center gap-1.5">
                          <span className="inline-block w-2.5 h-2.5 rounded-full" style={{ background: stageOf(p).color }} />
                          {stageOf(p).label}
                        </span>
                      </td>
                      <td className="px-3 py-2 text-right tabular-nums">{p.pairings_7d.toLocaleString()}</td>
                      <td className="px-3 py-2 text-right tabular-nums">
                        {p.scans_7d == null ? <span className="text-xs text-gray-500">Not counted</span> : p.scans_7d.toLocaleString()}
                      </td>
                      <td className="px-3 py-2 text-gray-600">{isOnMap(p) ? 'Yes' : 'No coordinates'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
