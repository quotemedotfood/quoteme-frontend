// THE STORE MAP, SMALL, on the Dashboard (Moose looked for it here,
// 2026-12-22). The same pins and colors as Retail > Map, which it links to.
//
// Reader of GET /api/v1/admin/retail_locations/map. Read only. It loads by
// itself, so a failure here never hides the rest of the Dashboard.
import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { getAdminRetailMap, AdminRetailMap } from '../../services/adminApi';
import { isPlaced, StoresMap, STAGE_COLORS } from './QMAdminRetailMap';

const STAGES = Object.keys(STAGE_COLORS) as (keyof typeof STAGE_COLORS)[];
const MAP_PAGE = '/qm-admin/retail-locations/map';

export function StoreMapCard() {
  const [data, setData] = useState<AdminRetailMap | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let live = true;
    getAdminRetailMap().then((res) => {
      if (!live) return;
      if (res.data) setData(res.data);
      else setError(res.error || 'Could not load the stores.');
    });
    return () => { live = false; };
  }, []);

  const unplaced = data ? data.stores.filter((r) => !isPlaced(r)).length : 0;

  return (
    <section className="bg-white border border-gray-200 rounded-xl p-5 mt-4" style={{ fontFamily: "'DM Sans', sans-serif" }} aria-label="Store map">
      <div className="flex items-center justify-between gap-3 mb-3">
        <h2 className="text-sm font-bold text-[#2A2A2A]">Store map</h2>
        <Link to={MAP_PAGE} className="text-sm text-[#2F6F8A] hover:underline">Open the full map</Link>
      </div>
      {error ? (
        <p className="text-sm text-red-500">{error}</p>
      ) : !data ? (
        <p className="text-sm text-gray-400">Loading stores...</p>
      ) : (
        <>
          <StoresMap rows={data.stores} small />
          <div className="flex flex-wrap gap-x-4 gap-y-1 mt-3 text-xs text-[#4F4F4F]">
            {STAGES.map((stage) => (
              <span key={stage} className="inline-flex items-center gap-1.5">
                <span className="inline-block w-3 h-3 rounded-full" style={{ background: STAGE_COLORS[stage] }} />
                {stage}: {data.stores.filter((r) => r.stage === stage).length}
              </span>
            ))}
            {unplaced > 0 && <span>Not on the map yet: {unplaced}</span>}
          </div>
        </>
      )}
    </section>
  );
}
