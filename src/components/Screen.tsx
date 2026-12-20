import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import type { ComponentProps, ReactNode } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  RefreshControl,
  ScrollView,
  StyleSheet,
  View,
  useWindowDimensions,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useApp } from '@/state/AppState';
import { usePrefs } from '@/state/Preferences';
import { colors, CONTENT_MAX_WIDTH, space } from '@/theme/tokens';
import { BottomNav, type Tab } from './BottomNav';
import { Button } from './Button';
import { Logo } from './Logo';

type Props = {
  children: ReactNode;
  tab?: Tab;
  /** Content pinned above the bottom navigation (e.g. persistent contact actions, composer). */
  footer?: ReactNode;
  scroll?: boolean;
  refreshing?: boolean;
  onRefresh?: () => void;
  scrollRef?: ComponentProps<typeof ScrollView>['ref'];
  /** Hide the Hiring / Working switch. */
  hideMode?: boolean;
  wide?: boolean;
};

export function Header({ hideMode }: { hideMode?: boolean }) {
  const { mode, setMode } = useApp();
  const { t } = usePrefs();
  return (
    <View style={styles.header}>
      <Logo
        onPress={() => {
          setMode('hiring');
          router.navigate('/');
        }}
      />
      {hideMode ? null : (
        <View style={styles.mode} accessibilityRole="tablist">
          <Button
            size="sm"
            label={t('mode.hiring')}
            variant={mode === 'hiring' ? 'primary' : 'secondary'}
            style={styles.modeBtn}
            onPress={() => {
              setMode('hiring');
              router.navigate('/');
            }}
          />
          <Button
            size="sm"
            label={t('mode.working')}
            variant={mode === 'working' ? 'primary' : 'secondary'}
            style={styles.modeBtn}
            onPress={() => {
              setMode('working');
              router.navigate('/business');
            }}
          />
        </View>
      )}
    </View>
  );
}

/** Standard Find mobile frame: status area, header, scrollable content, bottom navigation. */
export function Screen({ children, tab, footer, scroll = true, refreshing, onRefresh, scrollRef, hideMode, wide }: Props) {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const maxWidth = wide && width >= 900 ? 1040 : CONTENT_MAX_WIDTH;

  const body = (
    <View style={[styles.content, { maxWidth }]}>{children}</View>
  );

  return (
    <View style={[styles.root, { paddingTop: insets.top + 8 }]}>
      <StatusBar style="dark" />
      <View style={[styles.headerWrap, { maxWidth: Math.max(maxWidth, CONTENT_MAX_WIDTH) }]}>
        <Header hideMode={hideMode} />
      </View>
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        {scroll ? (
          <ScrollView
            ref={scrollRef}
            style={styles.flex}
            contentContainerStyle={styles.scroll}
            keyboardShouldPersistTaps="handled"
            refreshControl={
              onRefresh ? <RefreshControl refreshing={!!refreshing} onRefresh={onRefresh} tintColor={colors.green} /> : undefined
            }>
            {body}
          </ScrollView>
        ) : (
          <View style={[styles.flex, styles.scroll]}>{body}</View>
        )}
        {footer ? <View style={[styles.footer, { maxWidth }]}>{footer}</View> : null}
      </KeyboardAvoidingView>
      <BottomNav active={tab} bottomInset={insets.bottom} />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.cream },
  flex: { flex: 1 },
  headerWrap: { width: '100%', alignSelf: 'center', paddingHorizontal: space[20], paddingBottom: space[12] },
  header: { height: 56, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  mode: { flexDirection: 'row', gap: 4 },
  modeBtn: { width: 96, paddingHorizontal: 8 },
  scroll: { paddingTop: space[20], paddingBottom: 32 },
  content: { width: '100%', alignSelf: 'center', paddingHorizontal: space[20], gap: space[16] },
  footer: { width: '100%', alignSelf: 'center', paddingHorizontal: space[20], paddingVertical: space[8] },
});
