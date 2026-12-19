import { Text as RNText, type TextProps } from 'react-native';

import { colors, type ColorName, type TypeVariant, type } from '@/theme/tokens';

type Props = TextProps & {
  variant?: TypeVariant;
  color?: ColorName;
  center?: boolean;
};

export function Text({ variant = 'body', color = 'ink', center, style, ...rest }: Props) {
  return (
    <RNText
      {...rest}
      style={[type[variant], { color: colors[color] }, center && { textAlign: 'center' }, style]}
    />
  );
}
