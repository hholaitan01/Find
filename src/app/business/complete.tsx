import { router } from 'expo-router';

import { Button } from '@/components/Button';
import { Screen } from '@/components/Screen';
import { SignInGate } from '@/components/SignInGate';
import { BackButton, Notice, PageTitle } from '@/components/blocks';
import { profileChecklist } from '@/lib/business';
import { useApp } from '@/state/AppState';

/** "Profile incomplete" */
export default function Complete() {
  const { myProvider: p, session, profile } = useApp();
  if (!p) {
    return (
      <SignInGate>
        <Screen tab="business">
          <BackButton to="/business" />
          <PageTitle title="No business profile yet" />
          <Button label="Offer your services" onPress={() => router.push('/onboarding/provider-setup')} />
        </Screen>
      </SignInGate>
    );
  }
  const list = profileChecklist(p, !!session?.user.phone_confirmed_at || !!profile?.phone);
  const ready = list.filter((c) => c.done);
  const needed = list.filter((c) => !c.done);
  return (
    <SignInGate>
      <Screen tab="business">
        <BackButton to="/business" />
        <PageTitle title="Complete your profile" subtitle={`${ready.length} of ${list.length} details ready`} />
        {ready.length ? <Notice title="Ready" body={ready.map((c) => c.label).join(' • ')} /> : null}
        {needed.length ? <Notice tone="warning" title="Still needed" body={needed.map((c) => c.label).join(' • ')} /> : null}
        <Button label="Edit profile" onPress={() => router.push('/business/edit')} />
        <Button variant="secondary" label="Add work photos" onPress={() => router.push('/business/photos')} />
        <Button variant="secondary" label="Set your pricing" onPress={() => router.push({ pathname: '/business/settings', params: { edit: 'pricing' } })} />
      </Screen>
    </SignInGate>
  );
}
