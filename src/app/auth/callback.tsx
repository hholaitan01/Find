import * as Linking from 'expo-linking';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';

import { Button } from '@/components/Button';
import { Screen } from '@/components/Screen';
import { Loading, Notice, PageTitle } from '@/components/blocks';
import { completeFromUrl } from '@/lib/auth';
import { supabase } from '@/lib/supabase';
import { useApp } from '@/state/AppState';

/** Landing route for the recovery link — "Recovery success" ("Access restored"). */
export default function AuthCallback() {
  const url = Linking.useLinkingURL();
  const { refreshProfile } = useApp();
  const [state, setState] = useState<'working' | 'done' | 'error'>('working');
  const [message, setMessage] = useState('');

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const { data } = await supabase.auth.getSession();
        const ok = data.session ? true : url ? await completeFromUrl(url) : false;
        if (cancelled) return;
        if (ok) {
          await refreshProfile();
          setState('done');
        } else {
          setState('error');
          setMessage('This link is incomplete or has already been used.');
        }
      } catch (e) {
        if (!cancelled) {
          setState('error');
          setMessage(e instanceof Error ? e.message : 'This link has expired.');
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [url, refreshProfile]);

  return (
    <Screen hideMode>
      {state === 'working' ? <Loading label="Restoring access…" /> : null}
      {state === 'done' ? (
        <>
          <PageTitle title="Access restored" subtitle="Your account is ready." />
          <Button label="Continue to account" onPress={() => router.replace('/account')} />
        </>
      ) : null}
      {state === 'error' ? (
        <>
          <PageTitle title="Link not valid" />
          <Notice tone="error" title="Unable to sign in" body={message} />
          <Button label="Request a new link" onPress={() => router.replace('/auth/recovery')} />
        </>
      ) : null}
    </Screen>
  );
}
