import { useQueryClient } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { Briefcase, Paperclip, Phone, Send, ShieldCheck } from 'lucide-react-native';
import { useEffect, useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Button } from '@/components/Button';
import { Field } from '@/components/Field';
import { Screen } from '@/components/Screen';
import { SignInGate } from '@/components/SignInGate';
import { Text } from '@/components/Text';
import { BackButton, ErrorState, Loading, Notice, PageTitle, Row } from '@/components/blocks';
import { useConversation, useJobs, useMessages } from '@/lib/api';
import { clock, timeAgo } from '@/lib/format';
import { jobTitle } from '@/lib/jobs';
import { supabase } from '@/lib/supabase';
import type { Message } from '@/lib/types';
import { useApp } from '@/state/AppState';
import { colors, radius, space } from '@/theme/tokens';



/** "Chat", "Chat Draft", "Chat Sent", "Chat Error", "Chat Price" and the provider-side "Enquiry" screens. */
export default function Chat() {
  return (
    <SignInGate tab="messages">
      <ChatBody />
    </SignInGate>
  );
}

function ChatBody() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { userId, location } = useApp();
  const qc = useQueryClient();
  const convo = useConversation(id);
  const messages = useMessages(id);
  const c = convo.data;
  const asProvider = !!c && c.seeker_id !== userId;
  const seekerJobs = useJobs('seeker');
  const providerJobs = useJobs('provider');
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [status, setStatus] = useState<'idle' | 'sent' | 'error'>('idle');
  const list = useMemo(() => messages.data ?? [], [messages.data]);

  // Mark the other side's messages as read.
  useEffect(() => {
    if (!c || !list.length) return;
    const unread = list.filter((m) => !m.read_at && m.from_provider !== asProvider).map((m) => m.id);
    if (!unread.length) return;
    supabase
      .from('messages')
      .update({ read_at: new Date().toISOString() })
      .in('id', unread)
      .then(() => qc.invalidateQueries({ queryKey: ['conversations'] }));
  }, [c, list, asProvider, qc]);

  if (convo.isLoading) {
    return (
      <Screen tab="messages">
        <BackButton to="/inbox" />
        <Loading />
      </Screen>
    );
  }
  if (!c) {
    return (
      <Screen tab="messages">
        <BackButton to="/inbox" />
        {convo.isError ? <ErrorState onRetry={() => convo.refetch()} /> : <PageTitle title="Conversation not found" />}
      </Screen>
    );
  }

  const provider = c.providers;
  const otherName = asProvider ? c.profiles?.full_name || 'Customer' : provider?.business_name ?? 'Provider';
  const jobs = (asProvider ? providerJobs.data : seekerJobs.data)?.filter(
    (j) => (asProvider ? j.seeker_id === c.seeker_id : j.provider_id === c.provider_id) && j.status !== 'cancelled',
  );
  const activeJob = jobs?.find((j) => ['draft', 'pending', 'accepted'].includes(j.status));

  const send = async (text = draft) => {
    const body = text.trim();
    if (!body || sending) return;
    setSending(true);
    setStatus('idle');
    const { data, error } = await supabase
      .from('messages')
      .insert({ conversation_id: c.id, from_provider: asProvider, body })
      .select()
      .single();
    setSending(false);
    if (error) {
      setDraft(body);
      setStatus('error');
      return;
    }
    qc.setQueryData<Message[]>(['messages', c.id], (old) => (old?.some((m) => m.id === data.id) ? old : [...(old ?? []), data as Message]));
    qc.invalidateQueries({ queryKey: ['conversations'] });
    setDraft('');
    setStatus('sent');
  };

  const openJob = () => {
    if (activeJob) router.push({ pathname: asProvider ? '/jobs/[id]/provider' : '/jobs/[id]', params: { id: activeJob.id } });
    else if (!asProvider && provider) router.push({ pathname: '/jobs/new', params: { provider: provider.slug } });
  };

  const firstName = otherName.split(' ')[0];
  const quickReplies = asProvider
    ? [{ label: 'Yes, I’m available today', text: 'Yes, I’m available today. Please send a photo.' }]
    : [
        { label: 'Are you available today?', text: `Hi, are you available today? I’m in ${location.split(',')[0]}.` },
        { label: 'What is your starting price?', text: 'What is your starting price?' },
      ];

  return (
    <Screen tab="messages" refreshing={messages.isRefetching} onRefresh={() => messages.refetch()}>
      <BackButton to="/inbox" />
      <PageTitle
        title={otherName}
        subtitle={
          asProvider
            ? `New enquiry${activeJob ? ` • ${jobTitle(activeJob.description)}` : ''}`
            : `Replies in ~${provider?.reply_minutes ?? 30} min`
        }
      />
      {!asProvider && provider ? (
        <Button
          variant="secondary"
          size="sm"
          label="View profile"
          onPress={() => router.push({ pathname: '/provider/[slug]', params: { slug: provider.slug } })}
        />
      ) : null}

      {messages.isLoading ? <Loading /> : null}
      <View style={styles.thread}>
        {list.map((m) => {
          const mine = m.from_provider === asProvider;
          return (
            <View key={m.id} style={[styles.bubble, mine ? styles.mine : styles.theirs]}>
              {asProvider && !mine ? (
                <Text variant="caption" color="muted">
                  {firstName} • {timeAgo(m.created_at)}
                </Text>
              ) : null}
              <Text variant="body" color={mine ? 'white' : 'ink'}>
                {m.body}
              </Text>
              {asProvider && !mine ? null : (
                <Text variant="caption" color={mine ? 'white' : 'muted'} style={{ opacity: 0.85 }}>
                  {clock(m.created_at)}
                  {mine ? (m.read_at ? ' • Read ✓✓' : ' • Sent ✓✓') : ''}
                </Text>
              )}
            </View>
          );
        })}
      </View>

      {status === 'sent' ? <Notice title="Message sent" body="Your conversation now includes your message." /> : null}
      {status === 'error' ? <Notice tone="error" title="Message not sent" body="Your draft is saved. Try sending again." /> : null}

      {!asProvider ? (
        <Text variant="label" color="muted">
          Quick replies
        </Text>
      ) : null}
      <Row style={{ flexWrap: 'wrap' }}>
        {quickReplies.map((q) => (
          <Button
            key={q.label}
            size="sm"
            variant="outline"
            label={q.label}
            style={{ flexGrow: 1 }}
            onPress={() => {
              setDraft(q.text);
              setStatus('idle');
            }}
          />
        ))}
      </Row>

      <Field
        label={asProvider ? 'Reply' : 'Message'}
        placeholder={asProvider ? 'Write a reply…' : 'Write a message…'}
        value={draft}
        onChangeText={(t) => {
          setDraft(t);
          if (status === 'sent') setStatus('idle');
        }}
        multiline
        style={styles.input}
        maxLength={2000}
      />
      <Button
        label={status === 'error' ? 'Retry sending' : asProvider ? 'Send reply' : 'Send message'}
        loading={sending}
        icon={<Send size={16} color={colors.white} />}
        onPress={() => send()}
      />

      <View style={{ gap: space[12] }}>
        {!asProvider && provider ? (
          <Button
            variant="secondary"
            label="Call provider"
            icon={<Phone size={16} color={colors.greenDark} />}
            onPress={() => router.push({ pathname: '/provider/[slug]/call', params: { slug: provider.slug } })}
          />
        ) : null}
        {activeJob || !asProvider ? (
          <Button
            variant="secondary"
            label={asProvider ? 'View job details' : 'Agree job details'}
            icon={<Briefcase size={16} color={colors.greenDark} />}
            onPress={openJob}
          />
        ) : null}
        {activeJob ? (
          <Button
            variant="secondary"
            label="Share photo or document"
            icon={<Paperclip size={16} color={colors.greenDark} />}
            onPress={() => router.push({ pathname: '/jobs/[id]/attachments', params: { id: activeJob.id } })}
          />
        ) : null}
        {!asProvider && provider ? (
          <Button
            variant="ghost"
            label="Safety and contact controls"
            icon={<ShieldCheck size={16} color={colors.green} />}
            onPress={() => router.push({ pathname: '/provider/[slug]/trust', params: { slug: provider.slug } })}
          />
        ) : null}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  thread: { gap: space[12] },
  bubble: { maxWidth: '85%', borderRadius: radius[16], padding: space[12], gap: space[4] },
  mine: { alignSelf: 'flex-end', backgroundColor: colors.green, borderBottomRightRadius: 4 },
  theirs: { alignSelf: 'flex-start', backgroundColor: colors.white, borderWidth: 1, borderColor: colors.line, borderBottomLeftRadius: 4 },
  input: { minHeight: 52, maxHeight: 120 },
});
