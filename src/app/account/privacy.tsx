import { router } from 'expo-router';

import { Button } from '@/components/Button';
import { Screen } from '@/components/Screen';
import { Text } from '@/components/Text';
import { BackButton, PageTitle } from '@/components/blocks';

/** "Privacy and safety" */
export default function Privacy() {
  return (
    <Screen>
      <BackButton to="/account" />
      <PageTitle title="Privacy and safety" subtitle="Review provider information before sharing job details." />
      <Text variant="body" color="muted">
        Share the details needed for the job. Use the report and block controls if a conversation causes concern.
      </Text>
      <Button variant="secondary" label="Blocked providers" onPress={() => router.push('/account/blocked')} />
      <Button variant="ghost" label="Back to account" onPress={() => router.navigate('/account')} />
    </Screen>
  );
}
