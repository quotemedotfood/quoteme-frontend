// WHY A WINE MATCH WAS FLAGGED, in a few words (Moose 2026-12-28: "+ Producer",
// "+ Color"). The codes are the server's, Beverages::MatchReasons in QuoteMe;
// the words are only here. The whole sentence shows on hover.
export const MATCH_REASONS: Array<{ code: string; label: string }> = [
  { code: 'producer', label: '+ Producer' },
  { code: 'color', label: '+ Color' },
  { code: 'kind', label: '+ Kind' },
  { code: 'name', label: '+ Name' },
  { code: 'no_producer', label: 'No producer' },
  { code: 'color_one_side', label: 'Color on one side' },
  { code: 'shared_producer', label: 'Shared producer name' },
  { code: 'producer_guessed', label: 'Producer guessed' },
  { code: 'grapes_disagree', label: 'Grapes disagree' },
  { code: 'new_grape', label: 'New grape' },
  { code: 'several', label: 'Several matches' },
  { code: 'catalog_line', label: 'From catalog line' },
  { code: 'ids_disagree', label: 'IDs disagree' },
  { code: 'other', label: 'Other' },
];

const LABELS = Object.fromEntries(MATCH_REASONS.map((r) => [r.code, r.label]));

/** The chips for a row. A server without codes yet gets the full sentences. */
export function reasonChips(reasons: string[] = [], codes?: string[]): Array<{ label: string; title: string }> {
  if (!codes) return reasons.map((r) => ({ label: r, title: r }));
  const paired = codes.length === reasons.length;
  return codes.map((c, i) => ({ label: LABELS[c] ?? LABELS.other, title: paired ? reasons[i] : reasons.join('; ') }));
}
