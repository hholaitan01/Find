import { useQuery } from '@tanstack/react-query';
import * as Linking from 'expo-linking';
import { Platform } from 'react-native';

import { supabase } from './supabase';
import type { Provider } from './types';

export type Insights = {
  days: number;
  views: number;
  chats: number;
  requests: number;
  accepted: number;
  completed: number;
  quotes_sent: number;
  quotes_won: number;
  earned: number;
  held: number;
  agreed_value: number;
  new_reviews: number;
  avg_rating: number | null;
  by_day: { day: string; views: number }[];
};

export function useInsights(days: number) {
  return useQuery({
    queryKey: ['insights', days],
    queryFn: async () => {
      const { data, error } = await supabase.rpc('provider_insights', { p_days: days });
      if (error) throw error;
      return data as Insights | null;
    },
  });
}

/** Link to a provider's public profile. Set EXPO_PUBLIC_WEB_URL to the website once it's live; until then it's an app link. */
export function profileLink(slug: string) {
  const web = process.env.EXPO_PUBLIC_WEB_URL;
  if (web) return `${web.replace(/\/$/, '')}/provider/${slug}`;
  if (Platform.OS === 'web' && typeof window !== 'undefined') return `${window.location.origin}/provider/${slug}`;
  return Linking.createURL(`/provider/${slug}`);
}

/** Ids of the top three rated providers in each area. */
export function useTopRated() {
  return useQuery({
    queryKey: ['top-rated'],
    staleTime: 60 * 60_000,
    queryFn: async () => {
      const { data, error } = await supabase.rpc('top_rated_by_area');
      if (error) throw error;
      return new Map(((data as { provider_id: string; area: string }[]) ?? []).map((r) => [r.provider_id, r.area]));
    },
  });
}

/** Short trust badges earned from real activity. */
export function badgesFor(p: Pick<Provider, 'id' | 'reply_minutes' | 'jobs_done' | 'verified'> & { id_verified?: boolean }, top?: Map<string, string>) {
  const out: string[] = [];
  const area = top?.get(p.id);
  if (area) out.push(`Top rated in ${area}`);
  if (p.id_verified ?? p.verified) out.push('ID verified');
  if (p.reply_minutes <= 15) out.push('Replies in minutes');
  if (p.jobs_done >= 100) out.push('100+ jobs');
  return out;
}
