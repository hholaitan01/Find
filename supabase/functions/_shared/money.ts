// Shared money movements, used by the payments function and the Paystack webhook.
import { admin } from './admin.ts';
import { feeFor, paystack } from './paystack.ts';

type Payment = { id: string; job_id: string; payer_id: string; provider_id: string; amount: number; status: string; reference: string };

async function notifyProvider(providerId: string, title: string, body: string, link: string) {
  const { data: pr } = await admin.from('providers').select('owner_id').eq('id', providerId).maybeSingle();
  if (pr?.owner_id) await admin.from('notifications').insert({ user_id: pr.owner_id, title, body, link });
}

/** Confirm a successful charge and hold the money. Safe to call more than once. */
export async function markHeld(reference: string, paidKobo: number) {
  const { data: pay } = await admin.from('payments').select('*').eq('reference', reference).maybeSingle();
  if (!pay) return null;
  if (pay.status !== 'pending') return pay as Payment;
  if (paidKobo < pay.amount * 100) {
    await admin.from('payments').update({ status: 'failed' }).eq('id', pay.id);
    return { ...pay, status: 'failed' } as Payment;
  }
  const { data: updated } = await admin
    .from('payments')
    .update({ status: 'held', paid_at: new Date().toISOString() })
    .eq('id', pay.id)
    .eq('status', 'pending')
    .select('*')
    .maybeSingle();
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
    await admin.from('payouts').update({ status: 'sending' }).eq('id', p.id);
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
  await admin.from('payments').update({ status: 'released', fee, released_at: new Date().toISOString(), release_after: null }).eq('id', pay.id);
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
