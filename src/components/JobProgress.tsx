import { Check } from 'lucide-react-native';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { jobErrorMessage, progressLine, updateJob, useInvalidateJob } from '@/lib/jobs';
import type { Job } from '@/lib/types';
import { colors, radius, space } from '@/theme/tokens';
import { Button } from './Button';
import { Text } from './Text';
import { Card, Notice, Row } from './blocks';

const STEPS = [
  { key: 'on_the_way', label: 'On the way' },
  { key: 'arrived', label: 'Arrived' },
  { key: 'started', label: 'Work started' },
] as const;

/** "On my way" buttons for the provider and a live tracker for the customer, on an agreed job. */
export function JobProgress({ job, isProvider }: { job: Job; isProvider: boolean }) {
  const invalidate = useInvalidateJob();
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pickEta, setPickEta] = useState(false);
  if (job.status !== 'accepted') return null;

  const reached = job.progress ? STEPS.findIndex((s) => s.key === job.progress) : -1;
  const set = async (key: string, patch: Partial<Job>) => {
    setBusy(key);
    setError(null);
    try {
      await updateJob(job.id, patch);
      invalidate(job.id);
      setPickEta(false);
    } catch (e) {
      setError(jobErrorMessage(e));
    } finally {
      setBusy(null);
    }
  };

  return (
    <Card>
      <Text variant="label">{isProvider ? 'Keep your customer updated' : 'Visit progress'}</Text>
      <View style={styles.track}>
        {STEPS.map((s, i) => (
          <View key={s.key} style={styles.step}>
            <View style={[styles.dot, i <= reached && styles.dotOn]}>{i <= reached ? <Check size={12} color={colors.white} /> : null}</View>
            <Text variant="caption" color={i <= reached ? 'greenDark' : 'muted'}>
              {s.label}
            </Text>
          </View>
        ))}
      </View>
      {job.progress ? (
        <Text variant="small" color="muted">
          {progressLine(job)}
        </Text>
      ) : !isProvider ? (
        <Text variant="small" color="muted">
          You’ll get an alert when your provider sets off.
        </Text>
      ) : null}
      {error ? <Notice tone="error" title="Not updated" body={error} /> : null}

      {isProvider && reached < 0 && !pickEta ? <Button size="sm" label="I’m on my way" onPress={() => setPickEta(true)} /> : null}
      {isProvider && pickEta ? (
        <>
          <Text variant="small">How long until you arrive?</Text>
          <Row>
            {[15, 30, 60].map((m) => (
              <Button
                key={m}
                size="sm"
                variant="secondary"
                style={{ flex: 1 }}
                label={m === 60 ? '1 hour' : `${m} min`}
                loading={busy === `eta${m}`}
                onPress={() => set(`eta${m}`, { progress: 'on_the_way', eta_minutes: m })}
              />
            ))}
          </Row>
        </>
      ) : null}
      {isProvider && job.progress === 'on_the_way' ? (
        <Button size="sm" label="I’ve arrived" loading={busy === 'arrived'} onPress={() => set('arrived', { progress: 'arrived' })} />
      ) : null}
      {isProvider && job.progress === 'arrived' ? (
        <Button size="sm" label="Start work" loading={busy === 'started'} onPress={() => set('started', { progress: 'started' })} />
      ) : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  track: { flexDirection: 'row', justifyContent: 'space-between', gap: space[8] },
  step: { flex: 1, alignItems: 'center', gap: space[4] },
  dot: { width: 22, height: 22, borderRadius: radius[12], borderWidth: 2, borderColor: colors.line, alignItems: 'center', justifyContent: 'center' },
  dotOn: { backgroundColor: colors.green, borderColor: colors.green },
});
