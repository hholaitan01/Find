import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { Button } from '@/components/Button';
import { Chip } from '@/components/Chip';
import { Screen } from '@/components/Screen';
import { SignInGate } from '@/components/SignInGate';
import { Text } from '@/components/Text';
import { BackButton, Card, ErrorState, Loading, Notice, PageTitle, Row, SectionTitle } from '@/components/blocks';
import { useMessageProvider } from '@/lib/contact';
import { distance, naira, timeAgo } from '@/lib/format';
import { acceptQuote, isOpen, quoteDistance, timeLeft, useInviteCount, useQuoteRequest, useQuotes, type Quote } from '@/lib/quotes';
import { useApp } from '@/state/AppState';
import { space } from '@/theme/tokens';

type Sort = 'price' | 'rating' | 'distance';

/** Compare quotes side by side and accept one. */
export default function QuoteRequestScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return (
    <SignInGate>
      <Compare id={id} />
    </SignInGate>
  );
}

function Compare({ id }: { id: string }) {
  const { origin } = useApp();
  const request = useQuoteRequest(id);
  const quotes = useQuotes(id);
  const invited = useInviteCount(id).data ?? 0;
  const contact = useMessageProvider();
  const [sort, setSort] = useState<Sort>('price');
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const r = request.data;

  if (request.isLoading) {
    return (
      <Screen>
        <BackButton to="/quotes" />
        <Loading />
      </Screen>
    );
  }
  if (!r) {
    return (
      <Screen>
        <BackButton to="/quotes" />
        {request.isError ? <ErrorState onRetry={() => request.refetch()} /> : <PageTitle title="Request not found" />}
      </Screen>
    );
  }

  const live = (quotes.data ?? []).filter((q) => q.status !== 'withdrawn');
  const withD = live.map((q) => ({ q, d: quoteDistance(q, origin) }));
  withD.sort((a, b) =>
    sort === 'price' ? a.q.price - b.q.price : sort === 'rating' ? (b.q.providers?.rating ?? 0) - (a.q.providers?.rating ?? 0) : (a.d ?? 1e9) - (b.d ?? 1e9),
  );
  const cheapest = Math.min(...live.map((q) => q.price));
  const open = isOpen(r);

  const accept = async (q: Quote) => {
    setBusy(q.id);
    setError(null);
    try {
      const jobId = await acceptQuote(q.id);
      router.replace({ pathname: '/jobs/[id]', params: { id: jobId } });
    } catch {
      setError('This quote is no longer available. Refresh to see the latest.');
      quotes.refetch();
    } finally {
      setBusy(null);
    }
  };

  return (
    <Screen refreshing={quotes.isRefetching} onRefresh={() => quotes.refetch()}>
      <BackButton to="/quotes" />
      <PageTitle
        title={r.status === 'accepted' ? 'Quote accepted' : live.length ? `${live.length} ${live.length === 1 ? 'quote' : 'quotes'} so far` : 'Waiting for quotes'}
        subtitle={`${r.categories?.name ?? 'Service'} • ${r.location.split(',')[0]} • ${open ? timeLeft(r.expires_at) : r.status === 'accepted' ? 'Job agreed' : 'Closed'}`}
      />
      <Card>
        <Text variant="body">{r.description}</Text>
        <Text variant="small" color="muted">
          {r.urgent ? 'Needed today • ' : ''}
          {r.budget ? `Budget ${naira(r.budget)} • ` : ''}
          Sent {timeAgo(r.created_at)} to {invited} {invited === 1 ? 'provider' : 'providers'}
        </Text>
      </Card>
      {r.status === 'accepted' && r.job_id ? (
        <Button label="Open the agreed job" onPress={() => router.push({ pathname: '/jobs/[id]', params: { id: r.job_id! } })} />
      ) : null}
      {!invited && !quotes.isLoading ? (
        <Notice tone="warning" title="No providers nearby for this service yet" body="Try browsing all services or widening your area." />
      ) : null}
      {open && !live.length && invited ? <Notice tone="info" title="Providers have been notified" body="Quotes appear here as they arrive. We’ll also send you an alert." /> : null}

      {live.length > 1 ? (
        <Row>
          <Chip label="Cheapest" state={sort === 'price' ? 'selected' : 'default'} onPress={() => setSort('price')} />
          <Chip label="Top rated" state={sort === 'rating' ? 'selected' : 'default'} onPress={() => setSort('rating')} />
          <Chip label="Nearest" state={sort === 'distance' ? 'selected' : 'default'} onPress={() => setSort('distance')} />
        </Row>
      ) : null}
      {error ? <Notice tone="error" title="Not accepted" body={error} /> : null}
      {live.length ? <SectionTitle>Quotes</SectionTitle> : null}
      {withD.map(({ q, d }) => (
        <Card key={q.id} style={q.status === 'accepted' ? { borderColor: '#0B6E4F', borderWidth: 2 } : undefined}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: space[8] }}>
            <Text variant="heading">{naira(q.price)}</Text>
            {q.price === cheapest && live.length > 1 ? (
              <Text variant="caption" color="greenDark">
                LOWEST
              </Text>
            ) : null}
          </View>
          <Text variant="label">
            {q.providers?.business_name}
            {q.providers?.verified ? ' • ✓ Verified' : ''}
          </Text>
          <Text variant="small" color="muted">
            ★ {Number(q.providers?.rating ?? 0).toFixed(1)} ({q.providers?.review_count}) • {d != null ? distance(d) : ''} • {q.available_time}
          </Text>
          {q.message ? <Text variant="body">{q.message}</Text> : null}
          {q.status === 'accepted' ? (
            <Text variant="label" color="greenDark">
              Accepted
            </Text>
          ) : open ? (
            <>
              <Button label="Accept this quote" loading={busy === q.id} onPress={() => accept(q)} />
              <Row>
                <Button style={{ flex: 1 }} size="sm" variant="secondary" label="Message" onPress={() => contact.message(q.provider_id)} />
                <Button
                  style={{ flex: 1 }}
                  size="sm"
                  variant="secondary"
                  label="View profile"
                  onPress={() => q.providers && router.push({ pathname: '/provider/[slug]', params: { slug: q.providers.slug } })}
                />
              </Row>
            </>
          ) : null}
        </Card>
      ))}
      <Text variant="small" color="muted">
        Accepting creates an agreed job at the quoted price. Pay through Find and your money is held until the work is done.
      </Text>
    </Screen>
  );
}
