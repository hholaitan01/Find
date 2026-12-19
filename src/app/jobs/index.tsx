import { router } from 'expo-router';
import { Pressable, StyleSheet } from 'react-native';
import { useState } from 'react';

import { Button } from '@/components/Button';
import { Chip } from '@/components/Chip';
import { Screen } from '@/components/Screen';
import { SignInGate } from '@/components/SignInGate';
import { Text } from '@/components/Text';
import { BackButton, ErrorState, Loading, Notice, PageTitle, Row } from '@/components/blocks';
import { useJobs } from '@/lib/api';
import { naira, timeAgo } from '@/lib/format';
import { STATUS_LABEL } from '@/lib/jobs';
import { useApp } from '@/state/AppState';
import { colors, radius, space } from '@/theme/tokens';

/** "Jobs" — requests, agreements and completed work. */
export default function Jobs() {
  const { myProvider, mode } = useApp();
  const [side, setSide] = useState<'seeker' | 'provider'>(myProvider && mode === 'working' ? 'provider' : 'seeker');
  const jobs = useJobs(side);
  const list = jobs.data ?? [];

  return (
    <SignInGate title="Your jobs" subtitle="Sign in to see your requests and agreements.">
      <Screen refreshing={jobs.isRefetching} onRefresh={() => jobs.refetch()}>
        <BackButton to="/account" />
        <PageTitle title="Your jobs" subtitle="Requests, agreements and completed work." />
        {myProvider ? (
          <Row>
            <Chip label="Hiring" state={side === 'seeker' ? 'selected' : 'default'} onPress={() => setSide('seeker')} />
            <Chip label="Business" state={side === 'provider' ? 'selected' : 'default'} onPress={() => setSide('provider')} />
          </Row>
        ) : null}
        {jobs.isLoading ? <Loading /> : null}
        {jobs.isError ? <ErrorState onRetry={() => jobs.refetch()} /> : null}
        {jobs.isSuccess && !list.length ? (
          <>
            <Notice
              tone="info"
              title="No jobs yet"
              body={side === 'seeker' ? 'Agree a job with a provider to keep scope, price and time in one place.' : 'Job requests from customers will appear here.'}
            />
            {side === 'seeker' ? <Button label="Find a provider" onPress={() => router.push('/results')} /> : null}
          </>
        ) : null}
        {list.map((j) => (
          <Pressable
            key={j.id}
            accessibilityRole="button"
            onPress={() =>
              router.push({
                pathname: side === 'provider' ? '/jobs/[id]/provider' : j.status === 'draft' ? '/jobs/[id]/edit' : '/jobs/[id]',
                params: { id: j.id },
              })
            }
            style={({ pressed }) => [styles.item, pressed && { opacity: 0.85 }]}>
            <Text variant="caption" color={j.status === 'declined' || j.status === 'cancelled' ? 'urgentText' : 'green'}>
              {STATUS_LABEL[j.status].toUpperCase()}
            </Text>
            <Text variant="label">{side === 'seeker' ? j.providers?.business_name : j.profiles?.full_name || 'Customer'}</Text>
            <Text variant="small" color="muted" numberOfLines={2}>
              {j.description || 'No description yet'}
            </Text>
            <Text variant="caption" color="muted">
              {[j.price ? naira(j.price) : null, j.scheduled_for, `Updated ${timeAgo(j.updated_at)}`].filter(Boolean).join(' • ')}
            </Text>
          </Pressable>
        ))}
        {side === 'seeker' && list.length ? <Button variant="secondary" label="Find another provider" onPress={() => router.push('/results')} /> : null}
      </Screen>
    </SignInGate>
  );
}

const styles = StyleSheet.create({
  item: { backgroundColor: colors.white, borderRadius: radius[16], padding: space[16], gap: space[4], borderWidth: 1, borderColor: colors.line },
});
