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
import type { Job } from '@/lib/types';
import { STATUS_LABEL } from '@/lib/jobs';
import { useApp } from '@/state/AppState';
import { colors, radius, space } from '@/theme/tokens';

/** "Jobs" — requests, agreements and completed work. */
export default function Jobs() {
  const { myProvider, mode } = useApp();
  const [side, setSide] = useState<'seeker' | 'provider'>(myProvider && mode === 'working' ? 'provider' : 'seeker');
  const jobs = useJobs(side);
  const list = jobs.data ?? [];
  const current = list.find((j) => ['draft', 'pending', 'accepted'].includes(j.status));
  const open = (j: Job) =>
    router.push({
      pathname: side === 'provider' ? '/jobs/[id]/provider' : j.status === 'draft' ? '/jobs/[id]/edit' : '/jobs/[id]',
      params: { id: j.id },
    });

  return (
    <SignInGate>
      <Screen refreshing={jobs.isRefetching} onRefresh={() => jobs.refetch()}>
        <BackButton to="/account" />
        <PageTitle title="Your jobs" subtitle="Requests, agreements and completed work." />
        {myProvider ? (
          <Row>
            <Chip label="Hiring" state={side === 'seeker' ? 'selected' : 'default'} onPress={() => setSide('seeker')} />
            <Chip label="Business" state={side === 'provider' ? 'selected' : 'default'} onPress={() => setSide('provider')} />
          </Row>
        ) : null}
        {side === 'seeker' ? <Button variant="secondary" label="Your quote requests" onPress={() => router.push('/quotes')} /> : null}
        {jobs.isLoading ? <Loading /> : null}
        {jobs.isError ? <ErrorState onRetry={() => jobs.refetch()} /> : null}
        {jobs.isSuccess && !list.length ? (
          <>
            <Notice
              tone="info"
              title="No jobs yet"
              body={side === 'seeker' ? 'Requests, agreements and completed work will appear here.' : 'Job requests from customers will appear here.'}
            />
          </>
        ) : null}
        {list.map((j) => (
          <Pressable
            key={j.id}
            accessibilityRole="button"
            onPress={() => open(j)}
            style={({ pressed }) => [styles.item, pressed && { opacity: 0.85 }]}>
            <Text variant="label">{side === 'seeker' ? j.providers?.business_name : j.profiles?.full_name || 'Customer'}</Text>
            <Text variant="small" color={j.status === 'declined' || j.status === 'cancelled' ? 'urgentText' : 'green'}>
              {STATUS_LABEL[j.status]}
            </Text>
          </Pressable>
        ))}
        {current ? <Button label="Open current request" onPress={() => open(current)} /> : null}
        {side === 'seeker' ? (
          <>
            <Button variant="secondary" label="Create a job request" onPress={() => router.push('/results')} />
            <Button variant="secondary" label="Browse services" onPress={() => router.push('/categories')} />
          </>
        ) : null}
      </Screen>
    </SignInGate>
  );
}

const styles = StyleSheet.create({
  item: { backgroundColor: colors.white, borderRadius: radius[16], padding: space[16], gap: space[4], borderWidth: 1, borderColor: colors.line },
});
