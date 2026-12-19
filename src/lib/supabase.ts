import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient } from '@supabase/supabase-js';
import { AppState, Platform } from 'react-native';

// The publishable key is safe to ship in the client; data is protected by row-level security.
const url = process.env.EXPO_PUBLIC_SUPABASE_URL ?? 'https://uzcmggptbvzlhbtevsag.supabase.co';
const key = process.env.EXPO_PUBLIC_SUPABASE_KEY ?? 'sb_publishable_wwWI_micQcHl_1tTmW_3lw_85MLMxLI';

const isServer = typeof window === 'undefined';

export const supabase = createClient(url, key, {
  auth: {
    storage: isServer ? undefined : AsyncStorage,
    autoRefreshToken: true,
    persistSession: !isServer,
    detectSessionInUrl: Platform.OS === 'web',
  },
});

// Refresh tokens only while the app is in the foreground (native).
if (Platform.OS !== 'web') {
  AppState.addEventListener('change', (state) => {
    if (state === 'active') supabase.auth.startAutoRefresh();
    else supabase.auth.stopAutoRefresh();
  });
}

export function publicPhotoUrl(path: string) {
  return supabase.storage.from('provider-photos').getPublicUrl(path).data.publicUrl;
}
