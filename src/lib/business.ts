import { useQuery, useQueryClient } from '@tanstack/react-query';

import { useApp } from '@/state/AppState';
import { supabase } from './supabase';
import type { Job, Provider } from './types';

/** Patch the signed-in provider's own listing and refresh everything that shows it. */
export function useUpdateMyProvider() {
  const { myProvider } = useApp();
  const qc = useQueryClient();
  return async (patch: Partial<Provider>) => {
    if (!myProvider) throw new Error('No business profile');
    const { error } = await supabase.from('providers').update(patch).eq('id', myProvider.id);
    if (error) throw error;
    await Promise.all([
      qc.invalidateQueries({ queryKey: ['my-provider'] }),
      qc.invalidateQueries({ queryKey: ['provider'] }),
      qc.invalidateQueries({ queryKey: ['providers'] }),
    ]);
  };
}

export type Checklist = { key: string; label: string; done: boolean }[];

export function profileChecklist(p: Provider, phoneVerified: boolean): Checklist {
  return [
    { key: 'phone', label: 'Phone verified', done: phoneVerified },
    { key: 'location', label: 'Location selected', done: !!p.location },
    { key: 'description', label: 'Service description', done: (p.about ?? '').trim().length >= 30 },
    { key: 'photos', label: 'At least one work photo', done: (p.provider_photos?.length ?? 0) > 0 },
  ];
}

/** Pending job requests addressed to my business (the "Urgent job requests" list). */
export function usePendingRequests() {
  const { myProvider } = useApp();
  return useQuery({
    queryKey: ['jobs', 'requests', myProvider?.id],
    enabled: !!myProvider,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('jobs')
        .select('*, profiles!jobs_seeker_id_fkey(full_name)')
        .eq('provider_id', myProvider!.id)
        .eq('status', 'pending')
        .order('created_at', { ascending: false });
      if (error) throw error;
      return data as Job[];
    },
  });
}

export const SETTINGS_OPTIONS = {
  location: ['Yaba, Lagos', 'Surulere, Lagos', 'Ikeja, Lagos', 'Gbagada, Lagos'],
  service_area: ['Yaba and nearby, up to 5 km', 'Lagos Mainland, up to 15 km', 'Lagos, up to 30 km', 'Remote, across Nigeria'],
  work_mode: ['On-site visits', 'Remote work', 'On-site and remote'],
  working_hours: ['Mon–Sat, 8am–6pm', 'Mon–Fri, 9am–5pm', 'Every day, by appointment'],
  next_available: ['Tomorrow, 10:00', 'Saturday, 09:00', 'Next Monday, 09:00'],
  pricing_kind: ['Starting price', 'Hourly rate', 'Fixed quote'],
  starting_price: [5000, 15000, 25000],
  /** "Inspection included within Yaba" uses the business's own area. */
  callOutFees: (location: string) => [
    `Inspection included within ${location.split(',')[0]}`,
    '₦5,000 inspection fee, credited toward the job',
    'Travel fee quoted outside the service area',
  ],
};
