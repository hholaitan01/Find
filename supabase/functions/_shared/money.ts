// Shared money movements, used by the payments function and the Paystack webhook.
import { admin } from './admin.ts';
import { feeFor, paystack } from './paystack.ts';

type Payment = { id: string; job_id: string; payer_id: string; provider_id: string; amount: number; status: string; reference: string };

async function notifyProvider(providerId: string, title: string, body: string, link: string) {
  const { data: pr } = await admin.from('providers').select('owner_id').eq('id', providerId).maybeSingle();
  if (pr?.owner_id) await admin.from('notifications').insert({ user_id: pr.owner_id, title, body, link });
}

/** Tell the people who decide disputes and watch the money. */
export async function notifyAdmins(title: string, body: string) {
  const { data } = await admin.from('admins').select('user_id');
  if (data?.length) {
    await admin.from('notifications').insert(data.map((a: { user_id: string }) => ({ user_id: a.user_id, title, body, link: '/admin/verifications?tab=disputes' })));
  }
}

/**
 * Send one refund for a payment. The row is claimed first, so it can't also be released or sent
 * twice. `refunded_at` is only set once Paystack has the refund: a claimed row without it is picked
 * up by the hourly run and sent again with the same reference, which Paystack takes once.
 * Returns false when someone else claimed it. Throws when Paystack refuses, with the row put back.
 */
async function sendRefund(pay: Payment, from: string[], why: string) {
  const retry = pay.status === 'refunded';
  if (!retry) {
    const { data: claimed, error } = await admin
      .from('payments')
      .update({ status: 'refunded', refunded_at: null })
      .eq('id', pay.id)
      .eq('status', pay.status)
      .in('status', from)
      .select('id')
      .maybeSingle();
    if (error) throw error;
    if (!claimed) return false;
  }
  const res = await paystack('/refund', { method: 'POST', body: { transaction: pay.reference, reference: `refund_${pay.id}` } });
  // 409: Paystack already has this refund.
  if (!res.ok && res.status !== 409) {
    const refused = res.status >= 400 && res.status < 500 && res.status !== 429;
    if (refused && !retry) await admin.from('payments').update({ status: pay.status }).eq('id', pay.id).is('refunded_at', null);
    throw new Error(`could not return ${pay.reference}: ${res.message}`);
  }
  const { data: first, error } = await admin
    .from('payments')
    .update({ refunded_at: new Date().toISOString(), release_after: null })
    .eq('id', pay.id)
    .is('refunded_at', null)
    .select('id')
    .maybeSingle();
  if (error) throw error;
  if (first) {
    await admin.from('notifications').insert({
      user_id: pay.payer_id,
      title: 'Refund on its way',
      body: `₦${pay.amount.toLocaleString('en-NG')} is being returned to your card or account. ${why}`.trim(),
      link: `/jobs/${pay.job_id}`,
    });
  }
  return true;
}

