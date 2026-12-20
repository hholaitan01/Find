import { router, usePathname } from 'expo-router';
import type { ReactNode } from 'react';

import { useApp } from '@/state/AppState';
import { Button } from './Button';
import { Screen } from './Screen';
import type { Tab } from './BottomNav';
import { BackButton, PageTitle } from './blocks';

/** Renders children only for signed-in users; otherwise the "Find your people" sign-in screen. */
export function SignInGate({ children, tab }: { children: ReactNode; tab?: Tab }) {
  const { userId } = useApp();
  const path = usePathname();
  if (userId) return <>{children}</>;
  return (
    <Screen tab={tab}>
      <BackButton to="/" label="Home" />
      <PageTitle title="Find your people" subtitle="Browse services or sign in to continue your conversations." />
      <Button label="Sign in" onPress={() => router.push({ pathname: '/auth/sign-in', params: { returnTo: path } })} />
      <Button variant="secondary" label="Create an account" onPress={() => router.push('/onboarding')} />
      <Button variant="secondary" label="Browse services" onPress={() => router.push('/categories')} />
    </Screen>
  );
}
