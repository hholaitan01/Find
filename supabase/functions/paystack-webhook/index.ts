// Paystack events: confirms charges even if the customer closed the app, and tracks payouts and refunds.
import { admin, json } from '../_shared/admin.ts';
import { markHeld, notifyAdmins, parsePayoutReference, payoutFailed } from '../_shared/money.ts';
import { PAYSTACK_KEY } from '../_shared/paystack.ts';

async function validSignature(raw: string, signature: string | null) {
  if (!PAYSTACK_KEY || !signature) return false;
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(PAYSTACK_KEY), { name: 'HMAC', hash: 'SHA-512' }, false, ['sign']);
  const mac = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(raw));
  const hex = Array.from(new Uint8Array(mac)).map((b) => b.toString(16).padStart(2, '0')).join('');
  if (hex.length !== signature.length) return false;
  let diff = 0;
  for (let i = 0; i < hex.length; i++) diff |= hex.charCodeAt(i) ^ signature.charCodeAt(i);
  return diff === 0;
}

Deno.serve(async (req) => {
  const raw = await req.text();
  if (!(await validSignature(raw, req.headers.get('x-paystack-signature')))) return json({ error: 'bad signature' }, 401);
  const evt = JSON.parse(raw);
  const d = evt.data ?? {};

  try {
    await handle(evt.event, d);
  } catch (e) {
    // Any answer but 200 makes Paystack send the event again.
    console.error(evt.event, d.reference, e);
    return json({ error: 'try again' }, 500);
  }
  return json({ received: true });
});

async function handle(event: string, d: any) {
  switch (event) {
    case 'charge.success':
      await markHeld(d.reference, d.amount, d.currency);
      break;
    case 'transfer.success':
    case 'transfer.failed':
    case 'transfer.reversed': {
      // A message about an earlier attempt matches no row, so it can't undo a later one.
      const p = parsePayoutReference(d.reference);
      if (!p) break;
      if (event !== 'transfer.success') {
        await payoutFailed(p.id, p.attempt, d.reason ?? 'The bank returned the transfer.');
        break;
      }
      const { error } = await admin.from('payouts').update({ status: 'sent', failure: null }).eq('id', p.id).eq('attempt', p.attempt);
      if (error) throw error;
      break;
    }
    case 'refund.processed': {
      const ref = d.transaction_reference ?? d.transaction?.reference;
      if (!ref) break;
      const { error } = await admin.from('payments').update({ status: 'refunded', refunded_at: new Date().toISOString() }).eq('reference', ref);
      if (error) throw error;
      break;
    }
    case 'refund.failed':
    case 'refund.needs-attention': {
      // Paystack needs a person: the customer's bank wouldn't take the money back.
      const ref = d.transaction_reference ?? d.transaction?.reference;
      const { data: pay, error } = await admin.from('payments').select('amount').eq('reference', ref ?? '').maybeSingle();
      if (error) throw error;
      if (pay) await notifyAdmins('Refund needs a look', `₦${pay.amount.toLocaleString('en-NG')} could not be returned to the customer. Open it under Refunds in Paystack.`);
      break;
    }
  }
}
