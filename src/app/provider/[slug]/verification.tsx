import { router, useLocalSearchParams } from 'expo-router';
import { Check, Minus } from 'lucide-react-native';
import { View } from 'react-native';

import { Button } from '@/components/Button';
import { Screen } from '@/components/Screen';
import { Text } from '@/components/Text';
import { BackButton, Card, Loading, Notice, PageTitle } from '@/components/blocks';
import { useProvider } from '@/lib/api';
import { monthYear } from '@/lib/format';
import { colors, space } from '@/theme/tokens';

function CheckRow({ ok, title, body }: { ok: boolean; title: string; body: string }) {
  return (
    <Card>
      <View style={{ flexDirection: 'row', gap: space[8], alignItems: 'center' }}>
        {ok ? <Check size={18} color={colors.green} /> : <Minus size={18} color={colors.muted} />}
        <Text variant="label" color={ok ? 'greenDark' : 'muted'}>
          {title}
        </Text>
      </View>
      <Text variant="small" color="muted">
        {body}
      </Text>
    </Card>
  );
}

/** "Verification details": exactly which checks this provider passed. */
export default function Verification() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const q = useProvider(slug);
  const p = q.data;
  return (
    <Screen>
      <BackButton />
      <PageTitle title="About verification" subtitle="Verification does not guarantee job quality." />
      {q.isLoading ? <Loading /> : null}
      {p ? (
        <>
          <Notice
            tone={p.verified ? 'success' : 'info'}
            title={p.verified ? 'Verified badge' : 'Not verified yet'}
            body={p.verified ? `Indicates a reviewed identity${p.verified_at ? `, checked ${monthYear(p.verified_at)}` : ''}.` : 'This provider hasn’t completed Find’s identity check.'}
          />
          <CheckRow ok={!!p.id_verified} title="Identity checked" body="NIN matched to a selfie and a government ID, reviewed by the Find team." />
          <CheckRow ok={!!p.trade_verified} title="Trade certified" body="A professional certificate (e.g. COREN or a trade test) was checked." />
          <CheckRow ok={p.jobs_done > 0} title={`${p.jobs_done} jobs done`} body="Jobs completed for customers, including before joining Find." />
          <CheckRow ok={p.review_count > 0} title={`${p.review_count} reviews`} body="Reviews on Find can only be left after a completed job." />
        </>
      ) : null}
      <Text variant="body" color="muted">
        Compare reviews, past work and service details. Agree scope, price and timing before work starts, and pay through Find so your money is held until the job is done.
      </Text>
      <Button variant="secondary" label="Back to provider controls" onPress={() => router.back()} />
    </Screen>
  );
}
