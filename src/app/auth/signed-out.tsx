import { router } from 'expo-router';

import { Button } from '@/components/Button';
import { Screen } from '@/components/Screen';
import { BackButton, PageTitle } from '@/components/blocks';

/** "Signed out" */
export default function SignedOut() {
  return (
    <Screen tab="home">
      <BackButton to="/" />
      <PageTitle title="Find your people" subtitle="Browse services or sign in to continue your conversations." />
      <Button label="Sign in" onPress={() => router.push('/auth/sign-in')} />
      <Button variant="secondary" label="Create an account" onPress={() => router.push('/onboarding')} />
      <Button variant="secondary" label="Browse services" onPress={() => router.replace('/categories')} />
    </Screen>
  );
}
