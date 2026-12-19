import type { ComponentProps } from 'react';
import { StyleSheet, TextInput, View, type StyleProp, type TextInputProps, type ViewStyle } from 'react-native';

import { colors, fonts, radius, space } from '@/theme/tokens';
import { Text } from './Text';

type Props = TextInputProps & {
  ref?: ComponentProps<typeof TextInput>['ref'];
  label?: string;
  state?: 'default' | 'error' | 'success';
  hint?: string;
  containerStyle?: StyleProp<ViewStyle>;
};

/** Find / Field — Default, Filled, Error and Success states. */
export function Field({ label, state = 'default', hint, style, containerStyle, multiline, ref, ...rest }: Props) {
  const filled = !!rest.value;
  return (
    <View style={[styles.wrap, containerStyle]}>
      {label ? <Text variant="label">{label}</Text> : null}
      <TextInput
        ref={ref}
        placeholderTextColor={colors.muted}
        accessibilityLabel={label}
        multiline={multiline}
        {...rest}
        style={[
          styles.input,
          multiline && styles.multiline,
          state === 'error' && styles.error,
          state === 'success' && styles.success,
          {
            color:
              state === 'error' ? colors.urgentText : state === 'success' ? colors.greenDark : filled ? colors.ink : colors.muted,
          },
          style,
        ]}
      />
      {hint ? (
        <Text variant="small" color={state === 'error' ? 'urgentText' : 'muted'}>
          {hint}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: space[8] },
  input: {
    minHeight: 56,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.white,
    borderRadius: radius[16],
    paddingHorizontal: space[16],
    paddingVertical: space[12],
    fontFamily: fonts.semibold,
    fontSize: 14,
    lineHeight: 20,
  },
  multiline: { minHeight: 112, textAlignVertical: 'top' },
  error: { backgroundColor: colors.redLight, borderColor: colors.red },
  success: { backgroundColor: colors.greenLight },
});
