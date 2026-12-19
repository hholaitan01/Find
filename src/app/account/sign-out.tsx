import { router } from 'expo-router';
import { useState } from 'react';

import { Button } from '@/components/Button';
import { Screen } from '@/components/Screen';
import { BackButton, PageTitle } from '@/components/blocks';
import { useApp } from '@/state/AppState';

/** "Sign out confirm" */
export default function SignOutConfirm() {
  const { signOut } = useApp();
  const [busy, setBusy] = useState(false);
  return (
    <Screen>
      <BackButton to="/account" />
      <PageTitle title="Sign out of Find?" subtitle="Your profile and saved work stay with your account." />
      <Button
        variant="urgent"
        label="Sign out"
        loading={busy}
        onPress={async () => {
          setBusy(true);
          await signOut();
          router.replace('/auth/signed-out');
        }}
      />
      <Button variant="secondary" label="Stay signed in" onPress={() => router.navigate('/account')} />
    </Screen>
  );
}
