import { Pressable, StyleSheet, View } from 'react-native';

import { colors } from '@/theme/tokens';
import { Text } from './Text';

type Props = { value: boolean; onChange: (v: boolean) => void; label?: string; description?: string };

/** Find / Toggle — 52 × 32 track, 24 px knob. Optional label row. */
export function Toggle({ value, onChange, label, description }: Props) {
  const knob = (
    <View style={[styles.track, { backgroundColor: value ? colors.green : colors.line }]}>
      <View style={[styles.knob, { left: value ? 24 : 4 }]} />
    </View>
  );
  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityState={{ checked: value }}
      accessibilityLabel={label}
      onPress={() => onChange(!value)}
      style={label ? styles.row : undefined}>
      {label ? (
        <View style={styles.text}>
          <Text variant="label">{label}</Text>
          {description ? (
            <Text variant="small" color="muted">
              {description}
            </Text>
          ) : null}
        </View>
      ) : null}
      {knob}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  track: { width: 52, height: 32, borderRadius: 16 },
  knob: { position: 'absolute', top: 4, width: 24, height: 24, borderRadius: 12, backgroundColor: colors.white },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: colors.white,
    borderRadius: 16,
    padding: 16,
  },
  text: { flex: 1, gap: 4 },
});
