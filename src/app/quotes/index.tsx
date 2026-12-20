import { router } from 'expo-router';
import { Pressable } from 'react-native';

import { Button } from '@/components/Button';
import { Screen } from '@/components/Screen';
import { SignInGate } from '@/components/SignInGate';
import { Text } from '@/components/Text';
import { BackButton, ErrorState, Loading, Notice, PageTitle } from '@/components/blocks';
import { timeAgo } from '@/lib/format';
import { isOpen, timeLeft, useQuoteRequests } from '@/lib/quotes';
import { colors, radius, space } from '@/theme/tokens';

/** The customer's quote requests. */
export default function QuoteRequests() {
  const q = useQuoteRequests();
  return (
    <SignInGate>
      <Screen refreshing={q.isRefetching} onRefresh={() => q.refetch()}>
        <BackButton to="/jobs" />
        <PageTitle title="Your quote requests" subtitle="Compare prices and times from nearby providers." />
        <Button label="Get new quotes" onPress={() => router.push('/quotes/new')} />
        {q.isLoading ? <Loading /> : null}
        {q.isError ? <ErrorState onRetry={() => q.refetch()} /> : null}
        {q.isSuccess && !q.data.length ? <Notice tone="info" title="No requests yet" body="Describe a job once and nearby providers reply with quotes." /> : null}
        {(q.data ?? []).map((r) => (
          <Pressable
            key={r.id}
            accessibilityRole="button"
            onPress={() => router.push({ pathname: '/quotes/[id]', params: { id: r.id } })}
            style={({ pressed }) => [
              { backgroundColor: colors.white, borderRadius: radius[16], padding: space[16], gap: space[4], borderWidth: 1, borderColor: colors.line },
              pressed && { opacity: 0.85 },
            ]}>
            <Text variant="label">
              {r.categories?.name} • {r.quotes.length} {r.quotes.length === 1 ? 'quote' : 'quotes'}
            </Text>
            <Text variant="small" color="muted" numberOfLines={1}>
              {r.description}
            </Text>
            <Text variant="caption" color={isOpen(r) ? 'greenDark' : 'muted'}>
              {r.status === 'accepted' ? 'Accepted' : isOpen(r) ? timeLeft(r.expires_at) : 'Closed'} • {timeAgo(r.created_at)}
            </Text>
          </Pressable>
        ))}
      </Screen>
    </SignInGate>
  );
}
