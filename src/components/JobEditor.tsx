import { router } from 'expo-router';
import { CalendarClock, MapPin } from 'lucide-react-native';
import { useState } from 'react';

import { naira, parseNaira } from '@/lib/format';
import { jobErrorMessage, locationOptions, timeOptions, updateJob, useInvalidateJob } from '@/lib/jobs';
import { supabase } from '@/lib/supabase';
import type { Job, Provider } from '@/lib/types';
import { useApp } from '@/state/AppState';
import { colors } from '@/theme/tokens';
import { Button } from './Button';
import { Field } from './Field';
import { JobSummary } from './JobSummary';
import { OptionList } from './OptionList';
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
        <PageTitle title="Choose a time" subtitle="Confirm availability with your provider before the visit." />
        <OptionList
          selected={when}
          onSelect={(v) => {
            setWhen(v);
            setStep('form');
          }}
          options={timeOptions().map((t) => ({ label: t, value: t }))}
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
        <PageTitle title="Review your request" subtitle="Your provider still needs to accept." />
        <JobSummary job={values} who={provider.business_name} showStatus={false} />
        <Notice
          tone="info"
          title="Agree before work starts"
          body="The proposed price covers the written scope. Discuss changes in chat before any extra work."
        />
        {!provider.owner_id ? (
          <Notice tone="warning" title="Sample listing" body="This sample provider accepts requests automatically." />
        ) : null}
        {error ? <Notice tone="error" title="Request not sent" body={error} /> : null}
        <Button label="Send request" loading={busy === 'send'} onPress={() => run('send')} />
        <Button variant="secondary" label="Edit details" onPress={() => setStep('form')} />
        <Button variant="ghost" label="Save as draft" loading={busy === 'save'} onPress={() => run('save')} />
      </Screen>
    );
  }

  return (
    <Screen>
      <BackButton />
      <PageTitle title="Agree the job details" subtitle="Review the scope, price, time and location together." />
      <Notice tone="info" title={provider.business_name} body={provider.categories?.name ?? undefined} />
      {missing ? (
        <Notice tone="error" title="Work description needed" body="Describe the job in a sentence or two so the provider can price it." />
      ) : null}
      <Field
        label="Work needed"
        placeholder="e.g. Repair one wardrobe door and check the hinges."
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
        placeholder={`e.g. ${naira(provider.starting_price)}`}
        keyboardType="number-pad"
        value={price}
        onChangeText={setPrice}
        hint={`Starting price: ${naira(provider.starting_price)}`}
      />
      <Button
        variant="outline"
        align="start"
        label={when || 'Preferred date and time'}
        detail={when ? 'Change' : undefined}
        icon={<CalendarClock size={16} color={colors.green} />}
        onPress={() => setStep('time')}
      />
      <Button
        variant="outline"
        align="start"
        label={where || 'Job location'}
        detail={where ? 'Change' : undefined}
        icon={<MapPin size={16} color={colors.green} />}
        onPress={() => setStep('place')}
      />
      <Button label="Review request" onPress={toReview} />
      <Button variant="secondary" label="Save as draft" loading={busy === 'save'} onPress={() => run('save')} />
    </Screen>
  );
}
