import { useEffect, useState, type ReactNode } from 'react';
import { Link } from 'react-router';
import {
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableHead,
  TableCell,
} from '../../components/ui/table';
import {
  getAdminDataSummary,
  type AdminDataSummary,
  type DataSummaryKind,
  type DataSummaryList,
} from '../../services/adminApi';
import { ADMIN_PAGE_FRAME, ADMIN_PAGE_FRAME_STYLE } from '../../components/admin/adminPageFrame';
import { colorLabel } from './_beverageLabels';
import { SummaryTile } from './_beveragesSummaryStrip';

// DATA SUMMARY, PHASE 1: WINES + COVERAGE (Moose, 2026-10-30). Reader of
// QuoteMe GET /api/v1/admin/data_summary (DataSummary::Report).
//
// Rulings kept here:
// - Market = the city and state in the restaurant's address. Pick a state,
//   then a city; "All" is allowed for both.
// - Counts and facts only. A list is ordered by how many restaurants carry an
//   item; nothing is called the best. Every list says what it was counted
//   against, and the coverage strip on top is the base for every number.
// - No price amounts: glass vs bottle counts rows that print a price.
// - No allergy or dietary content.
// - Wines link to their corpus page by beverage id.
// - Restaurants, Hotels, and Retail are a multi-select (Moose, 2026-12-28).
//   The tiles follow the kinds the numbers were counted for. A tile that does
//   not apply is hidden: food menus, wine lists, and by the glass for a store,
//   and shelf products for a restaurant or a hotel.

const LIMITS = [10, 25, 50];

const KINDS: { kind: DataSummaryKind; label: string }[] = [
  { kind: 'restaurant', label: 'Restaurants' },
  { kind: 'hotel', label: 'Hotels' },
  { kind: 'retail', label: 'Retail' },
];
const ALL_KINDS = KINDS.map((k) => k.kind);

/** What a set of kinds calls its places and its rows. */
function nounsFor(kinds: DataSummaryKind[]): { place: string; row: string } {
  const retail = kinds.includes('retail');
  if (retail && kinds.length === 1) return { place: 'store', row: 'product' };
  if (retail) return { place: 'place', row: 'list row or product' };
  if (kinds.length === 1 && kinds[0] === 'hotel') return { place: 'hotel restaurant', row: 'list row' };
  return { place: 'restaurant', row: 'list row' };
}

function rowsText(n: number, row: string): string {
  return row === 'list row or product' ? plural(n, row, 'list rows and products') : plural(n, row);
}

function pct(share: number | null | undefined): string {
  if (share == null) return '-';
  return `${Math.round(share * 1000) / 10}%`;
}

function plural(n: number, one: string, many = `${one}s`): string {
  return `${n.toLocaleString()} ${n === 1 ? one : many}`;
}

function marketLabel(state: string, city: string): string {
  if (!state) return 'all markets';
  if (!city) return `all of ${state}`;
  return `${city}, ${state}`;
}

function grapeLabel(g: string): string {
  const s = g.replace(/_/g, ' ');
  return s.charAt(0).toUpperCase() + s.slice(1);
}