/** Money arrived that can't be held for this job, so send it straight back. */
async function returnCharge(pay: Payment, why: string) {
  console.error('returning charge', pay.reference, why);
  await sendRefund(pay, ['pending', 'failed'], why);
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

/** Automatic payout tries. After this many failed transfers the provider has to save their bank details again. */
const MAX_ATTEMPTS = 3;

type Payout = { id: string; provider_id: string; amount: number; status: string; transfer_code: string | null; failure: string | null; attempt: number; updated_at: string };

/** One reference per attempt: Paystack never sends two transfers with the same one. */
export function payoutReference(id: string, attempt: number) {
  return `payout_${id.replace(/-/g, '')}${attempt > 1 ? `_${attempt}` : ''}`;
}

export function parsePayoutReference(reference: unknown) {
  const m = /^payout_([0-9a-f]{8})([0-9a-f]{4})([0-9a-f]{4})([0-9a-f]{4})([0-9a-f]{12})(?:_(\d+))?$/.exec(String(reference ?? ''));
  return m ? { id: m.slice(1, 6).join('-'), attempt: Number(m[6] ?? 1) } : null;
}

/** Paystack says this transfer failed or came back, so the next try needs a new reference. */
export async function payoutFailed(id: string, attempt: number, failure: string) {
  const { data, error } = await admin
    .from('payouts')
    .update({ status: 'failed', attempt: attempt + 1, transfer_code: null, failure })
    .eq('id', id)
    .eq('attempt', attempt)
    .select('amount')
    .maybeSingle();
  if (error) throw error;
  if (data && attempt >= MAX_ATTEMPTS) {
    await notifyAdmins('Payout needs a look', `₦${data.amount.toLocaleString('en-NG')} has failed ${attempt} times. ${failure}`);
  }
}

/**
 * Send what a provider is owed if they have a bank account on file. Returns how many are on their
 * way, or null with no account. `retryAll` also tries payouts that ran out of automatic tries.
 */
export async function sendQueuedPayouts(providerId: string, retryAll = false) {
  const { data: acct } = await admin.from('payout_accounts').select('*').eq('provider_id', providerId).maybeSingle();
  if (!acct) return null;
  const { data: rows } = await admin.from('payouts').select('*').eq('provider_id', providerId).in('status', ['queued', 'failed', 'sending']);
  const stale = Date.now() - 15 * 60_000;
  let sent = 0;
  for (const p of (rows ?? []) as Payout[]) {
    if (p.status === 'sending' ? Date.parse(p.updated_at) > stale : p.attempt > MAX_ATTEMPTS && !retryAll) continue;
    // Claim the row first, so two runs at once can't both send it.
    const { data: claimed } = await admin
      .from('payouts')
      .update({ status: 'sending' })
      .eq('id', p.id)
      .eq('status', p.status)
      .eq('updated_at', p.updated_at)
      .select('id')
      .maybeSingle();
    if (!claimed) continue;

    type Transfer = { transfer_code: string; status: string; reason?: string };
    const reference = payoutReference(p.id, p.attempt);
    const check = () => paystack<Transfer>(`/transfer/verify/${reference}`);
    let failure = '';
    let res = p.transfer_code ? await check() : null;
    if (!res) {
      res = await paystack<Transfer>('/transfer', {
        method: 'POST',
        body: { source: 'balance', amount: p.amount * 100, recipient: acct.recipient_code, reason: 'Find job payout', reference },
      });
      // Refused or no answer: the transfer may still exist, so ask before calling it failed.
      if (!res.ok) {
        failure = res.message;
        res = await check();
      }
    }

    if (!res.ok) {
      // Paystack has no such transfer: nothing was sent. With no clear answer, or a transfer we
      // know exists, leave it as sending and look again in an hour.
      if (!p.transfer_code && res.status >= 400 && res.status < 500 && res.status !== 429) {
        await admin.from('payouts').update({ status: 'failed', failure }).eq('id', p.id).eq('attempt', p.attempt).eq('status', 'sending');
      }
      continue;
    }
    if (['failed', 'reversed'].includes(res.data.status)) {
      await payoutFailed(p.id, p.attempt, res.data.reason || failure || 'The bank returned the transfer.');
      continue;
    }
    const stopped = ['abandoned', 'blocked', 'rejected', 'otp'].includes(res.data.status) ? `Transfer ${res.data.status} at Paystack.` : null;
    if (stopped && stopped !== p.failure) await notifyAdmins('Payout needs a look', `₦${p.amount.toLocaleString('en-NG')}: ${stopped}`);
    // Only while it is still sending: Paystack's own message may have arrived first.
    await admin
      .from('payouts')
      .update({ status: res.data.status === 'success' ? 'sent' : 'sending', transfer_code: res.data.transfer_code, failure: stopped })
      .eq('id', p.id)
      .eq('attempt', p.attempt)
      .eq('status', 'sending');
    if (!stopped) sent++;
  }
  return sent;
}

/** Job done: the provider is owed the amount less Find's fee. Safe to call again. */
export async function release(paymentId: string) {
  const { data: pay } = await admin.from('payments').select('*').eq('id', paymentId).maybeSingle();
  if (!pay || !['held', 'released'].includes(pay.status)) return { skipped: true };
  const first = pay.status === 'held';
  // Money already released keeps the fee it was released with.
  const fee = first ? feeFor(pay.amount) : pay.fee;
  if (first) {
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
  }
  const { data: added, error: payoutError } = await admin
    .from('payouts')
    .upsert({ payment_id: pay.id, provider_id: pay.provider_id, amount: pay.amount - fee }, { onConflict: 'payment_id', ignoreDuplicates: true })
    .select('id');
  // The hourly run finds released money with no payout and comes back here.
  if (payoutError) return { error: payoutError.message };
  if (!added?.length) return { skipped: true };
  const sent = await sendQueuedPayouts(pay.provider_id);
  await notifyProvider(
    pay.provider_id,
    'Payment released',
    sent === null
      ? `₦${(pay.amount - fee).toLocaleString('en-NG')} is ready. Add your bank account in Business settings to receive it.`
      : `₦${(pay.amount - fee).toLocaleString('en-NG')} is on its way to your bank account.`,
    '/business/payouts',
  );
  return { released: true };
}

/** Job cancelled (or a dispute decided for the customer): return the money. Safe to call again. */
export async function refund(paymentId: string) {
  const { data: pay } = await admin.from('payments').select('*').eq('id', paymentId).maybeSingle();
  const unconfirmed = pay?.status === 'refunded' && !pay.refunded_at;
  if (!pay || !(unconfirmed || ['held', 'disputed'].includes(pay.status))) return { skipped: true };
  try {
    const done = await sendRefund(pay as Payment, ['held', 'disputed'], '');
    return done ? { refunded: true } : { skipped: true };
  } catch (e) {
    console.error('refund', pay.reference, e);
    return { error: e instanceof Error ? e.message : String(e) };
  }
}
