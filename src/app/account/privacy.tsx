import { router } from 'expo-router';

import { Button } from '@/components/Button';
import { Screen } from '@/components/Screen';
import { Text } from '@/components/Text';
import { BackButton, Notice, PageTitle } from '@/components/blocks';

/** "Privacy and safety" */
export default function Privacy() {
  return (
    <Screen>
      <BackButton to="/account" />
      <PageTitle title="Privacy and safety" subtitle="Review provider information before sharing job details." />
      <Text variant="body" color="muted">
        Share only the details needed for the job. Use the report and block options on any provider’s profile if something
        doesn’t feel right.
      </Text>
      <Notice
        tone="info"
        title="Agree before work starts"
        body="Put the scope, price, date and location in a written job agreement before anyone starts work or travels."
      />
      <Notice
        tone="info"
        title="Your phone number"
        body="Providers only see your number if you call them. Messages in Find keep your number private."
      />
      <Button variant="secondary" label="Blocked providers" onPress={() => router.push('/account/blocked')} />
      <Button variant="ghost" label="Back to your account" onPress={() => router.navigate('/account')} />
    </Screen>
  );
}