function CountTable<T>({
  testId,
  title,
  itemHeader,
  list,
  noun,
  kinds,
  renderItem,
  rowKey,
}: {
  testId: string;
  title: string;
  itemHeader: string;
  list: DataSummaryList<T>;
  noun: string;
  kinds: DataSummaryKind[];
  renderItem: (item: DataSummaryList<T>['items'][number]) => ReactNode;
  rowKey: (item: DataSummaryList<T>['items'][number]) => string;
}) {
  const d = list.denominator;
  const { place, row } = nounsFor(kinds);
  const base = `Counted against ${plural(d.restaurants, place)} (${list.basis}) and ${rowsText(d.list_rows, row)}.`;
  return (
    <section data-testid={testId} className="bg-white border border-gray-200 rounded-xl overflow-hidden">
      <div className="px-4 pt-3 pb-2">
        <h2 className="text-sm font-semibold text-[#2A2A2A]">{title}</h2>
        <p className="text-xs text-gray-500" data-testid={`${testId}-basis`}>{base}</p>
        {list.items.length > 0 && (
          <p className="text-xs text-gray-400">
            Showing {list.items.length.toLocaleString()} of {plural(list.distinct_total, noun)}.
            {list.rows_without_value ? ` Not counted: ${plural(list.rows_without_value, 'row')} with no ${noun}.` : ''}
          </p>
        )}
      </div>
      {list.items.length === 0 ? (
        <p className="px-4 pb-4 text-sm text-gray-500" data-testid={`${testId}-empty`}>
          {d.list_rows === 0
            ? `Nothing to count yet: no ${list.basis} in this market.`
            : `No ${noun} on the ${rowsText(d.list_rows, row)} counted here.`}
        </p>
      ) : (
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow className="bg-gray-50">
                <TableHead>{itemHeader}</TableHead>
                <TableHead className="text-right">Carried by</TableHead>
                <TableHead className="text-right">{{ product: 'Products', 'list row': 'List rows' }[row] ?? 'Rows'}</TableHead>
                <TableHead>Context</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {list.items.map((item) => (
                <TableRow key={rowKey(item)}>
                  <TableCell>{renderItem(item)}</TableCell>
                  <TableCell className="text-right whitespace-nowrap">{plural(item.restaurants, place)}</TableCell>
                  <TableCell className="text-right">{item.list_rows.toLocaleString()}</TableCell>
                  <TableCell className="text-xs text-gray-500">
                    {`Carried by ${item.restaurants.toLocaleString()} of ${plural(d.restaurants, place)} (${pct(item.share_of_restaurants)})`}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </section>
  );
}

export function QMAdminDataSummary({ tabs }: { tabs?: ReactNode } = {}) {
  const [state, setState] = useState('');
  const [city, setCity] = useState('');
  const [limit, setLimit] = useState(25);
  const [kinds, setKinds] = useState<DataSummaryKind[]>(ALL_KINDS);
  const [data, setData] = useState<AdminDataSummary | null>(null);
  const [states, setStates] = useState<AdminDataSummary['markets']['states']>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reload, setReload] = useState(0);

  useEffect(() => {
    let live = true;
    setLoading(true);
    setError(null);
    getAdminDataSummary({ state: state || undefined, city: city || undefined, limit, kinds }).then((res) => {
      if (!live) return;
      setLoading(false);
      if (res.data) {
        setData(res.data);
        setStates(res.data.markets?.states ?? []);
      } else {
        setError(res.error || 'The data summary did not load.');
      }
    });
    return () => { live = false; };
  }, [state, city, limit, kinds, reload]);

  const market = marketLabel(state, data?.market.city || city);
  const cities = state ? data?.markets.cities ?? [] : [];
  // A picked market stays picked when the kinds change, even at zero places.
  const stateGone = !!state && !loading && !states.some((s) => s.state === state);
  const cityGone = !!city && !loading && !cities.some((c) => c.city === city);

  // At least one kind stays on, so the page always counts something.
  const toggleKind = (kind: DataSummaryKind) => setKinds((now) => {
    const next = ALL_KINDS.filter((k) => (k === kind ? !now.includes(k) : now.includes(k)));
    return next.length ? next : now;
  });

  return (
    <div className={ADMIN_PAGE_FRAME} style={ADMIN_PAGE_FRAME_STYLE}>
      <h1 className="text-2xl font-bold text-[#2A2A2A] mb-6" style={{ fontFamily: "'Playfair Display', serif" }}>
        Drinks
      </h1>

      {tabs}

      <p className="text-sm text-gray-500 mb-4">
        Counts from restaurant and hotel wine lists, and from store shelves. Market is the city and state in each place's address.
        Every number reads against the coverage strip.
      </p>

      <div className="flex flex-wrap items-end gap-3 mb-5">
        <label className="text-xs text-gray-600">
          State
          <select
            data-testid="ds-state"
            className="block mt-1 border border-gray-300 rounded-md px-2 py-1 text-sm bg-white"
            value={state}
            onChange={(e) => { setState(e.target.value); setCity(''); }}
          >
            <option value="">All states</option>
            {stateGone && <option value={state}>{`${state} (0)`}</option>}
            {states.map((s) => (
              <option key={s.state} value={s.state}>{`${s.state} (${s.restaurants.toLocaleString()})`}</option>
            ))}
          </select>
        </label>
        <label className="text-xs text-gray-600">
          City
          <select
            data-testid="ds-city"
            className="block mt-1 border border-gray-300 rounded-md px-2 py-1 text-sm bg-white disabled:bg-gray-100"
            value={city}
            disabled={!state}
            title={state ? undefined : 'Pick a state first'}
            onChange={(e) => setCity(e.target.value)}
          >
            <option value="">{state ? 'All cities' : 'Pick a state first'}</option>
            {cityGone && <option value={city}>{`${city} (0)`}</option>}
            {cities.map((c) => (
              <option key={c.city} value={c.city}>{`${c.city} (${c.restaurants.toLocaleString()})`}</option>
            ))}
          </select>
        </label>
        <fieldset className="text-xs text-gray-600" data-testid="ds-kinds">
          <legend>Places</legend>
          <div className="flex flex-wrap gap-3 mt-1 border border-gray-300 rounded-md px-2 py-1 text-sm bg-white">
            {KINDS.map(({ kind, label }) => {
              const on = kinds.includes(kind);
              const last = on && kinds.length === 1;
              return (
                <label key={kind} className="inline-flex items-center gap-1.5" title={last ? 'Keep at least one' : undefined}>
                  <input type="checkbox" data-testid={`ds-kind-${kind}`} checked={on} disabled={last}
                    onChange={() => toggleKind(kind)} />
                  {label}
                </label>
              );
            })}
          </div>
        </fieldset>
        <label className="text-xs text-gray-600">
          Rows per list
          <select
            data-testid="ds-limit"
            className="block mt-1 border border-gray-300 rounded-md px-2 py-1 text-sm bg-white"
            value={limit}
            onChange={(e) => setLimit(Number(e.target.value))}
          >
            {LIMITS.map((n) => <option key={n} value={n}>{n}</option>)}
          </select>
        </label>
      </div>

      {error && (
        <div className="text-sm text-red-600 py-6" data-testid="ds-error">
          {error}{' '}
          <button type="button" className="underline" onClick={() => setReload((n) => n + 1)}>Try again</button>
        </div>
      )}

      {!error && loading && !data && (
        <p className="text-sm text-gray-500 py-6" data-testid="ds-loading">
          Counting restaurants, hotels, and stores for {market}...
        </p>
      )}

      {!error && data && (
        <SummaryBody data={data} market={market} loading={loading} />
      )}
    </div>
  );
}

function SummaryBody({ data, market, loading }: { data: AdminDataSummary; market: string; loading: boolean }) {
  const c = data.coverage;
  const w = data.wines;
  const gb = w.glass_bottle;
  // The kinds the numbers were counted for, not the boxes just clicked.
  const kinds: DataSummaryKind[] = data.market.kinds ?? ['restaurant', 'hotel'];
  const { place } = nounsFor(kinds);
  const hasLists = kinds.some((k) => k !== 'retail');
  const hasStores = kinds.includes('retail');
  const hasHotels = kinds.includes('hotel');
  const mixed = hasLists && hasStores;

  const menuPlaces = c.menu_places ?? c.restaurants;
  const menuNoun = nounsFor(kinds.filter((k) => k !== 'retail')).place;
  const ofMenuPlaces = (n: number) => (menuPlaces ? `${pct(n / menuPlaces)} of ${menuNoun}s` : undefined);
  const hotelRestaurants = c.hotel_restaurants ?? 0;
  const stores = c.stores ?? 0;
  const products = c.products ?? 0;

  const hidden = [
    !hasLists && 'Food menus, wine lists, and by the glass do not apply to stores, so those tiles are hidden.',
    mixed && 'Food menu, wine list, and by the glass tiles count restaurants and hotels only. Shelf tiles count stores only.',
  ].filter(Boolean).join(' ');

  return (
    <div className={loading ? 'opacity-60' : undefined} aria-busy={loading}>
      {loading && <p className="text-xs text-gray-400 mb-2" data-testid="ds-refreshing">Updating for {market}...</p>}
      {hidden && <p className="text-xs text-gray-500 mb-2" data-testid="ds-applies">{hidden}</p>}

      <div data-testid="ds-coverage" className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2 mb-6">
        {kinds.includes('restaurant') && (
          <SummaryTile testId="ds-tile-restaurants" label="Restaurants" value={menuPlaces - hotelRestaurants}
            title="Active restaurants in this market that are not in a hotel (test and placeholder rows left out)" />
        )}
        {hasHotels && (
          <SummaryTile testId="ds-tile-hotels" label="Hotel restaurants" value={hotelRestaurants}
            detail={`in ${plural(c.hotels ?? 0, 'hotel')}`}
            title="Active restaurants and bars that belong to a hotel" />
        )}
        {hasLists && (
          <>
            <SummaryTile testId="ds-tile-food" label="With a food menu" value={c.with_food_menu}
              detail={ofMenuPlaces(c.with_food_menu)} />
            <SummaryTile testId="ds-tile-wine-list" label="With a wine list" value={c.with_wine_list}
              detail={ofMenuPlaces(c.with_wine_list)} />
            <SummaryTile testId="ds-tile-linked-restaurants" label="With rows linked to a wine" value={c.with_linked_wine_rows}
              detail={ofMenuPlaces(c.with_linked_wine_rows)}
              title="Places with at least one list row linked to a beverage in the corpus" />
            <SummaryTile testId="ds-tile-list-rows" label="Wine list rows" value={c.list_rows} />
            <SummaryTile testId="ds-tile-linked-rows" label="Rows linked to a wine" value={c.linked_rows}
              detail={c.list_rows ? `${pct(c.linked_share)} of rows` : undefined} />
            <SummaryTile testId="ds-tile-unlinked-rows" label="Rows not linked" value={c.unlinked_rows}
              title="Counted here only. An unlinked row is never matched to a wine by its name." />
          </>
        )}
        {hasStores && (
          <>
            <SummaryTile testId="ds-tile-stores" label="Stores" value={stores}
              title="Live stores in this market (targets and prospects left out)" />
            <SummaryTile testId="ds-tile-stores-products" label="With a catalog" value={c.stores_with_products ?? 0}
              detail={stores ? `${pct((c.stores_with_products ?? 0) / stores)} of stores` : undefined} />
            <SummaryTile testId="ds-tile-products" label="Shelf products" value={products}
              title="Products showing on store shelves. Hidden products are left out." />
            <SummaryTile testId="ds-tile-linked-products" label="Products linked to a wine" value={c.linked_products ?? 0}
              detail={products ? `${pct(c.linked_products_share)} of products` : undefined} />
            <SummaryTile testId="ds-tile-unlinked-products" label="Products not linked" value={c.unlinked_products ?? 0}
              title="Counted here only. A product is never matched to a wine by its name." />
          </>
        )}
      </div>

      {c.restaurants === 0 ? (
        <p className="text-sm text-gray-500 py-6" data-testid="ds-empty-market">
          {`No ${place}s on file for ${market}. Pick another state or city, or load ${place}s for this market first.`}
        </p>
      ) : c.list_rows + products === 0 ? (
        <p className="text-sm text-gray-500 py-6" data-testid="ds-no-lists">
          {`${plural(c.restaurants, place)} in ${market}, but no ${hasLists ? 'wine lists' : 'catalogs'}${mixed ? ' or catalogs' : ''} on file yet, so there are no wines to count.`}
        </p>
      ) : (
        <>
          {hasLists && c.list_rows > 0 && (
            <>
              <h2 className="text-sm font-semibold text-[#2A2A2A] mb-2">By the glass and by the bottle</h2>
              <p className="text-xs text-gray-500 mb-2" data-testid="ds-glass-basis">
                {`Rows that print a glass or bottle price, out of ${plural(gb.denominator.list_rows, 'list row')} at ${plural(gb.denominator.restaurants, menuNoun)}. Counts only, never the amount.`}
              </p>
              <div data-testid="ds-glass-bottle" className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2 mb-6">
                <SummaryTile testId="ds-tile-glass-only" label="Glass only" value={gb.glass_only} />
                <SummaryTile testId="ds-tile-bottle-only" label="Bottle only" value={gb.bottle_only} />
                <SummaryTile testId="ds-tile-both" label="Glass and bottle" value={gb.both} />
                <SummaryTile testId="ds-tile-neither" label="No price printed" value={gb.neither} />
                <SummaryTile testId="ds-tile-glass-share" label="Rows by the glass" value={gb.glass_only + gb.both}
                  detail={`${pct(gb.glass_share)} of rows`} />
                <SummaryTile testId="ds-tile-glass-restaurants" label="Pouring by the glass"
                  value={gb.restaurants_by_the_glass} />
              </div>
            </>
          )}

          <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
            <CountTable
              testId="ds-carried"
              title={`Wines by number of ${place}s carrying them`}
              itemHeader="Wine"
              noun="wine"
              kinds={kinds} list={w.carried}
              rowKey={(i) => i.beverage_id}
              renderItem={(i) => (
                <div>
                  <Link to={`/qm-admin/beverages/wines/${i.beverage_id}`} className="text-[#2F6F8A] hover:underline">
                    {i.name}
                  </Link>
                  <p className="text-xs text-gray-500">
                    {[i.producer, i.color ? colorLabel(i.color) : null].filter(Boolean).join(' · ') || 'No producer on file'}
                  </p>
                </div>
              )}
            />
            <CountTable
              testId="ds-grapes" title="Grapes" itemHeader="Grape" noun="grape" kinds={kinds} list={w.grapes}
              rowKey={(i) => i.grape} renderItem={(i) => grapeLabel(i.grape)}
            />
            <CountTable
              testId="ds-colors" title="Colors" itemHeader="Color" noun="wine color" kinds={kinds} list={w.colors}
              rowKey={(i) => i.color} renderItem={(i) => colorLabel(i.color)}
            />
            <CountTable
              testId="ds-countries" title="Countries" itemHeader="Country" noun="country" kinds={kinds} list={w.countries}
              rowKey={(i) => i.country} renderItem={(i) => i.country}
            />
            <CountTable
              testId="ds-regions" title="Regions" itemHeader="Region" noun="region" kinds={kinds} list={w.regions}
              rowKey={(i) => i.region} renderItem={(i) => i.region}
            />
            <CountTable
              testId="ds-producers" title="Producers" itemHeader="Producer" noun="producer" kinds={kinds} list={w.producers}
              rowKey={(i) => i.producer_id} renderItem={(i) => i.producer}
            />
          </div>
        </>
      )}
      <p className="text-[11px] text-gray-400 mt-4">Counted {new Date(data.generated_at).toLocaleString()}.</p>
    </div>
  );
}

