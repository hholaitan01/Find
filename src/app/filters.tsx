import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

import { Button } from '@/components/Button';
import { Screen } from '@/components/Screen';
import { OptionList } from '@/components/OptionList';
import { BackButton, PageTitle, SectionTitle } from '@/components/blocks';
import { cleanParams, readResultsParams } from '@/lib/search';

/** "Filters 00 / 10 / 01 / 11": urgent and available-now switches. */
export default function Filters() {
  const params = readResultsParams(useLocalSearchParams());
  const [urgent, setUrgent] = useState(!!params.urgent);
  const [available, setAvailable] = useState(!!params.available);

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
      <OptionList options={[{ label: 'Urgent, same-day jobs', value: 'urgent' }]} selected={urgent ? 'urgent' : null} onSelect={() => setUrgent(!urgent)} />
      <OptionList options={[{ label: 'Available now', value: 'available' }]} selected={available ? 'available' : null} onSelect={() => setAvailable(!available)} />
      <Button label="Apply filters" onPress={apply} />
      <Button
        variant="secondary"
        label="Reset"
        onPress={() => {
          setUrgent(false);
          setAvailable(false);
        }}
      />
      <Button variant="ghost" label="Cancel" onPress={() => router.back()} />
    </Screen>
  );
}
