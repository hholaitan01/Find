import type { ReactNode } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { colors, radius, space } from '@/theme/tokens';
import { Text } from './Text';

export type ButtonVariant = 'primary' | 'secondary' | 'urgent' | 'disabled' | 'ghost' | 'outline';

type Props = {
  label: string;
  onPress?: () => void;
  variant?: ButtonVariant;
  loading?: boolean;
  /** 52 (default, full width actions) or 44 (compact: back, header mode, chips row). */
  size?: 'md' | 'sm';
  icon?: ReactNode;
  /** Trailing detail, e.g. a selected value in a settings row. */
  detail?: string;
  align?: 'center' | 'start';
  style?: StyleProp<ViewStyle>;
  accessibilityLabel?: string;
  disabled?: boolean;
};

const bg: Record<ButtonVariant, string> = {
  primary: colors.green,
  secondary: colors.greenLight,
  urgent: colors.urgentControl,
  disabled: colors.line,
  ghost: 'transparent',
  outline: colors.white,
};

const fg: Record<ButtonVariant, keyof typeof colors> = {
  primary: 'white',
  secondary: 'greenDark',
  urgent: 'white',
  disabled: 'muted',
  ghost: 'greenDark',
  outline: 'ink',
};

/** Find / Button — Primary, Secondary, Urgent, Disabled and Loading states. */
export function Button({
  label,
  onPress,
  variant = 'primary',
  loading,
  size = 'md',
  icon,
  detail,
  align = 'center',
  style,
  accessibilityLabel,
  disabled,
}: Props) {
  const isDisabled = disabled || variant === 'disabled';
  const v: ButtonVariant = disabled ? 'disabled' : variant;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ disabled: isDisabled, busy: loading }}
      disabled={isDisabled || loading}
      onPress={onPress}
      style={({ pressed }) => [
        styles.base,
        { height: size === 'md' ? 52 : 44, backgroundColor: bg[v] },
        align === 'start' && styles.start,
        v === 'outline' && styles.outline,
        pressed && !isDisabled && { opacity: 0.85 },
        style,
      ]}>
      {loading ? <ActivityIndicator color={colors[fg[v]]} size="small" /> : icon}
      <Text variant="label" color={fg[v]} numberOfLines={1} style={align === 'start' && styles.flex}>
        {loading ? 'Please wait…' : label}
      </Text>
      {detail ? (
        <View style={styles.detail}>
          <Text variant="small" color={v === 'primary' ? 'white' : 'muted'} numberOfLines={1}>
            {detail}
          </Text>
        </View>
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: space[8],
    borderRadius: radius[16],
    paddingHorizontal: space[16],
  },
  start: { justifyContent: 'flex-start' },
  outline: { borderWidth: 1, borderColor: colors.line },
  flex: { flex: 1 },
  detail: { maxWidth: '55%' },
});
