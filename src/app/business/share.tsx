import { router } from 'expo-router';
import { useState } from 'react';
import { Platform, Share, View } from 'react-native';

import { Button } from '@/components/Button';
import { QrCode } from '@/components/QrCode';
import { Screen } from '@/components/Screen';
import { SignInGate } from '@/components/SignInGate';
import { Text } from '@/components/Text';
import { BackButton, Card, Notice, PageTitle } from '@/components/blocks';
import { profileLink } from '@/lib/insights';
import { useApp } from '@/state/AppState';
import { space } from '@/theme/tokens';

/** Share your profile link, or show a QR code customers can scan. */
export default function ShareProfile() {
  const { myProvider: p } = useApp();
  const [copied, setCopied] = useState(false);
  if (!p) {
    return (
      <SignInGate>
        <Screen>
          <BackButton to="/business" />
          <PageTitle title="No business yet" subtitle="List your service to get a link you can share." />
          <Button label="List my service" onPress={() => router.push('/onboarding/provider-setup')} />
        </Screen>
      </SignInGate>
    );
  }
  const link = profileLink(p.slug);
  const message = `Book ${p.business_name} on Find: ${link}`;
  return (
    <SignInGate>
      <Screen>
        <BackButton to="/business" />
        <PageTitle title="Share your profile" subtitle="Put it on your WhatsApp status, flyers or your shop front." />
        <Card style={{ alignItems: 'center', gap: space[12] }}>
          <QrCode value={link} />
          <View style={{ alignItems: 'center' }}>
            <Text variant="label">{p.business_name}</Text>
            <Text variant="small" color="muted" selectable>
              {link}
            </Text>
          </View>
        </Card>
        <Button label="Share link" onPress={() => Share.share({ message, url: link })} />
        {Platform.OS === 'web' ? (
          <Button
            variant="secondary"
            label={copied ? 'Link copied' : 'Copy link'}
            onPress={async () => {
              await navigator.clipboard?.writeText(link);
              setCopied(true);
            }}
          />
        ) : null}
        <Notice tone="info" title="Reviews from your own customers count" body="Customers who book through your link can review you after the job, which helps you rank higher nearby." />
      </Screen>
    </SignInGate>
  );
}
