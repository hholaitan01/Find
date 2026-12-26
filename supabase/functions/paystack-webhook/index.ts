// Paystack events: confirms charges even if the customer closed the app, and tracks payouts and refunds.
import { admin, json } from '../_shared/admin.ts';
import { markHeld } from '../_shared/money.ts';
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

  switch (evt.event) {
    case 'charge.success':
      try {
        await markHeld(d.reference, d.amount, d.currency);
      } catch (e) {
        // Any answer but 200 makes Paystack send the event again.
        console.error('charge.success', d.reference, e);
        return json({ error: 'try again' }, 500);
      }
      break;
    case 'transfer.success':
    case 'transfer.failed':
    case 'transfer.reversed': {
      const id = String(d.reference ?? '').replace(/^payout_/, '');
      const uuid = id.length === 32 ? `${id.slice(0, 8)}-${id.slice(8, 12)}-${id.slice(12, 16)}-${id.slice(16, 20)}-${id.slice(20)}` : null;
      if (uuid) {
        await admin
          .from('payouts')
          .update(evt.event === 'transfer.success' ? { status: 'sent', failure: null } : { status: 'failed', failure: d.reason ?? evt.event })
          .eq('id', uuid);
      }
      break;
    }
    case 'refund.processed': {
      const ref = d.transaction_reference ?? d.transaction?.reference;
      if (ref) await admin.from('payments').update({ status: 'refunded', refunded_at: new Date().toISOString() }).eq('reference', ref);
      break;
    }
  }
  return json({ received: true });
});
