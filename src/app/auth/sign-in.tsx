import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

import { Button } from '@/components/Button';
import { Field } from '@/components/Field';
import { Screen } from '@/components/Screen';
import { BackButton, Notice, PageTitle } from '@/components/blocks';
import { authMessage, sendPhoneCode } from '@/lib/auth';
import { isValidNgPhone } from '@/lib/format';

/** "Sign in" — Default, Ready and Error states. */
export default function SignIn() {
  const { returnTo, reason } = useLocalSearchParams<{ returnTo?: string; reason?: string }>();
  const [phone, setPhone] = useState('');
  const [error, setError] = useState<{ title: string; body: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const ready = isValidNgPhone(phone);

  const submit = async () => {
    if (!ready) {
      setError({ title: 'Check your phone number', body: 'Enter a valid phone number to receive a code.' });
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await sendPhoneCode(phone, { createUser: false });
      router.push({ pathname: '/auth/code', params: { phone, returnTo } });
    } catch (e) {
      setError({ title: 'We couldn’t send a code', body: authMessage(e) });
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen hideMode>
      <BackButton />
      <PageTitle title="Welcome back" subtitle={reason ?? 'Sign in with your phone number.'} />
      <Field
        label="Phone number"
        placeholder="+234 phone number"
        keyboardType="phone-pad"
        autoComplete="tel"
        value={phone}
        onChangeText={(t) => {
          setPhone(t);
          setError(null);
        }}
        returnKeyType="go"
        onSubmitEditing={submit}
        state={error ? 'error' : ready ? 'success' : 'default'}
      />
      {error ? <Notice tone="error" title={error.title} body={error.body} /> : null}
      <Button label="Send verification code" loading={busy} onPress={submit} />
      <Button variant="secondary" label="Recover account access" onPress={() => router.push('/auth/recovery')} />
      <Button variant="ghost" label="Create an account" onPress={() => router.push('/onboarding')} />
    </Screen>
  );
}
