import { router, useLocalSearchParams } from 'expo-router';
import { useEffect } from 'react';
import { MapPin, MessageCircle, Phone, ShieldCheck } from 'lucide-react-native';
import { Linking, Pressable, StyleSheet, View } from 'react-native';

import { Badges } from '@/components/Badges';
import { Button } from '@/components/Button';
import { Screen } from '@/components/Screen';
import { Text } from '@/components/Text';
import { BackButton, Card, ErrorState, Loading, Notice, PageTitle, Photo, Row, SectionTitle, Stat } from '@/components/blocks';
import { useHistoryWith, useProvider, useReviews } from '@/lib/api';
import { jobTitle, STATUS_LABEL } from '@/lib/jobs';
import { useMessageProvider } from '@/lib/contact';
import { distance, monthYear, naira } from '@/lib/format';
import { directionsUrl, providerCoords } from '@/lib/geo';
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
  const history = useHistoryWith(p?.id);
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
        <Badges provider={p} />
        <Button
          size="sm"
          variant="ghost"
          align="start"
          label="Open in Maps"
          icon={<MapPin size={16} color={colors.greenDark} />}
          style={{ alignSelf: 'flex-start' }}
          onPress={() => Linking.openURL(directionsUrl(providerCoords(p)))}
        />
      </View>
      {p.on_break ? (
        <Notice tone="warning" title="On a break" body="Message to agree a time." />
      ) : (
        <Notice
          tone={available ? 'success' : 'info'}
          title={available ? 'Available now' : p.availability_note || 'Message to agree a time.'}
          body={p.takes_urgent && available ? 'Takes urgent, same-day jobs' : 'Message to agree a time.'}
        />
      )}
      <Row>
        <Stat value={`${p.years_experience} yrs`} label="Experience" />
        <Stat value={String(p.jobs_done)} label="Jobs done" />
        <Stat value={naira(p.starting_price)} label="Starting price" />
      </Row>
      <Button label={`Message ${p.business_name.split(' ')[0]}`} loading={contact.busy} onPress={message} />
      <Button variant="secondary" label="Show phone number" onPress={call} />
      {contact.error ? <Notice tone="error" title="Can’t message" body={contact.error} /> : null}

      {history.data?.length ? (
        <>
          <SectionTitle>Your history with them</SectionTitle>
          {history.data.map((h) => (
            <Pressable key={h.id} accessibilityRole="link" onPress={() => router.push({ pathname: '/jobs/[id]', params: { id: h.id } })}>
              <Card>
                <Text variant="label" numberOfLines={1}>
                  {jobTitle(h.description)}
                </Text>
                <Text variant="caption" color="muted">
                  {[STATUS_LABEL[h.status], h.price ? naira(h.price) : null, monthYear(h.updated_at)].filter(Boolean).join(' • ')}
                </Text>
              </Card>
            </Pressable>
          ))}
          <Button variant="secondary" label="Book again" onPress={() => router.push({ pathname: '/jobs/new', params: { provider: p.slug } })} />
        </>
      ) : null}

      <SectionTitle>About</SectionTitle>
      <Text variant="body">{p.about}</Text>
      {p.languages ? (
        <Text variant="small" color="muted">
          Languages: {p.languages}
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
          <Button variant="secondary" label="Open portfolio photo" onPress={openGallery} />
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
            <Text variant="body">{r.body}</Text>
            {r.provider_reply ? (
              <Text variant="small" color="muted">
                Reply from {p.business_name}: {r.provider_reply}
              </Text>
            ) : null}
            <Text variant="label">{r.author_name}</Text>
            <Text variant="caption" color="muted">
              {monthYear(r.created_at)}
            </Text>
          </Card>
        ))}

      <Text variant="small" color="muted">
        Message to discuss your job
      </Text>
      <Button
        label="Agree a job"
        onPress={() =>
          userId
            ? router.push({ pathname: '/jobs/new', params: { provider: p.slug } })
            : router.push({ pathname: '/auth/sign-in', params: { returnTo: `/provider/${p.slug}` } })
        }
      />
      <Button
        variant="ghost"
        label="Verification and safety"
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
});
