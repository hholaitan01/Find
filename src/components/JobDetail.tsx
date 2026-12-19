import { router } from 'expo-router';
import { FileText, Image as ImageIcon, MessageCircle } from 'lucide-react-native';
import { useState } from 'react';
import { Linking, Pressable, StyleSheet, View } from 'react-native';

import { useJob, useJobAttachments, useJobReview, openConversation } from '@/lib/api';
import { attachmentUrl, fileSize, jobErrorMessage, updateJob, useInvalidateJob } from '@/lib/jobs';
import { supabase } from '@/lib/supabase';
import type { Job } from '@/lib/types';
import { useApp } from '@/state/AppState';
import { colors, radius, space } from '@/theme/tokens';
import { Button } from './Button';
import { JobSummary } from './JobSummary';
import { Screen } from './Screen';
import { Text } from './Text';
import { BackButton, Card, ErrorState, Loading, Notice, PageTitle, SectionTitle } from './blocks';

type Confirm = 'cancel' | 'complete' | 'decline' | null;

const SEEKER_COPY: Record<Job['status'], [string, string]> = {
  draft: ['Draft request', 'Finish the details and send it to the provider.'],
  pending: ['Waiting for a response', 'Your job request has been sent. You’ll be notified when the provider replies.'],
  accepted: ['Your job agreement', 'The provider accepted the scope, price and time.'],
  declined: ['Request declined', 'Choose another provider or revise your request.'],
  completed: ['Work completed', 'Share your experience to help other customers.'],
  cancelled: ['Job cancelled', 'Your agreement history is preserved.'],
};
const PROVIDER_COPY: Record<Job['status'], [string, string]> = {
  draft: ['Draft', 'The customer hasn’t sent this request yet.'],
  pending: ['Review this job request', 'Review the written scope before accepting.'],
  accepted: ['Job agreed', 'Keep the customer updated in chat.'],
  declined: ['Request declined', 'The customer has been told.'],
  completed: ['Work completed', 'The customer can now leave a review.'],
  cancelled: ['Job cancelled', 'This agreement is closed.'],
};

