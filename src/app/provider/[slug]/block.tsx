import { useQueryClient } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

import { Button } from '@/components/Button';
import { Screen } from '@/components/Screen';
import { SignInGate } from '@/components/SignInGate';
import { BackButton, Notice, PageTitle } from '@/components/blocks';
import { useProvider } from '@/lib/api';
import { supabase } from '@/lib/supabase';
import { useApp } from '@/state/AppState';

/** "Block confirm" and "Provider blocked". */
export default function Block() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const { userId } = useApp();
  const qc = useQueryClient();
  const p = useProvider(slug).data;
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const block = async () => {
    if (!p || !userId) return;
    setBusy(true);
    setError(null);
    const { error: e } = await supabase.from('blocks').upsert({ user_id: userId, provider_id: p.id });
    setBusy(false);
    if (e) return setError('Unable to block right now. Try again.');
    qc.invalidateQueries({ queryKey: ['blocks'] });
    qc.invalidateQueries({ queryKey: ['blocked-list'] });
    qc.invalidateQueries({ queryKey: ['providers'] });
    setDone(true);
  };

  return (
    <SignInGate>
      <Screen>
        {done ? (
          <>
            <BackButton label="Back" />
            <PageTitle title="Provider blocked" subtitle="Contact controls for this provider are paused." />
            <Button label="Manage blocked providers" onPress={() => router.replace('/account/blocked')} />
            <Button variant="secondary" label="Browse services" onPress={() => router.navigate('/categories')} />
          </>
        ) : (
          <>
            <BackButton />
            <PageTitle
              title="Block this provider?"
              subtitle="You will stop receiving messages from this provider."
            />
            <Notice tone="info" title={p?.business_name ?? '…'} />
            {error ? <Notice tone="error" title="Not blocked" body={error} /> : null}
            <Button variant="urgent" label="Block provider" loading={busy} onPress={block} />
            <Button variant="ghost" label="Cancel" onPress={() => router.back()} />
          </>
        )}
      </Screen>
    </SignInGate>
  );
}
