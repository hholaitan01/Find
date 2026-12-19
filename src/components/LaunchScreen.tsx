import { useEffect, useState } from 'react';
import { Animated, StyleSheet, View } from 'react-native';

import { colors, space } from '@/theme/tokens';
import { Logo } from './Logo';
import { Text } from './Text';

/** "Splash" frame: centred brand lockup, tagline and launch footer. */
export function LaunchScreen() {
  const [fade] = useState(() => new Animated.Value(0));
  useEffect(() => {
    Animated.timing(fade, { toValue: 1, duration: 500, useNativeDriver: true }).start();
  }, [fade]);
  return (
    <View style={styles.root} accessibilityLabel="Find is loading">
      <Animated.View style={[styles.lockup, { opacity: fade, transform: [{ scale: fade.interpolate({ inputRange: [0, 1], outputRange: [0.96, 1] }) }] }]}>
        <Logo scale={1.6} />
        <Text variant="display" center>
          Find the right person today.
        </Text>
      </Animated.View>
      <View style={styles.footer}>
        <View style={styles.accent} />
        <Text variant="caption" color="muted" style={styles.tracking}>
          LOCAL SERVICES. NEAR YOU.
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    ...StyleSheet.absoluteFill,
    backgroundColor: colors.cream,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 32,
  },
  lockup: { alignItems: 'center', gap: space[20], maxWidth: 326 },
  footer: { position: 'absolute', bottom: 56, alignItems: 'center', gap: space[12] },
  accent: { width: 48, height: 6, borderRadius: 3, backgroundColor: colors.yellow },
  tracking: { letterSpacing: 2 },
});
