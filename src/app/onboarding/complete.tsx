import { router } from 'expo-router';

import { Button } from '@/components/Button';
import { Screen } from '@/components/Screen';
import { Notice, PageTitle } from '@/components/blocks';
import { useApp } from '@/state/AppState';

/** "Complete / …" — Step 5 of 5. */
export default function Complete() {
  const { profile, myProvider, setMode } = useApp();
  const role = profile?.role ?? 'seeker';
  const provider = role !== 'seeker' && myProvider;
  return (
    <Screen hideMode>
      <PageTitle title={provider ? 'You’re ready to get found' : 'Ready to find your people'} subtitle="Step 5 of 5 • Welcome to Find" />
      <Notice
        title="Account created"
        body={
          provider
            ? 'Your profile is live. Customers nearby can now find and message you.'
            : 'Search, compare and contact local providers.'
        }
      />
      {provider ? (
        <Button
          label="Go to my business"
          onPress={() => {
            setMode('working');
            router.replace('/business');
          }}
        />
      ) : null}
      <Button
        variant={provider ? 'secondary' : 'primary'}
        label="Start exploring"
        onPress={() => {
          setMode('hiring');
          router.replace('/');
        }}
      />
    </Screen>
  );
}
