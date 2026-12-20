import { createClient } from 'npm:@supabase/supabase-js@2';

/** Service-role client. Only ever used inside edge functions. */
export const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
  auth: { persistSession: false },
});

export const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

export function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });
}

/** Calls from the database carry the shared hook secret. */
export async function fromDatabase(req: Request) {
  const s = req.headers.get('x-hook-secret');
  if (!s) return false;
  const { data } = await admin.rpc('hook_secret_ok', { s });
  return data === true;
}

/** The signed-in user calling the function, from their access token. */
export async function callerId(req: Request) {
  const token = req.headers.get('Authorization')?.replace(/^Bearer\s+/i, '');
  if (!token) return null;
  const { data } = await admin.auth.getUser(token);
  return data.user?.id ?? null;
}
