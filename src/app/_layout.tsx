import { BricolageGrotesque_700Bold, BricolageGrotesque_800ExtraBold } from '@expo-google-fonts/bricolage-grotesque';
import { Figtree_400Regular, Figtree_600SemiBold } from '@expo-google-fonts/figtree';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createAsyncStoragePersister } from '@tanstack/query-async-storage-persister';
import { QueryClient } from '@tanstack/react-query';
import { PersistQueryClientProvider } from '@tanstack/react-query-persist-client';
import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect, useState } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { LaunchScreen } from '@/components/LaunchScreen';
import { usePushNotifications } from '@/lib/push';
import { AppStateProvider, useApp } from '@/state/AppState';
import { PreferencesProvider, usePrefs } from '@/state/Preferences';
import { colors } from '@/theme/tokens';

SplashScreen.preventAutoHideAsync();

const DAY = 24 * 60 * 60 * 1000;
const queryClient = new QueryClient({
  defaultOptions: { queries: { staleTime: 30_000, gcTime: DAY, retry: 1 } },
});

// Public listings are kept on the phone so the app opens with something to show on a weak connection.
const PUBLIC_QUERIES = ['categories', 'providers', 'provider', 'reviews'];
const persister = createAsyncStoragePersister({ storage: typeof window === 'undefined' ? undefined : AsyncStorage, key: 'find.cache', throttleTime: 2000 });

function Shell() {
  const { ready, userId, profile } = useApp();
  const { dataSaver } = usePrefs();
  useEffect(() => {
    // With data saver on, lean on what's already loaded for longer.
    queryClient.setDefaultOptions({ queries: { staleTime: dataSaver ? 10 * 60_000 : 30_000, gcTime: DAY, retry: 1 } });
  }, [dataSaver]);
  usePushNotifications(userId, !!profile?.notifications_enabled);
  const [minElapsed, setMinElapsed] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setMinElapsed(true), 1200);
    return () => clearTimeout(t);
  }, []);
  return (
    <>
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.cream }, animation: 'fade' }} />
      {!(ready && minElapsed) ? <LaunchScreen /> : null}
    </>
  );
}

export default function RootLayout() {
  const [fontsLoaded] = useFonts({
    BricolageGrotesque_700Bold,
    BricolageGrotesque_800ExtraBold,
    Figtree_400Regular,
    Figtree_600SemiBold,
  });

  useEffect(() => {
    if (fontsLoaded) SplashScreen.hideAsync();
  }, [fontsLoaded]);

  if (!fontsLoaded) return null;

  return (
    <SafeAreaProvider>
      <PersistQueryClientProvider
        client={queryClient}
        persistOptions={{
          persister,
          maxAge: DAY,
          buster: 'v1',
          dehydrateOptions: { shouldDehydrateQuery: (q) => q.state.status === 'success' && PUBLIC_QUERIES.includes(String(q.queryKey[0])) },
        }}>
        <PreferencesProvider>
          <AppStateProvider>
            <Shell />
          </AppStateProvider>
        </PreferencesProvider>
      </PersistQueryClientProvider>
    </SafeAreaProvider>
  );
}
