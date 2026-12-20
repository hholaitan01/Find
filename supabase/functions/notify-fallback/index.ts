// Texts people (SMS or WhatsApp, through Termii) about important alerts still unread after 5 minutes.
// One message per person per run, so a busy inbox doesn't become a flood of texts.
import { admin, fromDatabase, json } from '../_shared/admin.ts';

const TERMII_KEY = Deno.env.get('TERMII_API_KEY');
const SENDER = Deno.env.get('TERMII_SENDER_ID') ?? 'Find';
const TERMII_URL = Deno.env.get('TERMII_BASE_URL') ?? 'https://api.ng.termii.com';

async function send(to: string, sms: string, channel: 'dnd' | 'whatsapp') {
  const res = await fetch(`${TERMII_URL}/api/sms/send`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ api_key: TERMII_KEY, to: to.replace(/^\+/, ''), from: SENDER, sms, type: 'plain', channel }),
  });
  return res.ok;
}

Deno.serve(async (req) => {
  if (!(await fromDatabase(req))) return json({ error: 'forbidden' }, 403);
  if (!TERMII_KEY) return json({ skipped: 'TERMII_API_KEY not set' });

  const now = Date.now();
  const { data: rows } = await admin
    .from('notifications')
    .select('id, user_id, title, created_at, profiles!inner(phone, sms_backup, whatsapp_backup)')
    .eq('important', true)
    .is('read_at', null)
    .is('fallback_sent_at', null)
    .lt('created_at', new Date(now - 5 * 60_000).toISOString())
    .gt('created_at', new Date(now - 60 * 60_000).toISOString())
    .order('created_at')
    .limit(500);

  type Row = { id: string; user_id: string; title: string; profiles: { phone: string | null; sms_backup: boolean; whatsapp_backup: boolean } };
  const byUser = new Map<string, Row[]>();
  for (const r of (rows ?? []) as unknown as Row[]) {
    const p = r.profiles;
    if (!p?.phone || !(p.sms_backup || p.whatsapp_backup)) continue;
    byUser.set(r.user_id, [...(byUser.get(r.user_id) ?? []), r]);
  }

  let sent = 0;
  for (const list of byUser.values()) {
    const p = list[0].profiles;
    const text =
      list.length === 1
        ? `Find: ${list[0].title}. Open the Find app to reply.`
        : `Find: you have ${list.length} unread updates, including "${list[0].title}". Open the Find app to reply.`;
    const ok = p.whatsapp_backup ? await send(p.phone!, text, 'whatsapp') : await send(p.phone!, text, 'dnd');
    if (!ok && p.whatsapp_backup && p.sms_backup) await send(p.phone!, text, 'dnd');
    await admin
      .from('notifications')
      .update({ fallback_sent_at: new Date().toISOString() })
      .in('id', list.map((r) => r.id));
    sent++;
  }
  return json({ sent });
});
