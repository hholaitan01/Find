import { router } from 'expo-router';
import { Fragment } from 'react';

import { OptionList } from '@/components/OptionList';
import { Screen } from '@/components/Screen';
import { BackButton, Loading, PageTitle, SectionTitle } from '@/components/blocks';
import { useCategories } from '@/lib/api';
import { useApp } from '@/state/AppState';

/** "Provider services / …" — choose your main service. */
export default function ProviderServices() {
  const { draft, updateDraft } = useApp();
  const categories = useCategories();
  const groups = [...new Set((categories.data ?? []).map((c) => c.group_name))];
  return (
    <Screen hideMode>
      <BackButton />
      <PageTitle title="Choose your service" subtitle="Start with your main service. Add more later." />
      {categories.isLoading ? <Loading /> : null}
      {groups.map((g) => (
        <Fragment key={g}>
          <SectionTitle>{g}</SectionTitle>
          <OptionList
            options={(categories.data ?? []).filter((c) => c.group_name === g).map((c) => ({ label: c.name, value: c.slug }))}
            selected={draft.service}
            onSelect={(service) => {
              updateDraft({ service });
              router.back();
            }}
          />
        </Fragment>
      ))}
    </Screen>
  );
}
