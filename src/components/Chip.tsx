import { Pressable, StyleSheet, type StyleProp, type ViewStyle } from 'react-native';

import { colors, radius, space } from '@/theme/tokens';
import { Text } from './Text';

type Props = {
  label: string;
  state?: 'default' | 'selected' | 'urgent';
  onPress?: () => void;
  style?: StyleProp<ViewStyle>;
};

/** Find / Chip — Default, Selected and Urgent. */
export function Chip({ label, state = 'default', onPress, style }: Props) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: state === 'selected' }}
      onPress={onPress}
      style={({ pressed }) => [
        styles.chip,
        state === 'selected' && { backgroundColor: colors.green },
        state === 'urgent' && { backgroundColor: colors.redLight },
        pressed && { opacity: 0.85 },
        style,
      ]}>
      <Text
        variant="label"
        numberOfLines={1}
        color={state === 'selected' ? 'white' : state === 'urgent' ? 'urgentText' : 'muted'}>
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  chip: {
    height: 44,
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.full,
    backgroundColor: colors.white,
    paddingHorizontal: space[16],
  },
});
