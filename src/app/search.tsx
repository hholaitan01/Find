import { router } from 'expo-router';
import { MapPin } from 'lucide-react-native';
import { useMemo, useState } from 'react';

import { Button } from '@/components/Button';
import { CategoryIcon } from '@/components/CategoryIcon';
import { Field } from '@/components/Field';
import { Screen } from '@/components/Screen';
import { Chip } from '@/components/Chip';
import { BackButton, PageTitle, Row, SectionTitle } from '@/components/blocks';
import { useCategories } from '@/lib/api';
import { POPULAR_SEARCHES } from '@/lib/search';
import { useRecentSearches, useSavedSearches } from '@/lib/savedSearches';
import { useApp } from '@/state/AppState';
import { usePrefs } from '@/state/Preferences';
import { colors } from '@/theme/tokens';

/** "Search", "Search typed" and "Search no match". */
export default function Search() {
  const { location } = useApp();
  const { t } = usePrefs();
  const categoriesQuery = useCategories();
  const categories = useMemo(() => categoriesQuery.data ?? [], [categoriesQuery.data]);
  const [q, setQ] = useState('');
  const recent = useRecentSearches();
  const saved = useSavedSearches();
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
    recent.add(q);
    router.push({ pathname: '/results', params: { q: q.trim() } });
  };

  const typed = term.length >= 2;

  return (
    <Screen tab="search">
      <BackButton to="/" />
      <PageTitle
        title={!typed ? t('search.title') : matches.length ? 'Find a service' : 'Search your way'}
        subtitle={!typed ? t('search.subtitle') : undefined}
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

      <Button label={t('search.find')} onPress={typed ? submit : () => router.push('/results')} />
      {typed ? <Button variant="secondary" label="Clear search" onPress={() => setQ('')} /> : null}

      {typed && matches.length ? (
        <>
          <SectionTitle>Matching services</SectionTitle>
          {matches.slice(0, 5).map((c) => (
            <Button
              key={c.slug}
              variant="outline"
              align="start"
              label={c.name}
              icon={<CategoryIcon name={c.icon} size={16} />}
              onPress={() => router.push({ pathname: '/category/[slug]', params: { slug: c.slug } })}
            />
          ))}
        </>
      ) : null}

      {!typed && recent.list.length ? (
        <>
          <SectionTitle>Recent searches</SectionTitle>
          <Row style={{ flexWrap: 'wrap' }}>
            {recent.list.map((r) => (
              <Chip key={r} label={r} onPress={() => router.push({ pathname: '/results', params: { q: r } })} />
            ))}
          </Row>
          <Button size="sm" variant="ghost" align="start" label="Clear recent searches" onPress={() => recent.clear()} />
        </>
      ) : null}

      {!typed && saved.data?.length ? (
        <>
          <SectionTitle>Saved searches</SectionTitle>
          {saved.data.map((sv) => (
            <Row key={sv.id} style={{ alignItems: 'center' }}>
              <Button
                style={{ flex: 1 }}
                variant="outline"
                align="start"
                label={sv.label}
                onPress={() => router.push({ pathname: '/results', params: { ...(sv.q ? { q: sv.q } : {}), ...(sv.category_slug ? { category: sv.category_slug } : {}) } })}
              />
              <Button size="sm" variant="ghost" label="Remove" onPress={() => saved.remove(sv.id)} />
            </Row>
          ))}
        </>
      ) : null}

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