/** Job pending / accepted / details / declined / cancelled / completed, plus confirm dialogs, for either party. */
export function JobDetail({ id, role }: { id: string; role: 'seeker' | 'provider' }) {
  const { userId } = useApp();
  const job = useJob(id);
  const attachments = useJobAttachments(id);
  const review = useJobReview(id);
  const invalidate = useInvalidateJob();
  const [confirm, setConfirm] = useState<Confirm>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const j = job.data;

  if (job.isLoading) {
    return (
      <Screen>
        <BackButton to="/jobs" />
        <Loading />
      </Screen>
    );
  }
  if (!j) {
    return (
      <Screen>
        <BackButton to="/jobs" />
        {job.isError ? <ErrorState onRetry={() => job.refetch()} /> : <PageTitle title="Job not found" subtitle="It may belong to another account." />}
      </Screen>
    );
  }

  // The role in the URL is only a hint; the signed-in user's relationship to the job decides.
  const isProvider = j.providers?.owner_id === userId && (role === 'provider' || j.seeker_id !== userId);
  const who = isProvider ? `Customer: ${j.profiles?.full_name || 'Customer'}` : j.providers?.business_name ?? 'Provider';
  const [title, subtitle] = (isProvider ? PROVIDER_COPY : SEEKER_COPY)[j.status];
  const open = ['pending', 'accepted'].includes(j.status);

  const act = async (key: string, patch: Partial<Job>) => {
    setBusy(key);
    setError(null);
    try {
      await updateJob(j.id, patch);
      invalidate(j.id);
      setConfirm(null);
    } catch (e) {
      setError(jobErrorMessage(e));
    } finally {
      setBusy(null);
    }
  };

  const message = async () => {
    setBusy('message');
    try {
      let convoId: string | undefined;
      if (isProvider) {
        const { data } = await supabase.from('conversations').select('id').eq('seeker_id', j.seeker_id).eq('provider_id', j.provider_id).maybeSingle();
        convoId = data?.id;
      } else if (userId) {
        convoId = await openConversation(userId, j.provider_id);
      }
      if (convoId) router.push({ pathname: '/chat/[id]', params: { id: convoId } });
      else setError('The customer hasn’t started a conversation with you yet.');
    } catch {
      setError('Unable to open the conversation.');
    } finally {
      setBusy(null);
    }
  };

  if (confirm) {
    const copy = {
      cancel: ['Cancel this job?', 'The other person will see a cancelled status. The agreement history is kept.', 'Cancel job', 'Keep job'],
      complete: ['Is the work complete?', 'Confirm after reviewing the agreed work.', 'Yes, mark as complete', 'Not yet'],
      decline: ['Decline this request?', 'The customer will receive a status update.', 'Decline request', 'Go back'],
    }[confirm];
    return (
      <Screen>
        <PageTitle title={copy[0]} subtitle={copy[1]} />
        <JobSummary job={j} who={who} />
        {error ? <Notice tone="error" title="Not updated" body={error} /> : null}
        <Button
          variant={confirm === 'complete' ? 'primary' : 'urgent'}
          label={copy[2]}
          loading={!!busy}
          onPress={() => act(confirm, { status: confirm === 'cancel' ? 'cancelled' : confirm === 'complete' ? 'completed' : 'declined' })}
        />
        <Button variant="secondary" label={copy[3]} onPress={() => setConfirm(null)} />
      </Screen>
    );
  }

  const proposalFromOther = j.proposed_time && j.proposed_by && j.proposed_by !== userId;

  return (
    <Screen refreshing={job.isRefetching} onRefresh={() => job.refetch()}>
      <BackButton to={isProvider ? '/business' : '/jobs'} />
      <PageTitle title={title} subtitle={subtitle} />
      {isProvider && j.status === 'pending' ? (
        <Notice title={`New request from ${j.profiles?.full_name?.split(' ')[0] || 'a customer'}`} body="Agree changes in chat before accepting." />
      ) : null}
      <JobSummary job={j} who={who} />

      {proposalFromOther && open ? (
        <Notice tone="warning" title="New time proposed" body={`${j.proposed_time} — instead of ${j.scheduled_for || 'the original time'}.`}>
          <Button
            size="sm"
            label="Accept new time"
            loading={busy === 'time'}
            onPress={() => act('time', { scheduled_for: j.proposed_time, proposed_time: null, proposed_by: null })}
          />
          <Button size="sm" variant="secondary" label="Keep current time" onPress={() => act('keep', { proposed_time: null, proposed_by: null })} />
        </Notice>
      ) : null}
      {j.proposed_time && j.proposed_by === userId && open ? (
        <Notice tone="info" title="New time proposed" body={`${j.proposed_time} is waiting for confirmation.`} />
      ) : null}
      {error ? <Notice tone="error" title="Not updated" body={error} /> : null}

      {/* Primary actions per state */}
      {isProvider && j.status === 'pending' ? (
        <>
          <Button label="Accept job" loading={busy === 'accept'} onPress={() => act('accept', { status: 'accepted' })} />
          <Button variant="secondary" label="Propose another time" onPress={() => router.push({ pathname: '/jobs/[id]/reschedule', params: { id: j.id } })} />
          <Button variant="outline" label="Decline" onPress={() => setConfirm('decline')} />
        </>
      ) : null}
      {!isProvider && j.status === 'draft' ? (
        <Button label="Finish and send" onPress={() => router.push({ pathname: '/jobs/[id]/edit', params: { id: j.id } })} />
      ) : null}
      {!isProvider && j.status === 'declined' ? (
        <>
          <Button label="Find another provider" onPress={() => router.push('/results')} />
          <Button variant="secondary" label="Revise request" onPress={() => router.push({ pathname: '/jobs/[id]/edit', params: { id: j.id } })} />
        </>
      ) : null}
      {j.status === 'accepted' ? (
        <>
          <Button label="Mark work as complete" onPress={() => setConfirm('complete')} />
          <Button variant="secondary" label="Request a new time" onPress={() => router.push({ pathname: '/jobs/[id]/reschedule', params: { id: j.id } })} />
        </>
      ) : null}
      {!isProvider && j.status === 'pending' ? (
        <Button variant="secondary" label="Request a new time" onPress={() => router.push({ pathname: '/jobs/[id]/reschedule', params: { id: j.id } })} />
      ) : null}
      {!isProvider && j.status === 'completed' && !review.data && !review.isLoading ? (
        <Button label="Leave a review" onPress={() => router.push({ pathname: '/jobs/[id]/review', params: { id: j.id } })} />
      ) : null}
      {review.data ? (
        <Card style={{ backgroundColor: colors.greenLight, borderColor: colors.greenLight }}>
          <Text variant="label" color="greenDark">
            {isProvider ? 'Customer review' : 'Your review'} • {review.data.rating} {review.data.rating === 1 ? 'star' : 'stars'}
          </Text>
          <Text variant="body">{review.data.body}</Text>
          {review.data.provider_reply ? (
            <Text variant="small" color="muted">
              Provider: {review.data.provider_reply}
            </Text>
          ) : isProvider ? (
            <Button
              size="sm"
              variant="secondary"
              label="Reply to this review"
              onPress={() => router.push({ pathname: '/business/reviews/[id]', params: { id: review.data!.id } })}
            />
          ) : null}
        </Card>
      ) : null}

      <Button
        variant="secondary"
        label={isProvider ? 'Message customer' : 'Message provider'}
        loading={busy === 'message'}
        icon={<MessageCircle size={16} color={colors.greenDark} />}
        onPress={message}
      />

      <SectionTitle>Shared attachments</SectionTitle>
      {attachments.data?.length ? (
        attachments.data.map((a) => (
          <Pressable
            key={a.id}
            accessibilityRole="link"
            onPress={async () => Linking.openURL(await attachmentUrl(a.path))}
            style={({ pressed }) => [styles.file, pressed && { opacity: 0.8 }]}>
            {a.kind === 'photo' ? <ImageIcon size={18} color={colors.green} /> : <FileText size={18} color={colors.green} />}
            <View style={{ flex: 1 }}>
              <Text variant="label" numberOfLines={1}>
                {a.name}
              </Text>
              <Text variant="caption" color="muted">
                {a.kind === 'photo' ? 'Photo' : 'Document'}
                {a.size_bytes ? ` • ${fileSize(a.size_bytes)}` : ''}
              </Text>
            </View>
          </Pressable>
        ))
      ) : (
        <Text variant="small" color="muted">
          No attachments shared
        </Text>
      )}
      {j.status !== 'cancelled' ? (
        <Button variant="outline" label="Share a photo or document" onPress={() => router.push({ pathname: '/jobs/[id]/attachments', params: { id: j.id } })} />
      ) : null}

      {['draft', 'pending', 'accepted'].includes(j.status) ? (
        <Button variant="ghost" label={j.status === 'pending' && !isProvider ? 'Cancel request' : 'Cancel job'} onPress={() => setConfirm('cancel')} />
      ) : null}
      {j.status === 'cancelled' && !isProvider ? <Button variant="secondary" label="Find another provider" onPress={() => router.push('/results')} /> : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  file: {
    flexDirection: 'row',
    gap: space[12],
    alignItems: 'center',
    backgroundColor: colors.white,
    borderRadius: radius[16],
    padding: space[16],
    borderWidth: 1,
    borderColor: colors.line,
  },
});
