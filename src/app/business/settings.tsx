import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

import { Button } from '@/components/Button';
import { Field } from '@/components/Field';
import { OptionList } from '@/components/OptionList';
import { Screen } from '@/components/Screen';
import { SignInGate } from '@/components/SignInGate';
import { Toggle } from '@/components/Toggle';
import { BackButton, Card, InfoRow, Notice, PageTitle, SectionTitle } from '@/components/blocks';
import { SETTINGS_OPTIONS, useUpdateMyProvider } from '@/lib/business';
import { LAGOS_AREAS, naira, parseNaira } from '@/lib/format';
import type { Provider } from '@/lib/types';
import { useApp } from '@/state/AppState';

type Section = 'home' | 'location' | 'area' | 'mode' | 'schedule' | 'pricing' | 'rate' | 'fee' | 'timeoff' | 'timeoff-confirm' | 'timeoff-saved' | 'saved';

/** "Business settings" and all of its sub-screens (location, area, mode, schedule, time off, pricing, saved). */
export default function BusinessSettings() {
  const { myProvider } = useApp();
  return (
    <SignInGate>
      {myProvider ? (
        <Settings p={myProvider} />
      ) : (
        <Screen tab="business">
          <BackButton to="/business" />
          <Notice tone="info" title="No business profile yet" body="Offer your services to set up hours, pricing and service areas." />
          <Button label="Offer your services" onPress={() => router.push('/onboarding/provider-setup')} />
        </Screen>
      )}
    </SignInGate>
  );
}

