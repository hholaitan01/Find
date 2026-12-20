import { router } from 'expo-router';

import { Button } from '@/components/Button';
import { Screen } from '@/components/Screen';
import { BackButton, Notice, PageTitle } from '@/components/blocks';
import { useApp } from '@/state/AppState';

/** "Complete" — Step 5 of 5 (Seeker, Provider and Both). */
export default function Complete() {
  const { profile, draft, setMode } = useApp();
  const role = profile?.role ?? draft.role ?? 'seeker';
  const hiring = () => {
    setMode('hiring');
    router.replace('/');
  };
  if (role === 'seeker') {
    return (
      <Screen hideMode>
        <BackButton label="Back" />
        <PageTitle title="Ready to find your people" subtitle="Step 5 of 5 • Welcome to Find" />
        <Notice title="Account created" body="Search, compare and contact local providers." />
        <Button label="Start finding services" onPress={hiring} />
      </Screen>
    );
  }
  return (
    <Screen hideMode>
      <BackButton label="Back" />
      <PageTitle title="Your profile is ready" subtitle="Step 5 of 5 • Welcome to Find" />
      <Notice
        title="Account created"
        body={
          role === 'both'
            ? 'Hire and work from one account. Use the mode switch above.'
            : 'Your service profile is ready to receive enquiries.'
        }
      />
      <Button
        label="Open my dashboard"
        onPress={() => {
          setMode('working');
          router.replace('/business');
        }}
      />
      <Button variant="secondary" label="Explore Hiring" onPress={hiring} />
    </Screen>
  );
}
