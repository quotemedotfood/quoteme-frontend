import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { Link, useSearchParams } from 'react-router';
import { Loader2, Search } from 'lucide-react';
import { Button } from '../../components/ui/button';
import { Input } from '../../components/ui/input';
import { ADMIN_PAGE_FRAME, ADMIN_PAGE_FRAME_STYLE } from '../../components/admin/adminPageFrame';
import { findProduct, type ProductFindAnswer, type ProductFindPlace } from '../../services/adminApi';

// FIND A PRODUCT (Moose 2026-12-21, admin cleanup E): type any wine or liquor
// and see every store, restaurant and distributor that carries it, rows not
// tied to the corpus included. Read only. The search lives in the address
// (?q=), so an answer can be linked, reloaded and reached with Back.
//
// Every price says what it is for (a bottle or a glass), and a distributor
// has none, because theirs is wholesale. Places are in name order: nothing
// here is ranked.

const MAX_LENGTH = 80; // Pairme::ProductFind reads this many characters

const money = (cents: number) => `$${(cents / 100).toFixed(cents % 100 === 0 ? 0 : 2)}`;
const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

function Places<Place extends ProductFindPlace<{ id: string; name: string }>>({
  title, none, places, placeKey, head, detail,
}: {
  title: string;
  none: string;
  places: Place[];
  placeKey: (place: Place) => string;
  head: (place: Place) => ReactNode;
  detail: (item: Place['items'][number]) => string;
}) {
  return (
    <section aria-label={title} className="border border-gray-200 rounded-lg bg-white min-w-0">
      <h2 className="text-sm font-semibold text-[#2A2A2A] px-4 py-3 border-b border-gray-200">
        {title} <span className="font-normal text-gray-500">({places.length})</span>
      </h2>
      {places.length === 0 && <p className="px-4 py-4 text-sm text-gray-500">{none}</p>}
      {places.map((place) => (
        <div key={placeKey(place)} data-testid="place" className="px-4 py-3 border-b border-gray-100 last:border-b-0">
          <div className="text-sm font-medium text-[#2A2A2A]">{head(place)}</div>
          <ul className="mt-1">
            {place.items.map((item) => (
              <li key={item.id} className="text-sm text-gray-600 py-0.5">
                {[item.name, detail(item)].filter(Boolean).join(' · ')}
              </li>
            ))}
          </ul>
          {place.count > place.items.length && (
            <p className="text-xs text-gray-500 mt-1">and {place.count - place.items.length} more</p>
          )}
        </div>
      ))}
    </section>
  );
}

// The place's name opens its admin page, by id.
function PlaceName({ to, name, city = null, state = null }: { to: string; name: string; city?: string | null; state?: string | null }) {
  const where = [city, state].filter(Boolean).join(', ');
  return <><Link to={to} className="text-[#2F6F8A] hover:underline">{name}</Link>{where && <span className="font-normal text-gray-500"> · {where}</span>}</>;
}

function Answer({ q, answer }: { q: string; answer: ProductFindAnswer }) {
  const { stores, restaurants, distributors, read_as: readAs, capped } = answer;
  const spelled = Object.entries(readAs);
  return (
    <>
      <p role="status" className="text-sm text-[#2A2A2A] mb-1">
        {spelled.length > 0 ? 'Found' : `“${q}” is`} at {plural(stores.length, 'store', 'stores')}, {plural(restaurants.length, 'restaurant', 'restaurants')},
        {' '}and {plural(distributors.length, 'distributor', 'distributors')}.
      </p>
      {spelled.map(([typed, words]) => (
        <p key={typed} className="text-sm text-gray-600 mb-1">
          Nothing is spelled “{typed}”. Showing results for {words.slice(0, 3).map((w) => `“${w}”`).join(', ')}
          {words.length > 3 ? `, and ${words.length - 3} more` : ''}.
        </p>
      ))}
      {capped && (
        <p className="text-sm text-amber-700 mb-1">Too many matches to read them all, so some places are missing. Add another word.</p>
      )}
      <div className="grid gap-4 mt-4 lg:grid-cols-3 items-start">
        <Places
          title="Stores" none="No live store carries it." places={stores} placeKey={(p) => p.id}
          head={(p) => <PlaceName to={`/qm-admin/retail-locations/${p.id}`} {...p} />}
          detail={(i) => [
            i.size,
            i.sale
              ? `bottle ${money(i.sale.shown_price_cents)} on sale, was ${money(i.shown_price_cents)}`
              : `bottle ${money(i.shown_price_cents)}`,
          ].filter(Boolean).join(' · ')}
        />
        <Places
          title="Restaurants" none="No live restaurant lists it." places={restaurants} placeKey={(p) => p.id}
          head={(p) => <PlaceName to={`/qm-admin/restaurants/${p.id}`} {...p} />}
          detail={(i) => [
            i.vintage,
            i.glass_cents != null && `glass ${money(i.glass_cents)}`,
            i.bottle_cents != null && `bottle ${money(i.bottle_cents)}`,
          ].filter(Boolean).join(' · ')}
        />
        <Places
          title="Distributors" none="No distributor sells it." places={distributors} placeKey={(p) => p.id}
          head={(p) => <PlaceName to={`/qm-admin/distributors/${p.id}`} name={p.name} />}
          detail={(i) => i.size ?? ''}
        />
      </div>
    </>
  );
}

export function QMAdminFindProduct() {
  const [params, setParams] = useSearchParams();
  const q = (params.get('q') || '').trim().slice(0, MAX_LENGTH);
  const [text, setText] = useState(q);
  const [again, setAgain] = useState(0);
  // The answer keeps the words it is for, so it never shows under others.
  const [result, setResult] = useState<{ q: string; answer?: ProductFindAnswer; error?: string } | null>(null);

  useEffect(() => {
    setText(q);
    setResult(null);
    if (!q) return undefined;
    let live = true;
    findProduct(q).then((res) => {
      if (live) setResult(res.data ? { q, answer: res.data } : { q, error: res.error || 'The search did not work. Please try again.' });
    });
    return () => { live = false; };
  }, [q, again]);

  const search = (e: FormEvent) => {
    e.preventDefault();
    const next = text.trim();
    if (!next) return;
    if (next === q) setAgain((n) => n + 1);
    else setParams({ q: next });
  };

  return (
    <div className={ADMIN_PAGE_FRAME} style={ADMIN_PAGE_FRAME_STYLE}>
      <h1 className="text-2xl font-bold text-[#2A2A2A]" style={{ fontFamily: "'Playfair Display', serif" }}>Find a product</h1>
      <p className="text-sm text-gray-500 mt-1 mb-5">
        Type any wine or liquor to see every live store, restaurant, and distributor that carries it.
      </p>
      <form onSubmit={search} role="search" className="flex gap-2 max-w-xl mb-5">
        <Input aria-label="Wine or liquor" placeholder="Stroh, Opus One, Campari" value={text} maxLength={MAX_LENGTH}
          onChange={(e) => setText(e.target.value)} autoFocus />
        <Button type="submit" disabled={!text.trim()}><Search size={16} /> Search</Button>
      </form>
      {q && !result && (
        <p className="text-sm text-gray-500 flex items-center gap-2"><Loader2 size={14} className="animate-spin" /> Looking for “{q}”</p>
      )}
      {result?.error && <p role="alert" className="text-sm text-red-600">{result.error}</p>}
      {result?.answer && <Answer q={result.q} answer={result.answer} />}
    </div>
  );
}
