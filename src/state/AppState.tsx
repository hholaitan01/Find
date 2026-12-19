import AsyncStorage from '@react-native-async-storage/async-storage';
import type { Session } from '@supabase/supabase-js';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';

import { supabase } from '@/lib/supabase';
import type { AccountRole, Profile, Provider } from '@/lib/types';

export type Mode = 'hiring' | 'working';

/** Details collected during sign-up, before the phone number is verified. */
export type SignupDraft = {
  role: AccountRole;
  fullName: string;
  phone: string;
  email: string;
  location: string;
  /** Provider setup fields. */
  service: string | null;
  businessName: string;
  description: string;
  experience: string;
};

type AppStateValue = {
  ready: boolean;
  session: Session | null;
  userId: string | null;
  profile: Profile | null;
  myProvider: Provider | null;
  mode: Mode;
  setMode: (m: Mode) => void;
  location: string;
  setLocation: (l: string) => Promise<void>;
  draft: SignupDraft;
  updateDraft: (d: Partial<SignupDraft>) => void;
  refreshProfile: () => Promise<void>;
  signOut: () => Promise<void>;
};

const Ctx = createContext<AppStateValue | null>(null);
const LOCATION_KEY = 'find.location';
const MODE_KEY = 'find.mode';

export function AppStateProvider({ children }: { children: ReactNode }) {
  const qc = useQueryClient();
  const [session, setSession] = useState<Session | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [mode, setModeState] = useState<Mode>('hiring');
  const [localLocation, setLocalLocation] = useState('Yaba, Lagos');
  const [draft, setDraft] = useState<SignupDraft>({
    role: 'seeker',
    fullName: '',
    phone: '',
    email: '',
    location: 'Yaba, Lagos',
    service: null,
    businessName: '',
    description: '',
    experience: '',
  });

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setAuthReady(true);
    });
    const { data } = supabase.auth.onAuthStateChange((_e, s) => setSession(s));
    AsyncStorage.multiGet([LOCATION_KEY, MODE_KEY]).then(([[, loc], [, m]]) => {
      if (loc) setLocalLocation(loc);
      if (m === 'hiring' || m === 'working') setModeState(m);
    });
    return () => data.subscription.unsubscribe();
  }, []);

  const userId = session?.user.id ?? null;

  const profileQuery = useQuery({
    queryKey: ['profile', userId],
    enabled: !!userId,
    queryFn: async () => {
      const { data, error } = await supabase.from('profiles').select('*').eq('id', userId!).maybeSingle();
      if (error) throw error;
      return data as Profile | null;
    },
  });

  const providerQuery = useQuery({
    queryKey: ['my-provider', userId],
    enabled: !!userId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('providers')
        .select('*, categories(name, group_name), provider_photos(*)')
        .eq('owner_id', userId!)
        .maybeSingle();
      if (error) throw error;
      return data as Provider | null;
    },
  });

  const profile = userId ? (profileQuery.data ?? null) : null;
  const location = profile?.location ?? localLocation;

  const setMode = useCallback((m: Mode) => {
    setModeState(m);
    AsyncStorage.setItem(MODE_KEY, m);
  }, []);

  const setLocation = useCallback(
    async (l: string) => {
      setLocalLocation(l);
      await AsyncStorage.setItem(LOCATION_KEY, l);
      if (userId) {
        await supabase.from('profiles').update({ location: l }).eq('id', userId);
        await qc.invalidateQueries({ queryKey: ['profile', userId] });
      }
    },
    [qc, userId],
  );

  const refreshProfile = useCallback(async () => {
    await Promise.all([
      qc.invalidateQueries({ queryKey: ['profile'] }),
      qc.invalidateQueries({ queryKey: ['my-provider'] }),
    ]);
  }, [qc]);

  const signOut = useCallback(async () => {
    await supabase.auth.signOut();
    qc.clear();
    setModeState('hiring');
  }, [qc]);

  const value = useMemo<AppStateValue>(
    () => ({
      ready: authReady && (!userId || !profileQuery.isLoading),
      session,
      userId,
      profile,
      myProvider: userId ? (providerQuery.data ?? null) : null,
      mode,
      setMode,
      location,
      setLocation,
      draft,
      updateDraft: (d) => setDraft((prev) => ({ ...prev, ...d })),
      refreshProfile,
      signOut,
    }),
    [authReady, userId, profileQuery.isLoading, session, profile, providerQuery.data, mode, setMode, location, setLocation, draft, refreshProfile, signOut],
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useApp() {
  const v = useContext(Ctx);
  if (!v) throw new Error('useApp must be used inside AppStateProvider');
  return v;
}
