import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

import { Button } from '@/components/Button';
import { Field } from '@/components/Field';
import { OptionList } from '@/components/OptionList';
import { Screen } from '@/components/Screen';
import { SignInGate } from '@/components/SignInGate';
import { BackButton, Notice, PageTitle } from '@/components/blocks';
import { useProvider } from '@/lib/api';
import { supabase } from '@/lib/supabase';
import { useApp } from '@/state/AppState';

const REASONS = ['Misleading profile', 'Inappropriate messages', 'Asked for payment outside Find', 'Safety concern'];

/** "Report provider", "Report review" and "Report sent". */
export default function Report() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const { userId } = useApp();
  const p = useProvider(slug).data;
  const [reason, setReason] = useState<string | null>(null);
  const [details, setDetails] = useState('');
  const [step, setStep] = useState<'reason' | 'review' | 'sent'>('reason');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const send = async () => {
    if (!p || !userId || !reason) return;
    setBusy(true);
    setError(null);
    const { error: e } = await supabase.from('reports').insert({ user_id: userId, provider_id: p.id, reason, details: details.trim() });
    setBusy(false);
    if (e) setError('Your report wasn’t sent. Check your connection and try again.');
    else setStep('sent');
  };

  return (
    <SignInGate title="Sign in to report" subtitle="Reports are linked to your account so we can follow up.">
      <Screen>
        {step === 'reason' ? (
          <>
            <BackButton />
            <PageTitle title="Report a concern" subtitle="Choose a reason. Our team reviews every report." />
            <OptionList
              selected={reason}
              onSelect={(r) => {
                setReason(r);
                setStep('review');
              }}
              options={REASONS.map((r) => ({ label: r, value: r }))}
            />
            <Button variant="ghost" label="Cancel" onPress={() => router.back()} />
          </>
        ) : null}
        {step === 'review' ? (
          <>
            <BackButton label="Back" />
            <PageTitle title="Review your report" subtitle={`Reason: ${reason}`} />
            <Notice tone="info" title={p?.business_name ?? ''} />
            <Field
              label="Details"
              placeholder="What happened? (optional)"
              multiline
              value={details}
              onChangeText={setDetails}
              maxLength={1000}
            />
            {error ? <Notice tone="error" title="Not sent" body={error} /> : null}
            <Button label="Send report" loading={busy} onPress={send} />
            <Button variant="secondary" label="Change reason" onPress={() => setStep('reason')} />
          </>
        ) : null}
        {step === 'sent' ? (
          <>
            <PageTitle title="Report received" subtitle="We’ll review it and may contact you for more detail." />
            <Notice title="Thank you for reporting" body="The provider isn’t told who reported them." />
            <Button label="Back to results" onPress={() => router.navigate('/results')} />
            <Button
              variant="secondary"
              label="Block this provider"
              onPress={() => router.replace({ pathname: '/provider/[slug]/block', params: { slug } })}
            />
          </>
        ) : null}
      </Screen>
    </SignInGate>
  );
}
