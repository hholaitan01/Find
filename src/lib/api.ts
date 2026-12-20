import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';

import { useApp } from '@/state/AppState';
import { withDistance } from './geo';
import { supabase } from './supabase';
import type { Category, Conversation, Job, JobAttachment, Message, Notification, Provider, Review } from './types';

const PROVIDER_SELECT = '*, categories(name, group_name), provider_photos(*)';

export type ProviderSort = 'recommended' | 'nearest' | 'rating';
export type ProviderFilter = { urgent?: boolean; available?: boolean; category?: string; q?: string; sort?: ProviderSort };

function sortProviders(list: Provider[], sort: ProviderSort = 'recommended') {
  const copy = [...list];
  if (sort === 'nearest') copy.sort((a, b) => a.distance_m - b.distance_m);
  else if (sort === 'rating') copy.sort((a, b) => b.rating - a.rating || b.review_count - a.review_count);
  else copy.sort((a, b) => Number(b.available_now) - Number(a.available_now) || b.rating * Math.log(b.review_count + 2) - a.rating * Math.log(a.review_count + 2));
  return copy;
}

export function useCategories() {
  return useQuery({
    queryKey: ['categories'],
    staleTime: Infinity,
    queryFn: async () => {
      const { data, error } = await supabase.from('categories').select('*').order('sort');
      if (error) throw error;
      return data as Category[];
    },
  });
}

export function useBlockedIds() {
  const { userId } = useApp();
  return useQuery({
    queryKey: ['blocks', userId],
    enabled: !!userId,
    queryFn: async () => {
      const { data, error } = await supabase.from('blocks').select('provider_id');
      if (error) throw error;
      return (data ?? []).map((b) => b.provider_id as string);
    },
  });
}

export function useProviders(filter: ProviderFilter = {}) {
  const { origin } = useApp();
  const blocked = useBlockedIds().data;
  return useQuery({
    queryKey: ['providers', filter, blocked?.length ?? 0, origin.lat, origin.lng],
    queryFn: async () => {
      let query = supabase.from('providers').select(PROVIDER_SELECT).eq('published', true);
      if (filter.category) query = query.eq('category_slug', filter.category);
      if (filter.urgent) query = query.eq('takes_urgent', true).eq('on_break', false);
      if (filter.available) query = query.eq('available_now', true).eq('on_break', false);
      let ranked: string[] | null = null;
      if (filter.q) {
        // Server-side search: everyday words, typos, then rating, distance, reply speed and verification.
        const { data: hits, error: rpcErr } = await supabase.rpc('search_providers', {
          p_q: filter.q.trim(),
          p_lat: origin.lat,
          p_lng: origin.lng,
          p_category: filter.category ?? null,
          p_urgent: !!filter.urgent,
          p_available: !!filter.available,
        });
        if (rpcErr) throw rpcErr;
        ranked = ((hits as { id: string }[] | null) ?? []).map((h) => h.id);
        if (!ranked.length) return [];
        query = query.in('id', ranked);
      }
      const { data, error } = await query;
      if (error) throw error;
      const list = (data as Provider[]).filter((p) => !blocked?.includes(p.id)).map((p) => withDistance(p, origin));
      if (ranked && (!filter.sort || filter.sort === 'recommended')) {
        return list.sort((a, b) => ranked!.indexOf(a.id) - ranked!.indexOf(b.id));
      }
      return sortProviders(list, filter.sort);
    },
  });
}

export function useProvider(slug: string | undefined) {
  const { origin } = useApp();
  return useQuery({
    queryKey: ['provider', slug, origin.lat, origin.lng],
    enabled: !!slug,
    queryFn: async () => {
      const { data, error } = await supabase.from('providers').select(PROVIDER_SELECT).eq('slug', slug!).maybeSingle();
      if (error) throw error;
      return data ? withDistance(data as Provider, origin) : null;
    },
  });
}

export function useProviderById(id: string | undefined) {
  const { origin } = useApp();
  return useQuery({
    queryKey: ['provider-id', id, origin.lat, origin.lng],
    enabled: !!id,
    queryFn: async () => {
      const { data, error } = await supabase.from('providers').select(PROVIDER_SELECT).eq('id', id!).maybeSingle();
      if (error) throw error;
      return data ? withDistance(data as Provider, origin) : null;
    },
  });
}

export function useReviews(providerId: string | undefined) {
  return useQuery({
    queryKey: ['reviews', providerId],
    enabled: !!providerId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('reviews')
        .select('*')
        .eq('provider_id', providerId!)
        .order('created_at', { ascending: false })
        .limit(20);
      if (error) throw error;
      return data as Review[];
    },
  });
}

export function useConversations(as: 'seeker' | 'provider' = 'seeker') {
  const { userId, myProvider } = useApp();
  return useQuery({
    queryKey: ['conversations', as, userId, myProvider?.id],
    enabled: !!userId && (as === 'seeker' || !!myProvider),
    queryFn: async () => {
      let q = supabase
        .from('conversations')
        .select('*, providers(id, slug, business_name, reply_minutes, owner_id, starting_price), profiles(full_name), messages(id, body, from_provider, read_at, created_at)')
        .order('last_message_at', { ascending: false })
        .order('created_at', { referencedTable: 'messages', ascending: false })
        .limit(1, { referencedTable: 'messages' });
      q = as === 'seeker' ? q.eq('seeker_id', userId!) : q.eq('provider_id', myProvider!.id);
      const { data, error } = await q;
      if (error) throw error;
      return data as Conversation[];
    },
  });
}

