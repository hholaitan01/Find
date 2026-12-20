import { router } from 'expo-router';

import { Button } from '@/components/Button';
import { Screen } from '@/components/Screen';
import { Text } from '@/components/Text';
import { BackButton, PageTitle } from '@/components/blocks';

/** "Onboard ready" — You're in the right place. */
export default function OnboardReady() {
  return (
    <Screen hideMode>
      <BackButton to="/onboarding/location" />
      <PageTitle title="You’re in the right place" subtitle="Your selected location is ready." />
      <Text variant="body">Nearby services and recommendations use your neighbourhood.</Text>
      <Button label="Continue" onPress={() => router.push('/onboarding/complete')} />
    </Screen>
  );
}
