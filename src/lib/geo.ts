import type { Provider } from './types';

export type Coords = { lat: number; lng: number };

/** Area centres, mirrored from the `areas` table so distances work before any request. */
export const AREA_COORDS: Record<string, Coords> = {
  'Yaba, Lagos': { lat: 6.5095, lng: 3.3711 },
  'Surulere, Lagos': { lat: 6.4969, lng: 3.3481 },
  'Ikeja, Lagos': { lat: 6.6018, lng: 3.3515 },
  'Lekki, Lagos': { lat: 6.4474, lng: 3.4723 },
  'Victoria Island, Lagos': { lat: 6.4281, lng: 3.4219 },
  'Ikoyi, Lagos': { lat: 6.4549, lng: 3.4366 },
  'Gbagada, Lagos': { lat: 6.555, lng: 3.389 },
  'Ajah, Lagos': { lat: 6.4678, lng: 3.5711 },
  'Maryland, Lagos': { lat: 6.571, lng: 3.367 },
  'Magodo, Lagos': { lat: 6.62, lng: 3.38 },
  'Festac, Lagos': { lat: 6.466, lng: 3.283 },
  'Apapa, Lagos': { lat: 6.4489, lng: 3.359 },
  'Ikorodu, Lagos': { lat: 6.6194, lng: 3.5105 },
  'Oshodi, Lagos': { lat: 6.555, lng: 3.343 },
};

export const DEFAULT_COORDS = AREA_COORDS['Yaba, Lagos'];

export function areaCoords(area: string | null | undefined): Coords {
  return (area && AREA_COORDS[area]) || DEFAULT_COORDS;
}

/** Great-circle distance in metres. */
export function metresBetween(a: Coords, b: Coords) {
  const toR = Math.PI / 180;
  const dLat = (b.lat - a.lat) * toR;
  const dLng = (b.lng - a.lng) * toR;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * toR) * Math.cos(b.lat * toR) * Math.sin(dLng / 2) ** 2;
  return Math.round(2 * 6371000 * Math.asin(Math.sqrt(h)));
}

export function providerCoords(p: Pick<Provider, 'lat' | 'lng' | 'location'>): Coords {
  return p.lat != null && p.lng != null ? { lat: p.lat, lng: p.lng } : areaCoords(p.location);
}

/** Replace the stored distance with the real one from where the user is. */
export function withDistance<T extends Provider>(p: T, origin: Coords): T {
  return { ...p, distance_m: metresBetween(origin, providerCoords(p)) };
}

/** The closest known area to a point, for labelling a GPS position. */
export function nearestArea(c: Coords) {
  let best = 'Yaba, Lagos';
  let bestD = Infinity;
  for (const [name, a] of Object.entries(AREA_COORDS)) {
    const d = metresBetween(c, a);
    if (d < bestD) {
      bestD = d;
      best = name;
    }
  }
  return best;
}

/** Google Maps directions (opens the Maps app on phones). */
export function directionsUrl(c: Coords) {
  return `https://www.google.com/maps/dir/?api=1&destination=${c.lat},${c.lng}`;
}
