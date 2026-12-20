import { router } from 'expo-router';

import { Button } from '@/components/Button';
import { OptionList } from '@/components/OptionList';
import { Screen } from '@/components/Screen';
import { SignInGate } from '@/components/SignInGate';
import { Text } from '@/components/Text';
import { BackButton, PageTitle } from '@/components/blocks';
import { ROLE_NAME, ROLE_OPTIONS } from '@/lib/roles';
import { supabase } from '@/lib/supabase';
import type { AccountRole } from '@/lib/types';
import { useApp } from '@/state/AppState';

/** "Role preferences" */
export default function RolePreferences() {
  const { profile, userId, refreshProfile } = useApp();
  const choose = async (role: AccountRole) => {
    if (!userId) return;
    await supabase.from('profiles').update({ role }).eq('id', userId);
    await refreshProfile();
  };
  return (
    <SignInGate>
      <Screen>
        <BackButton to="/account" />
        <PageTitle title="Your preferred role" subtitle="Switch modes from the header without creating another account." />
        {profile ? <Text variant="label">{ROLE_NAME[profile.role]}</Text> : null}
        <OptionList options={ROLE_OPTIONS} selected={profile?.role} onSelect={choose} />
        <Button variant="secondary" label="Done" onPress={() => router.navigate('/account')} />
      </Screen>
    </SignInGate>
  );
}
