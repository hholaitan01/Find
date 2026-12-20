import { router, useLocalSearchParams } from 'expo-router';
import { LocateFixed } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Button } from '@/components/Button';
import { Chip } from '@/components/Chip';
import { ProviderCard } from '@/components/ProviderCard';
import { ProviderMap } from '@/components/ProviderMap';
import { Screen } from '@/components/Screen';
import { Text } from '@/components/Text';
import { BackButton, ErrorState, Loading, Notice, PageTitle, Row, SectionTitle } from '@/components/blocks';
import { useProviders } from '@/lib/api';
import { distance } from '@/lib/format';
import { readResultsParams, toFilter } from '@/lib/search';
import type { Provider } from '@/lib/types';
import { useApp } from '@/state/AppState';
import { colors, radius, space } from '@/theme/tokens';

const RADII = [2, 5, 15] as const;

/** Providers on a map, measured from the user's area or exact position. */
export default function MapScreen() {
  const params = readResultsParams(useLocalSearchParams());
  const { origin, location, exactLocation, locateMe, clearExactLocation, setLocation } = useApp();
  const [radiusKm, setRadiusKm] = useState<(typeof RADII)[number]>(5);
  const [selected, setSelected] = useState<Provider | null>(null);
  const [locating, setLocating] = useState(false);
  const [denied, setDenied] = useState(false);
  const providers = useProviders({ ...toFilter(params), sort: 'nearest' });
  const list = providers.data ?? [];
  const within = list.filter((p) => p.distance_m <= radiusKm * 1000);
  const further = list.length - within.length;

  const locate = async () => {
    setLocating(true);
    setDenied(false);
    const ok = await locateMe();
    setLocating(false);
    if (!ok) setDenied(true);
  };

  return (
    <Screen tab="search">
      <BackButton />
      <PageTitle title="Providers on the map" subtitle={exactLocation ? `Near your exact location • ${location}` : `Around ${location}`} />
      <Row>
        {RADII.map((r) => (
          <Chip key={r} label={`${r} km`} state={r === radiusKm ? 'selected' : 'default'} onPress={() => setRadiusKm(r)} />
        ))}
      </Row>

      {providers.isLoading ? <Loading label="Finding people nearby" /> : null}
      {providers.isError ? <ErrorState onRetry={() => providers.refetch()} /> : null}
      {providers.data ? (
        <ProviderMap providers={within} origin={origin} radiusKm={radiusKm} selectedId={selected?.id} onSelect={setSelected} />
      ) : null}
      <View style={styles.legend}>
        <Legend color={colors.red} label="Same-day help" />
        <Legend color={colors.green} label="Other providers" />
        <Legend color={colors.ink} label="You" />
      </View>

      {selected ? <ProviderCard provider={selected} /> : null}

      {exactLocation ? (
        <Button variant="secondary" label={`Use ${location} instead`} onPress={() => { clearExactLocation(); setLocation(location); }} />
      ) : (
        <Button
          variant="secondary"
          label="Use my exact location"
          loading={locating}
          icon={<LocateFixed size={16} color={colors.greenDark} />}
          onPress={locate}
        />
      )}
      {denied ? (
        <Notice tone="warning" title="Location is off" body="Allow location for Find in your phone settings, or keep using your selected area." />
      ) : null}

      {within.length ? <SectionTitle>Nearest first</SectionTitle> : null}
      {within.map((p) => (
        <Pressable
          key={p.id}
          accessibilityRole="button"
          accessibilityLabel={`${p.business_name}, ${distance(p.distance_m)}`}
          onPress={() => setSelected(p)}
          style={[styles.row, selected?.id === p.id && styles.rowSelected]}>
          <View style={{ flex: 1, gap: 2 }}>
            <Text variant="label">{p.business_name}</Text>
            <Text variant="small" color="muted">
              {p.categories?.name} • ★ {Number(p.rating).toFixed(1)}
            </Text>
          </View>
          <Text variant="label" color="greenDark">
            {distance(p.distance_m)}
          </Text>
        </Pressable>
      ))}
      {providers.data && !within.length ? (
        <Notice tone="info" title={`No one within ${radiusKm} km`} body="Widen the circle or change your area." />
      ) : null}
      {further > 0 ? (
        <Text variant="small" color="muted">
          {further} more {further === 1 ? 'provider is' : 'providers are'} further away.
        </Text>
      ) : null}
      <Button variant="ghost" label="Change location" onPress={() => router.push('/location')} />
    </Screen>
  );
}

function Legend({ color, label }: { color: string; label: string }) {
  return (
    <View style={styles.legendItem}>
      <View style={[styles.dot, { backgroundColor: color }]} />
      <Text variant="small" color="muted">
        {label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  legend: { flexDirection: 'row', flexWrap: 'wrap', gap: space[16] },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  dot: { width: 10, height: 10, borderRadius: 5 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[12],
    backgroundColor: colors.white,
    borderRadius: radius[16],
    padding: space[16],
    borderWidth: 1,
    borderColor: colors.line,
  },
  rowSelected: { borderColor: colors.green, borderWidth: 2 },
});
