import { router } from 'expo-router';
import { Pressable } from 'react-native';

import { Screen } from '@/components/Screen';
import { SignInGate } from '@/components/SignInGate';
import { Text } from '@/components/Text';
import { BackButton, ErrorState, Loading, Notice, PageTitle } from '@/components/blocks';
import { distance, naira, timeAgo } from '@/lib/format';
import { isOpen, timeLeft, useMyQuoteInvites } from '@/lib/quotes';
import { colors, radius, space } from '@/theme/tokens';

/** Quote requests from customers near this business. */
export default function BusinessQuotes() {
  const q = useMyQuoteInvites();
  return (
    <SignInGate tab="business">
      <Screen tab="business" refreshing={q.isRefetching} onRefresh={() => q.refetch()}>
        <BackButton to="/business" />
        <PageTitle title="Quote requests" subtitle="Customers nearby asking several providers for a price. Reply fast to win the job." />
        {q.isLoading ? <Loading /> : null}
        {q.isError ? <ErrorState onRetry={() => q.refetch()} /> : null}
        {q.isSuccess && !q.data.length ? <Notice tone="info" title="No requests yet" body="When customers near you ask for quotes in your service, they appear here." /> : null}
        {(q.data ?? []).map(({ quote_requests: r, distance_m, myQuote }) => {
          const open = isOpen(r);
          return (
            <Pressable
              key={r.id}
              accessibilityRole="button"
              onPress={() => router.push({ pathname: '/business/quotes/[id]', params: { id: r.id } })}
              style={({ pressed }) => [
                {
                  backgroundColor: r.urgent && open && !myQuote ? colors.redLight : colors.white,
                  borderRadius: radius[16],
                  padding: space[16],
                  gap: space[4],
                  borderWidth: 1,
                  borderColor: r.urgent && open && !myQuote ? colors.red : colors.line,
                },
                pressed && { opacity: 0.85 },
              ]}>
              <Text variant="label">
                {r.urgent ? 'Urgent • ' : ''}
                {r.categories?.name} • {r.location.split(',')[0]}
                {distance_m != null ? ` • ${distance(distance_m)}` : ''}
              </Text>
              <Text variant="small" color="muted" numberOfLines={2}>
                {r.description}
              </Text>
              <Text variant="caption" color={myQuote ? 'greenDark' : open ? 'urgentText' : 'muted'}>
                {myQuote
                  ? `You quoted ${naira(myQuote.price)}${myQuote.status === 'accepted' ? ' • Accepted' : myQuote.status === 'declined' ? ' • Not chosen' : ''}`
                  : open
                    ? `Needs your quote • ${timeLeft(r.expires_at)}`
                    : 'Closed'}{' '}
                • {timeAgo(r.created_at)}
              </Text>
            </Pressable>
          );
        })}
      </Screen>
    </SignInGate>
  );
}
