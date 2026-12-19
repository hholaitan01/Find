import { router, useLocalSearchParams } from 'expo-router';
import { MapPin, SlidersHorizontal } from 'lucide-react-native';
import { StyleSheet, View, useWindowDimensions } from 'react-native';

import { Button } from '@/components/Button';
import { Chip } from '@/components/Chip';
import { ProviderCard } from '@/components/ProviderCard';
import { Screen } from '@/components/Screen';
import { Text } from '@/components/Text';
import { BackButton, Loading, Notice, PageTitle, Row } from '@/components/blocks';
import { useCategories, useProviders } from '@/lib/api';
import { cleanParams, readResultsParams, resultsTitle, toFilter } from '@/lib/search';
import { useApp } from '@/state/AppState';
import { colors, radius, space } from '@/theme/tokens';

/** "Results", "Nearest", "Highest rated", "Available", "Urgent", "Empty", "Loading" and "Search error". */
export default function Results() {
  const params = readResultsParams(useLocalSearchParams());
  const { location } = useApp();
  const { width } = useWindowDimensions();
  const categories = useCategories().data;
  const providers = useProviders(toFilter(params));
  const list = providers.data ?? [];
  const category = categories?.find((c) => c.slug === params.category);
  const context = params.q ? `“${params.q}”` : category?.name ?? 'All services';
  const filterCount = Number(!!params.urgent) + Number(!!params.available);
  const twoCol = width >= 900;

  const go = (path: '/filters' | '/sort') => router.push({ pathname: path, params: cleanParams(params) });

  return (
    <Screen tab="search" wide refreshing={providers.isRefetching} onRefresh={() => providers.refetch()}>
      <BackButton to="/search" />
      <PageTitle title={resultsTitle(params)} />
      <View style={styles.context}>
        <Text variant="label">{context}</Text>
        <Text variant="small" color="muted">
          {location}
        </Text>
      </View>
      <Text variant="body" color="muted">
        {params.urgent
          ? 'Same-day services. Compare response times before messaging.'
          : 'Compare ratings, past work and starting prices.'}
      </Text>
      <Row>
        <Chip
          label={filterCount ? `Filters (${filterCount})` : 'Filters'}
          state={filterCount ? 'selected' : 'default'}
          onPress={() => go('/filters')}
        />
        <Chip label={params.sort === 'nearest' ? 'Nearest' : params.sort === 'rating' ? 'Top rated' : 'Sort'} onPress={() => go('/sort')} />
      </Row>
      <Button
        variant="secondary"
        label="Change area"
        icon={<MapPin size={16} color={colors.greenDark} />}
        onPress={() => router.push('/location')}
      />

      {providers.isLoading ? <Loading label="Finding people nearby" /> : null}

      {providers.isError ? (
        <>
          <Notice tone="error" title="Unable to load results" body="Try again when your connection returns. Your search is saved." />
          <Button label="Try again" onPress={() => providers.refetch()} />
          <Button variant="secondary" label="Edit search" onPress={() => router.navigate('/search')} />
        </>
      ) : null}

      {providers.isSuccess && list.length === 0 ? (
        <>
          <Notice tone="info" title="No matching services" body="Try a broader keyword, remove filters or choose another area." />
          <Button label="See all providers" onPress={() => router.replace('/results')} />
          <Button variant="secondary" label="Change area" onPress={() => router.push('/location')} />
        </>
      ) : null}

      {list.length ? (
        <>
          <Text variant="small" color="muted">
            {list.length} {list.length === 1 ? 'provider' : 'providers'} • selected area
          </Text>
          <View style={twoCol ? styles.grid : styles.stack}>
            {list.map((p) => (
              <View key={p.id} style={twoCol ? styles.cell : undefined}>
                <ProviderCard provider={p} />
              </View>
            ))}
          </View>
        </>
      ) : null}
      {filterCount ? (
        <Button
          variant="ghost"
          label="Clear filters"
          icon={<SlidersHorizontal size={16} color={colors.green} />}
          onPress={() => router.replace({ pathname: '/results', params: cleanParams({ ...params, urgent: undefined, available: undefined }) })}
        />
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  context: { backgroundColor: colors.white, borderRadius: radius[16], padding: space[16], gap: 2, borderWidth: 1, borderColor: colors.line },
  stack: { gap: space[16] },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: space[16] },
  cell: { width: '48.5%' },
});
