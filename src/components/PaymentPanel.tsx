import { ShieldCheck } from 'lucide-react-native';
import { useState } from 'react';
import { View } from 'react-native';

import { errorText, functionErrorCode, payForJob, paymentCopy, useJobPayment, verifyPayment, disputePayment } from '@/lib/payments';
import { naira } from '@/lib/format';
import type { Job } from '@/lib/types';
import { colors, space } from '@/theme/tokens';
import { Button } from './Button';
import { Field } from './Field';
import { Text } from './Text';
import { Card, Notice, SectionTitle } from './blocks';

/** "Pay securely" for the customer and the payment status for both sides of an agreed job. */
export function PaymentPanel({ job, isProvider }: { job: Job; isProvider: boolean }) {
  const payment = useJobPayment(job.id);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [disputing, setDisputing] = useState(false);
  const [reason, setReason] = useState('');
  const [askEmail, setAskEmail] = useState(false);
  const [email, setEmail] = useState('');
  const p = payment.data;
  const paid = p && ['held', 'released', 'disputed', 'refunded'].includes(p.status);

  if (!['accepted', 'completed', 'cancelled'].includes(job.status)) return null;
  if (!p && job.status !== 'accepted') return null;
  if (!p && isProvider) return null;

  const run = async (key: string, fn: () => Promise<unknown>) => {
    setBusy(key);
    setError(null);
    try {
      await fn();
      await payment.refetch();
    } catch (e) {
      const code = await functionErrorCode(e);
      if (code === 'email_needed') setAskEmail(true);
      else setError(errorText(code));
    } finally {
      setBusy(null);
    }
  };

  return (
    <View style={{ gap: space[12] }}>
      <SectionTitle>Payment</SectionTitle>
      {p ? <Notice {...paymentCopy(p, isProvider)} /> : null}
      {!isProvider && job.status === 'accepted' && !paid && job.price ? (
        <Card>
          <View style={{ flexDirection: 'row', gap: space[8], alignItems: 'center' }}>
            <ShieldCheck size={18} color={colors.green} />
            <Text variant="label">Pay safely through Find</Text>
          </View>
          <Text variant="small" color="muted">
            We hold {naira(job.price)} until you confirm the work is done. If the job is cancelled before work starts, you get it back.
          </Text>
          {askEmail ? (
            <Field
              label="Email for your receipt"
              hint={errorText('email_needed')}
              keyboardType="email-address"
              autoCapitalize="none"
              autoComplete="email"
              value={email}
              onChangeText={setEmail}
            />
          ) : null}
          <Button
            label={`Pay ${naira(job.price)} securely`}
            disabled={askEmail && !/^\S+@\S+\.\S+$/.test(email.trim())}
            loading={busy === 'pay'}
            onPress={() => run('pay', () => payForJob(job.id, email.trim() || undefined))}
          />
          {p?.status === 'pending' ? (
            <Button variant="secondary" label="I’ve paid — check payment" loading={busy === 'verify'} onPress={() => run('verify', () => verifyPayment(p.reference))} />
          ) : null}
        </Card>
      ) : null}
      {!isProvider && job.status === 'accepted' && !job.price ? (
        <Text variant="small" color="muted">
          Agree a price in the job request to pay through Find.
        </Text>
      ) : null}
      {!isProvider && p?.status === 'held' ? (
        disputing ? (
          <Card>
            <Field label="What went wrong?" placeholder="Describe the problem" multiline value={reason} onChangeText={setReason} />
            <Button
              variant="urgent"
              label="Hold payment and report"
              disabled={reason.trim().length < 10}
              loading={busy === 'dispute'}
              onPress={() => run('dispute', async () => { await disputePayment(job.id, reason.trim()); setDisputing(false); })}
            />
            <Button variant="secondary" label="Cancel" onPress={() => setDisputing(false)} />
          </Card>
        ) : (
          <Button variant="ghost" label="Report a problem with the work" onPress={() => setDisputing(true)} />
        )
      ) : null}
      {error ? <Notice tone="error" title="Payment not updated" body={error} /> : null}
    </View>
  );
}
