import { router, useLocalSearchParams } from 'expo-router';
import { Phone } from 'lucide-react-native';
import { useState } from 'react';
import { Linking } from 'react-native';

import { Button } from '@/components/Button';
import { Screen } from '@/components/Screen';
import { Text } from '@/components/Text';
import { BackButton, Loading, Notice, PageTitle } from '@/components/blocks';
import { useProvider } from '@/lib/api';
import { useMessageProvider } from '@/lib/contact';
import { colors } from '@/theme/tokens';

/** "Call / <provider>" and "Calling / <provider>". */
export default function Call() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const provider = useProvider(slug);
  const contact = useMessageProvider();
  const [calling, setCalling] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const p = provider.data;

  if (!p) {
    return (
      <Screen>
        <BackButton />
        <Loading />
      </Screen>
    );
  }

  // Sample listings (no owner yet) carry placeholder numbers that must never be dialled.
  const sample = !p.owner_id || !p.phone;
  const number = p.phone || '+234 800 000 0000';

  const dial = async () => {
    setError(null);
    if (sample) {
      setCalling(true);
      return;
    }
    const url = `tel:${number.replace(/[^+\d]/g, '')}`;
    try {
      await Linking.openURL(url);
      setCalling(true);
    } catch {
      setError('This device can’t place calls. Copy the number or send a message instead.');
    }
  };

  if (calling) {
    return (
      <Screen>
        <BackButton label="Back" />
        <PageTitle title={sample ? 'Calling…' : 'Call started'} subtitle={`${p.business_name}${sample ? ' • Sample listing' : ''}`} />
        <Notice
          tone="info"
          title={sample ? 'Sample call' : 'Your phone app is open'}
          body={sample ? 'This sample listing has no real phone number, so no call is placed.' : 'Agree the scope, price and timing before work starts.'}
        />
        <Button label="Message instead" loading={contact.busy} onPress={() => contact.message(p.id)} />
        <Button variant="secondary" label="Back to profile" onPress={() => router.back()} />
      </Screen>
    );
  }

  return (
    <Screen>
      <BackButton />
      <PageTitle title={`Call ${p.business_name}`} subtitle="Phone details" />
      <Notice
        tone="info"
        title={number}
        body={sample ? 'Sample number. No telephone call is placed.' : `Usually replies in ~${p.reply_minutes} min.`}
      />
      <Text variant="body" color="muted">
        Agree the scope, price and timing before work starts.
      </Text>
      {error ? <Notice tone="error" title="Unable to call" body={error} /> : null}
      <Button label="Call now" icon={<Phone size={16} color={colors.white} />} onPress={dial} />
      <Button variant="secondary" label="Send a message" loading={contact.busy} onPress={() => contact.message(p.id)} />
      <Button variant="ghost" label="Back to profile" onPress={() => router.back()} />
    </Screen>
  );
}
