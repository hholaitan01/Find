import { router } from 'expo-router';
import { CalendarClock, MapPin } from 'lucide-react-native';
import { useState } from 'react';

import { parseNaira } from '@/lib/format';
import { jobErrorMessage, locationOptions, timeOptions, updateJob, useInvalidateJob } from '@/lib/jobs';
import { supabase } from '@/lib/supabase';
import type { Job, Provider } from '@/lib/types';
import { useApp } from '@/state/AppState';
import { colors } from '@/theme/tokens';
import { Button } from './Button';
import { Text } from './Text';
import { Field } from './Field';
import { JobSummary } from './JobSummary';
import { OptionList } from './OptionList';
import { SlotPicker } from './SlotPicker';
import { labelToDate } from '@/lib/slots';
import { Screen } from './Screen';
import { BackButton, Notice, PageTitle } from './blocks';

type Step = 'form' | 'time' | 'place' | 'review';

/** "Job draft", "Job edited", "Job missing", "Job schedule", "Job location" and "Job review". */
export function JobEditor({ provider, job }: { provider: Provider; job?: Job | null }) {
  const { userId, location: home } = useApp();
  const invalidate = useInvalidateJob();
  const [step, setStep] = useState<Step>('form');
  const [description, setDescription] = useState(job?.description ?? '');
  const [price, setPrice] = useState(job?.price ? String(job.price) : '');
  const [when, setWhen] = useState(job?.scheduled_for ?? '');
  const [where, setWhere] = useState(job?.location ?? '');
  const [missing, setMissing] = useState(false);
  const [busy, setBusy] = useState<'send' | 'save' | null>(null);
  const [error, setError] = useState<string | null>(null);

  const values = {
    description: description.trim(),
    price: parseNaira(price),
    scheduled_for: when || null,
    scheduled_at: labelToDate(when)?.toISOString() ?? null,
    location: where || null,
  };

  const persist = async (): Promise<string> => {
    if (job) {
      await updateJob(job.id, values);
      return job.id;
    }
    const { data, error: e } = await supabase
      .from('jobs')
      .insert({ ...values, seeker_id: userId, provider_id: provider.id })
      .select('id')
      .single();
    if (e) throw e;
    return data.id as string;
  };

  const run = async (kind: 'send' | 'save') => {
    setBusy(kind);
    setError(null);
    try {
      const id = await persist();
      if (kind === 'send') await updateJob(id, { status: 'pending' });
      invalidate(id);
      router.replace({ pathname: '/jobs/[id]', params: { id } });
    } catch (e) {
      setError(jobErrorMessage(e));
    } finally {
      setBusy(null);
    }
  };

  const toReview = () => {
    if (values.description.length < 10) {
      setMissing(true);
      return;
    }
    setMissing(false);
    setStep('review');
  };

  if (step === 'time') {
    return (
      <Screen>
        <PageTitle title="Choose a time" subtitle={`Free times from ${provider.business_name}’s working hours.`} />
        <OptionList
          selected={when}
          onSelect={(v) => {
            setWhen(v);
            setStep('form');
          }}
          options={timeOptions()
            .slice(0, 1)
            .map((t) => ({ label: t, value: t }))}
        />
        <SlotPicker
          provider={provider}
          selected={when}
          onSelect={(label) => {
            setWhen(label);
            setStep('form');
          }}
        />
        <Button variant="ghost" label="Cancel" onPress={() => setStep('form')} />
      </Screen>
    );
  }

  if (step === 'place') {
    return (
      <Screen>
        <PageTitle title="Where is the job?" subtitle="Share precise access details privately in chat." />
        <OptionList
          selected={where}
          onSelect={(v) => {
            setWhere(v);
            setStep('form');
          }}
          options={locationOptions(home).map((t) => ({ label: t, value: t }))}
        />
        <Button variant="ghost" label="Cancel" onPress={() => setStep('form')} />
      </Screen>
    );
  }

  if (step === 'review') {
    return (
      <Screen>
        <BackButton onPressOverride={() => setStep('form')} />
        <PageTitle title="Review your request" subtitle="Your provider still needs to accept." />
        <JobSummary job={values} who={provider.business_name} showStatus={false} />
        <Notice
          tone="info"
          title="Agree before work starts"
          body="The proposed price covers the written scope. Discuss changes before approving extra work."
        />
        {!provider.owner_id ? (
          <Notice tone="warning" title="Sample listing" body="This sample provider accepts requests automatically." />
        ) : null}
        {error ? <Notice tone="error" title="Request not sent" body={error} /> : null}
        <Button label="Send job request" loading={busy === 'send'} onPress={() => run('send')} />
        <Button variant="secondary" label="Edit request" onPress={() => setStep('form')} />
        <Button variant="ghost" label="Cancel" onPress={() => router.back()} />
      </Screen>
    );
  }

  return (
    <Screen>
      <BackButton />
      <PageTitle title="Agree the job details" subtitle="Review the scope, price, time and location together." />
      <Notice tone="info" title={provider.business_name} body={provider.categories?.name ?? undefined} />
      {missing ? (
        <Notice tone="error" title="Work description needed" body="Describe the work, then review your request." />
      ) : null}
      <Field
        label="Work needed"
        placeholder="Describe the work needed"
        multiline
        value={description}
        onChangeText={(t) => {
          setDescription(t);
          if (missing && t.trim().length >= 10) setMissing(false);
        }}
        state={missing ? 'error' : 'default'}
        maxLength={1000}
      />
      <Field
        label="Proposed price"
        placeholder="Enter an amount"
        keyboardType="number-pad"
        value={price}
        onChangeText={setPrice}
      />
      <Text variant="label">Preferred date and time</Text>
      <Button
        variant="outline"
        align="start"
        label={when || 'Choose a time'}
        icon={<CalendarClock size={16} color={colors.green} />}
        onPress={() => setStep('time')}
      />
      <Text variant="label">Job location</Text>
      <Button
        variant="outline"
        align="start"
        label={where || 'Where is the job?'}
        icon={<MapPin size={16} color={colors.green} />}
        onPress={() => setStep('place')}
      />
      <Button label="Review request" onPress={toReview} />
      <Button variant="ghost" label="Cancel" onPress={() => router.back()} />
    </Screen>
  );
}
