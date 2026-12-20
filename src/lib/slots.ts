import { useQuery } from '@tanstack/react-query';

import { supabase } from './supabase';
import type { Provider } from './types';

export type Availability = { days: number[]; start: number; end: number; slot: number };
export const DEFAULT_AVAILABILITY: Availability = { days: [1, 2, 3, 4, 5, 6], start: 8, end: 18, slot: 120 };

/** Structured hours for each "Hours" choice in Business settings. */
export const HOURS_AVAILABILITY: Record<string, Availability> = {
  'Mon–Sat, 8am–6pm': { days: [1, 2, 3, 4, 5, 6], start: 8, end: 18, slot: 120 },
  'Mon–Fri, 9am–5pm': { days: [1, 2, 3, 4, 5], start: 9, end: 17, slot: 120 },
  'Every day, by appointment': { days: [0, 1, 2, 3, 4, 5, 6], start: 8, end: 20, slot: 120 },
};

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const pad = (n: number) => String(n).padStart(2, '0');

export function slotLabel(d: Date) {
  return `${DAYS[d.getDay()]} ${d.getDate()} ${MONTHS[d.getMonth()]}, ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/** Read a time back out of a label like "Tue 23 Dec, 10:00" or "Tomorrow, 14:00 (23 Dec)". */
export function labelToDate(label: string | null | undefined, now = new Date()): Date | null {
  if (!label) return null;
  if (/^today/i.test(label) && !/\d{2}:\d{2}/.test(label)) return new Date(now.getTime() + 60 * 60 * 1000);
  const time = label.match(/(\d{1,2}):(\d{2})/);
  const date = label.match(/(\d{1,2}) (Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)/);
  if (!time) return null;
  const d = new Date(now);
  if (date) {
    d.setMonth(MONTHS.indexOf(date[2]), Number(date[1]));
    if (d.getTime() < now.getTime() - 2 * 86400000) d.setFullYear(d.getFullYear() + 1);
  } else if (/^tomorrow/i.test(label)) d.setDate(d.getDate() + 1);
  d.setHours(Number(time[1]), Number(time[2]), 0, 0);
  return d;
}

/** Free visit times over the next 7 days, from the provider's hours minus their booked jobs. */
export function freeSlots(av: Availability, busy: Date[], now = new Date()) {
  const out: { day: string; slots: { at: Date; label: string }[] }[] = [];
  const slotMs = av.slot * 60000;
  for (let i = 0; i < 7; i++) {
    const day = new Date(now);
    day.setDate(now.getDate() + i);
    if (!av.days.includes(day.getDay())) continue;
    const slots: { at: Date; label: string }[] = [];
    for (let h = av.start * 60; h + av.slot <= av.end * 60; h += av.slot) {
      const at = new Date(day);
      at.setHours(Math.floor(h / 60), h % 60, 0, 0);
      if (at.getTime() < now.getTime() + 60 * 60000) continue; // at least an hour's notice
      if (busy.some((b) => Math.abs(b.getTime() - at.getTime()) < slotMs)) continue;
      slots.push({ at, label: slotLabel(at) });
    }
    if (slots.length) out.push({ day: i === 0 ? 'Today' : i === 1 ? 'Tomorrow' : `${DAYS[day.getDay()]} ${day.getDate()} ${MONTHS[day.getMonth()]}`, slots });
  }
  return out;
}

export function useFreeSlots(provider: Pick<Provider, 'id'> & { availability?: Availability | null }) {
  return useQuery({
    queryKey: ['slots', provider.id],
    queryFn: async () => {
      const { data } = await supabase.rpc('provider_busy', { p_provider: provider.id });
      const busy = ((data as string[] | null) ?? []).map((s) => new Date(s));
      return freeSlots(provider.availability ?? DEFAULT_AVAILABILITY, busy);
    },
  });
}
