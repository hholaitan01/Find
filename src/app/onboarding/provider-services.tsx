import { router } from 'expo-router';

import { OptionList } from '@/components/OptionList';
import { Screen } from '@/components/Screen';
import { BackButton, Loading, PageTitle } from '@/components/blocks';
import { useCategories } from '@/lib/api';
import { useApp } from '@/state/AppState';

/** The services offered in "Choose your service", in the design's order. */
const SETUP_SERVICES = ['carpenter', 'driver-for-the-day', 'graphic-design', 'cleaning', 'hair-makeup'];

/** "Provider services" — choose your main service. */
export default function ProviderServices() {
  const { draft, updateDraft } = useApp();
  const categories = useCategories();
  const options = SETUP_SERVICES.map((slug) => (categories.data ?? []).find((c) => c.slug === slug))
    .filter((c) => !!c)
    .map((c) => ({ label: c.name, value: c.slug }));
  return (
    <Screen hideMode>
      <BackButton />
      <PageTitle title="Choose your service" subtitle="Start with your main service. Add more later." />
      {categories.isLoading ? <Loading /> : null}
      <OptionList
        options={options}
        selected={draft.service}
        onSelect={(service) => {
          updateDraft({ service });
          router.back();
        }}
      />
    </Screen>
  );
}
