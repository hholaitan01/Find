import { router } from 'expo-router';
import { useState } from 'react';

import { Button } from '@/components/Button';
import { Field } from '@/components/Field';
import { Screen } from '@/components/Screen';
import { Text } from '@/components/Text';
import { BackButton, Notice, PageTitle } from '@/components/blocks';
import { authMessage, sendPhoneCode } from '@/lib/auth';
import { isValidNgPhone } from '@/lib/format';
import { useApp } from '@/state/AppState';

/** "Account / …" — Step 2 of 5: name, phone, email (Default, Filled and Error states). */
export default function Account() {
  const { draft, updateDraft } = useApp();
  const [error, setError] = useState<{ title: string; body: string } | null>(null);
  const [busy, setBusy] = useState(false);

  const nameOk = draft.fullName.trim().length >= 2;
  const phoneOk = isValidNgPhone(draft.phone);
  const emailOk = !draft.email || /^\S+@\S+\.\S+$/.test(draft.email);

  const submit = async () => {
    if (!nameOk || !phoneOk || !emailOk) {
      setError({
        title: 'Check your details',
        body: !emailOk ? 'Enter a valid email address, or leave it blank.' : 'Add your name and a valid phone number.',
      });
      return;
    }
    setError(null);
    setBusy(true);
    try {
      await sendPhoneCode(draft.phone, { fullName: draft.fullName.trim() });
      router.push('/onboarding/verify');
    } catch (e) {
      setError({ title: 'We couldn’t send a code', body: authMessage(e) });
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen hideMode>
      <BackButton to="/onboarding/role" />
      <PageTitle title="Create your account" subtitle="Step 2 of 5 • Your details" />
      <Field
        label="Full name"
        placeholder="e.g. Tomi Adeyemi"
        autoComplete="name"
        textContentType="name"
        value={draft.fullName}
        onChangeText={(fullName) => updateDraft({ fullName })}
        state={error && !nameOk ? 'error' : 'default'}
      />
      <Field
        label="Phone number"
        placeholder="0803 000 0000"
        keyboardType="phone-pad"
        autoComplete="tel"
        textContentType="telephoneNumber"
        value={draft.phone}
        onChangeText={(phone) => updateDraft({ phone })}
        state={error && !phoneOk ? 'error' : draft.phone && phoneOk ? 'success' : 'default'}
      />
      <Field
        label="Email"
        placeholder="Optional — used for account recovery"
        keyboardType="email-address"
        autoCapitalize="none"
        autoComplete="email"
        value={draft.email}
        onChangeText={(email) => updateDraft({ email })}
        state={error && !emailOk ? 'error' : 'default'}
      />
      <Text variant="small" color="muted">
        We’ll text a 6-digit code to verify your number. Your phone number is only shared when you choose to call someone.
      </Text>
      {error ? <Notice tone="error" title={error.title} body={error.body} /> : null}
      <Button label="Continue" loading={busy} onPress={submit} />
    </Screen>
  );
}
