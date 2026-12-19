import { router } from 'expo-router';

import { Button } from '@/components/Button';
import { OptionList } from '@/components/OptionList';
import { Screen } from '@/components/Screen';
import { BackButton, PageTitle } from '@/components/blocks';
import { useApp } from '@/state/AppState';
import { ROLE_OPTIONS } from '@/lib/roles';

/** "Role / …" — Step 1 of 5. */
export default function Role() {
  const { draft, updateDraft } = useApp();
  return (
    <Screen hideMode>
      <BackButton to="/onboarding" />
      <PageTitle title="Your account, your choice" subtitle="Step 1 of 5 • Choose your role" />
      <OptionList options={ROLE_OPTIONS} selected={draft.role} onSelect={(role) => updateDraft({ role })} />
      <Button label="Continue" onPress={() => router.push('/onboarding/account')} />
    </Screen>
  );
}