export function useConversation(id: string | undefined) {
  return useQuery({
    queryKey: ['conversation', id],
    enabled: !!id,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('conversations')
        .select('*, providers(id, slug, business_name, reply_minutes, owner_id, starting_price), profiles(full_name)')
        .eq('id', id!)
        .maybeSingle();
      if (error) throw error;
      return data as Conversation | null;
    },
  });
}

/** Messages for a conversation, kept live with Supabase Realtime. */
export function useMessages(conversationId: string | undefined) {
  const qc = useQueryClient();
  useEffect(() => {
    if (!conversationId) return;
    const channel = supabase
      .channel(`messages:${conversationId}`)
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'messages', filter: `conversation_id=eq.${conversationId}` },
        (payload) => {
          qc.setQueryData<Message[]>(['messages', conversationId], (old) => {
            const m = payload.new as Message;
            if (!old) return [m];
            return old.some((x) => x.id === m.id) ? old : [...old, m];
          });
        },
      )
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [conversationId, qc]);

  return useQuery({
    queryKey: ['messages', conversationId],
    enabled: !!conversationId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('messages')
        .select('*')
        .eq('conversation_id', conversationId!)
        .order('created_at');
      if (error) throw error;
      return data as Message[];
    },
  });
}

/** Find or start the signed-in seeker's conversation with a provider. */
export async function openConversation(userId: string, providerId: string) {
  const existing = await supabase
    .from('conversations')
    .select('id')
    .eq('seeker_id', userId)
    .eq('provider_id', providerId)
    .maybeSingle();
  if (existing.data) return existing.data.id as string;
  const { data, error } = await supabase
    .from('conversations')
    .insert({ seeker_id: userId, provider_id: providerId })
    .select('id')
    .single();
  if (error) throw error;
  return data.id as string;
}

const JOB_SELECT = '*, providers(id, slug, business_name, category_slug, owner_id), profiles!jobs_seeker_id_fkey(full_name)';

export function useJobs(as: 'seeker' | 'provider' = 'seeker') {
  const { userId, myProvider } = useApp();
  return useQuery({
    queryKey: ['jobs', as, userId, myProvider?.id],
    enabled: !!userId && (as === 'seeker' || !!myProvider),
    queryFn: async () => {
      let q = supabase.from('jobs').select(JOB_SELECT).order('updated_at', { ascending: false });
      q = as === 'seeker' ? q.eq('seeker_id', userId!) : q.eq('provider_id', myProvider!.id).neq('status', 'draft');
      const { data, error } = await q;
      if (error) throw error;
      return data as Job[];
    },
  });
}

export function useJob(id: string | undefined) {
  return useQuery({
    queryKey: ['job', id],
    enabled: !!id,
    queryFn: async () => {
      const { data, error } = await supabase.from('jobs').select(JOB_SELECT).eq('id', id!).maybeSingle();
      if (error) throw error;
      return data as Job | null;
    },
  });
}

export function useJobAttachments(jobId: string | undefined) {
  return useQuery({
    queryKey: ['job-attachments', jobId],
    enabled: !!jobId,
    queryFn: async () => {
      const { data, error } = await supabase.from('job_attachments').select('*').eq('job_id', jobId!).order('created_at');
      if (error) throw error;
      return data as JobAttachment[];
    },
  });
}

export function useJobReview(jobId: string | undefined) {
  return useQuery({
    queryKey: ['job-review', jobId],
    enabled: !!jobId,
    queryFn: async () => {
      const { data, error } = await supabase.from('reviews').select('*').eq('job_id', jobId!).maybeSingle();
      if (error) throw error;
      return data as Review | null;
    },
  });
}

export function useNotifications() {
  const { userId } = useApp();
  const qc = useQueryClient();
  useEffect(() => {
    if (!userId) return;
    const channel = supabase
      .channel(`notifications:${userId}`)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'notifications', filter: `user_id=eq.${userId}` }, () => {
        qc.invalidateQueries({ queryKey: ['notifications'] });
        qc.invalidateQueries({ queryKey: ['unread'] });
      })
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [userId, qc]);
  return useQuery({
    queryKey: ['notifications', userId],
    enabled: !!userId,
    queryFn: async () => {
      const { data, error } = await supabase.from('notifications').select('*').order('created_at', { ascending: false }).limit(50);
      if (error) throw error;
      return data as Notification[];
    },
  });
}

/** The signed-in customer's past jobs with one provider, newest first. */
export function useHistoryWith(providerId: string | undefined) {
  const { userId } = useApp();
  return useQuery({
    queryKey: ['history', providerId, userId],
    enabled: !!providerId && !!userId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('jobs')
        .select('id, description, status, price, scheduled_for, updated_at')
        .eq('provider_id', providerId!)
        .eq('seeker_id', userId!)
        .in('status', ['completed', 'accepted', 'pending'])
        .order('updated_at', { ascending: false })
        .limit(5);
      if (error) throw error;
      return data as Pick<Job, 'id' | 'description' | 'status' | 'price' | 'scheduled_for' | 'updated_at'>[];
    },
  });
}
