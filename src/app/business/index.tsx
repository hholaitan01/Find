import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Button } from '@/components/Button';
import { Screen } from '@/components/Screen';
import { SignInGate } from '@/components/SignInGate';
import { Text } from '@/components/Text';
import { Toggle } from '@/components/Toggle';
import { BackButton, Notice, PageTitle, Row, SectionTitle, Stat } from '@/components/blocks';
import { useConversations } from '@/lib/api';
import { profileChecklist, usePendingRequests, useUpdateMyProvider } from '@/lib/business';
import { jobTitle } from '@/lib/jobs';
import { useMyVerification } from '@/lib/verification';
import { useApp } from '@/state/AppState';
import { colors, radius, space } from '@/theme/tokens';

/** "Dashboard" (availability 00/01/10/11), "Dashboard empty" and the not-yet-a-provider state. */
export default function Business() {
  return (
    <SignInGate tab="business">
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
  const verification = useMyVerification();
  const [error, setError] = useState<string | null>(null);

  if (!p || !p.published) {
    return (
      <Screen tab="business">
        <BackButton to="/" label="Back" />
        <PageTitle title="Welcome to Working" subtitle="Your first enquiries and profile views will appear here." />
        <Notice tone="warning" title="Profile not published" body="Add service details and a work photo to get started." />
        <Button
          label="Complete your profile"
          onPress={() => router.push(p ? '/business/complete' : '/onboarding/provider-setup')}
        />
        <Button
          variant="secondary"
          label="Explore Hiring"
          onPress={() => {
            setMode('hiring');
            router.navigate('/');
          }}
        />
      </Screen>
    );
  }

  const checklist = profileChecklist(p, !!session?.user.phone_confirmed_at || !!profile?.phone);
  const done = checklist.filter((c) => c.done).length;
  const percent = Math.round((done / checklist.length) * 100);
  const missingPhotos = !checklist.find((c) => c.key === 'photos')?.done;
  const enquiries = convos.data ?? [];
  const pending = requests.data ?? [];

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
      <BackButton to="/" />
      <PageTitle title="My business" subtitle={p.business_name} />

      <Row>
        <Stat value={String(p.profile_views)} label="Profile views" />
        <Stat value={String(enquiries.length + pending.length)} label="Enquiries" />
        <Stat value={p.review_count ? Number(p.rating).toFixed(1) : '—'} label="Rating" />
      </Row>
      <Notice title={`Replies in ${p.reply_minutes} minutes`} body="Fast replies help customers plan their jobs." />
      <Row>
        <Button style={{ flex: 1 }} size="sm" variant="secondary" label="See insights" onPress={() => router.push('/business/insights')} />
        <Button style={{ flex: 1 }} size="sm" variant="secondary" label="Share my profile" onPress={() => router.push('/business/share')} />
      </Row>

      {p.on_break ? (
        <Notice tone="warning" title="You’re on a break" body="Your profile stays visible. New availability is paused.">
          <Button
            size="sm"
            label="Resume work now"
            onPress={() => update({ on_break: false, available_now: true }).catch(() => setError('Check your connection and try again.'))}
          />
        </Notice>
      ) : (
        <>
          <SectionTitle>Your availability</SectionTitle>
          <Toggle label="Available for work" value={p.available_now} onChange={(v) => toggle({ available_now: v })} />
          <Toggle label="Accepting urgent jobs" value={p.takes_urgent} onChange={(v) => toggle({ takes_urgent: v })} />
        </>
      )}
      {error ? <Notice tone="error" title="Not updated" body={error} /> : null}

      {percent < 100 ? (
        <Notice
          tone="warning"
          title={`Profile ${percent}% complete`}
          body={
            missingPhotos
              ? 'Add recent work photos to help customers compare.'
              : 'Add service details to help customers compare.'
          }
        />
      ) : null}
      {percent < 100 ? <Button label="Complete my profile" onPress={() => router.push('/business/complete')} /> : null}
      {!p.id_verified ? (
        <Notice tone="info" title={verification.data?.status === 'submitted' ? 'Verification in progress' : 'Get the Verified badge'} body={verification.data?.status === 'submitted' ? 'We’re checking your details.' : 'Verified providers get more enquiries. It takes about 3 minutes.'}>
          {verification.data?.status !== 'submitted' ? <Button size="sm" label="Get verified" onPress={() => router.push('/business/verify')} /> : null}
        </Notice>
      ) : null}
      <Button
        variant={percent < 100 ? 'secondary' : 'primary'}
        label="View public profile"
        onPress={() => router.push('/business/profile')}
      />

      {pending.length || enquiries.length ? <SectionTitle>New enquiries</SectionTitle> : null}
      {pending.map((j) => (
        <Pressable
          key={j.id}
          accessibilityRole="button"
          onPress={() => router.push({ pathname: '/jobs/[id]/provider', params: { id: j.id } })}
          style={({ pressed }) => [styles.item, styles.request, pressed && { opacity: 0.85 }]}>
          <Text variant="label">
            {j.profiles?.full_name || 'Customer'} • {jobTitle(j.description)}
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
            <Text variant="label" color={unread ? 'greenDark' : 'ink'} numberOfLines={1}>
              {unread ? '● ' : ''}
              {c.profiles?.full_name || 'Customer'} • {last?.body ?? 'New conversation'}
            </Text>
          </Pressable>
        );
      })}
      <View style={{ gap: space[12] }}>
        {pending.length ? (
          <Button
            variant="urgent"
            label="Review incoming job request"
            onPress={() => router.push({ pathname: '/jobs/[id]/provider', params: { id: pending[0].id } })}
          />
        ) : null}
        <Button variant="secondary" label="Quote requests near you" onPress={() => router.push('/business/quotes')} />
        <Button variant="secondary" label="Browse urgent job requests" onPress={() => router.push('/business/requests')} />
        <Button variant="secondary" label="Manage work photos" onPress={() => router.push('/business/photos')} />
        <Button
          variant="secondary"
          label="Switch to Hiring"
          onPress={() => {
            setMode('hiring');
            router.navigate('/');
          }}
        />
        <Button variant="secondary" label="Business settings" onPress={() => router.push('/business/settings')} />
        <Button variant="secondary" label="Your jobs" onPress={() => router.push('/jobs')} />
        <Button variant="ghost" label="Account and preferences" onPress={() => router.push('/account')} />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  item: { backgroundColor: colors.white, borderRadius: radius[16], padding: space[16], gap: space[4], borderWidth: 1, borderColor: colors.line },
  request: { borderColor: colors.red, backgroundColor: colors.redLight },
});
