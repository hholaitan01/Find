import { router, useLocalSearchParams } from 'expo-router';

import { Button } from '@/components/Button';
import { OptionList } from '@/components/OptionList';
import { Screen } from '@/components/Screen';
import { BackButton, PageTitle } from '@/components/blocks';
import type { ProviderSort } from '@/lib/api';
import { cleanParams, readResultsParams } from '@/lib/search';

/** "Sort" */
export default function Sort() {
  const params = readResultsParams(useLocalSearchParams());
  const choose = (sort: ProviderSort) =>
    router.dismissTo({ pathname: '/results', params: cleanParams({ ...params, sort: sort === 'recommended' ? undefined : sort }) });

  return (
    <Screen tab="search">
      <BackButton />
      <PageTitle title="Sort providers" subtitle="Choose how results appear." />
      <OptionList<ProviderSort>
        selected={params.sort ?? 'recommended'}
        onSelect={choose}
        options={[
          { label: 'Recommended', value: 'recommended', detail: 'Available first' },
          { label: 'Nearest first', value: 'nearest' },
          { label: 'Highest rated', value: 'rating' },
        ]}
      />
      <Button variant="ghost" label="Cancel" onPress={() => router.back()} />
    </Screen>
  );
}
