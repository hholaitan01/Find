import { router } from 'expo-router';

import { Button } from '@/components/Button';
import { Screen } from '@/components/Screen';
import { SignInGate } from '@/components/SignInGate';
import { Text } from '@/components/Text';
import { BackButton, InfoRow, PageTitle, Photo, SectionTitle } from '@/components/blocks';
import { naira } from '@/lib/format';
import { useApp } from '@/state/AppState';

/** "Public profile" — how my business looks to customers, with its business settings. */
export default function MyPublicProfile() {
  const { myProvider: p } = useApp();
  if (!p) {
    return (
      <SignInGate>
        <Screen tab="business">
          <BackButton to="/business" />
          <PageTitle title="Welcome to Working" subtitle="Your first enquiries and profile views will appear here." />
          <Button label="Complete your profile" onPress={() => router.push('/onboarding/provider-setup')} />
        </Screen>
      </SignInGate>
    );
  }
  const photo = p.provider_photos?.slice().sort((a, b) => a.sort - b.sort)[0];
  return (
    <SignInGate>
      <Screen tab="business">
        <BackButton to="/business" />
        <PageTitle title={p.business_name} subtitle={p.categories?.name} />
        <Text variant="body">{p.about}</Text>
        <Text variant="label" color={p.available_now && !p.on_break ? 'greenDark' : 'muted'}>
          {p.on_break ? 'On a break' : p.available_now ? '✓ Available for work' : p.availability_note}
        </Text>
        <Text variant="small" color="muted">
          Replies in {p.reply_minutes} min{p.languages ? ` • ${p.languages}` : ''}
        </Text>
        {p.years_experience ? (
          <Text variant="small" color="muted">
            {p.years_experience} years
          </Text>
        ) : null}
        <SectionTitle>Past work</SectionTitle>
        {photo ? (
          <Photo image={photo.image} height={210} label={photo.title} />
        ) : (
          <Text variant="small" color="muted">
            No work photos yet.
          </Text>
        )}
        <Button label="Edit profile" onPress={() => router.push('/business/edit')} />
        <Button variant="secondary" label="Manage photos" onPress={() => router.push('/business/photos')} />
        <InfoRow label="Business location" value={p.location} />
        <InfoRow label="Service area" value={p.service_area} />
        <InfoRow label="Work mode" value={p.work_mode} />
        <InfoRow label="Working hours" value={p.working_hours} />
        <InfoRow label="Next available" value={p.next_available} />
        <InfoRow label="Pricing kind" value={p.pricing_kind} />
        <InfoRow label="Pricing rate" value={naira(p.starting_price)} />
        <InfoRow label="Call-out fee" value={p.call_out_fee} />
      </Screen>
    </SignInGate>
  );
}
