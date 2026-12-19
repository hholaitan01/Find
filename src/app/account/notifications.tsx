import { useQueryClient } from '@tanstack/react-query';
import { router, type Href } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { Button } from '@/components/Button';
import { Screen } from '@/components/Screen';
import { SignInGate } from '@/components/SignInGate';
import { Text } from '@/components/Text';
import { BackButton, ErrorState, Loading, PageTitle } from '@/components/blocks';
import { useNotifications } from '@/lib/api';
import { timeAgo } from '@/lib/format';
import { supabase } from '@/lib/supabase';
import { colors, radius, space } from '@/theme/tokens';

/** "Notifications" and "Notifications empty". */
export default function Notifications() {
  const qc = useQueryClient();
  const list = useNotifications();
  const items = list.data ?? [];
  const unread = items.filter((n) => !n.read_at);

  const markAllRead = async () => {
    await supabase.from('notifications').update({ read_at: new Date().toISOString() }).is('read_at', null);
    qc.invalidateQueries({ queryKey: ['notifications'] });
    qc.invalidateQueries({ queryKey: ['unread'] });
  };

  const open = async (id: string, link: string | null) => {
    await supabase.from('notifications').update({ read_at: new Date().toISOString() }).eq('id', id);
    qc.invalidateQueries({ queryKey: ['notifications'] });
    qc.invalidateQueries({ queryKey: ['unread'] });
    if (link) router.push(link as Href);
  };

  return (
    <SignInGate title="Updates for you" subtitle="Sign in to see new messages, job requests and profile updates.">
      <Screen refreshing={list.isRefetching} onRefresh={() => list.refetch()}>
        <BackButton />
        {list.isLoading ? <Loading /> : null}
        {list.isError ? <ErrorState onRetry={() => list.refetch()} /> : null}
        {list.isSuccess && items.length === 0 ? (
          <>
            <PageTitle title="You’re all caught up" subtitle="New replies and job updates will appear here." />
            <Button label="Browse services" onPress={() => router.navigate('/')} />
          </>
        ) : null}
        {items.length ? (
          <>
            <PageTitle title="Updates for you" subtitle="New messages, job requests and profile updates." />
            {items.map((n) => (
              <Pressable
                key={n.id}
                accessibilityRole="button"
                onPress={() => open(n.id, n.link)}
                style={({ pressed }) => [styles.item, !n.read_at && styles.unread, pressed && { opacity: 0.85 }]}>
                <Text variant="label" color={n.read_at ? 'ink' : 'greenDark'}>
                  {n.read_at ? '' : '● '}
                  {n.title}
                </Text>
                <Text variant="small" color="muted" numberOfLines={2}>
                  {n.body}
                </Text>
                <Text variant="caption" color="muted">
                  {timeAgo(n.created_at)}
                </Text>
              </Pressable>
            ))}
            {unread.length ? <Button variant="secondary" label="Mark all as read" onPress={markAllRead} /> : null}
          </>
        ) : null}
        <View style={{ height: space[4] }} />
        <Button variant="ghost" label="Notification settings" onPress={() => router.push('/account/notification-preferences')} />
      </Screen>
    </SignInGate>
  );
}

const styles = StyleSheet.create({
  item: { backgroundColor: colors.white, borderRadius: radius[16], padding: space[16], gap: space[4], borderWidth: 1, borderColor: colors.line },
  unread: { backgroundColor: colors.greenLight, borderColor: colors.greenLight },
});
