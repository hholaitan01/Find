import * as Notifications from 'expo-notifications';
import { router } from 'expo-router';
import { useState } from 'react';
import { Linking, Platform } from 'react-native';

import { Button } from '@/components/Button';
import { Screen } from '@/components/Screen';
import { SignInGate } from '@/components/SignInGate';
import { BackButton, PageTitle } from '@/components/blocks';
import { supabase } from '@/lib/supabase';
import { useApp } from '@/state/AppState';

type Step = 'prefs' | 'ask' | 'enabled' | 'denied';

/** "Notification preferences", "Notification permission", "Notification enabled" and "Permission denied". */
export default function NotificationPreferences() {
  const { profile, userId, refreshProfile } = useApp();
  const [step, setStep] = useState<Step>(profile?.notifications_enabled ? 'enabled' : 'prefs');

  const setEnabled = async (v: boolean) => {
    if (!userId) return;
    await supabase.from('profiles').update({ notifications_enabled: v }).eq('id', userId);
    await refreshProfile();
  };

  const requestPermission = async () => {
    let granted = true;
    if (Platform.OS !== 'web') {
      const res = await Notifications.requestPermissionsAsync();
      granted = res.granted;
    } else if (typeof window !== 'undefined' && 'Notification' in window) {
      granted = (await window.Notification.requestPermission()) === 'granted';
    }
    await setEnabled(granted);
    setStep(granted ? 'enabled' : 'denied');
  };

  return (
    <SignInGate>
      <Screen>
        {step === 'prefs' ? (
          <>
            <BackButton to="/account" />
            <PageTitle title="Stay up to date" subtitle="Choose whether to receive message and job updates." />
            <Button label="Enable notifications" onPress={() => setStep('ask')} />
            <Button
              variant="secondary"
              label="Keep notifications off"
              onPress={async () => {
                await setEnabled(false);
                setStep('denied');
              }}
            />
          </>
        ) : null}
        {step === 'ask' ? (
          <>
            <BackButton label="Back" />
            <PageTitle title="Allow notifications?" subtitle="Find will ask your device for permission to send alerts." />
            <Button label="Allow" onPress={requestPermission} />
            <Button
              variant="secondary"
              label="Decline"
              onPress={async () => {
                await setEnabled(false);
                setStep('denied');
              }}
            />
          </>
        ) : null}
        {step === 'enabled' ? (
          <>
            <BackButton to="/account" />
            <PageTitle title="Notifications enabled" subtitle="Message and job alerts are enabled." />
            <Button label="Done" onPress={() => router.navigate('/account')} />
            <Button
              variant="secondary"
              label="Turn off alerts"
              onPress={async () => {
                await setEnabled(false);
                setStep('denied');
              }}
            />
          </>
        ) : null}
        {step === 'denied' ? (
          <>
            <BackButton to="/account" />
            <PageTitle title="Notifications are off" subtitle="You will still see updates inside Find." />
            {Platform.OS !== 'web' ? (
              <Button variant="secondary" label="Open device settings" onPress={() => Linking.openSettings()} />
            ) : null}
            <Button label="Review preferences" onPress={() => setStep('prefs')} />
            <Button variant="secondary" label="Return to updates" onPress={() => router.navigate('/account/notifications')} />
          </>
        ) : null}
      </Screen>
    </SignInGate>
  );
}
