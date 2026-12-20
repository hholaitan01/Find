import { router } from 'expo-router';
import { MapPin } from 'lucide-react-native';
import { useMemo, useState } from 'react';

import { Button } from '@/components/Button';
import { CategoryIcon } from '@/components/CategoryIcon';
import { Field } from '@/components/Field';
import { Screen } from '@/components/Screen';
import { BackButton, PageTitle, SectionTitle } from '@/components/blocks';
import { useCategories } from '@/lib/api';
import { POPULAR_SEARCHES } from '@/lib/search';
import { useApp } from '@/state/AppState';
import { colors } from '@/theme/tokens';

/** "Search", "Search typed" and "Search no match". */
export default function Search() {
  const { location } = useApp();
  const categoriesQuery = useCategories();
  const categories = useMemo(() => categoriesQuery.data ?? [], [categoriesQuery.data]);
  const [q, setQ] = useState('');
  const term = q.trim().toLowerCase();

  const matches = useMemo(() => {
    if (term.length < 2) return [];
    const words = term.split(/\s+/).filter((w) => w.length > 2 || term.length < 4);
    return categories.filter((c) => {
      const hay = `${c.name} ${c.slug} ${c.group_name}`.toLowerCase();
      return hay.includes(term) || words.some((w) => hay.includes(w));
    });
  }, [categories, term]);

  const submit = () => {
    if (!term) return;
    router.push({ pathname: '/results', params: { q: q.trim() } });
  };

  const typed = term.length >= 2;

  return (
    <Screen tab="search">
      <BackButton to="/" />
      <PageTitle
        title={!typed ? 'What do you need?' : matches.length ? 'Find a service' : 'Search your way'}
        subtitle={!typed ? 'Search by service, keyword or neighbourhood.' : undefined}
      />
      <Field
        label="Service or keyword"
        placeholder="Try generator repair, design…"
        value={q}
        onChangeText={setQ}
        autoFocus
        returnKeyType="search"
        onSubmitEditing={submit}
      />
      <Button
        variant="secondary"
        label={location}
        icon={<MapPin size={16} color={colors.greenDark} />}
        onPress={() => router.push('/location')}
      />

      <Button label="Find services" onPress={typed ? submit : () => router.push('/results')} />
      {typed ? <Button variant="secondary" label="Clear search" onPress={() => setQ('')} /> : null}

      {!typed ? (
        <>
          <SectionTitle>Popular searches</SectionTitle>
          {POPULAR_SEARCHES.map((s) => (
            <Button
              key={s.slug}
              variant="outline"
              align="start"
              label={s.label}
              icon={<CategoryIcon name={categories.find((c) => c.slug === s.slug)?.icon ?? 'search'} size={16} />}
              onPress={() => router.push({ pathname: '/category/[slug]', params: { slug: s.slug } })}
            />
          ))}
          <Button variant="ghost" label="Browse categories" onPress={() => router.push('/categories')} />
        </>
      ) : null}
    </Screen>
  );
}
