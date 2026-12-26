import { useQuery, useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { Button } from '@/components/Button';
import { Field } from '@/components/Field';
import { Screen } from '@/components/Screen';
import { SignInGate } from '@/components/SignInGate';
import { Text } from '@/components/Text';
import { BackButton, Card, InfoRow, Loading, Notice, PageTitle, SectionTitle } from '@/components/blocks';
import { naira, timeAgo } from '@/lib/format';
import { FEE_RATE, functionError, type Payout, type PayoutAccount } from '@/lib/payments';
import { supabase } from '@/lib/supabase';
import { useApp } from '@/state/AppState';
import { colors, radius, space } from '@/theme/tokens';

type Bank = { name: string; code: string };

const STATUS: Record<Payout['status'], string> = { queued: 'Waiting for bank account', sending: 'On its way', sent: 'Paid', failed: 'Didn’t go through. We’re trying again, so check your bank details' };

/** Where providers get paid: bank account and payout history. */
export default function Payouts() {
  return (
    <SignInGate>
      <PayoutsScreen />
    </SignInGate>
  );
}

function PayoutsScreen() {
  const { myProvider } = useApp();
  const qc = useQueryClient();
  const [editing, setEditing] = useState(false);
  const [banks, setBanks] = useState<Bank[] | null>(null);
  const [bank, setBank] = useState<Bank | null>(null);
  const [filter, setFilter] = useState('');
  const [number, setNumber] = useState('');
  const [name, setName] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const account = useQuery({
    queryKey: ['payout-account', myProvider?.id],
    enabled: !!myProvider,
    queryFn: async () => {
      const { data, error } = await supabase.from('payout_accounts').select('*').eq('provider_id', myProvider!.id).maybeSingle();
      if (error) throw error;
      return data as PayoutAccount | null;
    },
  });
  const payouts = useQuery({
    queryKey: ['payouts', myProvider?.id],
    enabled: !!myProvider,
    queryFn: async () => {
      const { data, error } = await supabase.from('payouts').select('*').eq('provider_id', myProvider!.id).order('created_at', { ascending: false });
      if (error) throw error;
      return data as Payout[];
    },
  });

  const call = async (key: string, body: Record<string, unknown>) => {
    setBusy(key);
    setError(null);
    try {
      const { data, error } = await supabase.functions.invoke('payout-account', { body });
      if (error) throw error;
      return data;
    } catch (e) {
      setError(await functionError(e));
      return null;
    } finally {
      setBusy(null);
    }
  };

  const startEditing = async () => {
    setEditing(true);
    if (!banks) {
      const data = await call('banks', { action: 'banks' });
      if (data?.banks) setBanks(data.banks);
    }
  };

  const check = async () => {
    if (!bank) return;
    const data = await call('resolve', { action: 'resolve', bank_code: bank.code, account_number: number });
    setName(data?.account_name ?? null);
  };

  const save = async () => {
    if (!bank) return;
    const data = await call('save', { action: 'save', bank_code: bank.code, bank_name: bank.name, account_number: number });
    if (data?.saved) {
      setEditing(false);
      setName(null);
      setNumber('');
      await qc.invalidateQueries({ queryKey: ['payout-account'] });
      await qc.invalidateQueries({ queryKey: ['payouts'] });
    }
  };

  const owed = (payouts.data ?? []).filter((p) => p.status !== 'sent').reduce((n, p) => n + p.amount, 0);
  const paid = (payouts.data ?? []).filter((p) => p.status === 'sent').reduce((n, p) => n + p.amount, 0);
  const shown = (banks ?? []).filter((b) => b.name.toLowerCase().includes(filter.toLowerCase())).slice(0, 8);

  return (
    <Screen tab="business">
      <BackButton to="/business/settings" />
      <PageTitle title="Payouts" subtitle={`Customers pay through Find. You get the job price less a ${FEE_RATE * 100}% fee once the work is confirmed.`} />
      {account.isLoading ? <Loading /> : null}

      {!editing ? (
        account.data ? (
          <Card>
            <InfoRow label="Bank" value={account.data.bank_name} />
            <InfoRow label="Account" value={`${account.data.account_name} • ••••${account.data.account_last4}`} />
            <Button size="sm" variant="secondary" label="Change bank account" onPress={startEditing} />
          </Card>
        ) : account.data === null ? (
          <>
            <Notice tone="info" title="Add your bank account" body="Payments for your jobs are sent here." />
            <Button label="Add bank account" onPress={startEditing} />
          </>
        ) : null
      ) : (
        <Card>
          {busy === 'banks' ? <Loading label="Loading banks" /> : null}
          {bank ? (
            <InfoRow label="Bank" value={bank.name} />
          ) : (
            <>
              <Field label="Bank" placeholder="Search banks" value={filter} onChangeText={setFilter} />
              {shown.map((b) => (
                <Pressable
                  key={b.code}
                  accessibilityRole="button"
                  onPress={() => setBank(b)}
                  style={{ padding: space[12], borderRadius: radius[12], backgroundColor: colors.cream }}>
                  <Text variant="label">{b.name}</Text>
                </Pressable>
              ))}
            </>
          )}
          {bank ? (
            <>
              <Field
                label="Account number"
                placeholder="10-digit account number"
                keyboardType="number-pad"
                maxLength={10}
                value={number}
                onChangeText={(t) => {
                  setNumber(t.replace(/\D/g, ''));
                  setName(null);
                }}
              />
              {name ? <Notice title={name} body="Account name from your bank" /> : null}
              {name ? (
                <Button label="Save bank account" loading={busy === 'save'} onPress={save} />
              ) : (
                <Button label="Check account" disabled={number.length !== 10} loading={busy === 'resolve'} onPress={check} />
              )}
              <Button variant="secondary" label="Choose another bank" onPress={() => setBank(null)} />
            </>
          ) : null}
          <Button variant="ghost" label="Cancel" onPress={() => setEditing(false)} />
        </Card>
      )}
      {error ? <Notice tone="error" title="Not saved" body={error} /> : null}

      <SectionTitle>History</SectionTitle>
      <View style={{ flexDirection: 'row', gap: space[12] }}>
        <Card style={{ flex: 1 }}>
          <Text variant="caption" color="muted">PAID OUT</Text>
          <Text variant="heading">{naira(paid)}</Text>
        </Card>
        <Card style={{ flex: 1 }}>
          <Text variant="caption" color="muted">ON ITS WAY</Text>
          <Text variant="heading">{naira(owed)}</Text>
        </Card>
      </View>
      {payouts.data?.length ? (
        payouts.data.map((p) => (
          <Card key={p.id}>
            <Text variant="label">{naira(p.amount)}</Text>
            <Text variant="small" color={p.status === 'failed' ? 'urgentText' : 'muted'}>
              {STATUS[p.status]} • {timeAgo(p.created_at)}
            </Text>
          </Card>
        ))
      ) : (
        <Text variant="small" color="muted">
          No payouts yet. They appear here after customers confirm paid jobs.
        </Text>
      )}
      <Button variant="ghost" label="Back to dashboard" onPress={() => router.navigate('/business')} />
    </Screen>
  );
}
