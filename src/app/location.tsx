import * as Location from 'expo-location';
import { router } from 'expo-router';
import { LocateFixed } from 'lucide-react-native';
import { useState } from 'react';

import { Button } from '@/components/Button';
import { OptionList } from '@/components/OptionList';
import { Screen } from '@/components/Screen';
import { BackButton, Notice, PageTitle } from '@/components/blocks';
import { LAGOS_AREAS } from '@/lib/format';
import { useApp } from '@/state/AppState';
import { colors } from '@/theme/tokens';

/** "Location" and "Location selected". */
export default function ChooseLocation() {
  const { location, setLocation } = useApp();
  const [saved, setSaved] = useState(false);
  const [locating, setLocating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const choose = async (area: string) => {
    await setLocation(area);
    setSaved(true);
  };

  const useDevice = async () => {
    setError(null);
    setLocating(true);
    try {
      const perm = await Location.requestForegroundPermissionsAsync();
      if (!perm.granted) throw new Error('Location permission was not given. Choose a neighbourhood instead.');
      const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      let area: string | undefined;
      try {
        const [place] = await Location.reverseGeocodeAsync(pos.coords);
        const name = place?.district || place?.subregion || place?.city;
        if (name) area = `${name}, ${place?.region || place?.city || 'Lagos'}`;
      } catch {
        // Reverse geocoding isn't available on every platform.
      }
      if (!area) throw new Error('We couldn’t name your area. Choose a neighbourhood instead.');
      await choose(area);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Unable to find your location.');
    } finally {
      setLocating(false);
    }
  };

  if (saved) {
    return (
      <Screen>
        <BackButton label="Back" />
        <PageTitle title="Location updated" subtitle="Recommendations use your selected neighbourhood." />
        <Notice title={location} />
        <Button label="See people near you" onPress={() => router.replace('/results')} />
        <Button variant="secondary" label="Back to home" onPress={() => router.navigate('/')} />
      </Screen>
    );
  }

  return (
    <Screen>
      <BackButton />
      <PageTitle title="Choose your area" subtitle="Select a neighbourhood in Lagos." />
      <Button
        variant="secondary"
        label="Use my current location"
        loading={locating}
        icon={<LocateFixed size={16} color={colors.greenDark} />}
        onPress={useDevice}
      />
      {error ? <Notice tone="error" title="Location unavailable" body={error} /> : null}
      <OptionList
        selected={location}
        onSelect={choose}
        options={LAGOS_AREAS.map((a) => ({ label: `${a}, Lagos`, value: `${a}, Lagos` }))}
      />
      <Button variant="ghost" label="Cancel" onPress={() => router.back()} />
    </Screen>
  );
}
