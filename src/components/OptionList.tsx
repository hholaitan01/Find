import { Check } from 'lucide-react-native';
import { View } from 'react-native';

import { colors, space } from '@/theme/tokens';
import { Button } from './Button';

type Option<T extends string> = { label: string; value: T; detail?: string };

/** A vertical list of 52 px choices; the selected one renders as Primary. */
export function OptionList<T extends string>({
  options,
  selected,
  onSelect,
}: {
  options: Option<T>[];
  selected?: T | null;
  onSelect: (v: T) => void;
}) {
  return (
    <View style={{ gap: space[16] }} accessibilityRole="radiogroup">
      {options.map((o) => {
        const isSel = o.value === selected;
        return (
          <Button
            key={o.value}
            label={o.label}
            detail={o.detail}
            align="start"
            variant={isSel ? 'primary' : 'outline'}
            icon={isSel ? <Check size={16} color={colors.white} /> : undefined}
            accessibilityLabel={`${o.label}${isSel ? ', selected' : ''}`}
            onPress={() => onSelect(o.value)}
          />
        );
      })}
    </View>
  );
}
