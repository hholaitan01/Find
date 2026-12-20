import { router } from 'expo-router';
import { useState } from 'react';

import { Button } from '@/components/Button';
import { Field } from '@/components/Field';
import { Screen } from '@/components/Screen';
import { BackButton, Notice, PageTitle } from '@/components/blocks';
import { authMessage, sendRecoveryLink } from '@/lib/auth';

/** "Account recovery", "Recovery email ready" and "Recovery link sent". */
export default function Recovery() {
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const valid = /^\S+@\S+\.\S+$/.test(email);

  const send = async () => {
    setBusy(true);
    setError(null);
    try {
      await sendRecoveryLink(email);
      setSent(true);
    } catch (e) {
      setError(authMessage(e));
    } finally {
      setBusy(false);
    }
  };

  if (sent) {
    return (
      <Screen hideMode>
        <BackButton to="/auth/sign-in" />
        <PageTitle title="Check your inbox" subtitle={`We sent a recovery link to ${email}.`} />
        <Notice title="Recovery link sent" body="Open the link on this device to restore access. It expires in one hour." />
        <Button variant="secondary" label="Use another email" onPress={() => setSent(false)} />
      </Screen>
    );
  }

  return (
    <Screen hideMode>
      <BackButton to="/auth/sign-in" />
      <PageTitle
        title={valid ? 'Send recovery link' : 'Recover your account'}
        subtitle="Use your registered email for a recovery link."
      />
      <Field
        label="Email"
        placeholder="you@example.com"
        keyboardType="email-address"
        autoCapitalize="none"
        autoComplete="email"
        value={email}
        onChangeText={setEmail}
        state={error ? 'error' : valid ? 'success' : 'default'}
      />
      {error ? <Notice tone="error" title="Unable to send link" body={error} /> : null}
      <Button label="Send recovery link" disabled={!valid} loading={busy} onPress={send} />
      <Button variant="secondary" label="Back to sign in" onPress={() => router.navigate('/auth/sign-in')} />
    </Screen>
  );
}
