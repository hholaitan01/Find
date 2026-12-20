import { router, useLocalSearchParams, type Href } from 'expo-router';
import { useState } from 'react';

import { Button } from '@/components/Button';
import { Field } from '@/components/Field';
import { Screen } from '@/components/Screen';
import { BackButton, Notice, PageTitle } from '@/components/blocks';
import { authMessage, sendPhoneCode, verifyPhoneCode } from '@/lib/auth';
import { toE164 } from '@/lib/format';
import { useApp } from '@/state/AppState';

/** "Sign in code", "Sign in code resent" and "Sign in verified". */
export default function SignInCode() {
  const { phone = '', returnTo } = useLocalSearchParams<{ phone: string; returnTo?: string }>();
  const { refreshProfile } = useApp();
  const [code, setCode] = useState('');
  const [status, setStatus] = useState<'idle' | 'error' | 'resent'>('idle');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);

  const verify = async () => {
    setBusy(true);
    try {
      await verifyPhoneCode(phone, code);
      await refreshProfile();
      router.replace((returnTo as Href) || '/account');
    } catch (e) {
      setStatus('error');
      setMessage(authMessage(e));
    } finally {
      setBusy(false);
    }
  };

  if (status === 'resent') {
    return (
      <Screen hideMode>
        <BackButton label="Back" />
        <PageTitle title="New code sent" subtitle={`Check your messages on ${toE164(phone)}.`} />
        <Button label="Enter code" onPress={() => setStatus('idle')} />
      </Screen>
    );
  }

  return (
    <Screen hideMode>
      <BackButton to="/auth/sign-in" />
      <PageTitle
        title={code.length === 6 ? 'Ready to sign in' : 'Enter your code'}
        subtitle={code.length === 6 ? `Verification code ${code} is ready.` : `We sent a 6-digit code to ${toE164(phone)}.`}
      />
      <Field
        label={code.length === 6 ? 'Code' : 'Verification code'}
        placeholder="000000"
        keyboardType="number-pad"
        textContentType="oneTimeCode"
        autoComplete="sms-otp"
        maxLength={6}
        value={code}
        onChangeText={(t) => {
          setCode(t.replace(/\D/g, ''));
          if (status === 'error') setStatus('idle');
        }}
        onSubmitEditing={verify}
        state={status === 'error' ? 'error' : code.length === 6 ? 'success' : 'default'}
      />
      {status === 'error' ? <Notice tone="error" title="Code not recognised" body={message} /> : null}
      <Button label="Sign in" loading={busy} disabled={code.length !== 6} onPress={verify} />
      <Button
        variant="secondary"
        label="Resend code"
        onPress={async () => {
          try {
            await sendPhoneCode(phone, { createUser: false });
            setStatus('resent');
          } catch (e) {
            setStatus('error');
            setMessage(authMessage(e));
          }
        }}
      />
    </Screen>
  );
}
