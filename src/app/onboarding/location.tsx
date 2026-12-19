import { router } from 'expo-router';

import { OptionList } from '@/components/OptionList';
import { Screen } from '@/components/Screen';
import { BackButton, PageTitle } from '@/components/blocks';
import { LAGOS_AREAS } from '@/lib/format';
import { useApp } from '@/state/AppState';

/** "Onboard location / …" — Step 4 of 5. */
export default function OnboardLocation() {
  const { location, setLocation, draft } = useApp();
  return (
    <Screen hideMode>
      <BackButton to="/onboarding/verify" />
      <PageTitle
        title={draft.role === 'provider' ? 'Where do you work?' : 'Where do you need services?'}
        subtitle="Step 4 of 5 • Choose your neighbourhood"
      />
      <OptionList
        options={LAGOS_AREAS.map((a) => ({ label: a, value: a }))}
        selected={location}
        onSelect={async (area) => {
          await setLocation(area);
          router.push('/onboarding/ready');
        }}
      />
    </Screen>
  );
}
