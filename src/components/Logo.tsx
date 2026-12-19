import { Pressable, StyleSheet, View } from 'react-native';
import Svg, { ClipPath, Defs, G, Path, Rect } from 'react-native-svg';

import { colors, fonts } from '@/theme/tokens';
import { Text } from './Text';

/** The rounded green search mark from "Brand / Find source logo". */
export function LogoMark({ size = 36 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="2 1 36 36" fill="none">
      <Defs>
        <ClipPath id="clip">
          <Rect width={36} height={36} x={2} y={1} />
        </ClipPath>
      </Defs>
      <G clipPath="url(#clip)">
        <Path
          d="M26 1H14C7.37258 1 2 6.37258 2 13V25C2 31.6274 7.37258 37 14 37H26C32.6274 37 38 31.6274 38 25V13C38 6.37258 32.6274 1 26 1Z"
          fill={colors.green}
        />
        <Path
          d="M26.5 19C26.5 22.5899 23.5899 25.5 20 25.5C16.4101 25.5 13.5 22.5899 13.5 19C13.5 15.4101 16.4101 12.5 20 12.5C23.5899 12.5 26.5 15.4101 26.5 19Z"
          strokeWidth={3}
          stroke={colors.cream}
        />
        <Path d="M23.1716 23.6716L28.8284 29.3284" strokeWidth={3} strokeLinecap="round" stroke={colors.yellow} />
      </G>
    </Svg>
  );
}

/** Logo lockup: mark + "find." wordmark (Bricolage Grotesque ExtraBold 24/30). */
export function Logo({ onPress, scale = 1 }: { onPress?: () => void; scale?: number }) {
  const content = (
    <View style={styles.row}>
      <LogoMark size={36 * scale} />
      <Text style={[styles.word, { fontSize: 24 * scale, lineHeight: 30 * scale }]}>
        find<Text style={[styles.word, { fontSize: 24 * scale, lineHeight: 30 * scale, color: colors.yellow }]}>.</Text>
      </Text>
    </View>
  );
  if (!onPress) return content;
  return (
    <Pressable accessibilityRole="link" accessibilityLabel="Find home" onPress={onPress} hitSlop={8}>
      {content}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 8, height: 44 },
  word: { fontFamily: fonts.display, color: colors.ink, letterSpacing: -0.6 },
});
