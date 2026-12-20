import { StyleSheet, View } from 'react-native';

import { badgesFor, useTopRated } from '@/lib/insights';
import type { Provider } from '@/lib/types';
import { colors, radius, space } from '@/theme/tokens';
import { Text } from './Text';

/** Earned trust badges: Top rated in {area}, ID verified, Replies in minutes, 100+ jobs. */
export function Badges({ provider, skip = [] }: { provider: Provider; skip?: string[] }) {
  const top = useTopRated().data;
  const list = badgesFor(provider, top).filter((b) => !skip.includes(b));
  if (!list.length) return null;
  return (
    <View style={styles.row}>
      {list.map((b) => (
        <View key={b} style={styles.badge}>
          <Text variant="caption" color="greenDark">
            {b}
          </Text>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: space[4] },
  badge: { backgroundColor: colors.greenLight, borderRadius: radius.full, paddingHorizontal: 10, paddingVertical: 4 },
});
