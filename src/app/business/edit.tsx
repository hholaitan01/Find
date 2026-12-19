import { router } from 'expo-router';
import { Fragment, useState } from 'react';

import { Button } from '@/components/Button';
import { Field } from '@/components/Field';
import { OptionList } from '@/components/OptionList';
import { Screen } from '@/components/Screen';
import { SignInGate } from '@/components/SignInGate';
import { BackButton, Notice, PageTitle, SectionTitle } from '@/components/blocks';
import { useCategories } from '@/lib/api';
import { useUpdateMyProvider } from '@/lib/business';
import type { Provider } from '@/lib/types';
import { useApp } from '@/state/AppState';

/** "Edit profile", "Edit profile Edited", "Edit profile Error", "Saving profile" and "Profile saved". */
export default function EditProfile() {
  const { myProvider } = useApp();
  return (
    <SignInGate>
      {myProvider ? (
        <Editor provider={myProvider} />
      ) : (
        <Screen tab="business">
          <BackButton to="/business" />
          <PageTitle title="No business profile yet" />
          <Button label="Offer your services" onPress={() => router.push('/onboarding/provider-setup')} />
        </Screen>
      )}
    </SignInGate>
  );
}

function Editor({ provider }: { provider: Provider }) {
  const categories = useCategories().data ?? [];
  const update = useUpdateMyProvider();
  const [name, setName] = useState(provider.business_name);
  const [service, setService] = useState(provider.category_slug);
  const [about, setAbout] = useState(provider.about);
  const [experience, setExperience] = useState(String(provider.years_experience || ''));
  const [languages, setLanguages] = useState(provider.languages);
  const [step, setStep] = useState<'form' | 'service' | 'saved'>('form');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [touched, setTouched] = useState(false);
  const nameError = touched && name.trim().length < 2;
  const aboutError = touched && about.trim().length < 30;

  const save = async () => {
    setTouched(true);
    if (name.trim().length < 2 || about.trim().length < 30) return;
    setBusy(true);
    setError(null);
    const description = about.trim();
    try {
      await update({
        business_name: name.trim(),
        category_slug: service,
        about: description,
        tagline: (description.split(/(?<=[.!?])\s/)[0] ?? description).slice(0, 120),
        years_experience: Number(experience.replace(/\D/g, '')) || 0,
        languages: languages.trim(),
      });
      setStep('saved');
    } catch {
      setError('Check your connection and try again.');
    } finally {
      setBusy(false);
    }
  };

  if (step === 'saved') {
    return (
      <Screen tab="business">
        <PageTitle title="Profile updated" subtitle="Your latest details are saved." />
        <Notice title="Changes saved" body="Your public profile shows your latest service description." />
        <Button label="View my public profile" onPress={() => router.replace({ pathname: '/provider/[slug]', params: { slug: provider.slug } })} />
        <Button variant="secondary" label="Back to dashboard" onPress={() => router.navigate('/business')} />
      </Screen>
    );
  }

  if (step === 'service') {
    const groups = [...new Set(categories.map((c) => c.group_name))];
    return (
      <Screen tab="business">
        <PageTitle title="Choose your service" subtitle="Customers find you under this service." />
        {groups.map((g) => (
          <Fragment key={g}>
            <SectionTitle>{g}</SectionTitle>
            <OptionList
              options={categories.filter((c) => c.group_name === g).map((c) => ({ label: c.name, value: c.slug }))}
              selected={service}
              onSelect={(v) => {
                setService(v);
                setStep('form');
              }}
            />
          </Fragment>
        ))}
        <Button variant="ghost" label="Cancel" onPress={() => setStep('form')} />
      </Screen>
    );
  }

  return (
    <Screen tab="business">
      <BackButton to="/business" />
      <PageTitle title="Edit your profile" subtitle={`Details customers see for ${provider.business_name}`} />
      <Field
        label="Business name"
        value={name}
        onChangeText={setName}
        state={nameError ? 'error' : 'default'}
        hint={nameError ? 'Enter your business or trading name.' : undefined}
        maxLength={60}
      />
      <Button
        variant="outline"
        align="start"
        label={categories.find((c) => c.slug === service)?.name ?? 'Choose a service'}
        detail="Service • Change"
        onPress={() => setStep('service')}
      />
      <Field
        label="Description"
        multiline
        value={about}
        onChangeText={setAbout}
        placeholder="What you do, where you work and what customers can expect."
        state={aboutError ? 'error' : 'default'}
        hint={aboutError ? 'Write at least 30 characters so customers understand your service.' : `${about.trim().length}/600`}
        maxLength={600}
      />
      <Field label="Experience (years)" keyboardType="number-pad" value={experience} onChangeText={setExperience} maxLength={2} />
      <Field label="Languages" placeholder="e.g. English, Yoruba" value={languages} onChangeText={setLanguages} maxLength={80} />
      {error ? <Notice tone="error" title="Changes not saved" body={error} /> : null}
      <Button label={busy ? 'Saving your profile' : 'Save changes'} loading={busy} onPress={save} />
      <Button variant="secondary" label="Work photos" onPress={() => router.push('/business/photos')} />
      <Button variant="ghost" label="Cancel" onPress={() => router.navigate('/business')} />
    </Screen>
  );
}
