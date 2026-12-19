import { router, useLocalSearchParams } from 'expo-router';
import { MapPin, SlidersHorizontal } from 'lucide-react-native';

import { Button } from '@/components/Button';
import { ProviderCard } from '@/components/ProviderCard';
import { Screen } from '@/components/Screen';
import { BackButton, ErrorState, Loading, Notice, PageTitle, Row } from '@/components/blocks';
import { useCategories, useProviders } from '@/lib/api';
import { colors } from '@/theme/tokens';

/** "Category / Carpenter" (with providers) and "Category / AC repair" (empty). */
export default function CategoryScreen() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const categories = useCategories();
  const category = categories.data?.find((c) => c.slug === slug);
  const providers = useProviders({ category: slug });
  const list = providers.data ?? [];

  return (
    <Screen tab="search" refreshing={providers.isRefetching} onRefresh={() => providers.refetch()}>
      <BackButton to="/categories" />
      <PageTitle
        title={category?.name ?? (categories.isLoading ? ' ' : 'Service')}
        subtitle={`${category?.group_name ?? 'Services'} • Near your selected area`}
      />
      <Row>
        <Button
          style={{ flex: 1 }}
          variant="secondary"
          label="Area"
          icon={<MapPin size={16} color={colors.greenDark} />}
          onPress={() => router.push('/location')}
        />
        <Button
          style={{ flex: 1 }}
          variant="secondary"
          label="Filters"
          icon={<SlidersHorizontal size={16} color={colors.greenDark} />}
          onPress={() => router.push({ pathname: '/filters', params: { category: slug } })}
        />
      </Row>
      {providers.isLoading ? <Loading label="Finding people nearby" /> : null}
      {providers.isError ? <ErrorState onRetry={() => providers.refetch()} /> : null}
      {list.map((p) => (
        <ProviderCard key={p.id} provider={p} />
      ))}
      {providers.isSuccess && !list.length ? (
        <>
          <Notice tone="info" title="No providers here yet" body="Browse nearby services or try another category." />
          <Button label="See all providers" onPress={() => router.push('/results')} />
          <Button variant="secondary" label="Browse categories" onPress={() => router.navigate('/categories')} />
        </>
      ) : null}
    </Screen>
  );
}
