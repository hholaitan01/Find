import { useQuery, useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { Button } from '@/components/Button';
import { Screen } from '@/components/Screen';
import { SignInGate } from '@/components/SignInGate';
import { Text } from '@/components/Text';
import { BackButton, Card, Loading, Notice, PageTitle } from '@/components/blocks';
import { supabase } from '@/lib/supabase';
import { useApp } from '@/state/AppState';
import { space } from '@/theme/tokens';

/** "Blocked providers" and "Provider unblocked". */
export default function Blocked() {
  const { userId } = useApp();
  const qc = useQueryClient();
  const [unblocked, setUnblocked] = useState<string | null>(null);
  const list = useQuery({
    queryKey: ['blocked-list', userId],
    enabled: !!userId,
    queryFn: async () => {
      const { data, error } = await supabase.from('blocks').select('provider_id, providers(business_name, slug)');
      if (error) throw error;
      return data as unknown as { provider_id: string; providers: { business_name: string; slug: string } | null }[];
    },
  });

  const unblock = async (providerId: string, name: string) => {
    await supabase.from('blocks').delete().eq('provider_id', providerId);
    setUnblocked(name);
    qc.invalidateQueries({ queryKey: ['blocked-list'] });
    qc.invalidateQueries({ queryKey: ['blocks'] });
    qc.invalidateQueries({ queryKey: ['providers'] });
  };

  return (
    <SignInGate>
      <Screen>
        <BackButton to="/account/privacy" />
        <PageTitle title="Blocked providers" subtitle="Manage your blocked providers." />
        {unblocked ? <Notice title="Provider unblocked" body="Messages and profile access are restored." /> : null}
        {list.isLoading ? <Loading /> : null}
        {list.data?.length === 0 ? <Notice tone="info" title="No blocked providers" /> : null}
        {list.data?.map((b) => (
          <Card key={b.provider_id}>
            <Text variant="label">{b.providers?.business_name}</Text>
            <View style={{ gap: space[8] }}>
              <Button size="sm" variant="secondary" label="Unblock provider" onPress={() => unblock(b.provider_id, b.providers?.business_name ?? 'this provider')} />
            </View>
          </Card>
        ))}
        {unblocked ? (
          <>
            <Button label="Browse services" onPress={() => router.push('/categories')} />
            <Button variant="secondary" label="Return to account" onPress={() => router.navigate('/account')} />
          </>
        ) : null}
      </Screen>
    </SignInGate>
  );
}
