import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';

import { useApp } from '@/state/AppState';
import { metresBetween, providerCoords } from './geo';
import { supabase } from './supabase';
import type { Provider } from './types';

export type QuoteRequest = {
  id: string;
  seeker_id: string;
  category_slug: string;
  description: string;
  location: string;
  lat: number | null;
  lng: number | null;
  urgent: boolean;
  budget: number | null;
  status: 'open' | 'accepted' | 'closed';
  job_id: string | null;
  created_at: string;
  expires_at: string;
  categories?: { name: string } | null;
  profiles?: { full_name: string } | null;
};
export type Quote = {
  id: string;
  request_id: string;
  provider_id: string;
  price: number;
  available_time: string;
  message: string;
  status: 'sent' | 'accepted' | 'declined' | 'withdrawn';
  created_at: string;
  providers?: Pick<Provider, 'id' | 'slug' | 'business_name' | 'rating' | 'review_count' | 'verified' | 'reply_minutes' | 'lat' | 'lng' | 'location' | 'jobs_done'> | null;
};

export const isOpen = (r: QuoteRequest) => r.status === 'open' && new Date(r.expires_at).getTime() > Date.now();

export function useQuoteRequests() {
  const { userId } = useApp();
  return useQuery({
    queryKey: ['quote-requests', userId],
    enabled: !!userId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('quote_requests')
        .select('*, categories(name), quotes(id)')
        .eq('seeker_id', userId!)
        .order('created_at', { ascending: false });
      if (error) throw error;
      return data as (QuoteRequest & { quotes: { id: string }[] })[];
    },
  });
}

export function useQuoteRequest(id: string | undefined) {
  return useQuery({
    queryKey: ['quote-request', id],
    enabled: !!id,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('quote_requests')
        .select('*, categories(name), profiles(full_name)')
        .eq('id', id!)
        .maybeSingle();
      if (error) throw error;
      return data as QuoteRequest | null;
    },
  });
}

/** Quotes on a request, updating live as providers reply. */
export function useQuotes(requestId: string | undefined) {
  const qc = useQueryClient();
  useEffect(() => {
    if (!requestId) return;
    const ch = supabase
      .channel(`quotes:${requestId}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'quotes', filter: `request_id=eq.${requestId}` }, () =>
        qc.invalidateQueries({ queryKey: ['quotes', requestId] }),
      )
      .subscribe();
    return () => {
      supabase.removeChannel(ch);
    };
  }, [requestId, qc]);
  return useQuery({
    queryKey: ['quotes', requestId],
    enabled: !!requestId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('quotes')
        .select('*, providers(id, slug, business_name, rating, review_count, verified, reply_minutes, lat, lng, location, jobs_done)')
        .eq('request_id', requestId!)
        .order('created_at');
      if (error) throw error;
      return data as Quote[];
    },
  });
}

export function useInviteCount(requestId: string | undefined) {
  return useQuery({
    queryKey: ['quote-invites', requestId],
    enabled: !!requestId,
    queryFn: async () => {
      const { count } = await supabase.from('quote_invites').select('provider_id', { count: 'exact', head: true }).eq('request_id', requestId!);
      return count ?? 0;
    },
  });
}

/** Requests my business was invited to quote on. */
export function useMyQuoteInvites() {
  const { myProvider } = useApp();
  return useQuery({
    queryKey: ['quote-invites-mine', myProvider?.id],
    enabled: !!myProvider,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('quote_invites')
        .select('distance_m, quote_requests(*, categories(name), profiles(full_name))')
        .eq('provider_id', myProvider!.id)
        .order('created_at', { ascending: false })
        .limit(50);
      if (error) throw error;
      const { data: mine } = await supabase.from('quotes').select('request_id, price, status').eq('provider_id', myProvider!.id);
      return (data as unknown as { distance_m: number | null; quote_requests: QuoteRequest }[])
        .filter((i) => i.quote_requests)
        .map((i) => ({ ...i, myQuote: mine?.find((q) => q.request_id === i.quote_requests.id) ?? null }));
    },
  });
}

export function quoteDistance(q: Quote, origin: { lat: number; lng: number }) {
  return q.providers ? metresBetween(origin, providerCoords(q.providers)) : null;
}

export async function acceptQuote(id: string) {
  const { data, error } = await supabase.rpc('accept_quote', { p_quote: id });
  if (error) throw error;
  return data as string;
}

export function timeLeft(iso: string) {
  const ms = new Date(iso).getTime() - Date.now();
  if (ms <= 0) return 'Closed';
  const h = Math.floor(ms / 3600000);
  const m = Math.floor((ms % 3600000) / 60000);
  return h ? `${h} h ${m} min left` : `${m} min left`;
}
