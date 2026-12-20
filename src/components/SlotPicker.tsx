import { Pressable, StyleSheet, View } from 'react-native';

import { useFreeSlots, type Availability } from '@/lib/slots';
import type { Provider } from '@/lib/types';
import { colors, radius, space } from '@/theme/tokens';
import { Text } from './Text';
import { Loading } from './blocks';

/** Real free times for a provider, grouped by day. */
export function SlotPicker({
  provider,
  selected,
  onSelect,
}: {
  provider: Pick<Provider, 'id'> & { availability?: Availability | null };
  selected?: string | null;
  onSelect: (label: string, at: Date) => void;
}) {
  const q = useFreeSlots(provider);
  if (q.isLoading) return <Loading label="Checking free times" />;
  if (!q.data?.length) {
    return (
      <Text variant="small" color="muted">
        No free times in the next 7 days. Message the provider to agree one.
      </Text>
    );
  }
  return (
    <View style={{ gap: space[16] }}>
      {q.data.map((d) => (
        <View key={d.day} style={{ gap: space[8] }}>
          <Text variant="label">{d.day}</Text>
          <View style={styles.wrap}>
            {d.slots.map((s) => {
              const on = s.label === selected;
              return (
                <Pressable
                  key={s.label}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: on }}
                  accessibilityLabel={s.label}
                  onPress={() => onSelect(s.label, s.at)}
                  style={[styles.slot, on && styles.on]}>
                  <Text variant="label" color={on ? 'white' : 'ink'}>
                    {s.label.split(', ')[1]}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: space[8] },
  slot: { minWidth: 76, alignItems: 'center', paddingVertical: 10, borderRadius: radius[12], backgroundColor: colors.white, borderWidth: 1, borderColor: colors.line },
  on: { backgroundColor: colors.green, borderColor: colors.green },
});
