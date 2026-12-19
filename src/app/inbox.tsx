import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';
import { useState } from 'react';

import { Button } from '@/components/Button';
import { Chip } from '@/components/Chip';
import { Screen } from '@/components/Screen';
import { SignInGate } from '@/components/SignInGate';
import { Text } from '@/components/Text';
import { BackButton, ErrorState, Loading, PageTitle, Row } from '@/components/blocks';
import { useConversations } from '@/lib/api';
import { timeAgo } from '@/lib/format';
import { useApp } from '@/state/AppState';
import { colors, radius, space } from '@/theme/tokens';

/** "Inbox" and "Inbox empty". Providers can switch to their business enquiries. */
export default function Inbox() {
  const { myProvider, mode } = useApp();
  const [side, setSide] = useState<'seeker' | 'provider'>(myProvider && mode === 'working' ? 'provider' : 'seeker');
  const convos = useConversations(side);
  const list = convos.data ?? [];

  return (
    <SignInGate tab="messages" title="Your conversations start here" subtitle="Sign in to message providers and keep track of replies.">
      <Screen tab="messages" refreshing={convos.isRefetching} onRefresh={() => convos.refetch()}>
        <BackButton to="/" />
        {myProvider ? (
          <Row>
            <Chip label="Hiring" state={side === 'seeker' ? 'selected' : 'default'} onPress={() => setSide('seeker')} />
            <Chip label="Business enquiries" state={side === 'provider' ? 'selected' : 'default'} onPress={() => setSide('provider')} />
          </Row>
        ) : null}
        {convos.isLoading ? <Loading /> : null}
        {convos.isError ? <ErrorState onRetry={() => convos.refetch()} /> : null}
        {convos.isSuccess && !list.length ? (
          <>
            <PageTitle
              title="Your conversations start here"
              subtitle={side === 'seeker' ? 'Message a provider to discuss a service.' : 'Customer enquiries will appear here.'}
            />
            {side === 'seeker' ? <Button label="Find a service" onPress={() => router.push('/search')} /> : null}
          </>
        ) : null}
        {list.length ? (
          <>
            <PageTitle title="Messages" subtitle="Your conversations, all in one place." />
            {list.map((c) => {
              const last = c.messages?.[0];
              const mineIsProvider = side === 'provider';
              const unread = !!last && !last.read_at && last.from_provider !== mineIsProvider;
              const name = side === 'seeker' ? c.providers?.business_name : c.profiles?.full_name || 'Customer';
              return (
                <Pressable
                  key={c.id}
                  accessibilityRole="button"
                  accessibilityLabel={`${name}${unread ? ', unread' : ''}`}
                  onPress={() => router.push({ pathname: '/chat/[id]', params: { id: c.id } })}
                  style={({ pressed }) => [styles.item, unread && styles.unread, pressed && { opacity: 0.85 }]}>
                  <Text variant="label" color={unread ? 'greenDark' : 'ink'}>
                    {unread ? '● ' : ''}
                    {name}
                  </Text>
                  <Text variant="small" color="muted" numberOfLines={1}>
                    {last ? `${last.from_provider === mineIsProvider ? 'You: ' : ''}${last.body || 'Attachment'}` : 'Tap to continue your conversation.'}
                  </Text>
                  <View>
                    <Text variant="caption" color="muted">
                      {unread ? 'Unread • ' : ''}
                      {timeAgo(c.last_message_at)}
                    </Text>
                  </View>
                </Pressable>
              );
            })}
          </>
        ) : null}
      </Screen>
    </SignInGate>
  );
}

const styles = StyleSheet.create({
  item: { backgroundColor: colors.white, borderRadius: radius[16], padding: space[16], gap: space[4], borderWidth: 1, borderColor: colors.line },
  unread: { borderColor: colors.green },
});
