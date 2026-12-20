import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

import { Button } from '@/components/Button';
import { OptionList } from '@/components/OptionList';
import { Screen } from '@/components/Screen';
import { SignInGate } from '@/components/SignInGate';
import { Text } from '@/components/Text';
import { HOURS_AVAILABILITY } from '@/lib/slots';
import { BackButton, Card, InfoRow, Notice, PageTitle, SectionTitle } from '@/components/blocks';
import { SETTINGS_OPTIONS, useUpdateMyProvider } from '@/lib/business';
import { naira } from '@/lib/format';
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
          <PageTitle title="Welcome to Working" subtitle="Your first enquiries and profile views will appear here." />
          <Button label="Complete your profile" onPress={() => router.push('/onboarding/provider-setup')} />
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

  const cancel = (to: Section = 'home') => <Button variant="ghost" label="Cancel" onPress={() => setSection(to)} />;
  const backTo = (to: Section) => <BackButton label="Back" onPressOverride={() => setSection(to)} />;
  const err = error ? <Notice tone="error" title="Not saved" body={error} /> : null;
  const current = (v: string) => <Text variant="label">{v}</Text>;
  const opts = (list: readonly string[]) => list.map((v) => ({ label: v, value: v }));

  switch (section) {
    case 'location':
      return (
        <Screen tab="business">
          {backTo('home')}
          <PageTitle title="Business location" subtitle="Your business base is separate from your travel area." />
          {err}
          {current(p.location)}
          <OptionList selected={p.location} onSelect={(v) => save({ location: v })} options={opts(SETTINGS_OPTIONS.location)} />
          {cancel()}
        </Screen>
      );
    case 'area':
      return (
        <Screen tab="business">
          {backTo('home')}
          <PageTitle title="Where do you work?" subtitle="Set your travel area or offer remote services." />
          {err}
          {current(p.service_area)}
          <OptionList selected={p.service_area} onSelect={(v) => save({ service_area: v })} options={opts(SETTINGS_OPTIONS.service_area)} />
          {cancel()}
        </Screen>
      );
    case 'mode':
      return (
        <Screen tab="business">
          {backTo('home')}
          <PageTitle title="How do you deliver services?" subtitle="Choose the work arrangement customers should see." />
          {err}
          {current(p.work_mode)}
          <OptionList selected={p.work_mode} onSelect={(v) => save({ work_mode: v })} options={opts(SETTINGS_OPTIONS.work_mode)} />
          {cancel()}
        </Screen>
      );
    case 'schedule':
      return (
        <Screen tab="business">
          {backTo('home')}
          <PageTitle title="Your working hours" subtitle="Customers see your hours and next opening." />
          {err}
          {current(p.working_hours)}
          <OptionList selected={p.working_hours} onSelect={(v) => save({ working_hours: v, availability: HOURS_AVAILABILITY[v] ?? p.availability }, 'schedule')} options={opts(SETTINGS_OPTIONS.working_hours)} />
          <SectionTitle>Next available</SectionTitle>
          {current(p.next_available)}
          <OptionList selected={p.next_available} onSelect={(v) => save({ next_available: v }, 'schedule')} options={opts(SETTINGS_OPTIONS.next_available)} />
          <Button label="Done" onPress={() => setSection('saved')} />
        </Screen>
      );
    case 'pricing':
      return (
        <Screen tab="business">
          {backTo('home')}
          <PageTitle title="Make your pricing clear" subtitle="Set a pricing basis and explain inspection or travel fees." />
          {err}
          <Card>
            <InfoRow label="Pricing basis" value={p.pricing_kind} />
            <InfoRow label="Rate" value={naira(p.starting_price)} />
            <InfoRow label="Inspection or travel" value={p.call_out_fee} />
          </Card>
          <OptionList selected={p.pricing_kind} onSelect={(v) => save({ pricing_kind: v }, 'rate')} options={opts(SETTINGS_OPTIONS.pricing_kind)} />
          <Button variant="secondary" label="Edit inspection fee" onPress={() => setSection('fee')} />
          <Button label="Done" onPress={() => setSection('saved')} />
        </Screen>
      );
    case 'rate':
      return (
        <Screen tab="business">
          {backTo('pricing')}
          <PageTitle title="Set your rate" subtitle="Choose an amount for the selected pricing basis." />
          {err}
          {current(p.pricing_kind)}
          {current(naira(p.starting_price))}
          <OptionList
            selected={String(p.starting_price)}
            onSelect={(v) => save({ starting_price: Number(v) }, 'pricing')}
            options={SETTINGS_OPTIONS.starting_price.map((v) => ({ label: naira(v), value: String(v) }))}
          />
          {p.pricing_kind === 'Fixed quote' ? (
            <Notice tone="info" title="Fixed quote" body="Confirm the final scope in a written job agreement before work starts." />
          ) : null}
          {cancel('pricing')}
        </Screen>
      );
    case 'fee':
      return (
        <Screen tab="business">
          {backTo('pricing')}
          <PageTitle title="Inspection and travel fees" subtitle="Customers should know any visit fee before booking." />
          {err}
          <OptionList
            selected={p.call_out_fee}
            onSelect={(v) => save({ call_out_fee: v }, 'pricing')}
            options={opts(SETTINGS_OPTIONS.callOutFees(p.location))}
          />
          {cancel('pricing')}
        </Screen>
      );
    case 'timeoff':
      return (
        <Screen tab="business">
          {backTo('home')}
          <PageTitle title="Take a temporary break" subtitle="Pause availability while keeping your profile and messages." />
          <Notice tone="info" title="During your break" body="Availability and urgent-job acceptance will turn off." />
          <Button label="Pause until next Monday" onPress={() => setSection('timeoff-confirm')} />
          <Button variant="secondary" label="Keep working" onPress={() => setSection('home')} />
        </Screen>
      );
    case 'timeoff-confirm':
      return (
        <Screen tab="business">
          {backTo('timeoff')}
          <PageTitle title="Pause your availability?" subtitle="Next available: next Monday at 09:00." />
          {err}
          <Button
            label="Confirm break"
            loading={busy}
            onPress={() =>
              save({ on_break: true, available_now: false, takes_urgent: false, next_available: 'Next Monday, 09:00' }, 'timeoff-saved')
            }
          />
          {cancel()}
        </Screen>
      );
    case 'timeoff-saved':
      return (
        <Screen tab="business">
          {backTo('home')}
          <PageTitle title="You’re on a break" subtitle="Your profile stays visible. New availability is paused." />
          {current(p.next_available)}
          <Button label="Back to dashboard" onPress={() => router.navigate('/business')} />
          <Button
            variant="secondary"
            label="Resume work now"
            loading={busy}
            onPress={() => save({ on_break: false, available_now: true, next_available: 'Tomorrow, 10:00' }, 'home')}
          />
        </Screen>
      );
    case 'saved':
      return (
        <Screen tab="business">
          {backTo('home')}
          <PageTitle title="Settings saved" subtitle="Your dashboard and public profile use these choices." />
          <Card>
            <InfoRow label="Service area" value={p.service_area} />
            <InfoRow label="Hours" value={p.working_hours} />
            <InfoRow label={p.pricing_kind} value={naira(p.starting_price)} />
          </Card>
          <Button label="View public profile" onPress={() => router.push('/business/profile')} />
          <Button variant="secondary" label="Back to settings" onPress={() => setSection('home')} />
        </Screen>
      );
    default: {
      const row = (label: string, value: string, edit: string, to: Section) => (
        <Card>
          <InfoRow label={label} value={value} />
          <Button size="sm" variant="secondary" label={edit} onPress={() => setSection(to)} />
        </Card>
      );
      return (
        <Screen tab="business">
          <BackButton to="/business" />
          <PageTitle title="Business settings" subtitle="Service areas, working hours and pricing." />
          {err}
          {row('Business location', p.location, 'Edit business location', 'location')}
          {row('Service area', p.service_area, 'Edit service area', 'area')}
          {row('Work mode', p.work_mode, 'Edit work mode', 'mode')}
          {row('Hours', p.working_hours, 'Edit hours', 'schedule')}
          {row('Next opening', p.next_available, 'Edit next opening', 'schedule')}
          {row('Pricing', p.pricing_kind, 'Edit pricing', 'pricing')}
          <Card>
            <InfoRow label="Payouts" value="Bank account for payments through Find" />
            <Button size="sm" variant="secondary" label="Manage payouts" onPress={() => router.push('/business/payouts')} />
          </Card>
          {p.on_break ? (
            <Button
              variant="secondary"
              label="Resume work now"
              loading={busy}
              onPress={() => save({ on_break: false, available_now: true, next_available: 'Tomorrow, 10:00' }, 'home')}
            />
          ) : (
            <Button variant="secondary" label="Temporary break" onPress={() => setSection('timeoff')} />
          )}
          <Button variant="ghost" label="Back to dashboard" onPress={() => router.navigate('/business')} />
        </Screen>
      );
    }
  }
}
