import { useQuery, useQueryClient } from '@tanstack/react-query';
import * as Linking from 'expo-linking';
import * as WebBrowser from 'expo-web-browser';
import { useEffect } from 'react';
import { Platform } from 'react-native';

import { supabase } from './supabase';

export type PaymentStatus = 'pending' | 'held' | 'released' | 'refunded' | 'disputed' | 'failed';
export type Payment = {
  id: string;
  job_id: string;
  amount: number;
  fee: number;
  status: PaymentStatus;
  reference: string;
  paid_at: string | null;
  release_after: string | null;
  released_at: string | null;
  dispute_reason: string | null;
  created_at: string;
};
export type PayoutAccount = { provider_id: string; bank_name: string; account_last4: string; account_name: string };
export type Payout = { id: string; payment_id: string; amount: number; status: 'queued' | 'sending' | 'sent' | 'failed'; failure: string | null; created_at: string };

export const FEE_RATE = 0.05;

/** The code an edge function answered with, or '' if it never answered. */
export async function functionErrorCode(e: unknown): Promise<string> {
  const ctx = (e as { context?: Response })?.context;
  if (ctx && typeof ctx.json === 'function') {
    try {
      const body = await ctx.json();
      return String(body?.error ?? '');
    } catch {
      // not JSON
    }
  }
  return '';
}

/** Error codes from the payments edge functions, in words. */
export async function functionError(e: unknown): Promise<string> {
  return errorText(await functionErrorCode(e));
}

export function errorText(code: string): string {
  switch (code) {
    case 'payments_not_configured':
      return 'Paying through Find isn’t switched on yet. Agree payment directly with the provider for now.';
    case 'job_not_agreed':
      return 'The provider needs to accept the job before you can pay.';
    case 'no_price':
      return 'This job has no agreed price yet.';
    case 'provider_not_available':
      return 'This provider can’t take payments through Find yet.';
    case 'email_needed':
      return 'Add your email. Paystack sends your receipt there.';
    case 'already_paid':
      return 'This job has already been paid.';
    case 'account_not_found':
      return 'We couldn’t find that account. Check the number and bank.';
    case 'invalid_account':
      return 'Enter a 10-digit account number and choose a bank.';
    case 'no_business':
      return 'Set up your business profile first.';
    default:
      return 'Something went wrong. Check your connection and try again.';
  }
}

/** The latest payment for a job, kept live. */
export function useJobPayment(jobId: string | undefined) {
  const qc = useQueryClient();
  useEffect(() => {
    if (!jobId) return;
    const ch = supabase
      .channel(`payments:${jobId}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'payments', filter: `job_id=eq.${jobId}` }, () =>
        qc.invalidateQueries({ queryKey: ['payment', jobId] }),
      )
      .subscribe();
    return () => {
      supabase.removeChannel(ch);
    };
  }, [jobId, qc]);
  return useQuery({
    queryKey: ['payment', jobId],
    enabled: !!jobId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('payments')
        .select('*')
        .eq('job_id', jobId!)
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle();
      if (error) throw error;
      return data as Payment | null;
    },
  });
}

export async function verifyPayment(reference: string) {
  const { data, error } = await supabase.functions.invoke('payments', { body: { action: 'verify', reference } });
  if (error) throw error;
  return data.status as PaymentStatus;
}

/** Open Paystack checkout for an agreed job, then confirm the result. */
export async function payForJob(jobId: string, email?: string): Promise<PaymentStatus> {
  const returnUrl = Linking.createURL(`/jobs/${jobId}`);
  const { data, error } = await supabase.functions.invoke('payments', { body: { action: 'init', job_id: jobId, callback_url: returnUrl, email } });
  if (error) throw error;
  if (Platform.OS === 'web') {
    window.open(data.authorization_url, '_blank', 'noopener');
    return 'pending';
  }
  await WebBrowser.openAuthSessionAsync(data.authorization_url, returnUrl);
  return verifyPayment(data.reference);
}

export async function disputePayment(jobId: string, reason: string) {
  const { error } = await supabase.rpc('dispute_payment', { p_job: jobId, p_reason: reason });
  if (error) throw error;
}

export function paymentCopy(p: Payment, isProvider: boolean): { title: string; body: string; tone: 'success' | 'info' | 'warning' | 'error' } {
  const amount = `₦${p.amount.toLocaleString('en-NG')}`;
  switch (p.status) {
    case 'pending':
      return { title: 'Payment started', body: 'Finish paying in the Paystack window, then check the payment.', tone: 'info' };
    case 'held':
      return isProvider
        ? { title: `${amount} secured by Find`, body: 'Paid to you when the customer confirms the work is done.', tone: 'success' }
        : {
            title: `${amount} held by Find`,
            body: !p.release_after
              ? 'Released to the provider only when you confirm the work is done.'
              : Date.parse(p.release_after) > Date.now()
                ? 'The provider marked the work done. The money is released in 48 hours unless you report a problem.'
                : 'The money is being released to the provider.',
            tone: 'success',
          };
    case 'released':
      return isProvider
        ? { title: 'Payment released', body: `${`₦${(p.amount - p.fee).toLocaleString('en-NG')}`} after Find’s fee. See Payouts for the transfer.`, tone: 'success' }
        : { title: 'Paid to provider', body: `${amount} was released when the job was completed.`, tone: 'success' };
    case 'refunded':
      return { title: 'Refunded', body: `${amount} was returned to the customer.`, tone: 'info' };
    case 'disputed':
      return { title: 'Payment on hold', body: 'A problem was reported. Find will contact both of you before releasing or refunding.', tone: 'warning' };
    case 'failed':
      return { title: 'Payment didn’t go through', body: 'No money was taken. You can try again.', tone: 'error' };
  }
}
