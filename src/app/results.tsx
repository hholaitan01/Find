import { router, useLocalSearchParams } from 'expo-router';
import { Map as MapIcon, MapPin } from 'lucide-react-native';
import { StyleSheet, View, useWindowDimensions } from 'react-native';

import { Button } from '@/components/Button';
import { Chip } from '@/components/Chip';
import { ProviderCard } from '@/components/ProviderCard';
import { Screen } from '@/components/Screen';
import { Text } from '@/components/Text';
import { BackButton, Loading, Notice, PageTitle, Row, SectionTitle } from '@/components/blocks';
import { useState } from 'react';

import { useCategories, useProviders } from '@/lib/api';
import { useSavedSearches } from '@/lib/savedSearches';
import { cleanParams, readResultsParams, resultsTitle, toFilter } from '@/lib/search';
import { useApp } from '@/state/AppState';
import { usePrefs } from '@/state/Preferences';
import { colors, radius, space } from '@/theme/tokens';

/** "Results", "Nearest", "Highest rated", "Available", "Urgent", "Empty", "Loading" and "Search error". */
export default function Results() {
  const params = readResultsParams(useLocalSearchParams());
  const { location, userId } = useApp();
  const { t } = usePrefs();
  const saved = useSavedSearches();
  const [savedState, setSavedState] = useState<'idle' | 'busy' | 'done' | 'error'>('idle');
  const { width } = useWindowDimensions();
  const categories = useCategories().data;
  const providers = useProviders(toFilter(params));
  const list = providers.data ?? [];
  const category = categories?.find((c) => c.slug === params.category);
  const context = params.q ? `“${params.q}”` : category?.name ?? 'All services';
  const filterCount = Number(!!params.urgent) + Number(!!params.available);
  const twoCol = width >= 900;
  const state = providers.isLoading ? 'loading' : providers.isError ? 'error' : list.length ? 'list' : 'empty';

  const label = params.q ? `${params.q} near ${location.split(',')[0]}` : category ? `${category.name} near ${location.split(',')[0]}` : null;
  const alreadySaved = !!label && !!saved.data?.some((s) => s.label === label);
  const saveSearch = async () => {
    if (!userId) return router.push('/auth/sign-in');
    if (!label) return;
    setSavedState('busy');
    try {
      await saved.save({ q: params.q, category: params.category, label });
      setSavedState('done');
    } catch {
      setSavedState('error');
    }
  };

  const go = (path: '/filters' | '/sort') => router.push({ pathname: path, params: cleanParams(params) });

  return (
    <Screen tab="search" wide refreshing={providers.isRefetching} onRefresh={() => providers.refetch()}>
      <BackButton to="/search" />
      {state === 'loading' ? (
        <PageTitle title="Finding people nearby" subtitle="Searching services in your selected area." />
      ) : state === 'error' ? (
        <PageTitle title="Search paused" subtitle="The connection failed. Your search is saved." />
      ) : state === 'empty' ? (
        <PageTitle title="No matching services" subtitle="Try a broader keyword or another area." />
      ) : (
        <PageTitle title={resultsTitle(params) ?? t('results.title')} />
      )}
      {state === 'loading' ? (
        <>
          <Loading label="Finding people nearby" />
          <Button variant="ghost" label="Cancel" onPress={() => router.back()} />
        </>
      ) : null}

      {state === 'error' ? (
        <>
          <Notice tone="error" title="Unable to load results" body="Try again when your connection returns." />
          <Button label="Retry" onPress={() => providers.refetch()} />
          <Button variant="secondary" label="Reset search" onPress={() => router.navigate('/search')} />
        </>
      ) : null}

      {state === 'empty' ? (
        <>
          {label ? (
            <Notice title="Get told when someone joins" body={`We’ll alert you when a provider matching “${label}” joins Find.`}>
              <Button size="sm" label={alreadySaved || savedState === 'done' ? 'Search saved' : 'Save this search'} disabled={alreadySaved || savedState === 'done'} loading={savedState === 'busy'} onPress={saveSearch} />
            </Notice>
          ) : null}
          <Button label="Clear filters and show all" onPress={() => router.replace('/results')} />
          <Button variant="secondary" label="Change location" onPress={() => router.push('/location')} />
        </>
      ) : null}

      {state === 'list' ? (
        <>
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
            <Chip label={params.sort === 'nearest' ? 'Nearest' : params.sort === 'rating' ? 'Highest rated' : 'Best match'} onPress={() => go('/sort')} />
          </Row>
          <Button
            variant="secondary"
            label="Change location"
            icon={<MapPin size={16} color={colors.greenDark} />}
            onPress={() => router.push('/location')}
          />
          <Button
            variant="secondary"
            label="Get quotes instead"
            onPress={() => router.push({ pathname: '/quotes/new', params: { ...(params.category ? { category: params.category } : {}), ...(params.urgent ? { urgent: '1' } : {}) } })}
          />
          {label ? (
            <Button
              variant="ghost"
              label={alreadySaved || savedState === 'done' ? 'Search saved • we’ll alert you to new matches' : savedState === 'error' ? 'Not saved — try again' : 'Save this search'}
              disabled={alreadySaved || savedState === 'done'}
              loading={savedState === 'busy'}
              onPress={saveSearch}
            />
          ) : null}
          <Button
            variant="ghost"
            label="See them on a map"
            icon={<MapIcon size={16} color={colors.greenDark} />}
            onPress={() => router.push({ pathname: '/map', params: cleanParams(params) })}
          />
        </>
      ) : null}

      {list.length ? (
        <>
          <SectionTitle>Providers matching your search</SectionTitle>
          <View style={twoCol ? styles.grid : styles.stack}>
            {list.map((p) => (
              <View key={p.id} style={twoCol ? styles.cell : undefined}>
                <ProviderCard provider={p} />
              </View>
            ))}
          </View>
        </>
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
