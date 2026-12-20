import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { Button } from '@/components/Button';
import { Screen } from '@/components/Screen';
import { SignInGate } from '@/components/SignInGate';
import { Text } from '@/components/Text';
import { BackButton, Loading, Notice, PageTitle } from '@/components/blocks';
import { usePendingRequests } from '@/lib/business';
import { naira } from '@/lib/format';
import { jobTitle } from '@/lib/jobs';
import { colors, radius, space } from '@/theme/tokens';

/** "Working urgent": job requests waiting for your answer. */
export default function Requests() {
  const requests = usePendingRequests();
  const list = requests.data ?? [];
  return (
    <SignInGate>
      <Screen tab="business" refreshing={requests.isRefetching} onRefresh={() => requests.refetch()}>
        <BackButton to="/business" />
        <PageTitle title="Urgent job requests" subtitle="Jobs near your selected area." />
        {requests.isLoading ? <Loading /> : null}
        {requests.isSuccess && !list.length ? (
          <Notice tone="info" title="No requests right now" body="New job requests near you will appear here." />
        ) : null}
        {list.map((j) => (
          <View key={j.id} style={styles.item}>
            <Text variant="label">
              {jobTitle(j.description) || 'Job request'}
              {j.location ? ` • ${j.location.split(',')[0]}` : ''}
            </Text>
            <Text variant="small" color="muted">
              {[j.profiles?.full_name || 'Customer', j.scheduled_for || 'Needed today', j.price ? naira(j.price) : 'Budget to be agreed'].join(' • ')}
            </Text>
            <Button
              size="sm"
              label="View request"
              onPress={() => router.push({ pathname: '/jobs/[id]/provider', params: { id: j.id } })}
            />
          </View>
        ))}
        <Button variant="secondary" label="Manage urgent availability" onPress={() => router.navigate('/business')} />
      </Screen>
    </SignInGate>
  );
}

const styles = StyleSheet.create({
  item: { backgroundColor: colors.white, borderRadius: radius[16], padding: space[16], gap: space[8], borderWidth: 1, borderColor: colors.line },
});
