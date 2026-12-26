import { router } from 'expo-router';
import { useState } from 'react';

import { Button } from '@/components/Button';
import { Field } from '@/components/Field';
import { Screen } from '@/components/Screen';
import { BackButton, Notice, PageTitle } from '@/components/blocks';
import { authMessage, linkRecoveryEmail, sendPhoneCode, verifyPhoneCode } from '@/lib/auth';
import { toE164 } from '@/lib/format';
import { supabase } from '@/lib/supabase';
import { useApp } from '@/state/AppState';

/** "Verify / …" — Step 3 of 5, with Entered, Error and Resent states. */
export default function Verify() {
  const { draft, refreshProfile } = useApp();
  const [code, setCode] = useState('');
  const [status, setStatus] = useState<'idle' | 'error' | 'resent'>('idle');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);

  const verify = async () => {
    if (!/^\d{6}$/.test(code)) {
      setStatus('error');
      setMessage('Check the code we sent or resend a code.');
      return;
    }
    setBusy(true);
    try {
      const session = await verifyPhoneCode(draft.phone, code);
      if (session) {
        await supabase
          .from('profiles')
          .update({
            full_name: draft.fullName.trim(),
            email: draft.email.trim() || null,
            role: draft.role,
            phone: toE164(draft.phone),
          })
          .eq('id', session.user.id);
        // Account recovery signs in by email, so the address has to be on the sign-in account too.
        if (draft.email.trim()) await linkRecoveryEmail(draft.email);
        await refreshProfile();
      }
      router.replace('/onboarding/location');
    } catch (e) {
      setStatus('error');
      setMessage(authMessage(e));
    } finally {
      setBusy(false);
    }
  };

  const resend = async () => {
    try {
      await sendPhoneCode(draft.phone, { fullName: draft.fullName });
      setStatus('resent');
      setCode('');
    } catch (e) {
      setStatus('error');
      setMessage(authMessage(e));
    }
  };

  if (status === 'resent') {
    return (
      <Screen hideMode>
        <BackButton label="Back" />
        <PageTitle title="New code sent" subtitle={`Check your messages on ${toE164(draft.phone)}.`} />
        <Button label="Enter code" onPress={() => setStatus('idle')} />
      </Screen>
    );
  }

  return (
    <Screen hideMode>
      <BackButton to="/onboarding/account" />
      <PageTitle title="Verify your phone" subtitle={`Step 3 of 5 • Code sent to ${toE164(draft.phone)}`} />
      <Field
        label="6-digit verification code"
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
        state={status === 'error' ? 'error' : code.length === 6 ? 'success' : 'default'}
      />
      {status === 'error' ? <Notice tone="error" title="Code not recognised" body={message} /> : null}
      <Button label="Verify phone" loading={busy} onPress={verify} />
      <Button variant="secondary" label="Resend code" onPress={resend} />
      <Button variant="ghost" label="Change phone number" onPress={() => router.navigate('/onboarding/account')} />
    </Screen>
  );
}
