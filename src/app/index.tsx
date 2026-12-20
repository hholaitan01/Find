import { router } from 'expo-router';
import { Zap } from 'lucide-react-native';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Button } from '@/components/Button';
import { Chip } from '@/components/Chip';
import { Field } from '@/components/Field';
import { ProviderCard } from '@/components/ProviderCard';
import { Screen } from '@/components/Screen';
import { Text } from '@/components/Text';
import { ErrorState, Loading, Notice, Photo, Row, SectionTitle } from '@/components/blocks';
import { useProviders } from '@/lib/api';
import { useApp } from '@/state/AppState';
import { LANGUAGES } from '@/i18n/strings';
import { usePrefs } from '@/state/Preferences';
import { colors, radius, space } from '@/theme/tokens';

export default function Home() {
  const { location, userId, myProvider } = useApp();
  const { t, lang } = usePrefs();
  const [q, setQ] = useState('');
  const providers = useProviders();
  const list = providers.data ?? [];
  const byDistance = [...list].sort((a, b) => a.distance_m - b.distance_m);
  const availableNow = byDistance
    .filter((p) => p.verified && p.available_now && p.takes_urgent && !p.on_break)
    .slice(0, 3);
  const topRated = byDistance.filter((p) => !availableNow.includes(p)).slice(0, 3);
  const featured = list.find((p) => p.slug === 'kunle-woodworks') ?? list[0];

  const submit = () => router.push({ pathname: '/results', params: q.trim() ? { q: q.trim() } : {} });

  return (
    <Screen tab="home" refreshing={providers.isRefetching} onRefresh={() => providers.refetch()}>
      <Button
        variant="secondary"
        label={location}
        style={styles.location}
        accessibilityLabel={`Location: ${location}. Change area`}
        onPress={() => router.push('/location')}
      />
      <Row>
        <Chip label={t('home.account')} onPress={() => router.push('/account')} />
        <Chip label={t('home.updates')} onPress={() => router.push('/account/notifications')} />
        <Chip label={LANGUAGES.find((l) => l.code === lang)?.native ?? 'English'} onPress={() => router.push('/account/language')} />
      </Row>

      <Text variant="display" accessibilityRole="header" style={styles.hero}>
        {t('home.hero')}
      </Text>
      <Text variant="body" color="muted">
        {t('home.sub')}
      </Text>

      <View style={styles.searchPanel}>
        <Text variant="label">{t('home.lookingFor')}</Text>
        <Field
          placeholder={t('home.placeholder')}
          value={q}
          onChangeText={setQ}
          returnKeyType="search"
          onSubmitEditing={submit}
          accessibilityLabel="Search services or people"
        />
        <Button label={t('home.find')} onPress={submit} />
      </View>

      <Button
        variant="urgent"
        label={t('home.asap')}
        icon={<Zap size={16} color={colors.white} />}
        onPress={() => router.push({ pathname: '/results', params: { filter: 'urgent' } })}
      />
      <Button variant="secondary" label={t('home.quotes')} onPress={() => router.push('/quotes/new')} />
      <Row>
        <Chip label="Generator repair" onPress={() => router.push('/category/generator-repair')} />
        <Chip label="Driver for today" onPress={() => router.push('/category/driver-for-the-day')} />
      </Row>

      {featured ? (
        <Photo
          image={featured.provider_photos?.[0]?.image}
          height={220}
          label={`${featured.business_name} at work`}
          onPress={() => router.push({ pathname: '/provider/[slug]', params: { slug: featured.slug } })}
        />
      ) : null}

      <SectionTitle>{t('home.availableNow')}</SectionTitle>
      <Text variant="body" color="muted" style={styles.tight}>
        Same-day help, near you.
      </Text>
      <Button
        variant="secondary"
        label="See all urgent help"
        onPress={() => router.push({ pathname: '/results', params: { filter: 'urgent' } })}
      />

      {providers.isLoading ? <Loading label="Finding people nearby" /> : null}
      {providers.isError ? <ErrorState onRetry={() => providers.refetch()} /> : null}
      {availableNow.map((p) => (
        <ProviderCard key={p.id} provider={p} />
      ))}

      {topRated.length ? <SectionTitle>{t('home.topRated')}</SectionTitle> : null}
      {topRated.map((p) => (
        <ProviderCard key={p.id} provider={p} />
      ))}

      <Button variant="secondary" label="See providers on a map" onPress={() => router.push('/map')} />
      <Button variant="secondary" label="Browse every kind of service" onPress={() => router.push('/categories')} />

      {!myProvider ? (
        <>
          <Notice tone="info" title="Good at what you do? Get found." body="Use one account to hire and offer services." />
          <Button
            label="List my service"
            onPress={() => router.push(userId ? '/onboarding/provider-setup' : '/onboarding')}
          />
        </>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  location: { alignSelf: 'flex-start', minWidth: 190 },
  hero: { marginTop: space[16] },
  searchPanel: { backgroundColor: colors.white, borderRadius: radius[16], padding: space[8], gap: space[12] },
  tight: { marginTop: -space[8] },
});
