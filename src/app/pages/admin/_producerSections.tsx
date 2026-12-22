// THE PRODUCER PAGE'S OWN SECTIONS (Moose 2026-12-22): every drink by this
// producer, read by brand id (a name would also match other producers), and
// the form that gives someone there a login.
import { useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router';
import { ArrowDown, ArrowUp, ArrowUpDown } from 'lucide-react';
import { getAdminBeverages, inviteAdminUser, type AdminBeverageRow, type AdminBeverageSort } from '../../services/adminApi';
import { Button } from '../../components/ui/button';
import { Input } from '../../components/ui/input';
import { NeedsReviewBadge, colorLabel, kindLabel } from './_beverageLabels';

const PER_PAGE = 50;
const heading = 'text-lg font-semibold text-[#2A2A2A] mb-3';
const serif = { fontFamily: "'Playfair Display', serif" };

const COLUMNS: Array<{ label: string; sort?: AdminBeverageSort; right?: boolean }> = [
  { label: 'Name', sort: 'name' },
  { label: 'Kind', sort: 'kind' },
  { label: 'Colour', sort: 'color' },
  { label: 'Stores', right: true },
  { label: 'Distributors', sort: 'distributor_count', right: true },
  { label: 'Restaurants', sort: 'restaurant_count', right: true },
  { label: 'Review' },
];

export function ProducerProducts({ brandId }: { brandId: string }) {
  const [rows, setRows] = useState<AdminBeverageRow[] | null>(null);
  const [meta, setMeta] = useState({ total: 0, pages: 1 });
  const [page, setPage] = useState(1);
  const [sort, setSort] = useState<AdminBeverageSort>('name');
  const [dir, setDir] = useState<'asc' | 'desc'>('asc');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => { setPage(1); setRows(null); }, [brandId]);

  useEffect(() => {
    let live = true;
    getAdminBeverages({ brand_id: brandId, page, per_page: PER_PAGE, sort, dir }).then((res) => {
      if (!live) return;
      if (res.data) {
        setRows(res.data.rows);
        setMeta({ total: res.data.total_count, pages: res.data.total_pages });
        setError(null);
      } else setError(res.error || 'Could not load the products.');
    });
    return () => { live = false; };
  }, [brandId, page, sort, dir]);

  function sortBy(field: AdminBeverageSort) {
    setPage(1);
    if (field === sort) setDir(dir === 'asc' ? 'desc' : 'asc');
    else { setSort(field); setDir('asc'); }
  }

  return (
    <section className="mb-8" data-testid="producer-products">
      <h2 className={heading} style={serif}>Products</h2>
      {error && <p className="text-sm text-red-600 py-2" role="alert">{error}</p>}
      {!error && !rows && <p className="text-sm text-gray-500 py-2">Loading products…</p>}
      {rows && rows.length === 0 && <p className="text-sm text-gray-500 py-2">None yet.</p>}
      {rows && rows.length > 0 && (
        <div className="bg-white border border-gray-200 rounded-xl overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-gray-50 text-xs text-gray-600">
              <tr>
                {COLUMNS.map((c) => {
                  const on = c.sort === sort;
                  const Icon = !on ? ArrowUpDown : dir === 'asc' ? ArrowUp : ArrowDown;
                  return (
                    <th key={c.label} className={`px-4 py-2 font-medium ${c.right ? 'text-right' : 'text-left'}`} aria-sort={!c.sort ? undefined : !on ? 'none' : dir === 'asc' ? 'ascending' : 'descending'}>
                      {c.sort ? (
                        <button type="button" className="inline-flex items-center gap-1 text-xs font-medium hover:text-[#2A2A2A]" onClick={() => sortBy(c.sort!)}>
                          {c.label} <Icon size={14} aria-hidden className={on ? '' : 'text-gray-300'} />
                        </button>
                      ) : c.label}
                    </th>
                  );
                })}
              </tr>
            </thead>
            <tbody>
              {rows.map((b) => (
                <tr key={b.id} className="border-t border-gray-100" data-testid="producer-product">
                  <td className="px-4 py-2 font-medium">
                    <Link to={`/qm-admin/beverages/wines/${b.id}`} className="text-[#2A2A2A] hover:text-[#7FAEC2] hover:underline">{b.name}</Link>
                  </td>
                  <td className="px-4 py-2 text-gray-600">{kindLabel(b.kind)}</td>
                  <td className="px-4 py-2 text-gray-600">{colorLabel(b.color)}</td>
                  <td className="px-4 py-2 text-right">{b.store_count ?? '-'}</td>
                  <td className="px-4 py-2 text-right">{b.distributor_count}</td>
                  <td className="px-4 py-2 text-right">{b.restaurant_count}</td>
                  <td className="px-4 py-2">{b.needs_review ? <NeedsReviewBadge /> : '-'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {meta.pages > 1 && (
        <div className="flex items-center gap-2 mt-3 text-xs text-gray-600">
          <Button size="sm" variant="outline" disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</Button>
          <span>Page {page} of {meta.pages}, {meta.total} products</span>
          <Button size="sm" variant="outline" disabled={page >= meta.pages} onClick={() => setPage(page + 1)}>Next</Button>
        </div>
      )}
    </section>
  );
}

export function AddLogin({ brandId, brandName, onAdded }: { brandId: string; brandName: string; onAdded: () => void }) {
  const [open, setOpen] = useState(false);
  const [first, setFirst] = useState('');
  const [last, setLast] = useState('');
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const [said, setSaid] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function add(e: FormEvent) {
    e.preventDefault();
    if (busy || !email.trim() || !first.trim()) return;
    setBusy(true);
    setError(null);
    setSaid(null);
    const to = email.trim();
    const res = await inviteAdminUser({ role: 'brand', brand_id: brandId, email: to, first_name: first.trim(), last_name: last.trim() });
    setBusy(false);
    if (!res.data) { setError(res.error || 'That login was not added.'); return; }
    // The login can be made while its email fails, and then it says so.
    setSaid(res.data.warning || `Added. We emailed ${to} a link to set a password.`);
    setFirst(''); setLast(''); setEmail(''); setOpen(false);
    onAdded();
  }

  return (
    <div className="-mt-4 mb-8" data-testid="add-login">
      {!open && <Button size="sm" variant="outline" onClick={() => { setOpen(true); setSaid(null); }}>Add a user</Button>}
      {open && (
        <form onSubmit={add} className="bg-white border border-gray-200 rounded-xl p-4 space-y-3 max-w-2xl">
          <div className="grid gap-3 sm:grid-cols-3">
            <label className="text-xs text-gray-600">First name<Input value={first} onChange={(e) => setFirst(e.target.value)} required /></label>
            <label className="text-xs text-gray-600">Last name<Input value={last} onChange={(e) => setLast(e.target.value)} /></label>
            <label className="text-xs text-gray-600">Email<Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required /></label>
          </div>
          <p className="text-xs text-gray-600">
            They get an email with a link to set a password. Once {brandName} has a login, it can be kept in a merge, but not merged into another producer.
          </p>
          <div className="flex gap-2">
            <Button type="submit" size="sm" disabled={busy}>{busy ? 'Adding…' : 'Add and send the email'}</Button>
            <Button type="button" size="sm" variant="ghost" onClick={() => setOpen(false)}>Cancel</Button>
          </div>
        </form>
      )}
      {said && <p className="text-sm text-gray-800 mt-2" role="status">{said}</p>}
      {error && <p className="text-sm text-red-600 mt-2" role="alert">{error}</p>}
    </div>
  );
}
