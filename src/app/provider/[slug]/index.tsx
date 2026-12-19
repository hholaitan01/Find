import { router, useLocalSearchParams } from 'expo-router';
import { useEffect } from 'react';
import { MessageCircle, Phone, ShieldCheck, Star } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';

import { Button } from '@/components/Button';
import { Screen } from '@/components/Screen';
import { Text } from '@/components/Text';
import { BackButton, Card, ErrorState, Loading, Notice, PageTitle, Photo, Row, SectionTitle, Stat } from '@/components/blocks';
import { useProvider, useReviews } from '@/lib/api';
import { useMessageProvider } from '@/lib/contact';
import { distance, naira, timeAgo } from '@/lib/format';
import { supabase } from '@/lib/supabase';
import { useApp } from '@/state/AppState';
import { colors, space } from '@/theme/tokens';

/** "Profile / <provider>" with persistent contact actions. */
export default function ProviderProfile() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const { userId } = useApp();
  const provider = useProvider(slug);
  const p = provider.data;
  const reviews = useReviews(p?.id);
  const contact = useMessageProvider();

  useEffect(() => {
    if (p?.id) supabase.rpc('record_profile_view', { p_provider: p.id }).then(() => undefined);
  }, [p?.id]);

  if (provider.isLoading) {
    return (
      <Screen>
        <BackButton />
        <Loading />
      </Screen>
    );
  }
  if (provider.isError || !p) {
    return (
      <Screen>
        <BackButton />
        {provider.isError ? (
          <ErrorState onRetry={() => provider.refetch()} />
        ) : (
          <>
            <PageTitle title="Provider not found" subtitle="This profile may have been removed or is not public yet." />
            <Button label="Browse providers" onPress={() => router.replace('/results')} />
          </>
        )}
      </Screen>
    );
  }

  const photos = [...(p.provider_photos ?? [])].sort((a, b) => a.sort - b.sort);
  const first = photos[0];
  const list = reviews.data ?? [];
  const mine = list.find((r) => r.author_id && r.author_id === userId);
  const openGallery = () => router.push({ pathname: '/provider/[slug]/gallery', params: { slug: p.slug } });
  const call = () => router.push({ pathname: '/provider/[slug]/call', params: { slug: p.slug } });
  const message = () => contact.message(p.id);
  const available = p.available_now && !p.on_break;

  return (
    <Screen
      refreshing={provider.isRefetching}
      onRefresh={() => provider.refetch()}
      footer={
        <Row>
          <Button
            style={styles.flex}
            label="Message"
            loading={contact.busy}
            icon={<MessageCircle size={16} color={colors.white} />}
            onPress={message}
          />
          <Button style={styles.flex} variant="secondary" label="Call" icon={<Phone size={16} color={colors.greenDark} />} onPress={call} />
        </Row>
      }>
      <BackButton />
      <PageTitle title={p.business_name} subtitle={`${p.categories?.name ?? 'Services'} • ${p.location}`} />
      <Photo image={first?.image} height={210} label={first?.title ?? `${p.business_name} past work`} onPress={openGallery} />
      <View style={{ gap: space[4] }}>
        <Text variant="label">
          {p.verified ? '✓ Verified • ' : ''}★ {p.rating.toFixed(1)} ({p.review_count} reviews)
        </Text>
        <Text variant="small" color="muted">
          {distance(p.distance_m)} • Replies in ~{p.reply_minutes} min
        </Text>
      </View>
      {p.on_break ? (
        <Notice tone="warning" title="Taking a break" body={p.next_available ? `Back ${p.next_available}` : 'Not taking new jobs right now.'} />
      ) : available ? (
        <Notice title="Available now" body={p.takes_urgent ? 'Takes urgent, same-day jobs' : p.availability_note || 'Can start soon'} />
      ) : (
        <Notice tone="info" title="Message to agree a time" body={p.availability_note || p.next_available || 'Replies during working hours.'} />
      )}
      <Row>
        <Stat value={`${p.years_experience} yrs`} label="Experience" />
        <Stat value={String(p.jobs_done)} label="Jobs done" />
        <Stat value={naira(p.starting_price)} label="Starting price" />
      </Row>
      <Button label={`Message ${p.business_name}`} loading={contact.busy} onPress={message} />
      <Button variant="secondary" label="Call provider" onPress={call} />
      {contact.error ? <Notice tone="error" title="Can’t message" body={contact.error} /> : null}

      <SectionTitle>About</SectionTitle>
      <Text variant="body">{p.about}</Text>
      {p.languages ? (
        <Text variant="small" color="muted">
          Languages: {p.languages}
        </Text>
      ) : null}
      {p.service_area || p.working_hours ? (
        <Text variant="small" color="muted">
          {[p.service_area && `Covers ${p.service_area}`, p.working_hours].filter(Boolean).join(' • ')}
        </Text>
      ) : null}

      {first ? (
        <>
          <SectionTitle>Past work</SectionTitle>
          <Photo image={first.image} height={240} label={first.title} onPress={openGallery} />
          <Text variant="label">{first.title}</Text>
          {first.caption ? (
            <Text variant="small" color="muted">
              {first.caption}
            </Text>
          ) : null}
          <Button variant="secondary" label={photos.length > 1 ? `See all ${photos.length} photos` : 'View past work'} onPress={openGallery} />
        </>
      ) : null}

      {p.background?.length ? (
        <>
          <SectionTitle>Experience & background</SectionTitle>
          {p.background.map((b) => (
            <View key={`${b.year}-${b.title}`} style={styles.timeline}>
              <Text variant="label" color="green" style={styles.year}>
                {b.year}
              </Text>
              <View style={styles.flex}>
                <Text variant="label">{b.title}</Text>
                <Text variant="small" color="muted">
                  {b.body}
                </Text>
              </View>
            </View>
          ))}
        </>
      ) : null}

      <SectionTitle>
        Reviews • {p.rating.toFixed(1)} / 5
      </SectionTitle>
      <Text variant="small" color="muted">
        {p.review_count} customer {p.review_count === 1 ? 'review' : 'reviews'}
      </Text>
      {mine ? (
        <Card style={{ backgroundColor: colors.greenLight, borderColor: colors.greenLight }}>
          <Text variant="label" color="greenDark">
            Your completed-job review
          </Text>
          <Text variant="small">{mine.rating} stars</Text>
          <Text variant="body">{mine.body}</Text>
          {mine.provider_reply ? (
            <Text variant="small" color="muted">
              Provider: {mine.provider_reply}
            </Text>
          ) : null}
        </Card>
      ) : null}
      {list
        .filter((r) => r !== mine)
        .slice(0, 5)
        .map((r) => (
          <Card key={r.id}>
            <View style={styles.reviewHead}>
              <Text variant="label">{r.author_name}</Text>
              <View style={styles.stars} accessibilityLabel={`${r.rating} out of 5`}>
                {Array.from({ length: 5 }, (_, i) => (
                  <Star key={i} size={14} color={colors.yellow} fill={i < r.rating ? colors.yellow : 'transparent'} />
                ))}
              </View>
            </View>
            <Text variant="body">{r.body}</Text>
            {r.provider_reply ? (
              <Text variant="small" color="muted">
                Reply from {p.business_name}: {r.provider_reply}
              </Text>
            ) : null}
            <Text variant="caption" color="muted">
              {timeAgo(r.created_at)}
            </Text>
          </Card>
        ))}

      <Button variant="secondary" label="Ask a question" onPress={message} />
      <Button
        label="Request a job"
        onPress={() =>
          userId
            ? router.push({ pathname: '/jobs/new', params: { provider: p.slug } })
            : router.push({ pathname: '/auth/sign-in', params: { returnTo: `/provider/${p.slug}` } })
        }
      />
      <Button
        variant="ghost"
        label="Safety, reporting and blocking"
        icon={<ShieldCheck size={16} color={colors.green} />}
        onPress={() => router.push({ pathname: '/provider/[slug]/trust', params: { slug: p.slug } })}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  timeline: { flexDirection: 'row', gap: space[12] },
  year: { width: 48 },
  reviewHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  stars: { flexDirection: 'row', gap: 2 },
});
