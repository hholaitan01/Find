import type { ProviderFilter, ProviderSort } from './api';

/** Results-screen parameters, kept in the URL so Back, Filters and Sort round-trip cleanly. */
export type ResultsParams = {
  q?: string;
  category?: string;
  sort?: ProviderSort;
  urgent?: '1';
  available?: '1';
  /** Legacy shortcut used by Home: filter=urgent | available. */
  filter?: 'urgent' | 'available';
};

export function readResultsParams(p: Record<string, string | string[] | undefined>): ResultsParams {
  const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) || undefined;
  const filter = one(p.filter);
  const sort = one(p.sort);
  return {
    q: one(p.q),
    category: one(p.category),
    sort: sort === 'nearest' || sort === 'rating' ? sort : undefined,
    urgent: one(p.urgent) === '1' || filter === 'urgent' ? '1' : undefined,
    available: one(p.available) === '1' || filter === 'available' ? '1' : undefined,
  };
}

/** Drop empty values so expo-router doesn't serialise "undefined". */
export function cleanParams(p: ResultsParams) {
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(p)) if (v) out[k] = v;
  return out;
}

export function toFilter(p: ResultsParams): ProviderFilter {
  return { q: p.q, category: p.category, sort: p.sort, urgent: p.urgent === '1', available: p.available === '1' };
}

export function resultsTitle(p: ResultsParams) {
  if (p.urgent) return 'Need help right now?';
  if (p.available) return 'Available now';
  if (p.sort === 'nearest') return 'Nearest first';
  if (p.sort === 'rating') return 'Highest rated';
  return 'People near you';
}

export const POPULAR_SEARCHES = [
  { label: 'Generator repair', slug: 'generator-repair' },
  { label: 'Driver for the day', slug: 'driver-for-the-day' },
  { label: 'Graphic design', slug: 'graphic-design' },
  { label: 'Carpenter', slug: 'carpenter' },
  { label: 'Plumber', slug: 'plumber' },
];
