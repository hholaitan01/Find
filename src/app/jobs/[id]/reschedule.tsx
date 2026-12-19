import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

import { Button } from '@/components/Button';
import { OptionList } from '@/components/OptionList';
import { Screen } from '@/components/Screen';
import { SignInGate } from '@/components/SignInGate';
import { BackButton, Loading, Notice, PageTitle } from '@/components/blocks';
import { useJob } from '@/lib/api';
import { jobErrorMessage, timeOptions, updateJob, useInvalidateJob } from '@/lib/jobs';
import { useApp } from '@/state/AppState';

/** "Job reschedule" and "Job rescheduled". */
export default function Reschedule() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { userId } = useApp();
  const job = useJob(id);
  const invalidate = useInvalidateJob();
  const [chosen, setChosen] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const j = job.data;

  const propose = async () => {
    if (!j || !chosen) return;
    setBusy(true);
    setError(null);
    try {
      await updateJob(j.id, { proposed_time: chosen, proposed_by: userId });
      invalidate(j.id);
      setDone(true);
    } catch (e) {
      setError(jobErrorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <SignInGate>
      <Screen>
        {!j ? (
          <>
            <BackButton />
            <Loading />
          </>
        ) : done ? (
          <>
            <PageTitle title="New time proposed" subtitle="Your updated time is waiting for confirmation." />
            <Notice tone="info" title={chosen ?? ''} body={`Currently agreed: ${j.scheduled_for || 'not set'}`} />
            <Button label="Back to job" onPress={() => router.back()} />
          </>
        ) : (
          <>
            <BackButton />
            <PageTitle title="Request a new time" subtitle="The other person needs to confirm the change." />
            <Notice tone="info" title="Current time" body={j.scheduled_for || 'Not set yet'} />
            <OptionList
              selected={chosen}
              onSelect={setChosen}
              options={timeOptions()
                .filter((t) => t !== j.scheduled_for)
                .map((t) => ({ label: t, value: t }))}
            />
            {error ? <Notice tone="error" title="Not sent" body={error} /> : null}
            <Button label="Propose this time" variant={chosen ? 'primary' : 'disabled'} loading={busy} onPress={propose} />
            <Button variant="secondary" label="Keep current time" onPress={() => router.back()} />
          </>
        )}
      </Screen>
    </SignInGate>
  );
}
