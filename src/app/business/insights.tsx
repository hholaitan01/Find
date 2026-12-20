import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Chip } from '@/components/Chip';
import { Screen } from '@/components/Screen';
import { SignInGate } from '@/components/SignInGate';
import { Text } from '@/components/Text';
import { BackButton, Card, ErrorState, Loading, Notice, PageTitle, Row, SectionTitle, Stat } from '@/components/blocks';
import { useInsights, type Insights } from '@/lib/insights';
import { naira } from '@/lib/format';
import { colors, space } from '@/theme/tokens';

const RANGES = [7, 30, 90] as const;
const pct = (a: number, b: number) => (b ? `${Math.round((a / b) * 100)}%` : '—');

/** Profile views for the last 14 days. Tap a bar to read its day. */
function ViewsChart({ data }: { data: Insights['by_day'] }) {
  const [picked, setPicked] = useState<number | null>(null);
  const max = Math.max(1, ...data.map((d) => d.views));
  const shown = picked != null ? data[picked] : null;
  const fmt = (iso: string) => new Date(`${iso}T12:00:00`).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });
  return (
    <Card>
      <Text variant="label">Profile views, last 14 days</Text>
      <Text variant="small" color="muted">
        {shown ? `${fmt(shown.day)}: ${shown.views} ${shown.views === 1 ? 'view' : 'views'}` : 'Tap a bar to see the day.'}
      </Text>
      <View style={styles.chart} accessibilityLabel={data.map((d) => `${fmt(d.day)} ${d.views}`).join(', ')}>
        {data.map((d, i) => (
          <Pressable
            key={d.day}
            accessibilityRole="button"
            accessibilityLabel={`${fmt(d.day)}: ${d.views} views`}
            onPress={() => setPicked(i === picked ? null : i)}
            style={styles.hit}>
            <View
              style={[
                styles.bar,
                { height: Math.max(2, (d.views / max) * 96), backgroundColor: picked == null || picked === i ? colors.green : colors.greenLight },
              ]}
            />
          </Pressable>
        ))}
      </View>
      <View style={styles.axis}>
        <Text variant="caption" color="muted">
          {data[0] ? fmt(data[0].day) : ''}
        </Text>
        <Text variant="caption" color="muted">
          Today
        </Text>
      </View>
    </Card>
  );
}

function FunnelRow({ label, value, rate }: { label: string; value: number; rate?: string }) {
  return (
    <View style={styles.funnelRow}>
      <Text variant="body" style={{ flex: 1 }}>
        {label}
      </Text>
      <Text variant="label">{value}</Text>
      {rate ? (
        <Text variant="caption" color="muted" style={{ width: 48, textAlign: 'right' }}>
          {rate}
        </Text>
      ) : (
        <View style={{ width: 48 }} />
      )}
    </View>
  );
}

/** Earnings, enquiries and how customers find you. */
export default function InsightsScreen() {
  const [days, setDays] = useState<(typeof RANGES)[number]>(30);
  const q = useInsights(days);
  const d = q.data;
  return (
    <SignInGate>
      <Screen refreshing={q.isRefetching} onRefresh={() => q.refetch()}>
        <BackButton to="/business" />
        <PageTitle title="How your business is doing" subtitle="Views, enquiries and earnings from Find." />
        <Row>
          {RANGES.map((r) => (
            <Chip key={r} label={`${r} days`} state={days === r ? 'selected' : 'default'} onPress={() => setDays(r)} />
          ))}
        </Row>
        {q.isLoading ? <Loading /> : null}
        {q.isError ? <ErrorState onRetry={() => q.refetch()} /> : null}
        {!q.isLoading && !q.isError && !d ? <Notice title="No business yet" body="List your service to see insights." /> : null}
        {d ? (
          <>
            <Card style={{ backgroundColor: colors.greenLight, borderColor: colors.greenLight }}>
              <Text variant="caption" color="greenDark">
                Paid out through Find
              </Text>
              <Text variant="display">{naira(d.earned)}</Text>
              <Text variant="small" color="muted">
                {d.held ? `${naira(d.held)} held until customers confirm. ` : ''}
                {d.agreed_value ? `${naira(d.agreed_value)} in finished jobs.` : ''}
              </Text>
            </Card>
            <Row>
              <Stat value={String(d.views)} label="Profile views" />
              <Stat value={String(d.completed)} label="Jobs done" />
              <Stat value={d.avg_rating != null ? String(d.avg_rating) : '—'} label={`${d.new_reviews} new reviews`} />
            </Row>
            <ViewsChart data={d.by_day} />

            <SectionTitle>From view to finished job</SectionTitle>
            <Card>
              <FunnelRow label="Saw your profile" value={d.views} />
              <FunnelRow label="Messaged you" value={d.chats} rate={pct(d.chats, d.views)} />
              <FunnelRow label="Sent a job request" value={d.requests} rate={pct(d.requests, d.chats)} />
              <FunnelRow label="You agreed" value={d.accepted} rate={pct(d.accepted, d.requests)} />
              <FunnelRow label="Finished" value={d.completed} rate={pct(d.completed, d.accepted)} />
              <Text variant="caption" color="muted">
                Percentages compare each step with the one above.
              </Text>
            </Card>

            <SectionTitle>Quotes</SectionTitle>
            <Card>
              <FunnelRow label="Quotes sent" value={d.quotes_sent} />
              <FunnelRow label="Quotes won" value={d.quotes_won} rate={pct(d.quotes_won, d.quotes_sent)} />
            </Card>
            {d.views > 20 && d.chats / Math.max(1, d.views) < 0.05 ? (
              <Notice tone="info" title="People look but don’t message" body="Clear photos of recent work and a starting price usually turn more views into chats." />
            ) : null}
          </>
        ) : null}
      </Screen>
    </SignInGate>
  );
}

const styles = StyleSheet.create({
  chart: { flexDirection: 'row', alignItems: 'flex-end', height: 104, gap: 2, borderBottomWidth: 1, borderBottomColor: colors.line },
  hit: { flex: 1, height: '100%', justifyContent: 'flex-end', alignItems: 'center' },
  bar: { width: '70%', maxWidth: 14, borderTopLeftRadius: 4, borderTopRightRadius: 4 },
  axis: { flexDirection: 'row', justifyContent: 'space-between' },
  funnelRow: { flexDirection: 'row', alignItems: 'center', gap: space[8], paddingVertical: space[8], borderBottomWidth: 1, borderBottomColor: colors.line },
});
