import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

import { Button } from '@/components/Button';
import { Screen } from '@/components/Screen';
import { Toggle } from '@/components/Toggle';
import { BackButton, PageTitle, SectionTitle } from '@/components/blocks';
import { cleanParams, readResultsParams } from '@/lib/search';

/** "Filters 00 / 10 / 01 / 11": urgent and available-now switches. */
export default function Filters() {
  const params = readResultsParams(useLocalSearchParams());
  const [urgent, setUrgent] = useState(!!params.urgent);
  const [available, setAvailable] = useState(!!params.available);
  const count = Number(urgent) + Number(available);

  const apply = () =>
    router.dismissTo({
      pathname: '/results',
      params: cleanParams({ ...params, urgent: urgent ? '1' : undefined, available: available ? '1' : undefined }),
    });

  return (
    <Screen tab="search">
      <BackButton />
      <PageTitle title="Refine your search" />
      <SectionTitle>Availability and urgent help</SectionTitle>
      <Toggle label="Takes urgent jobs" description="Same-day help when something can’t wait." value={urgent} onChange={setUrgent} />
      <Toggle label="Available now" description="Providers who can start soon." value={available} onChange={setAvailable} />
      <Button label={count ? `Show results (${count} ${count === 1 ? 'filter' : 'filters'})` : 'Show results'} onPress={apply} />
      <Button
        variant="secondary"
        label="Clear filters"
        onPress={() => {
          setUrgent(false);
          setAvailable(false);
        }}
      />
      <Button variant="ghost" label="Cancel" onPress={() => router.back()} />
    </Screen>
  );
}
