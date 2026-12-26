import { useQuery, useQueryClient } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Image, View } from 'react-native';

import { Button } from '@/components/Button';
import { Chip } from '@/components/Chip';
import { Field } from '@/components/Field';
import { Screen } from '@/components/Screen';
import { SignInGate } from '@/components/SignInGate';
import { Text } from '@/components/Text';
import { BackButton, Card, Loading, Notice, PageTitle, Row, SectionTitle } from '@/components/blocks';
import { naira, timeAgo } from '@/lib/format';
import type { Payment } from '@/lib/payments';
import { supabase } from '@/lib/supabase';
import { signedVerificationUrl, useIsAdmin, type VerificationRequest } from '@/lib/verification';
import { radius, space } from '@/theme/tokens';

/** Find admins: review identity checks and decide disputed payments. */
export default function AdminVerifications() {
  return (
    <SignInGate>
      <AdminScreen />
    </SignInGate>
  );
}

function AdminScreen() {
  const isAdmin = useIsAdmin();
  const params = useLocalSearchParams<{ tab?: string }>();
  const [tab, setTab] = useState<'verify' | 'disputes'>(params.tab === 'disputes' ? 'disputes' : 'verify');

  if (isAdmin.isLoading) {
    return (
      <Screen>
        <Loading />
      </Screen>
    );
  }
  if (!isAdmin.data) {
    return (
      <Screen>
        <BackButton to="/account" />
        <PageTitle title="Admins only" subtitle="This area is for the Find team." />
      </Screen>
    );
  }
  return (
    <Screen>
      <BackButton to="/account" />
      <PageTitle title="Find admin" subtitle="Identity checks and payment disputes." />
      <Row>
        <Chip label="Verifications" state={tab === 'verify' ? 'selected' : 'default'} onPress={() => setTab('verify')} />
        <Chip label="Disputes" state={tab === 'disputes' ? 'selected' : 'default'} onPress={() => setTab('disputes')} />
      </Row>
      {tab === 'verify' ? <Verifications /> : <Disputes />}
    </Screen>
  );
}

function Verifications() {
  const q = useQuery({
    queryKey: ['admin-verifications'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('verification_requests')
        .select('*, providers(business_name, slug, category_slug, owner_id)')
        .eq('status', 'submitted')
        .order('created_at');
      if (error) throw error;
      return data as VerificationRequest[];
    },
  });
  if (q.isLoading) return <Loading />;
  if (!q.data?.length) return <Notice tone="info" title="Nothing to review" body="New submissions appear here." />;
  return (
    <>
      {q.data.map((r) => (
        <ReviewCard key={r.id} r={r} onDone={() => q.refetch()} />
      ))}
    </>
  );
}

function SignedImage({ path, label }: { path: string; label: string }) {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    signedVerificationUrl(path).then(setUrl);
  }, [path]);
  return (
    <View style={{ flex: 1, gap: 4 }}>
      <Text variant="caption" color="muted">
        {label.toUpperCase()}
      </Text>
      {url ? <Image source={{ uri: url }} style={{ width: '100%', aspectRatio: 1, borderRadius: radius[12] }} resizeMode="cover" accessibilityLabel={label} /> : <Loading label="" />}
    </View>
  );
}

function ReviewCard({ r, onDone }: { r: VerificationRequest; onDone: () => void }) {
  const qc = useQueryClient();
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const decide = async (key: string, approve: boolean, trade: boolean) => {
    setBusy(key);
    setError(null);
    const { error } = await supabase.rpc('review_verification', { p_request: r.id, p_approve: approve, p_trade: trade, p_note: note });
    setBusy(null);
    if (error) setError(error.message);
    else {
      qc.invalidateQueries({ queryKey: ['providers'] });
      onDone();
    }
  };
  const auto = r.auto_check;
  return (
    <Card>
      <Text variant="heading">{r.providers?.business_name}</Text>
      <Text variant="small" color="muted">
        NIN ending {r.nin_last4} • submitted {timeAgo(r.created_at)}
      </Text>
      {auto ? (
        <Notice
          tone={auto.found && auto.name_match ? 'success' : 'warning'}
          title={auto.error ? 'Automatic NIN check failed' : auto.found ? (auto.name_match ? 'NIN found, name matches' : 'NIN found, name doesn’t match') : 'NIN not found'}
        />
      ) : (
        <Text variant="small" color="muted">
          No automatic NIN check (add a Prembly key to switch it on).
        </Text>
      )}
      <View style={{ flexDirection: 'row', gap: space[8] }}>
        <SignedImage path={r.selfie_path} label="Selfie" />
        <SignedImage path={r.id_doc_path} label="ID" />
        {r.certificate_path ? <SignedImage path={r.certificate_path} label={r.certificate_kind ?? 'Certificate'} /> : null}
      </View>
      <Field placeholder="Note to the provider (shown if rejected)" value={note} onChangeText={setNote} />
      {error ? <Notice tone="error" title="Not saved" body={error} /> : null}
      <Button label="Approve ID" loading={busy === 'id'} onPress={() => decide('id', true, false)} />
      {r.certificate_path ? <Button label="Approve ID and certificate" loading={busy === 'both'} onPress={() => decide('both', true, true)} /> : null}
      <Button variant="outline" label="Reject" loading={busy === 'no'} onPress={() => decide('no', false, false)} />
    </Card>
  );
}

function Disputes() {
  const q = useQuery({
    queryKey: ['admin-disputes'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('payments')
        .select('*, jobs(description), providers(business_name)')
        .eq('status', 'disputed')
        .order('updated_at');
      if (error) throw error;
      return data as (Payment & { jobs: { description: string } | null; providers: { business_name: string } | null })[];
    },
  });
  const [busy, setBusy] = useState<string | null>(null);
  const resolve = async (id: string, release: boolean) => {
    setBusy(id + release);
    await supabase.rpc('resolve_dispute', { p_payment: id, p_release: release });
    setBusy(null);
    setTimeout(() => q.refetch(), 1500);
  };
  if (q.isLoading) return <Loading />;
  if (!q.data?.length) return <Notice tone="info" title="No open disputes" />;
  return (
    <>
      <SectionTitle>Open disputes</SectionTitle>
      {q.data.map((p) => (
        <Card key={p.id}>
          <Text variant="label">
            {naira(p.amount)} • {p.providers?.business_name}
          </Text>
          <Text variant="small" color="muted">
            {p.jobs?.description}
          </Text>
          <Text variant="body">“{p.dispute_reason}”</Text>
          <Button label="Pay the provider" loading={busy === p.id + 'true'} onPress={() => resolve(p.id, true)} />
          <Button variant="outline" label="Refund the customer" loading={busy === p.id + 'false'} onPress={() => resolve(p.id, false)} />
        </Card>
      ))}
      <Button variant="ghost" label="Back to account" onPress={() => router.navigate('/account')} />
    </>
  );
}
