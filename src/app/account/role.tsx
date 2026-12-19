import { router } from 'expo-router';
import { useState } from 'react';

import { Button } from '@/components/Button';
import { OptionList } from '@/components/OptionList';
import { Screen } from '@/components/Screen';
import { SignInGate } from '@/components/SignInGate';
import { BackButton, Notice, PageTitle } from '@/components/blocks';
import { ROLE_OPTIONS } from '@/lib/roles';
import { supabase } from '@/lib/supabase';
import type { AccountRole } from '@/lib/types';
import { useApp } from '@/state/AppState';

/** "Role preferences" */
export default function RolePreferences() {
  const { profile, userId, myProvider, refreshProfile } = useApp();
  const [saved, setSaved] = useState(false);
  const choose = async (role: AccountRole) => {
    if (!userId) return;
    await supabase.from('profiles').update({ role }).eq('id', userId);
    await refreshProfile();
    setSaved(true);
  };
  return (
    <SignInGate>
      <Screen>
        <BackButton to="/account" />
        <PageTitle title="Your preferred role" subtitle="Switch modes from the header without creating another account." />
        <OptionList options={ROLE_OPTIONS} selected={profile?.role} onSelect={choose} />
        {saved ? <Notice title="Preference saved" body="Find opens in the mode that suits you." /> : null}
        {saved && profile?.role !== 'seeker' && !myProvider ? (
          <Button label="Set up your services" onPress={() => router.push('/onboarding/provider-setup')} />
        ) : null}
        <Button variant="secondary" label="Done" onPress={() => router.navigate('/account')} />
      </Screen>
    </SignInGate>
  );
}
