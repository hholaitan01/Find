import { router } from 'expo-router';
import { useState } from 'react';

import { Button } from '@/components/Button';
import { OptionList } from '@/components/OptionList';
import { Screen } from '@/components/Screen';
import { BackButton, Notice, PageTitle } from '@/components/blocks';
import { LAGOS_AREAS } from '@/lib/format';
import { useApp } from '@/state/AppState';

/** "Location" and "Location selected". */
export default function ChooseLocation() {
  const { location, setLocation } = useApp();
  const [saved, setSaved] = useState(false);

  const choose = async (area: string) => {
    await setLocation(area);
    setSaved(true);
  };

  if (saved) {
    return (
      <Screen>
        <BackButton label="Back" />
        <PageTitle title="Location updated" subtitle="Recommendations use your selected neighbourhood." />
        <Notice title={location} />
        <Button label="Find services here" onPress={() => router.replace('/results')} />
        <Button variant="secondary" label="Return home" onPress={() => router.navigate('/')} />
      </Screen>
    );
  }

  return (
    <Screen>
      <BackButton label="Home" />
      <PageTitle title="Choose your area" subtitle="Select a neighbourhood in Lagos." />
      <OptionList
        selected={location}
        onSelect={choose}
        options={LAGOS_AREAS.map((a) => ({ label: a, value: a }))}
      />
      <Button variant="ghost" label="Cancel" onPress={() => router.back()} />
    </Screen>
  );
}
