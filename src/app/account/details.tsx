import { useState } from 'react';

import { Button } from '@/components/Button';
import { Field } from '@/components/Field';
import { Screen } from '@/components/Screen';
import { SignInGate } from '@/components/SignInGate';
import { BackButton, Notice, PageTitle } from '@/components/blocks';
import { supabase } from '@/lib/supabase';
import { useApp } from '@/state/AppState';

/** Manage account details (name, email). Phone is the sign-in identity and is read-only. */
export default function AccountDetails() {
  const { profile, userId, refreshProfile } = useApp();
  // Local edits; until the user types, show the saved profile values.
  const [nameEdit, setName] = useState<string | null>(null);
  const [emailEdit, setEmail] = useState<string | null>(null);
  const name = nameEdit ?? profile?.full_name ?? '';
  const email = emailEdit ?? profile?.email ?? '';
  const [status, setStatus] = useState<'idle' | 'saved' | 'error'>('idle');
  const [busy, setBusy] = useState(false);

  const save = async () => {
    if (!userId) return;
    setBusy(true);
    const { error } = await supabase.from('profiles').update({ full_name: name.trim(), email: email.trim() || null }).eq('id', userId);
    setBusy(false);
    setStatus(error ? 'error' : 'saved');
    if (!error) await refreshProfile();
  };

  return (
    <SignInGate>
      <Screen>
        <BackButton to="/account" />
        <PageTitle title="Account details" subtitle="Manage the details on your account." />
        <Field label="Full name" value={name} onChangeText={(t) => { setName(t); setStatus('idle'); }} />
        <Field label="Phone number" value={profile?.phone ?? ''} editable={false} hint="Your phone number is how you sign in." />
        <Field
          label="Email"
          keyboardType="email-address"
          autoCapitalize="none"
          value={email}
          onChangeText={(t) => { setEmail(t); setStatus('idle'); }}
          hint="Used for account recovery."
        />
        {status === 'saved' ? <Notice title="Changes saved" /> : null}
        {status === 'error' ? <Notice tone="error" title="Changes not saved" body="Check your connection and try again." /> : null}
        <Button label="Save changes" loading={busy} onPress={save} />
      </Screen>
    </SignInGate>
  );
}
