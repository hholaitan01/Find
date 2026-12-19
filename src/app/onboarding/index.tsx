import { router } from 'expo-router';

import { OptionList } from '@/components/OptionList';
import { Screen } from '@/components/Screen';
import { BackButton, PageTitle } from '@/components/blocks';
import { ROLE_OPTIONS } from '@/lib/roles';
import { useApp } from '@/state/AppState';

/** "Roles" — How will you use Find? */
export default function Roles() {
  const { updateDraft } = useApp();
  return (
    <Screen hideMode>
      <BackButton to="/" />
      <PageTitle title="How will you use Find?" subtitle="One account supports both roles. Switch modes whenever you need to." />
      <OptionList
        options={ROLE_OPTIONS}
        onSelect={(role) => {
          updateDraft({ role });
          router.push('/onboarding/role');
        }}
      />
    </Screen>
  );
}
