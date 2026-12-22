// The Distributor exclusions tab of Catalog rules (Moose 2026-12-21; it was a
// button on each Distributors row). Which subcategories a distributor's catalog
// leaves out.
//
// Reader and writer: GET and PATCH through services/api
// (getAdminSubcategoryExclusions, updateAdminSubcategoryExclusions), by
// distributor id.
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Input } from '../../components/ui/input';
import SubcategoryExclusionDrawer from '../../components/SubcategoryExclusionDrawer';
import { getAdminDistributors, AdminDistributor } from '../../services/adminApi';
import {
  getAdminSubcategoryExclusions,
  updateAdminSubcategoryExclusions,
  SubcategoryExclusionsResponse,
} from '../../services/api';
import { ADMIN_PAGE_FRAME, ADMIN_PAGE_FRAME_STYLE } from '../../components/admin/adminPageFrame';

type Actions = { confirm?: string[]; exclude?: string[]; include?: string[]; confirm_all?: boolean };

export function QMAdminDistributorExclusions({ tabs }: { tabs?: ReactNode } = {}) {
  const [distributors, setDistributors] = useState<AdminDistributor[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [open, setOpen] = useState<AdminDistributor | null>(null);
  const [data, setData] = useState<SubcategoryExclusionsResponse | null>(null);
  const [loading, setLoading] = useState(false);
  // Which distributor the drawer is on now, so a slow answer for the last one
  // can never show under this one's name.
  const current = useRef<string | null>(null);

  useEffect(() => {
    let live = true;
    getAdminDistributors().then((res) => {
      if (!live) return;
      if (res.data) setDistributors(res.data);
      else setError(res.error || 'Failed to load the distributors');
    });
    return () => { live = false; };
  }, []);

  function close() {
    current.current = null;
    setOpen(null);
    setData(null);
  }

  async function loadExclusions(d: AdminDistributor) {
    current.current = d.id;
    setOpen(d);
    setData(null);
    setError(null);
    setLoading(true);
    const res = await getAdminSubcategoryExclusions(d.id);
    if (current.current !== d.id) return;
    setLoading(false);
    if (res.data) setData(res.data);
    else {
      close();
      setError(`${d.name}: ${res.error || 'the exclusions did not load'}`);
    }
  }

  async function save(actions: Actions) {
    if (!open) return;
    const id = open.id;
    const res = await updateAdminSubcategoryExclusions(id, actions);
    if (current.current !== id) return;
    if (res.data) setData(res.data);
    else setError(`${open.name}: ${res.error || 'not saved'}`);
  }

  const q = search.trim().toLowerCase();
  const rows = (distributors ?? [])
    .filter((d) => (d.name || '').toLowerCase().includes(q))
    .sort((a, b) => (a.name || '').localeCompare(b.name || ''));

  return (
    <div className={ADMIN_PAGE_FRAME} style={ADMIN_PAGE_FRAME_STYLE}>
      <h1 className="text-2xl font-bold text-[#2A2A2A] mb-6" style={{ fontFamily: "'Playfair Display', serif" }}>
        Catalog rules
      </h1>

      {tabs}

      <p className="text-sm text-gray-500 mb-5 max-w-2xl">Subcategories a distributor&apos;s catalog leaves out.</p>
      <Input
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        placeholder="Search distributors…"
        aria-label="Search distributors"
        className="max-w-xs mb-4"
      />

      {error && <p className="text-sm text-red-500 mb-4" role="alert">{error}</p>}
      {!distributors && !error && <p className="text-sm text-gray-400">Loading…</p>}
      {distributors && rows.length === 0 && <p className="text-sm text-gray-400">No distributors match.</p>}

      {rows.length > 0 && (
        <ul className="bg-white border border-gray-200 rounded-xl divide-y divide-gray-100 max-w-2xl">
          {rows.map((d) => (
            <li key={d.id} className="flex items-center justify-between gap-3 px-4 py-2 text-sm">
              <span className="text-[#2A2A2A]">{d.name}</span>
              <button
                type="button"
                onClick={() => loadExclusions(d)}
                className="text-xs px-2 py-1 border border-gray-300 rounded hover:bg-gray-50"
                aria-label={`Subcategory exclusions for ${d.name}`}
              >
                Subcategory Exclusions
              </button>
            </li>
          ))}
        </ul>
      )}

      {/* Keyed by distributor: the drawer keeps ticks that were never saved, and
          they must not carry over to the next distributor opened. */}
      <SubcategoryExclusionDrawer key={open?.id ?? 'closed'} isOpen={!!open} onClose={close} data={data} onSave={save} loading={loading} />
    </div>
  );
}
