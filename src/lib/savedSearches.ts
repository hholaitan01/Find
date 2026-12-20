import AsyncStorage from '@react-native-async-storage/async-storage';
import { useQuery, useQueryClient } from '@tanstack/react-query';

import { useApp } from '@/state/AppState';
import { supabase } from './supabase';

const RECENT_KEY = 'find.recentSearches';

/** The last few things typed into search, kept on the phone. */
export function useRecentSearches() {
  const qc = useQueryClient();
  const q = useQuery({
    queryKey: ['recent-searches'],
    staleTime: Infinity,
    queryFn: async () => JSON.parse((await AsyncStorage.getItem(RECENT_KEY)) ?? '[]') as string[],
  });
  const write = async (list: string[]) => {
    await AsyncStorage.setItem(RECENT_KEY, JSON.stringify(list));
    qc.setQueryData(['recent-searches'], list);
  };
  return {
    list: q.data ?? [],
    add: (term: string) => {
      const t = term.trim();
      if (!t) return;
      return write([t, ...(q.data ?? []).filter((x) => x.toLowerCase() !== t.toLowerCase())].slice(0, 6));
    },
    clear: () => write([]),
  };
}

export type SavedSearch = { id: string; q: string | null; category_slug: string | null; label: string; created_at: string };

/** Searches the customer asked to be alerted about when a new provider matches. */
export function useSavedSearches() {
  const { userId, origin } = useApp();
  const qc = useQueryClient();
  const q = useQuery({
    queryKey: ['saved-searches', userId],
    enabled: !!userId,
    queryFn: async () => {
      const { data, error } = await supabase.from('saved_searches').select('*').order('created_at', { ascending: false });
      if (error) throw error;
      return data as SavedSearch[];
    },
  });
  const refresh = () => qc.invalidateQueries({ queryKey: ['saved-searches', userId] });
  return {
    ...q,
    save: async (s: { q?: string; category?: string; label: string }) => {
      if (!userId) throw new Error('signed_out');
      const { error } = await supabase
        .from('saved_searches')
        .upsert(
          { user_id: userId, q: s.q || null, category_slug: s.category || null, label: s.label, lat: origin.lat, lng: origin.lng },
          { onConflict: 'user_id,label' },
        );
      if (error) throw error;
      refresh();
    },
    remove: async (id: string) => {
      const { error } = await supabase.from('saved_searches').delete().eq('id', id);
      if (error) throw error;
      refresh();
    },
  };
}
