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
      <Notice
        tone={p?.verified ? 'success' : 'info'}
        title={p?.verified ? 'Verified badge' : 'Not verified yet'}
        body={
          p?.verified
            ? 'Find has reviewed this provider’s identity and phone number.'
            : 'This provider hasn’t completed identity checks. Take extra care before paying.'
        }
      />
      <Text variant="body" color="muted">
        Compare reviews, past work and service details. Agree scope, price and timing in writing before work starts, and avoid
        paying in full upfront.
      </Text>
      <Button variant="secondary" label="Back" onPress={() => router.back()} />
    </Screen>
  );
}
