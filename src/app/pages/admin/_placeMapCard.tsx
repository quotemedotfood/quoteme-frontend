// THE MAP, SMALL, on the Dashboard (Moose looked for it here, 2026-12-22; every
// kind of place since 12-26). The same pins and colors as the Map page, which
// it links to.
//
// Reader of GET /api/v1/admin/map_places. Read only. It loads by itself, so a failure
// here never hides the rest of the Dashboard.
import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { getAdminMap, type AdminMapPlace } from '../../services/adminApi';
import { PLACE_STAGES, PlaceMap, isOnMap } from './_placeMap';

export function PlaceMapCard() {
  const [places, setPlaces] = useState<AdminMapPlace[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let live = true;
    getAdminMap().then((res) => {
      if (!live) return;
      if (res.data) setPlaces(res.data.places);
      else setError(res.error || 'The map did not load.');
    });
    return () => { live = false; };
  }, []);

  const unplaced = places ? places.filter((p) => !isOnMap(p)).length : 0;

  return (
    <section className="bg-white border border-gray-200 rounded-xl p-5 mt-4" style={{ fontFamily: "'DM Sans', sans-serif" }} aria-label="Map">
      <div className="flex items-center justify-between gap-3 mb-3">
        <h2 className="text-sm font-bold text-[#2A2A2A]">Stores, restaurants, and hotels</h2>
        <Link to="/qm-admin/map" className="text-sm text-[#2F6F8A] hover:underline">Open the full map</Link>
      </div>
      {error ? (
        <p className="text-sm text-red-500">{error}</p>
      ) : !places ? (
        <p className="text-sm text-gray-400">Loading the map...</p>
      ) : (
        <>
          <PlaceMap places={places} small />
          <div className="flex flex-wrap gap-x-4 gap-y-1 mt-3 text-xs text-[#4F4F4F]">
            {PLACE_STAGES.map((s) => (
              <span key={s.key} className="inline-flex items-center gap-1.5">
                <span className="inline-block w-3 h-3 rounded-full" style={{ background: s.color }} />
                {s.label}: {places.filter((p) => p.stage === s.key).length.toLocaleString()}
              </span>
            ))}
            {unplaced > 0 && <span>Not on the map yet: {unplaced.toLocaleString()}</span>}
          </div>
        </>
      )}
    </section>
  );
}
