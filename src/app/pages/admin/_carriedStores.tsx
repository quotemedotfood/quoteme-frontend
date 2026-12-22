// EVERY STORE THAT CARRIES A DRINK, for the producer page and the drink page
// (Moose 2026-12-22). From QuoteMe Pairme::CarriedAt, by beverage id. In the
// server's name order: nothing is ranked. Each store opens its Retail page,
// and its bottles open under it.
import { Link } from 'react-router';
import type { AdminCarriedStore } from '../../services/adminApi';
import { RetailStatusPill } from './QMAdminRetailLocations';

export const money = (cents: number) => `$${(cents / 100).toFixed(cents % 100 === 0 ? 0 : 2)}`;

/** Drinks, with the Producer filter filled. */
export const drinksByProducer = (name: string) => `/qm-admin/beverages/wines?producer=${encodeURIComponent(name)}`;

function price(i: AdminCarriedStore['items'][number]): string {
  if (i.sale) return `${money(i.sale.shown_price_cents)} on sale${i.shown_price_cents != null ? `, was ${money(i.shown_price_cents)}` : ''}`;
  return i.shown_price_cents != null ? money(i.shown_price_cents) : 'no price';
}

export function CarriedStores({ stores, none }: { stores: AdminCarriedStore[] | undefined; none: string }) {
  return (
    <section className="mb-8" data-testid="carried-stores">
      <h2 className="text-lg font-semibold text-[#2A2A2A] mb-3" style={{ fontFamily: "'Playfair Display', serif" }}>Stores</h2>
      {!stores ? (
        <p className="text-sm text-gray-500 py-2">The store list is not available yet.</p>
      ) : stores.length === 0 ? (
        <p className="text-sm text-gray-500 py-2">{none}</p>
      ) : (
        <div className="bg-white border border-gray-200 rounded-xl overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-gray-50 text-left text-xs text-gray-600">
              <tr>
                <th className="px-4 py-2 font-medium">Store</th>
                <th className="px-4 py-2 font-medium">City</th>
                <th className="px-4 py-2 font-medium">Bottles</th>
              </tr>
            </thead>
            <tbody>
              {stores.map((s) => (
                <tr key={s.id} className="border-t border-gray-100 align-top" data-testid="carried-store">
                  <td className="px-4 py-2 font-medium">
                    <Link to={`/qm-admin/retail-locations/${s.id}`} className="text-[#2A2A2A] hover:text-[#7FAEC2] hover:underline">{s.name}</Link>
                    {s.status !== 'active' && <span className="ml-2"><RetailStatusPill status={s.status} /></span>}
                  </td>
                  <td className="px-4 py-2 text-gray-600">{[s.city, s.state].filter(Boolean).join(', ') || '-'}</td>
                  <td className="px-4 py-2 text-gray-600">
                    <details open={s.items.length <= 3}>
                      <summary className="cursor-pointer">{s.items.length} {s.items.length === 1 ? 'bottle' : 'bottles'}</summary>
                      <ul className="mt-1 space-y-0.5">
                        {s.items.map((i) => (
                          <li key={i.product_id}>
                            <Link to={`/qm-admin/beverages/wines/${i.beverage_id}`} className="hover:text-[#7FAEC2] hover:underline">{i.name}</Link>
                            {` · ${[i.size, price(i), i.out && 'out of stock'].filter(Boolean).join(' · ')}`}
                          </li>
                        ))}
                      </ul>
                    </details>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
