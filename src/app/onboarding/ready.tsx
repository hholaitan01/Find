import { router } from 'expo-router';

import { Button } from '@/components/Button';
import { Screen } from '@/components/Screen';
import { Text } from '@/components/Text';
import { BackButton, Notice, PageTitle } from '@/components/blocks';
import { useApp } from '@/state/AppState';

/** "Onboard ready / …" */
export default function OnboardReady() {
  const { location, draft, profile } = useApp();
  const role = profile?.role ?? draft.role;
  const offersServices = role === 'provider' || role === 'both';
  return (
    <Screen hideMode>
      <BackButton to="/onboarding/location" />
      <PageTitle title="You’re in the right place" subtitle="Your selected location is ready." />
      <Notice title={location} body="Nearby services and recommendations use your neighbourhood. Change it any time from Home." />
      <Text variant="small" color="muted">
        {offersServices
          ? 'Next, tell customers what you do so they can find you.'
          : 'You can now search, compare and message providers near you.'}
      </Text>
      <Button
        label="Continue"
        onPress={() => router.push(offersServices ? '/onboarding/provider-setup' : '/onboarding/complete')}
      />
    </Screen>
  );
}
