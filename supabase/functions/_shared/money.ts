// Shared money movements, used by the payments function and the Paystack webhook.
import { admin } from './admin.ts';
import { feeFor, paystack } from './paystack.ts';

type Payment = { id: string; job_id: string; payer_id: string; provider_id: string; amount: number; status: string; reference: string };

async function notifyProvider(providerId: string, title: string, body: string, link: string) {
  const { data: pr } = await admin.from('providers').select('owner_id').eq('id', providerId).maybeSingle();
  if (pr?.owner_id) await admin.from('notifications').insert({ user_id: pr.owner_id, title, body, link });
}

/** Money arrived that can't be held for this job, so send it straight back. */
async function returnCharge(pay: Payment, why: string) {
  console.error('returning charge', pay.reference, why);
  // Claim the row first, so the webhook and the app checking at the same moment send one refund.
  const { data: claimed, error } = await admin
    .from('payments')
    .update({ status: 'refunded', refunded_at: new Date().toISOString() })
    .eq('id', pay.id)
    .in('status', ['pending', 'failed'])
    .select('id')
    .maybeSingle();
  if (error) throw error;
  if (!claimed) return { ...pay, status: 'refunded' } as Payment;
  const res = await paystack('/refund', { method: 'POST', body: { transaction: pay.reference } });
  if (!res.ok) {
    await admin.from('payments').update({ status: pay.status, refunded_at: null }).eq('id', pay.id);
    throw new Error(`could not return ${pay.reference}: ${res.message}`);
  }
  await admin.from('notifications').insert({
    user_id: pay.payer_id,
    title: 'Refund on its way',
    body: `₦${pay.amount.toLocaleString('en-NG')} is being returned to your card or account. ${why}`,
    link: `/jobs/${pay.job_id}`,
  });
  return { ...pay, status: 'refunded' } as Payment;
}

/**
 * Confirm a successful charge and hold the money. Safe to call more than once.
 * A failed payment can still succeed: Paystack lets the customer try again on the same page.
 * Throws when the database can't be written, so the webhook is sent again.
 */
export async function markHeld(reference: string, paidKobo: number, currency = 'NGN') {
  const { data: pay, error: readError } = await admin.from('payments').select('*').eq('reference', reference).maybeSingle();
  if (readError) throw readError;
  if (!pay) return null;
  if (!['pending', 'failed'].includes(pay.status)) return pay as Payment;
  if (currency !== 'NGN' || paidKobo < pay.amount * 100) {
    console.error('charge does not match', reference, paidKobo, currency);
    await admin.from('payments').update({ status: 'failed' }).eq('id', pay.id);
    return { ...pay, status: 'failed' } as Payment;
  }
  const { data: job, error: jobError } = await admin.from('jobs').select('status').eq('id', pay.job_id).maybeSingle();
  if (jobError) throw jobError;
  if (job?.status === 'cancelled') return await returnCharge(pay as Payment, 'The job was already cancelled.');

  const { data: updated, error } = await admin
    .from('payments')
    .update({
      status: 'held',
      paid_at: new Date().toISOString(),
      // Paid after the provider marked the job complete: start the 48 hours now.
      ...(job?.status === 'completed' ? { release_after: new Date(Date.now() + 48 * 3600_000).toISOString() } : {}),
    })
    .eq('id', pay.id)
    .in('status', ['pending', 'failed'])
    .select('*')
    .maybeSingle();
  // Another payment for this job is already held or released.
  if (error?.code === '23505') return await returnCharge(pay as Payment, 'This job was already paid.');
  if (error) throw error;
  if (updated) {
    await notifyProvider(
      pay.provider_id,
      'Payment secured',
      `₦${pay.amount.toLocaleString('en-NG')} is held by Find and paid to you when the job is done.`,
      `/jobs/${pay.job_id}/provider`,
    );
  }
  return (updated ?? pay) as Payment;
}

/** Send a provider's queued payouts if they have a bank account on file. */
export async function sendQueuedPayouts(providerId: string) {
  const { data: acct } = await admin.from('payout_accounts').select('*').eq('provider_id', providerId).maybeSingle();
  if (!acct) return 0;
  const { data: queued } = await admin.from('payouts').select('*').eq('provider_id', providerId).in('status', ['queued', 'failed']);
  let sent = 0;
  for (const p of queued ?? []) {
    // Claim the row first, so two runs at once can't both send it.
    const { data: claimed } = await admin.from('payouts').update({ status: 'sending' }).eq('id', p.id).in('status', ['queued', 'failed']).select('id').maybeSingle();
    if (!claimed) continue;
    const res = await paystack<{ transfer_code: string; status: string }>('/transfer', {
      method: 'POST',
      body: { source: 'balance', amount: p.amount * 100, recipient: acct.recipient_code, reason: 'Find job payout', reference: `payout_${p.id.replace(/-/g, '')}` },
    });
    await admin
      .from('payouts')
      .update(res.ok ? { status: res.data.status === 'success' ? 'sent' : 'sending', transfer_code: res.data.transfer_code, failure: null } : { status: 'failed', failure: res.message })
      .eq('id', p.id);
    if (res.ok) sent++;
  }
  return sent;
}

/** Job done: the provider is owed the amount less Find's fee. */
export async function release(paymentId: string) {
  const { data: pay } = await admin.from('payments').select('*').eq('id', paymentId).maybeSingle();
  if (!pay || pay.status !== 'held') return { skipped: true };
  const fee = feeFor(pay.amount);
  // Only if it is still held: the customer may have reported a problem a moment ago.
  const { data: released, error } = await admin
    .from('payments')
    .update({ status: 'released', fee, released_at: new Date().toISOString(), release_after: null })
    .eq('id', pay.id)
    .eq('status', 'held')
    .select('id')
    .maybeSingle();
  if (error) return { error: error.message };
  if (!released) return { skipped: true };
  await admin.from('payouts').upsert({ payment_id: pay.id, provider_id: pay.provider_id, amount: pay.amount - fee }, { onConflict: 'payment_id' });
  const sent = await sendQueuedPayouts(pay.provider_id);
  await notifyProvider(
    pay.provider_id,
    'Payment released',
    sent
      ? `₦${(pay.amount - fee).toLocaleString('en-NG')} is on its way to your bank account.`
      : `₦${(pay.amount - fee).toLocaleString('en-NG')} is ready. Add your bank account in Business settings to receive it.`,
    '/business/payouts',
  );
  return { released: true };
}

/** Job cancelled (or a dispute decided for the customer): return the money. */
export async function refund(paymentId: string) {
  const { data: pay } = await admin.from('payments').select('*').eq('id', paymentId).maybeSingle();
  if (!pay || !['held', 'disputed'].includes(pay.status)) return { skipped: true };
  const res = await paystack('/refund', { method: 'POST', body: { transaction: pay.reference } });
  if (!res.ok) return { error: res.message };
  await admin.from('payments').update({ status: 'refunded', refunded_at: new Date().toISOString(), release_after: null }).eq('id', pay.id);
  await admin.from('notifications').insert({
    user_id: pay.payer_id,
    title: 'Refund on its way',
    body: `₦${pay.amount.toLocaleString('en-NG')} is being returned to your card or account.`,
    link: `/jobs/${pay.job_id}`,
  });
  return { refunded: true };
}
