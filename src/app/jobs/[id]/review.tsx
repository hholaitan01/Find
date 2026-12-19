import { useQueryClient } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { Star } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Button } from '@/components/Button';
import { Field } from '@/components/Field';
import { Screen } from '@/components/Screen';
import { SignInGate } from '@/components/SignInGate';
import { Text } from '@/components/Text';
import { BackButton, Card, Loading, Notice, PageTitle } from '@/components/blocks';
import { useJob, useJobReview } from '@/lib/api';
import { supabase } from '@/lib/supabase';
import { useApp } from '@/state/AppState';
import { colors, radius, space } from '@/theme/tokens';

/** "Review form", "Review ready" and "Review published". */
export default function ReviewJob() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { userId, profile } = useApp();
  const qc = useQueryClient();
  const job = useJob(id);
  const existing = useJobReview(id);
  const [rating, setRating] = useState(5);
  const [body, setBody] = useState('');
  const [step, setStep] = useState<'form' | 'ready' | 'published'>('form');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const j = job.data;
  const stars = `${rating} ${rating === 1 ? 'star' : 'stars'}`;

  const publish = async () => {
    if (!j || !userId) return;
    setBusy(true);
    setError(null);
    const name = profile?.full_name?.trim();
    const { error: e } = await supabase.from('reviews').insert({
      provider_id: j.provider_id,
      job_id: j.id,
      author_id: userId,
      author_name: name ? `${name.split(' ')[0]} ${name.split(' ')[1]?.[0] ?? ''}`.trim() : 'Find customer',
      rating,
      body: body.trim(),
    });
    setBusy(false);
    if (e) {
      setError(e.code === '23505' ? 'You’ve already reviewed this job.' : 'Your review wasn’t published. Try again.');
      return;
    }
    qc.invalidateQueries({ queryKey: ['job-review', id] });
    qc.invalidateQueries({ queryKey: ['reviews', j.provider_id] });
    qc.invalidateQueries({ queryKey: ['providers'] });
    qc.invalidateQueries({ queryKey: ['provider'] });
    setStep('published');
  };

  if (!j || existing.isLoading) {
    return (
      <SignInGate>
        <Screen>
          <BackButton />
          <Loading />
        </Screen>
      </SignInGate>
    );
  }

  if (j.status !== 'completed' || (existing.data && step !== 'published')) {
    return (
      <SignInGate>
        <Screen>
          <BackButton />
          <PageTitle
            title={existing.data ? 'Already reviewed' : 'Not ready for a review'}
            subtitle={existing.data ? 'Thanks — your review is published.' : 'You can review once the work is marked complete.'}
          />
          <Button label="Back to job" onPress={() => router.replace({ pathname: '/jobs/[id]', params: { id } })} />
        </Screen>
      </SignInGate>
    );
  }

  return (
    <SignInGate>
      <Screen>
        {step === 'form' ? (
          <>
            <BackButton />
            <PageTitle title="How was the service?" subtitle="Your review helps other customers compare providers." />
            <Notice tone="info" title={j.providers?.business_name ?? ''} body={stars} />
            <View style={styles.stars} accessibilityRole="radiogroup" accessibilityLabel="Rating">
              {[1, 2, 3, 4, 5].map((n) => (
                <Pressable
                  key={n}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: rating === n }}
                  accessibilityLabel={`${n} ${n === 1 ? 'star' : 'stars'}`}
                  onPress={() => setRating(n)}
                  style={[styles.star, n <= rating && styles.starOn]}>
                  <Star size={22} color={n <= rating ? colors.yellow : colors.muted} fill={n <= rating ? colors.yellow : 'transparent'} />
                </Pressable>
              ))}
            </View>
            <Field
              label="Your review"
              placeholder="e.g. Arrived on time, explained the work and left the area tidy."
              multiline
              value={body}
              onChangeText={setBody}
              maxLength={800}
              state={error && body.trim().length < 10 ? 'error' : 'default'}
              hint={error && body.trim().length < 10 ? 'Write at least a sentence.' : undefined}
            />
            <Button
              label="Review before publishing"
              onPress={() => {
                if (body.trim().length < 10) return setError('short');
                setError(null);
                setStep('ready');
              }}
            />
          </>
        ) : null}
        {step === 'ready' ? (
          <>
            <PageTitle title="Review before publishing" subtitle="Reviews are public and show your first name." />
            <Card>
              <Text variant="label">{stars}</Text>
              <Text variant="body">{body.trim()}</Text>
            </Card>
            {error ? <Notice tone="error" title="Not published" body={error} /> : null}
            <Button label="Publish review" loading={busy} onPress={publish} />
            <Button variant="secondary" label="Edit review" onPress={() => setStep('form')} />
          </>
        ) : null}
        {step === 'published' ? (
          <>
            <PageTitle title="Review published" subtitle="It now appears on the provider’s profile." />
            <Card>
              <Text variant="label">{stars}</Text>
              <Text variant="body">{body.trim()}</Text>
            </Card>
            <Button label="Back to your jobs" onPress={() => router.navigate('/jobs')} />
            {j.providers?.slug ? (
              <Button
                variant="secondary"
                label="View profile"
                onPress={() => router.push({ pathname: '/provider/[slug]', params: { slug: j.providers!.slug } })}
              />
            ) : null}
          </>
        ) : null}
      </Screen>
    </SignInGate>
  );
}

const styles = StyleSheet.create({
  stars: { flexDirection: 'row', gap: space[8] },
  star: {
    flex: 1,
    height: 52,
    borderRadius: radius[16],
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.line,
  },
  starOn: { backgroundColor: colors.yellowLight, borderColor: colors.yellowLight },
});
