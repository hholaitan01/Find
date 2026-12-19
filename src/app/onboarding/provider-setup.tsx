import { router } from 'expo-router';
import { ChevronRight } from 'lucide-react-native';
import { useState } from 'react';

import { Button } from '@/components/Button';
import { Field } from '@/components/Field';
import { Screen } from '@/components/Screen';
import { BackButton, Notice, PageTitle } from '@/components/blocks';
import { Text } from '@/components/Text';
import { useCategories } from '@/lib/api';
import { saveMyProvider } from '@/lib/provider';
import { useApp } from '@/state/AppState';
import { colors } from '@/theme/tokens';

/** "Provider setup / …" — Default, Filled and Error states. */
export default function ProviderSetup() {
  const { draft, updateDraft, userId, refreshProfile } = useApp();
  const categories = useCategories().data ?? [];
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const serviceName = categories.find((c) => c.slug === draft.service)?.name;

  if (!userId) {
    return (
      <Screen hideMode>
        <BackButton to="/" />
        <PageTitle title="Tell people what you do" subtitle="Create an account first, then add your services." />
        <Button label="Create an account" onPress={() => router.push('/onboarding')} />
        <Button variant="secondary" label="Sign in" onPress={() => router.push('/auth/sign-in')} />
      </Screen>
    );
  }

  const submit = async () => {
    if (!draft.service || draft.description.trim().length < 10) {
      setError('Choose a service and add a description.');
      return;
    }
    setError(null);
    setBusy(true);
    try {
      await saveMyProvider(userId, {
        businessName: draft.businessName,
        service: draft.service,
        description: draft.description,
        experience: draft.experience,
      });
      await refreshProfile();
      router.push('/onboarding/provider-photos');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Something went wrong. Try again.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen hideMode>
      <BackButton />
      <PageTitle title="Tell people what you do" subtitle="Provider setup • You can change these later" />
      <Text variant="label">Service</Text>
      <Button
        variant={error && !draft.service ? 'outline' : draft.service ? 'secondary' : 'outline'}
        align="start"
        label={serviceName ?? 'Choose your main service'}
        icon={<ChevronRight size={16} color={colors.muted} />}
        style={error && !draft.service ? { borderColor: colors.red, backgroundColor: colors.redLight } : undefined}
        onPress={() => router.push('/onboarding/provider-services')}
      />
      <Field
        label="Business name, optional"
        placeholder="e.g. Tomi Woodworks"
        value={draft.businessName}
        onChangeText={(businessName) => updateDraft({ businessName })}
      />
      <Field
        label="Description"
        placeholder="What do you do, and what makes your work good?"
        multiline
        value={draft.description}
        onChangeText={(description) => updateDraft({ description })}
        state={error && draft.description.trim().length < 10 ? 'error' : 'default'}
      />
      <Field
        label="Experience"
        placeholder="Years of experience, e.g. 6"
        keyboardType="number-pad"
        value={draft.experience}
        onChangeText={(experience) => updateDraft({ experience })}
      />
      {error ? <Notice tone="error" title="A few details are missing" body={error} /> : null}
      <Button label="Continue" loading={busy} onPress={submit} />
    </Screen>
  );
}
