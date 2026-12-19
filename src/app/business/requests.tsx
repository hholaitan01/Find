import { router } from 'expo-router';
import { Pressable, StyleSheet } from 'react-native';

import { Button } from '@/components/Button';
import { Screen } from '@/components/Screen';
import { SignInGate } from '@/components/SignInGate';
import { Text } from '@/components/Text';
import { BackButton, Loading, Notice, PageTitle } from '@/components/blocks';
import { usePendingRequests } from '@/lib/business';
import { naira, timeAgo } from '@/lib/format';
import { colors, radius, space } from '@/theme/tokens';

/** "Working urgent": job requests waiting for your answer. */
export default function Requests() {
  const requests = usePendingRequests();
  const list = requests.data ?? [];
  return (
    <SignInGate>
      <Screen tab="business" refreshing={requests.isRefetching} onRefresh={() => requests.refetch()}>
        <BackButton to="/business" />
        <PageTitle title="Job requests" subtitle="Customers waiting for your answer." />
        {requests.isLoading ? <Loading /> : null}
        {requests.isSuccess && !list.length ? (
          <>
            <Notice tone="info" title="No requests right now" body="Turn on “Take urgent jobs” on your dashboard to appear in same-day searches." />
            <Button label="Back to dashboard" onPress={() => router.navigate('/business')} />
          </>
        ) : null}
        {list.map((j) => (
          <Pressable
            key={j.id}
            accessibilityRole="button"
            onPress={() => router.push({ pathname: '/jobs/[id]/provider', params: { id: j.id } })}
            style={({ pressed }) => [styles.item, pressed && { opacity: 0.85 }]}>
            <Text variant="label">{j.description.split(/[.!?]/)[0].slice(0, 60) || 'Job request'}</Text>
            <Text variant="small" color="muted">
              {[j.profiles?.full_name || 'Customer', j.scheduled_for || 'Time to be agreed', j.price ? naira(j.price) : 'Budget to be agreed'].join(' • ')}
            </Text>
            <Text variant="caption" color="muted">
              {j.location ?? ''} {timeAgo(j.created_at)}
            </Text>
          </Pressable>
        ))}
      </Screen>
    </SignInGate>
  );
}

const styles = StyleSheet.create({
  item: { backgroundColor: colors.white, borderRadius: radius[16], padding: space[16], gap: space[4], borderWidth: 1, borderColor: colors.line },
});
