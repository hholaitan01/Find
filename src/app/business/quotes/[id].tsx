import { useQueryClient } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

import { Button } from '@/components/Button';
import { Field } from '@/components/Field';
import { OptionList } from '@/components/OptionList';
import { Screen } from '@/components/Screen';
import { SignInGate } from '@/components/SignInGate';
import { Text } from '@/components/Text';
import { BackButton, Card, Loading, Notice, PageTitle, SectionTitle } from '@/components/blocks';
import { naira, parseNaira, timeAgo } from '@/lib/format';
import { timeOptions } from '@/lib/jobs';
import { isOpen, timeLeft, useQuoteRequest, useQuotes } from '@/lib/quotes';
import { supabase } from '@/lib/supabase';
import { useApp } from '@/state/AppState';

/** Reply to a quote request with a price, a time and a short note. */
export default function SendQuote() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return (
    <SignInGate tab="business">
      <Form id={id} />
    </SignInGate>
  );
}

function Form({ id }: { id: string }) {
  const { myProvider } = useApp();
  const qc = useQueryClient();
  const request = useQuoteRequest(id);
  const quotes = useQuotes(id);
  const [price, setPrice] = useState(myProvider ? String(myProvider.starting_price) : '');
  const [time, setTime] = useState<string | null>(null);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const r = request.data;
  const mine = quotes.data?.find((q) => q.provider_id === myProvider?.id);
  const times = r?.urgent ? ['Today, within 2 hours', 'Today, this evening', ...timeOptions().slice(1, 3)] : timeOptions();

  if (request.isLoading || !myProvider) {
    return (
      <Screen tab="business">
        <BackButton to="/business/quotes" />
        <Loading />
      </Screen>
    );
  }
  if (!r) {
    return (
      <Screen tab="business">
        <BackButton to="/business/quotes" />
        <PageTitle title="Request not found" subtitle="It may have been withdrawn." />
      </Screen>
    );
  }

  const send = async () => {
    const amount = parseNaira(price);
    if (!amount || !time) return;
    setBusy(true);
    setError(null);
    const { error } = await supabase
      .from('quotes')
      .insert({ request_id: r.id, provider_id: myProvider.id, price: amount, available_time: time, message: message.trim() });
    setBusy(false);
    if (error) setError(isOpen(r) ? 'Not sent. Check your connection and try again.' : 'This request has closed.');
    else {
      await quotes.refetch();
      qc.invalidateQueries({ queryKey: ['quote-invites-mine'] });
    }
  };

  return (
    <Screen tab="business">
      <BackButton to="/business/quotes" />
      <PageTitle
        title={mine ? 'Quote sent' : r.urgent ? 'Urgent quote request' : 'Quote request'}
        subtitle={`${r.categories?.name ?? ''} • ${r.location.split(',')[0]} • ${isOpen(r) ? timeLeft(r.expires_at) : 'Closed'}`}
      />
      <Card>
        <Text variant="label">{r.profiles?.full_name || 'A customer'}</Text>
        <Text variant="body">{r.description}</Text>
        <Text variant="small" color="muted">
          {r.budget ? `Budget ${naira(r.budget)} • ` : ''}Asked {timeAgo(r.created_at)}
        </Text>
      </Card>

      {mine ? (
        <>
          <Notice
            tone={mine.status === 'declined' ? 'info' : 'success'}
            title={mine.status === 'accepted' ? 'Your quote was accepted' : mine.status === 'declined' ? 'The customer chose another provider' : `You quoted ${naira(mine.price)}`}
            body={mine.status === 'sent' ? `${mine.available_time}. We’ll let you know if they accept.` : undefined}
          />
          {mine.status === 'accepted' ? <Button label="Open your jobs" onPress={() => router.push('/jobs')} /> : null}
        </>
      ) : isOpen(r) ? (
        <>
          <Field label="Your price" placeholder="Enter an amount" keyboardType="number-pad" value={price} onChangeText={setPrice} hint="Customers see this as the agreed price if they accept." />
          <SectionTitle>When can you come?</SectionTitle>
          <OptionList options={times.map((t) => ({ label: t, value: t }))} selected={time} onSelect={setTime} />
          <Field label="Note (optional)" placeholder="What’s included, questions about the job" multiline value={message} onChangeText={setMessage} />
          {error ? <Notice tone="error" title="Not sent" body={error} /> : null}
          <Button label="Send quote" disabled={!parseNaira(price) || !time} loading={busy} onPress={send} />
        </>
      ) : (
        <Notice tone="info" title="This request has closed" />
      )}
      <Button variant="ghost" label="Back to quote requests" onPress={() => router.navigate('/business/quotes')} />
    </Screen>
  );
}
