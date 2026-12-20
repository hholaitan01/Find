import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

import { Button } from '@/components/Button';
import { OptionList } from '@/components/OptionList';
import { Screen } from '@/components/Screen';
import { SignInGate } from '@/components/SignInGate';
import { Text } from '@/components/Text';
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

  const propose = async (time: string) => {
    if (!j || busy) return;
    setBusy(true);
    setError(null);
    try {
      await updateJob(j.id, { proposed_time: time, proposed_by: userId });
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
            <BackButton />
            <PageTitle title="New time proposed" subtitle="Your updated time is waiting for confirmation." />
            <Text variant="label">{chosen}</Text>
            <Button label="Review request" onPress={() => router.back()} />
            <Button variant="secondary" label="Back to job" onPress={() => router.back()} />
          </>
        ) : (
          <>
            <BackButton />
            <PageTitle title="Request a new time" subtitle="The other person needs to confirm the change." />
            <OptionList
              selected={chosen}
              onSelect={(t) => {
                setChosen(t);
                propose(t);
              }}
              options={timeOptions()
                .filter((t) => t !== j.scheduled_for)
                .map((t) => ({ label: t, value: t }))}
            />
            {error ? <Notice tone="error" title="Not sent" body={error} /> : null}
            <Button variant="secondary" label="Keep current time" onPress={() => router.back()} />
          </>
        )}
      </Screen>
    </SignInGate>
  );
}
