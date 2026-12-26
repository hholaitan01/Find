// Customer payments: start a Paystack checkout for an agreed job, confirm it, and (from the
// database) release or refund held money.
import { admin, callerId, cors, fromDatabase, json } from '../_shared/admin.ts';
import { markHeld, refund, release, sendQueuedPayouts } from '../_shared/money.ts';
import { PAYSTACK_KEY, paystack } from '../_shared/paystack.ts';

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (!PAYSTACK_KEY) return json({ error: 'payments_not_configured' }, 503);
  const body = await req.json().catch(() => ({}));

  if (['release', 'refund', 'payouts'].includes(body.action)) {
    if (!(await fromDatabase(req))) return json({ error: 'forbidden' }, 403);
    if (body.action === 'payouts') return json({ sent: await sendQueuedPayouts(body.provider_id) });
    return json(body.action === 'release' ? await release(body.payment_id) : await refund(body.payment_id));
  }

  const uid = await callerId(req);
  if (!uid) return json({ error: 'sign_in_required' }, 401);

  if (body.action === 'init') {
    const { data: job } = await admin.from('jobs').select('*').eq('id', body.job_id).maybeSingle();
    if (!job || job.seeker_id !== uid) return json({ error: 'not_your_job' }, 403);
    if (job.status !== 'accepted') return json({ error: 'job_not_agreed' }, 409);
    if (!job.price || job.price <= 0) return json({ error: 'no_price' }, 409);
    const { data: provider } = await admin.from('providers').select('owner_id').eq('id', job.provider_id).maybeSingle();
    if (!provider?.owner_id) return json({ error: 'provider_not_available' }, 409);
    const { data: live } = await admin.from('payments').select('id').eq('job_id', job.id).in('status', ['held', 'released', 'disputed']).maybeSingle();
    if (live) return json({ error: 'already_paid' }, 409);

    const { data: profile } = await admin.from('profiles').select('email').eq('id', uid).maybeSingle();
    const { data: user } = await admin.auth.admin.getUserById(uid);
    // Paystack needs an address and sends the receipt there, so it has to be the customer's own.
    const typed = String(body.email ?? '').trim();
    const email = profile?.email || user.user?.email || (/^\S+@\S+\.\S+$/.test(typed) ? typed : '');
    if (!email) return json({ error: 'email_needed' }, 409);
    if (email === typed) await admin.from('profiles').update({ email }).eq('id', uid);
    const reference = `find_${job.id.slice(0, 8)}_${Date.now()}`;
    const init = await paystack<{ authorization_url: string; access_code: string }>('/transaction/initialize', {
      method: 'POST',
      body: {
        email,
        amount: job.price * 100,
        currency: 'NGN',
        reference,
        callback_url: body.callback_url,
        metadata: { job_id: job.id, cancel_action: body.callback_url },
      },
    });
    if (!init.ok) return json({ error: 'paystack', message: init.message }, 502);
    const { error } = await admin
      .from('payments')
      .insert({ job_id: job.id, payer_id: uid, provider_id: job.provider_id, amount: job.price, reference });
    if (error) return json({ error: 'db', message: error.message }, 500);
    return json({ authorization_url: init.data.authorization_url, reference });
  }

  if (body.action === 'verify') {
    const { data: pay } = await admin.from('payments').select('*').eq('reference', body.reference).maybeSingle();
    if (!pay || pay.payer_id !== uid) return json({ error: 'not_found' }, 404);
    if (!['pending', 'failed'].includes(pay.status)) return json({ status: pay.status });
    const v = await paystack<{ status: string; amount: number; currency: string }>(`/transaction/verify/${encodeURIComponent(pay.reference)}`);
    if (v.ok && v.data.status === 'success') {
      const held = await markHeld(pay.reference, v.data.amount, v.data.currency).catch((e) => {
        console.error('verify', pay.reference, e);
        return null;
      });
      return json({ status: held?.status ?? 'pending' });
    }
    // 'abandoned' only means nobody has finished paying yet: the page still works.
    if (v.ok && ['failed', 'reversed'].includes(v.data.status)) {
      await admin.from('payments').update({ status: 'failed' }).eq('id', pay.id);
      return json({ status: 'failed' });
    }
    return json({ status: 'pending' });
  }

  return json({ error: 'unknown_action' }, 400);
});
