import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Button } from '@/components/Button';
import { Field } from '@/components/Field';
import { Screen } from '@/components/Screen';
import { SignInGate } from '@/components/SignInGate';
import { Text } from '@/components/Text';
import { Toggle } from '@/components/Toggle';
import { BackButton, Notice, PageTitle, SectionTitle } from '@/components/blocks';
import { useCategories } from '@/lib/api';
import { parseNaira } from '@/lib/format';
import { supabase } from '@/lib/supabase';
import { useApp } from '@/state/AppState';
import { colors, radius, space } from '@/theme/tokens';

/** "Get quotes": one request, sent to up to 10 nearby providers of that service. */
export default function NewQuoteRequest() {
  const params = useLocalSearchParams<{ category?: string; urgent?: string }>();
  return (
    <SignInGate>
      <Form initialCategory={params.category} initialUrgent={params.urgent === '1'} />
    </SignInGate>
  );
}

function Form({ initialCategory, initialUrgent }: { initialCategory?: string; initialUrgent: boolean }) {
  const { userId, location, origin } = useApp();
  const categories = useCategories().data ?? [];
  const [category, setCategory] = useState<string | null>(initialCategory ?? null);
  const [description, setDescription] = useState('');
  const [urgent, setUrgent] = useState(initialUrgent);
  const [budget, setBudget] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showAll, setShowAll] = useState(false);
  const shown = showAll || !category ? categories : categories.filter((c) => c.slug === category);

  const send = async () => {
    if (!userId || !category) return;
    setBusy(true);
    setError(null);
    const { data, error } = await supabase
      .from('quote_requests')
      .insert({ seeker_id: userId, category_slug: category, description: description.trim(), location, lat: origin.lat, lng: origin.lng, urgent, budget: parseNaira(budget) })
      .select('id')
      .single();
    setBusy(false);
    if (error) setError('Not sent. Check your connection and try again.');
    else router.replace({ pathname: '/quotes/[id]', params: { id: data.id } });
  };

  return (
    <Screen>
      <BackButton />
      <PageTitle title="Get quotes" subtitle="Describe the job once. Up to 10 nearby providers reply with a price and a time." />

      <SectionTitle>Service</SectionTitle>
      <View style={styles.wrap}>
        {shown.map((c) => (
          <Pressable
            key={c.slug}
            accessibilityRole="radio"
            accessibilityState={{ selected: c.slug === category }}
            onPress={() => {
              setCategory(c.slug);
              setShowAll(false);
            }}
            style={[styles.pill, c.slug === category && styles.pillOn]}>
            <Text variant="label" color={c.slug === category ? 'white' : 'ink'}>
              {c.name}
            </Text>
          </Pressable>
        ))}
        {category && !showAll ? (
          <Pressable accessibilityRole="button" onPress={() => setShowAll(true)} style={styles.pill}>
            <Text variant="label" color="greenDark">
              Change
            </Text>
          </Pressable>
        ) : null}
      </View>

      <Field
        label="What do you need done?"
        placeholder="e.g. 7.5kVA generator won’t start, it was fine yesterday"
        multiline
        value={description}
        onChangeText={setDescription}
        state={description && description.trim().length < 10 ? 'error' : 'default'}
        hint={description && description.trim().length < 10 ? 'Add a few more details.' : undefined}
      />
      <Field label="Budget (optional)" placeholder="Enter an amount" keyboardType="number-pad" value={budget} onChangeText={setBudget} />
      <Toggle label="I need this today" description="Only providers who take same-day jobs are asked, and quotes close in 6 hours." value={urgent} onChange={setUrgent} />
      <Notice tone="info" title={`Near ${location}`} body="Providers within 15 km are asked, nearest and verified first." />
      {error ? <Notice tone="error" title="Not sent" body={error} /> : null}
      <Button
        variant={urgent ? 'urgent' : 'primary'}
        label="Send to nearby providers"
        disabled={!category || description.trim().length < 10}
        loading={busy}
        onPress={send}
      />
      <Button variant="ghost" label="Cancel" onPress={() => router.back()} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: space[8] },
  pill: { paddingHorizontal: space[16], paddingVertical: 10, borderRadius: radius.full, backgroundColor: colors.white, borderWidth: 1, borderColor: colors.line },
  pillOn: { backgroundColor: colors.green, borderColor: colors.green },
});
