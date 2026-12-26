// Providers' bank account for payouts: list banks, check the account name with Paystack, save the recipient.
import { admin, callerId, cors, json } from '../_shared/admin.ts';
import { sendQueuedPayouts } from '../_shared/money.ts';
import { PAYSTACK_KEY, paystack } from '../_shared/paystack.ts';

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (!PAYSTACK_KEY) return json({ error: 'payments_not_configured' }, 503);
  const uid = await callerId(req);
  if (!uid) return json({ error: 'sign_in_required' }, 401);
  const body = await req.json().catch(() => ({}));

  if (body.action === 'banks') {
    const res = await paystack<{ name: string; code: string }[]>('/bank?country=nigeria&perPage=200');
    if (!res.ok) return json({ error: 'paystack', message: res.message }, 502);
    return json({ banks: res.data.map((b) => ({ name: b.name, code: b.code })) });
  }

  const { data: provider } = await admin.from('providers').select('id').eq('owner_id', uid).maybeSingle();
  if (!provider) return json({ error: 'no_business' }, 403);

  if (body.action === 'resolve' || body.action === 'save') {
    const account = String(body.account_number ?? '').replace(/\D/g, '');
    const bank = String(body.bank_code ?? '');
    if (account.length !== 10 || !bank) return json({ error: 'invalid_account' }, 400);
    const r = await paystack<{ account_name: string }>(`/bank/resolve?account_number=${account}&bank_code=${encodeURIComponent(bank)}`);
    if (!r.ok) return json({ error: 'account_not_found', message: r.message }, 404);
    if (body.action === 'resolve') return json({ account_name: r.data.account_name });

    const rec = await paystack<{ recipient_code: string }>('/transferrecipient', {
      method: 'POST',
      body: { type: 'nuban', name: r.data.account_name, account_number: account, bank_code: bank, currency: 'NGN' },
    });
    if (!rec.ok) return json({ error: 'paystack', message: rec.message }, 502);
    const { error } = await admin.from('payout_accounts').upsert({
      provider_id: provider.id,
      bank_code: bank,
      bank_name: String(body.bank_name ?? ''),
      account_last4: account.slice(-4),
      account_name: r.data.account_name,
      recipient_code: rec.data.recipient_code,
      updated_at: new Date().toISOString(),
    });
    if (error) return json({ error: 'db', message: error.message }, 500);
    const sent = await sendQueuedPayouts(provider.id, true);
    return json({ saved: true, account_name: r.data.account_name, payouts_sent: sent ?? 0 });
  }

  return json({ error: 'unknown_action' }, 400);
});
