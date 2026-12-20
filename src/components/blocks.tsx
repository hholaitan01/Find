import { router, type Href } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { ActivityIndicator, Image, Pressable, StyleSheet, View, type ImageStyle, type StyleProp, type ViewStyle } from 'react-native';

import { publicPhotoUrl } from '@/lib/supabase';
import { colors, radius, space } from '@/theme/tokens';
import { Button } from './Button';
import { usePrefs } from '@/state/Preferences';
import { Text } from './Text';

const PHOTOS = {
  woodwork: require('../../assets/photos/woodwork.jpg'),
  tailor: require('../../assets/photos/tailor.jpg'),
  generator: require('../../assets/photos/generator.jpg'),
  plumbing: require('../../assets/photos/plumbing.jpg'),
  design: require('../../assets/photos/design.jpg'),
  electric: require('../../assets/photos/electric.jpg'),
} as const;

export type PhotoKey = keyof typeof PHOTOS;

/** Resolve an image reference: "asset:<key>" for bundled design photos, otherwise a storage path or URL. */
export function photoSource(image: string | null | undefined) {
  if (!image) return PHOTOS.woodwork;
  if (image.startsWith('asset:')) return PHOTOS[image.slice(6) as PhotoKey] ?? PHOTOS.woodwork;
  if (image.startsWith('http') || image.startsWith('file:') || image.startsWith('blob:')) return { uri: image };
  return { uri: publicPhotoUrl(image) };
}

export function Photo({
  image,
  height = 210,
  onPress,
  style,
  label,
}: {
  image: string | null | undefined;
  height?: number;
  onPress?: () => void;
  style?: StyleProp<ImageStyle>;
  label?: string;
}) {
  const { dataSaver } = usePrefs();
  const [loadedFor, setLoadedFor] = useState<string | null>(null);
  const source = photoSource(image);
  // With data saver on, remote photos wait for a tap. Bundled photos cost nothing and always show.
  const held = dataSaver && typeof source === 'object' && 'uri' in source && !source.uri.startsWith('file:') && !source.uri.startsWith('blob:') && loadedFor !== image;
  if (held) {
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Load photo${label ? `: ${label}` : ''}`}
        onPress={() => setLoadedFor(image ?? null)}
        style={[{ width: '100%', height, borderRadius: radius[12], backgroundColor: colors.line, alignItems: 'center', justifyContent: 'center' }, style as StyleProp<ViewStyle>]}>
        <Text variant="small" color="muted">
          Tap to load photo
        </Text>
      </Pressable>
    );
  }
  const img = (
    <Image
      source={source}
      accessibilityLabel={label}
      style={[{ width: '100%', height, borderRadius: radius[12], backgroundColor: colors.line }, style]}
      resizeMode="cover"
    />
  );
  return onPress ? (
    <Pressable accessibilityRole="imagebutton" accessibilityLabel={label} onPress={onPress}>
      {img}
    </Pressable>
  ) : (
    img
  );
}

/** "← Back" — 90 × 44 secondary control at the top of every inner screen. */
export function BackButton({ to, label, onPressOverride }: { to?: Href; label?: string; onPressOverride?: () => void }) {
  const { t } = usePrefs();
  const text = label ?? t(to === '/' ? 'home' : 'back');
  return (
    <Button
      size="sm"
      variant="secondary"
      label={`‹ ${text}`}
      accessibilityLabel={text}
      style={styles.back}
      onPress={() => {
        if (onPressOverride) onPressOverride();
        else if (to) router.navigate(to);
        else if (router.canGoBack()) router.back();
        else router.navigate('/');
      }}
    />
  );
}

/** Page title (H1) + subtitle, as used on every inner screen. */
export function PageTitle({ title, subtitle }: { title: string; subtitle?: string }) {
  return (
    <View style={styles.titleBlock}>
      <Text variant="title" accessibilityRole="header">
        {title}
      </Text>
      {subtitle ? (
        <Text variant="body" color="muted">
          {subtitle}
        </Text>
      ) : null}
    </View>
  );
}

export function SectionTitle({ children }: { children: ReactNode }) {
  return (
    <Text variant="heading" accessibilityRole="header" style={styles.section}>
      {children}
    </Text>
  );
}

type Tone = 'success' | 'error' | 'info' | 'warning';
const toneBg: Record<Tone, string> = {
  success: colors.greenLight,
  error: colors.redLight,
  info: colors.white,
  warning: colors.yellowLight,
};
const toneFg: Record<Tone, 'greenDark' | 'urgentText' | 'ink'> = { success: 'greenDark', error: 'urgentText', info: 'ink', warning: 'ink' };

/** Status panel (title + supporting line), e.g. "Account created", "Code not recognised". */
export function Notice({ title, body, tone = 'success', children }: { title: string; body?: string; tone?: Tone; children?: ReactNode }) {
  return (
    <View
      accessibilityRole={tone === 'error' ? 'alert' : 'summary'}
      style={[styles.notice, { backgroundColor: toneBg[tone] }, tone === 'info' && styles.bordered]}>
      <Text variant="label" color={toneFg[tone]}>
        {title}
      </Text>
      {body ? (
        <Text variant="small" color={tone === 'info' || tone === 'warning' ? 'muted' : toneFg[tone]}>
          {body}
        </Text>
      ) : null}
      {children}
    </View>
  );
}

export function Card({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[styles.card, style]}>{children}</View>;
}

export function Stat({ value, label }: { value: string; label: string }) {
  return (
    <View style={styles.stat}>
      <Text variant="label" numberOfLines={1}>
        {value}
      </Text>
      <Text variant="caption" color="muted" numberOfLines={1}>
        {label}
      </Text>
    </View>
  );
}

export function Row({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[styles.row, style]}>{children}</View>;
}

/** Label / value line used in summaries (job review, settings, public profile). */
export function InfoRow({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.info}>
      <Text variant="caption" color="muted">
        {label.toUpperCase()}
      </Text>
      <Text variant="label">{value}</Text>
    </View>
  );
}

export function Loading({ label = 'Loading…' }: { label?: string }) {
  return (
    <View style={styles.loading} accessibilityLabel={label}>
      <ActivityIndicator color={colors.green} />
      <Text variant="small" color="muted">
        {label}
      </Text>
    </View>
  );
}

export function ErrorState({ message, onRetry }: { message?: string; onRetry?: () => void }) {
  return (
    <View style={{ gap: space[16] }}>
      <Notice tone="error" title="Unable to load" body={message ?? 'Try again when your connection returns.'} />
      {onRetry ? <Button label="Try again" onPress={onRetry} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  back: { alignSelf: 'flex-start', width: 90, paddingHorizontal: 8 },
  titleBlock: { gap: space[16], paddingTop: space[4] },
  section: { marginTop: space[8] },
  notice: { borderRadius: radius[16], padding: space[16], gap: space[8] },
  bordered: { borderWidth: 1, borderColor: colors.line },
  card: { backgroundColor: colors.white, borderRadius: radius[24], borderWidth: 1, borderColor: colors.line, padding: space[16], gap: space[8] },
  stat: { flex: 1, backgroundColor: colors.white, borderRadius: radius[16], padding: space[12], gap: space[12], minHeight: 72 },
  row: { flexDirection: 'row', gap: space[12] },
  info: { gap: 2, paddingVertical: space[8], borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.line },
  loading: { alignItems: 'center', gap: space[8], paddingVertical: 32 },
});
