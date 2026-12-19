import { useQuery, useQueryClient } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

import { Button } from '@/components/Button';
import { Field } from '@/components/Field';
import { Screen } from '@/components/Screen';
import { SignInGate } from '@/components/SignInGate';
import { Text } from '@/components/Text';
import { BackButton, Card, Loading, Notice, PageTitle } from '@/components/blocks';
import { supabase } from '@/lib/supabase';
import type { Review } from '@/lib/types';
import { useApp } from '@/state/AppState';

/** "Review reply" and "Review reply published". */
export default function ReviewReply() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { myProvider } = useApp();
  const qc = useQueryClient();
  const review = useQuery({
    queryKey: ['review', id],
    enabled: !!id,
    queryFn: async () => {
      const { data, error } = await supabase.from('reviews').select('*').eq('id', id).maybeSingle();
      if (error) throw error;
      return data as Review | null;
    },
  });
  const r = review.data;
  const [reply, setReply] = useState('');
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const mine = !!r && r.provider_id === myProvider?.id;

  const publish = async () => {
    if (reply.trim().length < 2) return setError('Write a short response first.');
    setBusy(true);
    setError(null);
    const { error: e } = await supabase.from('reviews').update({ provider_reply: reply.trim() }).eq('id', id);
    setBusy(false);
    if (e) return setError('Your response wasn’t published. Try again.');
    qc.invalidateQueries({ queryKey: ['review', id] });
    qc.invalidateQueries({ queryKey: ['reviews'] });
    qc.invalidateQueries({ queryKey: ['job-review'] });
    setDone(true);
  };

  return (
    <SignInGate>
      <Screen tab="business">
        {review.isLoading ? (
          <Loading />
        ) : !r || !mine ? (
          <>
            <BackButton to="/business" />
            <PageTitle title="Review not found" subtitle="You can only reply to reviews of your own business." />
          </>
        ) : done ? (
          <>
            <PageTitle title="Response published" subtitle="Your response appears under the review on your profile." />
            <Notice title="Provider response" body={reply.trim()} />
            <Button label="Back to dashboard" onPress={() => router.navigate('/business')} />
          </>
        ) : (
          <>
            <BackButton to="/business" />
            <PageTitle title="Reply to this review" subtitle="Respond to the customer. Replies are public." />
            <Card>
              <Text variant="label">
                {r.author_name} • {r.rating} {r.rating === 1 ? 'star' : 'stars'}
              </Text>
              <Text variant="body">{r.body}</Text>
            </Card>
            {r.provider_reply ? <Notice tone="info" title="Your current response" body={r.provider_reply} /> : null}
            <Field
              label="Your response"
              placeholder="e.g. Thank you for choosing us. We appreciate your feedback."
              multiline
              value={reply}
              onChangeText={setReply}
              maxLength={500}
            />
            {error ? <Notice tone="error" title="Not published" body={error} /> : null}
            <Button label="Publish response" loading={busy} onPress={publish} />
            <Button variant="secondary" label="Cancel" onPress={() => router.back()} />
          </>
        )}
      </Screen>
    </SignInGate>
  );
}
