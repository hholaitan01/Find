// Delivers one in-app notification to the user's phones through Expo's push service.
import { admin, fromDatabase, json } from '../_shared/admin.ts';

Deno.serve(async (req) => {
  if (!(await fromDatabase(req))) return json({ error: 'forbidden' }, 403);
  const { notification_id } = await req.json().catch(() => ({}));
  if (!notification_id) return json({ error: 'notification_id required' }, 400);

  const { data: n } = await admin.from('notifications').select('*').eq('id', notification_id).maybeSingle();
  if (!n || n.pushed_at) return json({ skipped: true });

  const { data: tokens } = await admin.from('push_tokens').select('token').eq('user_id', n.user_id);
  const { count } = await admin
    .from('notifications')
    .select('id', { count: 'exact', head: true })
    .eq('user_id', n.user_id)
    .is('read_at', null);

  const messages = (tokens ?? []).map((t) => ({
    to: t.token,
    title: n.title,
    body: n.body,
    data: { link: n.link, notification_id: n.id },
    sound: 'default',
    priority: 'high',
    channelId: 'default',
    badge: count ?? undefined,
  }));

  if (messages.length) {
    const res = await fetch('https://exp.host/--/api/v2/push/send', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(messages),
    });
    const out = await res.json().catch(() => null);
    // Forget devices that uninstalled the app or turned notifications off.
    const tickets: { status: string; details?: { error?: string } }[] = out?.data ?? [];
    const dead = tickets
      .map((t, i) => (t.status === 'error' && t.details?.error === 'DeviceNotRegistered' ? messages[i].to : null))
      .filter(Boolean) as string[];
    if (dead.length) await admin.from('push_tokens').delete().in('token', dead);
  }

  await admin.from('notifications').update({ pushed_at: new Date().toISOString() }).eq('id', n.id);
  return json({ sent: messages.length });
});
