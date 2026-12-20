// Providers submit identity (NIN, selfie, ID photo) and optionally a trade certificate for review.
// The NIN is checked with Prembly when a key is set, then only its last 4 digits and a keyed hash are kept.
import { admin, callerId, cors, json } from '../_shared/admin.ts';

const PEPPER = Deno.env.get('VERIFICATION_PEPPER') ?? Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const PREMBLY_KEY = Deno.env.get('PREMBLY_API_KEY');
const PREMBLY_APP = Deno.env.get('PREMBLY_APP_ID');
const PREMBLY_NIN_URL = Deno.env.get('PREMBLY_NIN_URL') ?? 'https://api.prembly.com/identitypass/verification/vnin';

async function hmac(value: string) {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(PEPPER), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const mac = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(value));
  return Array.from(new Uint8Array(mac)).map((b) => b.toString(16).padStart(2, '0')).join('');
}

const norm = (s: string) => s.toLowerCase().replace(/[^a-z]/g, ' ').split(/\s+/).filter(Boolean);

async function autoCheck(nin: string, fullName: string) {
  if (!PREMBLY_KEY || !PREMBLY_APP) return null;
  try {
    const res = await fetch(PREMBLY_NIN_URL, {
      method: 'POST',
      headers: { 'x-api-key': PREMBLY_KEY, 'app-id': PREMBLY_APP, 'Content-Type': 'application/json' },
      body: JSON.stringify({ number: nin, number_nin: nin }),
    });
    const out = await res.json().catch(() => ({}));
    const d = out.nin_data ?? out.data ?? {};
    const names = norm(`${d.firstname ?? d.firstName ?? ''} ${d.middlename ?? ''} ${d.surname ?? d.lastName ?? ''}`);
    const mine = norm(fullName);
    const overlap = mine.filter((n) => names.includes(n)).length;
    return { provider: 'prembly', found: !!out.status && names.length > 0, name_match: overlap >= 2 || (overlap >= 1 && mine.length === 1) };
  } catch {
    return { provider: 'prembly', error: true };
  }
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  const uid = await callerId(req);
  if (!uid) return json({ error: 'sign_in_required' }, 401);
  const { data: provider } = await admin.from('providers').select('id, business_name').eq('owner_id', uid).maybeSingle();
  if (!provider) return json({ error: 'no_business' }, 403);

  const body = await req.json().catch(() => ({}));
  const nin = String(body.nin ?? '').replace(/\D/g, '');
  if (nin.length !== 11) return json({ error: 'invalid_nin' }, 400);
  const own = (p: unknown) => typeof p === 'string' && p.startsWith(`${uid}/`);
  if (!own(body.selfie_path) || !own(body.id_doc_path) || (body.certificate_path && !own(body.certificate_path))) {
    return json({ error: 'invalid_files' }, 400);
  }
  const { data: open } = await admin
    .from('verification_requests')
    .select('id')
    .eq('provider_id', provider.id)
    .eq('status', 'submitted')
    .maybeSingle();
  if (open) return json({ error: 'already_submitted' }, 409);

  const { data: profile } = await admin.from('profiles').select('full_name').eq('id', uid).maybeSingle();
  const check = await autoCheck(nin, profile?.full_name ?? '');
  const { data: row, error } = await admin
    .from('verification_requests')
    .insert({
      provider_id: provider.id,
      nin_last4: nin.slice(-4),
      nin_hash: await hmac(nin),
      selfie_path: body.selfie_path,
      id_doc_path: body.id_doc_path,
      certificate_path: body.certificate_path ?? null,
      certificate_kind: body.certificate_kind ?? null,
      auto_check: check,
    })
    .select('id')
    .single();
  if (error) return json({ error: 'db', message: error.message }, 500);

  const { data: admins } = await admin.from('admins').select('user_id');
  if (admins?.length) {
    await admin.from('notifications').insert(
      admins.map((a) => ({ user_id: a.user_id, title: 'New verification to review', body: provider.business_name, link: '/admin/verifications' })),
    );
  }
  return json({ submitted: true, id: row.id });
});