function Settings({ p }: { p: Provider }) {
  const params = useLocalSearchParams<{ edit?: string }>();
  const update = useUpdateMyProvider();
  const [section, setSection] = useState<Section>(params.edit === 'pricing' ? 'pricing' : 'home');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [customRate, setCustomRate] = useState('');

  const save = async (patch: Partial<Provider>, next: Section = 'saved') => {
    setBusy(true);
    setError(null);
    try {
      await update(patch);
      setSection(next);
    } catch {
      setError('Settings not saved. Check your connection and try again.');
    } finally {
      setBusy(false);
    }
  };

  const back = <Button variant="ghost" label="Back to settings" onPress={() => setSection('home')} />;
  const err = error ? <Notice tone="error" title="Not saved" body={error} /> : null;

  switch (section) {
    case 'location':
      return (
        <Screen tab="business">
          <PageTitle title="Business location" subtitle="Your business base is separate from your travel area." />
          {err}
          <OptionList selected={p.location} onSelect={(v) => save({ location: v })} options={LAGOS_AREAS.map((a) => ({ label: `${a}, Lagos`, value: `${a}, Lagos` }))} />
          {back}
        </Screen>
      );
    case 'area':
      return (
        <Screen tab="business">
          <PageTitle title="Where do you work?" subtitle="Set your travel area or offer remote services." />
          {err}
          <OptionList selected={p.service_area} onSelect={(v) => save({ service_area: v })} options={SETTINGS_OPTIONS.service_area.map((v) => ({ label: v, value: v }))} />
          {back}
        </Screen>
      );
    case 'mode':
      return (
        <Screen tab="business">
          <PageTitle title="How do you deliver services?" subtitle="Choose the work arrangement customers should see." />
          {err}
          <OptionList selected={p.work_mode} onSelect={(v) => save({ work_mode: v })} options={SETTINGS_OPTIONS.work_mode.map((v) => ({ label: v, value: v }))} />
          {back}
        </Screen>
      );
    case 'schedule':
      return (
        <Screen tab="business">
          <PageTitle title="Your working hours" subtitle="Customers see your hours and next opening." />
          {err}
          <OptionList selected={p.working_hours} onSelect={(v) => save({ working_hours: v }, 'schedule')} options={SETTINGS_OPTIONS.working_hours.map((v) => ({ label: v, value: v }))} />
          <SectionTitle>Next available</SectionTitle>
          <OptionList selected={p.next_available} onSelect={(v) => save({ next_available: v }, 'schedule')} options={SETTINGS_OPTIONS.next_available.map((v) => ({ label: v, value: v }))} />
          <Button label="Done" onPress={() => setSection('saved')} />
        </Screen>
      );
    case 'pricing':
      return (
        <Screen tab="business">
          <PageTitle title="Make your pricing clear" subtitle="Set a pricing basis and explain inspection or travel fees." />
          {err}
          <Card>
            <InfoRow label="Pricing basis" value={p.pricing_kind} />
            <InfoRow label="Rate" value={naira(p.starting_price)} />
            <InfoRow label="Inspection or travel" value={p.call_out_fee} />
          </Card>
          <OptionList selected={p.pricing_kind} onSelect={(v) => save({ pricing_kind: v }, 'rate')} options={SETTINGS_OPTIONS.pricing_kind.map((v) => ({ label: v, value: v }))} />
          <Button variant="secondary" label="Change rate" onPress={() => setSection('rate')} />
          <Button variant="secondary" label="Inspection and travel fees" onPress={() => setSection('fee')} />
          <Button label="Save pricing" onPress={() => setSection('saved')} />
        </Screen>
      );
    case 'rate': {
      const custom = parseNaira(customRate);
      return (
        <Screen tab="business">
          <PageTitle title="Set your rate" subtitle={`${p.pricing_kind} shown on your profile.`} />
          {err}
          <OptionList
            selected={String(p.starting_price)}
            onSelect={(v) => save({ starting_price: Number(v) }, 'pricing')}
            options={SETTINGS_OPTIONS.starting_price.map((v) => ({ label: naira(v), value: String(v) }))}
          />
          <Field label="Or enter an amount" keyboardType="number-pad" placeholder="e.g. 20000" value={customRate} onChangeText={setCustomRate} />
          <Button
            label={custom ? `Use ${naira(custom)}` : 'Use this amount'}
            variant={custom ? 'primary' : 'disabled'}
            loading={busy}
            onPress={() => custom && save({ starting_price: custom }, 'pricing')}
          />
          {p.pricing_kind === 'Fixed quote' ? (
            <Notice tone="info" title="Fixed quote" body="Confirm the final scope in a written job agreement before work starts." />
          ) : null}
          <Button variant="ghost" label="Back to pricing" onPress={() => setSection('pricing')} />
        </Screen>
      );
    }
    case 'fee':
      return (
        <Screen tab="business">
          <PageTitle title="Inspection and travel fees" subtitle="Customers should know any visit fee before booking." />
          {err}
          <OptionList selected={p.call_out_fee} onSelect={(v) => save({ call_out_fee: v }, 'pricing')} options={SETTINGS_OPTIONS.call_out_fee.map((v) => ({ label: v, value: v }))} />
          <Button variant="ghost" label="Back to pricing" onPress={() => setSection('pricing')} />
        </Screen>
      );
    case 'timeoff':
      return (
        <Screen tab="business">
          <PageTitle title="Take a temporary break" subtitle="Pause availability while keeping your profile and messages." />
          <Notice tone="info" title="During your break" body="Availability and urgent-job acceptance turn off. Customers can still message you." />
          <SectionTitle>Back on</SectionTitle>
          <OptionList
            selected={p.next_available}
            onSelect={(v) => {
              update({ next_available: v }).catch(() => undefined);
            }}
            options={SETTINGS_OPTIONS.next_available.filter((v) => v !== 'Today').map((v) => ({ label: v, value: v }))}
          />
          <Button label="Continue" onPress={() => setSection('timeoff-confirm')} />
          {back}
        </Screen>
      );
    case 'timeoff-confirm':
      return (
        <Screen tab="business">
          <PageTitle title="Pause your availability?" subtitle={`Next available: ${p.next_available}.`} />
          {err}
          <Button label="Start my break" loading={busy} onPress={() => save({ on_break: true, available_now: false, takes_urgent: false }, 'timeoff-saved')} />
          <Button variant="secondary" label="Cancel" onPress={() => setSection('home')} />
        </Screen>
      );
    case 'timeoff-saved':
      return (
        <Screen tab="business">
          <PageTitle title="You’re on a break" subtitle="Your profile stays visible. New availability is paused." />
          <Notice tone="warning" title="Back on" body={p.next_available} />
          <Button label="Back to dashboard" onPress={() => router.navigate('/business')} />
          <Button variant="secondary" label="Resume work now" loading={busy} onPress={() => save({ on_break: false, available_now: true }, 'home')} />
        </Screen>
      );
    case 'saved':
      return (
        <Screen tab="business">
          <PageTitle title="Settings saved" subtitle="Your dashboard and public profile use these choices." />
          <Card>
            <InfoRow label="Service area" value={p.service_area} />
            <InfoRow label="Hours" value={p.working_hours} />
            <InfoRow label={p.pricing_kind} value={naira(p.starting_price)} />
          </Card>
          <Button label="View my public profile" onPress={() => router.push({ pathname: '/provider/[slug]', params: { slug: p.slug } })} />
          <Button variant="secondary" label="Back to settings" onPress={() => setSection('home')} />
        </Screen>
      );
    default:
      return (
        <Screen tab="business">
          <BackButton to="/business" />
          <PageTitle title="Business settings" subtitle="Service areas, working hours and pricing." />
          {err}
          <Button variant="outline" align="start" label={p.location} detail="Business location" onPress={() => setSection('location')} />
          <Button variant="outline" align="start" label={p.service_area} detail="Service area" onPress={() => setSection('area')} />
          <Button variant="outline" align="start" label={p.work_mode} detail="Work mode" onPress={() => setSection('mode')} />
          <Button variant="outline" align="start" label={p.working_hours} detail="Hours" onPress={() => setSection('schedule')} />
          <Button variant="outline" align="start" label={p.next_available} detail="Next opening" onPress={() => setSection('schedule')} />
          <Button variant="outline" align="start" label={`${p.pricing_kind} • ${naira(p.starting_price)}`} detail="Pricing" onPress={() => setSection('pricing')} />
          <Toggle
            label="Profile published"
            description="When off, customers can’t find your profile."
            value={p.published}
            onChange={(v) => save({ published: v }, 'home')}
          />
          {p.on_break ? (
            <Button variant="secondary" label="Resume work" loading={busy} onPress={() => save({ on_break: false, available_now: true }, 'home')} />
          ) : (
            <Button variant="secondary" label="Take a temporary break" onPress={() => setSection('timeoff')} />
          )}
          <Button variant="ghost" label="Back to dashboard" onPress={() => router.navigate('/business')} />
        </Screen>
      );
  }
}
