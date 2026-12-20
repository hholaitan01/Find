import { router } from 'expo-router';
import { StyleSheet, View, useWindowDimensions } from 'react-native';

import { Button } from '@/components/Button';
import { CategoryIcon } from '@/components/CategoryIcon';
import { Screen } from '@/components/Screen';
import { BackButton, ErrorState, Loading, PageTitle, SectionTitle } from '@/components/blocks';
import { useCategories } from '@/lib/api';
import type { Category } from '@/lib/types';
import { space } from '@/theme/tokens';

/** "Categories" */
export default function Categories() {
  const categories = useCategories();
  const { width } = useWindowDimensions();
  const groups = new Map<string, Category[]>();
  for (const c of categories.data ?? []) groups.set(c.group_name, [...(groups.get(c.group_name) ?? []), c]);
  const cols = width >= 700 ? 2 : 1;

  return (
    <Screen tab="search">
      <BackButton label="Home" />
      <PageTitle title="Every kind of service" subtitle="Choose a service to explore." />
      {categories.isLoading ? <Loading /> : null}
      {categories.isError ? <ErrorState onRetry={() => categories.refetch()} /> : null}
      {[...groups].map(([group, list]) => (
        <View key={group} style={{ gap: space[12] }}>
          <SectionTitle>{group}</SectionTitle>
          <View style={cols > 1 ? styles.grid : styles.stack}>
            {list.map((c) => (
              <View key={c.slug} style={cols > 1 ? styles.cell : undefined}>
                <Button
                  variant="outline"
                  align="start"
                  label={c.name}
                  icon={<CategoryIcon name={c.icon} size={16} />}
                  onPress={() => router.push({ pathname: '/category/[slug]', params: { slug: c.slug } })}
                />
              </View>
            ))}
          </View>
        </View>
      ))}
    </Screen>
  );
}

const styles = StyleSheet.create({
  stack: { gap: space[12] },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: space[12] },
  cell: { width: '48.8%' },
});
