import * as Linking from 'expo-linking';

import { toE164 } from './format';
import { supabase } from './supabase';

/** Send a 6-digit SMS code. Creates the account on first use. */
export async function sendPhoneCode(phone: string, opts: { fullName?: string; createUser?: boolean } = {}) {
  const { error } = await supabase.auth.signInWithOtp({
    phone: toE164(phone),
    options: { shouldCreateUser: opts.createUser ?? true, data: opts.fullName ? { full_name: opts.fullName } : undefined },
  });
  if (error) throw error;
}

export async function verifyPhoneCode(phone: string, token: string) {
  const { data, error } = await supabase.auth.verifyOtp({ phone: toE164(phone), token: token.trim(), type: 'sms' });
  if (error) throw error;
  return data.session;
}

/**
 * Put the email on the sign-in account so recovery can find it. Supabase sends a confirmation
 * link first. A refusal (address already in use, email not set up) must not block sign-up.
 */
export async function linkRecoveryEmail(email: string) {
  const { error } = await supabase.auth.updateUser({ email: email.trim() }, { emailRedirectTo: Linking.createURL('/auth/callback') });
  if (error) console.warn('recovery email not linked:', error.message);
}

/** Email a sign-in (recovery) link to an existing account. */
export async function sendRecoveryLink(email: string) {
  const { error } = await supabase.auth.signInWithOtp({
    email: email.trim(),
    options: { shouldCreateUser: false, emailRedirectTo: Linking.createURL('/auth/callback') },
  });
  if (error) throw error;
}

/** Complete a magic-link sign-in from the callback URL (implicit or PKCE flow). */
export async function completeFromUrl(url: string) {
  const parsed = new URL(url.replace('#', url.includes('?') ? '&' : '?'));
  const p = parsed.searchParams;
  const code = p.get('code');
  if (code) {
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (error) throw error;
    return true;
  }
  const access_token = p.get('access_token');
  const refresh_token = p.get('refresh_token');
  if (access_token && refresh_token) {
    const { error } = await supabase.auth.setSession({ access_token, refresh_token });
    if (error) throw error;
    return true;
  }
  const desc = p.get('error_description');
  if (desc) throw new Error(desc);
  return false;
}

/** Human-friendly copy for common auth errors. */
export function authMessage(e: unknown) {
  const msg = e instanceof Error ? e.message : String(e);
  if (/phone.*(provider|disabled|unsupported)|sms/i.test(msg))
    return 'Phone sign-in isn’t switched on for this project yet. Enable an SMS provider (or test numbers) in Supabase Auth.';
  if (/expired|invalid/i.test(msg)) return 'Check the code or resend a new one.';
  if (/rate|too many|security purposes/i.test(msg)) return 'Too many attempts. Wait a minute, then try again.';
  if (/not found|signups not allowed|user not/i.test(msg)) return 'We couldn’t find an account with those details.';
  return msg;
}
