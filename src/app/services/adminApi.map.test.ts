// The admin map's one read: GET /api/v1/admin/map_places, the path Cellar (seat)
// and Assemblage settled on 2026-12-29.
//
// @vitest-environment jsdom
import { it, expect, vi, afterEach } from 'vitest';
import { getAdminMap } from './adminApi';

afterEach(() => { vi.unstubAllGlobals(); });

it('MP12 reads every place from map_places, and hands the rows back', async () => {
  const sent: string[] = [];
  vi.stubGlobal('fetch', vi.fn(async (url: string) => {
    sent.push(url);
    return new Response(JSON.stringify({ places: [{ id: 'a' }] }), { status: 200, headers: { 'Content-Type': 'application/json' } });
  }));
  const res = await getAdminMap();
  expect(sent).toHaveLength(1);
  expect(sent[0]).toMatch(/\/api\/v1\/admin\/map_places$/);
  expect(res.data?.places).toEqual([{ id: 'a' }]);
});
