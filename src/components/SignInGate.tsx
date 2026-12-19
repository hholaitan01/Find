import { router, usePathname } from 'expo-router';
import type { ReactNode } from 'react';

import { useApp } from '@/state/AppState';
import { Button } from './Button';
import { Screen } from './Screen';
import type { Tab } from './BottomNav';
import { PageTitle } from './blocks';

/** Renders children only for signed-in users; otherwise a sign-in prompt that returns here afterwards. */
export function SignInGate({
  children,
  title = 'Sign in to continue',
  subtitle = 'Use your phone number to sign in or create a free account.',
  tab,
}: {
  children: ReactNode;
  title?: string;
  subtitle?: string;
  tab?: Tab;
}) {
  const { userId } = useApp();
  const path = usePathname();
  if (userId) return <>{children}</>;
  return (
    <Screen tab={tab}>
      <PageTitle title={title} subtitle={subtitle} />
      <Button label="Sign in" onPress={() => router.push({ pathname: '/auth/sign-in', params: { returnTo: path } })} />
      <Button variant="secondary" label="Create an account" onPress={() => router.push('/onboarding')} />
    </Screen>
  );
}
