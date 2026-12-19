import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Button } from '@/components/Button';
import { Screen } from '@/components/Screen';
import { SignInGate } from '@/components/SignInGate';
import { Text } from '@/components/Text';
import { Toggle } from '@/components/Toggle';
import { Notice, PageTitle, Row, SectionTitle, Stat } from '@/components/blocks';
import { useConversations } from '@/lib/api';
import { profileChecklist, usePendingRequests, useUpdateMyProvider } from '@/lib/business';
import { naira, timeAgo } from '@/lib/format';
import { useApp } from '@/state/AppState';
import { colors, radius, space } from '@/theme/tokens';

/** "Dashboard" (availability 00/01/10/11), "Dashboard empty" and the not-yet-a-provider state. */
export default function Business() {
  return (
    <SignInGate tab="business" title="Offer your services" subtitle="Sign in to manage your business, enquiries and jobs.">
      <Dashboard />
    </SignInGate>
  );
}

function Dashboard() {
  const { myProvider: p, session, profile, refreshProfile, mode, setMode } = useApp();
  // Opening the business area (e.g. from a notification) puts the header in Working mode.
  useEffect(() => {
    if (mode !== 'working') setMode('working');
  }, [mode, setMode]);
  const convos = useConversations('provider');
  const requests = usePendingRequests();
  const update = useUpdateMyProvider();
  const [error, setError] = useState<string | null>(null);

  if (!p) {
    return (
      <Screen tab="business">
        <PageTitle title="Get found by customers nearby" subtitle="Use the same account to hire and to offer your services." />
        <Notice tone="info" title="It takes about two minutes" body="Add your service, a short description and a photo of your work." />
        <Button label="Offer your services" onPress={() => router.push('/onboarding/provider-setup')} />
        <Button variant="secondary" label="Back to hiring" onPress={() => router.navigate('/')} />
      </Screen>
    );
  }

  const checklist = profileChecklist(p, !!session?.user.phone_confirmed_at || !!profile?.phone);
  const done = checklist.filter((c) => c.done).length;
  const percent = Math.round((done / checklist.length) * 100);
  const enquiries = convos.data ?? [];
  const pending = requests.data ?? [];
  const isNew = p.profile_views === 0 && !enquiries.length && !pending.length;

  const toggle = async (patch: { available_now?: boolean; takes_urgent?: boolean }) => {
    setError(null);
    try {
      await update(patch);
    } catch {
      setError('Your availability wasn’t updated. Check your connection and try again.');
    }
  };

  return (
    <Screen
      tab="business"
      refreshing={convos.isRefetching}
      onRefresh={() => {
        convos.refetch();
        requests.refetch();
        refreshProfile();
      }}>
      <PageTitle
        title={isNew ? 'Welcome to Working' : 'My business'}
        subtitle={isNew ? 'Your first enquiries and profile views will appear here.' : `${p.business_name} • Working mode`}
      />
      {!p.published ? (
        <Notice tone="warning" title="Profile not published" body="Customers can’t find you yet. Publish your profile in Business settings." />
      ) : null}

      <Row>
        <Stat value={String(p.profile_views)} label="Profile views" />
        <Stat value={String(enquiries.length)} label="Enquiries" />
        <Stat value={p.review_count ? p.rating.toFixed(1) : '—'} label="Rating" />
      </Row>
      <Notice title={`Replies in ${p.reply_minutes} minutes`} body="Fast replies help customers plan their jobs." />

      {p.on_break ? (
        <Notice tone="warning" title="You’re on a break" body={`New availability is paused until ${p.next_available}.`}>
          <Button size="sm" label="Resume work" onPress={() => update({ on_break: false, available_now: true }).catch(() => setError('Couldn’t resume. Try again.'))} />
        </Notice>
      ) : (
        <>
          <SectionTitle>Your availability</SectionTitle>
          <Toggle
            label="Available now"
            description="Show customers you can start soon."
            value={p.available_now}
            onChange={(v) => toggle({ available_now: v })}
          />
          <Toggle
            label="Take urgent jobs"
            description="Appear when customers need same-day help."
            value={p.takes_urgent}
            onChange={(v) => toggle({ takes_urgent: v })}
          />
        </>
      )}
      {error ? <Notice tone="error" title="Not updated" body={error} /> : null}

      {percent < 100 ? (
        <Pressable accessibilityRole="button" onPress={() => router.push('/business/complete')}>
          <Notice
            tone="warning"
            title={`Profile ${percent}% complete`}
            body={`Still needed: ${checklist
              .filter((c) => !c.done)
              .map((c) => c.label.toLowerCase())
              .join(', ')}.`}
          />
        </Pressable>
      ) : null}
      <Button label="Edit profile" onPress={() => router.push('/business/edit')} />
      <Button variant="secondary" label="View my public profile" onPress={() => router.push({ pathname: '/provider/[slug]', params: { slug: p.slug } })} />

      <SectionTitle>New enquiries</SectionTitle>
      {pending.map((j) => (
        <Pressable
          key={j.id}
          accessibilityRole="button"
          onPress={() => router.push({ pathname: '/jobs/[id]/provider', params: { id: j.id } })}
          style={({ pressed }) => [styles.item, styles.request, pressed && { opacity: 0.85 }]}>
          <Text variant="caption" color="urgentText">
            JOB REQUEST
          </Text>
          <Text variant="label">{j.profiles?.full_name || 'Customer'}</Text>
          <Text variant="small" color="muted" numberOfLines={2}>
            {j.description}
          </Text>
          <Text variant="caption" color="muted">
            {[j.scheduled_for, j.price ? naira(j.price) : 'Budget to be agreed'].filter(Boolean).join(' • ')}
          </Text>
        </Pressable>
      ))}
      {enquiries.slice(0, 3).map((c) => {
        const last = c.messages?.[0];
        const unread = last && !last.read_at && !last.from_provider;
        return (
          <Pressable
            key={c.id}
            accessibilityRole="button"
            onPress={() => router.push({ pathname: '/chat/[id]', params: { id: c.id } })}
            style={({ pressed }) => [styles.item, pressed && { opacity: 0.85 }]}>
            <Text variant="label" color={unread ? 'greenDark' : 'ink'}>
              {unread ? '● ' : ''}
              {c.profiles?.full_name || 'Customer'}
            </Text>
            <Text variant="small" color="muted" numberOfLines={1}>
              {last?.body ?? 'New conversation'}
            </Text>
            <Text variant="caption" color="muted">
              {timeAgo(c.last_message_at)}
            </Text>
          </Pressable>
        );
      })}
      {!pending.length && !enquiries.length ? (
        <Text variant="small" color="muted">
          No enquiries yet. Customers who message you will appear here.
        </Text>
      ) : null}
      <View style={{ gap: space[12] }}>
        {pending.length ? <Button variant="secondary" label={`Job requests (${pending.length})`} onPress={() => router.push('/business/requests')} /> : null}
        {enquiries.length > 3 ? <Button variant="secondary" label="All enquiries" onPress={() => router.push('/inbox')} /> : null}
        <Button variant="secondary" label="Work photos" onPress={() => router.push('/business/photos')} />
        <Button variant="secondary" label="Business settings" onPress={() => router.push('/business/settings')} />
        <Button variant="secondary" label="Your jobs" onPress={() => router.push('/jobs')} />
        <Button variant="ghost" label="Your account" onPress={() => router.push('/account')} />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  item: { backgroundColor: colors.white, borderRadius: radius[16], padding: space[16], gap: space[4], borderWidth: 1, borderColor: colors.line },
  request: { borderColor: colors.red, backgroundColor: colors.redLight },
});
