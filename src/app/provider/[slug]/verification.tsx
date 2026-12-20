import { router, useLocalSearchParams } from 'expo-router';

import { Button } from '@/components/Button';
import { Screen } from '@/components/Screen';
import { Text } from '@/components/Text';
import { BackButton, Notice, PageTitle } from '@/components/blocks';
import { useProvider } from '@/lib/api';

/** "Verification details" */
export default function Verification() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const p = useProvider(slug).data;
  return (
    <Screen>
      <BackButton />
      <PageTitle title="About verification" subtitle="Verification does not guarantee job quality." />
      <Notice tone="success" title="Verified badge" body="Indicates a reviewed identity." />
      <Text variant="body" color="muted">
        Compare reviews, past work and service details.
      </Text>
      <Text variant="body" color="muted">
        Agree scope, price and timing before work starts.
      </Text>
      <Button variant="secondary" label="Back to provider controls" onPress={() => router.back()} />
      {p ? (
        <Text variant="label" color={p.verified ? 'greenDark' : 'muted'}>
          {p.verified ? 'Verified provider' : 'Local service provider'}
        </Text>
      ) : null}
    </Screen>
  );
}
