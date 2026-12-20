import { router } from 'expo-router';
import { FileText, Image as ImageIcon } from 'lucide-react-native';
import { useState } from 'react';
import { Linking, Pressable, StyleSheet, View } from 'react-native';

import { useJob, useJobAttachments, useJobReview } from '@/lib/api';
import { addPairToPortfolio, attachmentUrl, fileSize, jobErrorMessage, jobTitle, updateJob, useInvalidateJob } from '@/lib/jobs';
import { labelToDate } from '@/lib/slots';
import type { Job } from '@/lib/types';
import { useApp } from '@/state/AppState';
import { colors, radius, space } from '@/theme/tokens';
import { Button } from './Button';
import { JobProgress } from './JobProgress';
import { JobSummary } from './JobSummary';
import { PaymentPanel } from './PaymentPanel';
import { Screen } from './Screen';
import { Text } from './Text';
import { BackButton, Card, ErrorState, Loading, Notice, PageTitle, SectionTitle } from './blocks';

type Confirm = 'cancel' | 'complete' | 'decline' | null;

const SEEKER_COPY: Record<Job['status'], [string, string]> = {
  draft: ['Review the job status', 'Complete the work after the provider accepts the agreement.'],
  pending: ['Waiting for a response', 'Your job request has been sent.'],
  accepted: ['Your job agreement', 'Review the latest status and agreed details.'],
  declined: ['Request declined', 'Choose another provider or revise your request.'],
  completed: ['Work completed', 'Share your experience after reviewing the work.'],
  cancelled: ['Job cancelled', 'Your agreement history is preserved.'],
};
const PROVIDER_COPY: Record<Job['status'], [string, string]> = {
  draft: ['Review the job status', 'The customer hasn’t sent this request yet.'],
  pending: ['Review this job request', 'Provider view'],
  accepted: ['Your job agreement', 'Review the latest status and agreed details.'],
  declined: ['Request declined', 'The customer will receive a status update.'],
  completed: ['Work completed', 'The customer can now share their experience.'],
  cancelled: ['Job cancelled', 'Your agreement history is preserved.'],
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
  const [portfolio, setPortfolio] = useState<'idle' | 'busy' | 'done' | 'error'>('idle');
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

  if (confirm) {
    const copy = {
      cancel: ['Cancel this job?', 'The agreement will show a cancelled status.', 'Confirm cancellation', 'Keep job'],
      complete: isProvider
        ? ['Is the work complete?', 'The customer is asked to confirm. Any held payment is released to you after they confirm, or in 48 hours.', 'Confirm completion', 'Keep job open']
        : ['Is the work complete?', 'Confirm after reviewing the agreed work. Any payment held by Find is released to the provider.', 'Confirm completion', 'Keep job open'],
      decline: ['Decline this request?', 'The customer will receive a status update.', 'Decline request', 'Keep reviewing'],
    }[confirm];
    return (
      <Screen>
        <BackButton onPressOverride={() => setConfirm(null)} />
        <PageTitle title={copy[0]} subtitle={copy[1]} />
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

  const files = attachments.data ?? [];
  const beforePhoto = [...files].reverse().find((a) => a.kind === 'photo' && a.stage === 'before');
  const afterPhoto = [...files].reverse().find((a) => a.kind === 'photo' && a.stage === 'after');
  const groups = [
    { key: 'before', title: 'Before the work', items: files.filter((a) => a.stage === 'before') },
    { key: 'after', title: 'After the work', items: files.filter((a) => a.stage === 'after') },
    { key: 'other', title: 'Other files', items: files.filter((a) => !a.stage || a.stage === 'other') },
  ].filter((g) => g.items.length);
  const addToPortfolio = async () => {
    if (!beforePhoto || !afterPhoto || !userId || !j.provider_id) return;
    setPortfolio('busy');
    try {
      await addPairToPortfolio(userId, j.provider_id, beforePhoto.path, afterPhoto.path, jobTitle(j.description));
      setPortfolio('done');
    } catch {
      setPortfolio('error');
    }
  };

  const proposalFromOther = j.proposed_time && j.proposed_by && j.proposed_by !== userId;

  return (
    <Screen refreshing={job.isRefetching} onRefresh={() => job.refetch()}>
      <BackButton to={isProvider ? '/business' : '/jobs'} />
      <PageTitle title={title} subtitle={subtitle} />
      {isProvider && j.status === 'pending' ? (
        <Notice title={`New request from ${j.profiles?.full_name?.split(' ')[0] || 'a customer'}`} body="Review the written scope before accepting." />
      ) : null}
      <JobSummary job={j} who={who} />

      {proposalFromOther && open ? (
        <Notice tone="warning" title="New time proposed" body={`${j.proposed_time} — instead of ${j.scheduled_for || 'the original time'}.`}>
          <Button
            size="sm"
            label="Accept new time"
            loading={busy === 'time'}
            onPress={() =>
              act('time', { scheduled_for: j.proposed_time, scheduled_at: labelToDate(j.proposed_time)?.toISOString() ?? null, proposed_time: null, proposed_by: null })
            }
          />
          <Button size="sm" variant="secondary" label="Keep current time" onPress={() => act('keep', { proposed_time: null, proposed_by: null })} />
        </Notice>
      ) : null}
      {j.proposed_time && j.proposed_by === userId && open ? (
        <Notice tone="info" title="New time proposed" body={`${j.proposed_time} is waiting for confirmation.`} />
      ) : null}
      {error ? <Notice tone="error" title="Not updated" body={error} /> : null}

      <JobProgress job={j} isProvider={isProvider} />
      <PaymentPanel job={j} isProvider={isProvider} />

      {/* Primary actions per state */}
      {isProvider && j.status === 'pending' ? (
        <>
          <Button label="Accept request" loading={busy === 'accept'} onPress={() => act('accept', { status: 'accepted' })} />
          <Button variant="secondary" label="Suggest another time" onPress={() => router.push({ pathname: '/jobs/[id]/reschedule', params: { id: j.id } })} />
          <Button variant="outline" label="Decline request" onPress={() => setConfirm('decline')} />
        </>
      ) : null}
      {!isProvider && j.status === 'draft' ? (
        <Button label="View request" onPress={() => router.push({ pathname: '/jobs/[id]/edit', params: { id: j.id } })} />
      ) : null}
      {!isProvider && j.status === 'declined' ? (
        <>
          <Button label="Find another provider" onPress={() => router.push('/results')} />
          <Button variant="secondary" label="Edit request" onPress={() => router.push({ pathname: '/jobs/[id]/edit', params: { id: j.id } })} />
        </>
      ) : null}
      {j.status === 'accepted' ? (
        <>
          <Button variant="secondary" label="Share an attachment" onPress={() => router.push({ pathname: '/jobs/[id]/attachments', params: { id: j.id } })} />
          <Button variant="secondary" label="Request a new time" onPress={() => router.push({ pathname: '/jobs/[id]/reschedule', params: { id: j.id } })} />
          <Button label="Mark work complete" onPress={() => setConfirm('complete')} />
        </>
      ) : null}
      {!isProvider && j.status === 'pending' ? (
        <Button variant="secondary" label="Request a new time" onPress={() => router.push({ pathname: '/jobs/[id]/reschedule', params: { id: j.id } })} />
      ) : null}
      {isProvider && j.status === 'completed' && !afterPhoto ? (
        <Notice title="Add an after photo" body="A photo of the finished work protects you if there’s a question later, and can go in your portfolio.">
          <Button size="sm" label="Add after photo" onPress={() => router.push({ pathname: '/jobs/[id]/attachments', params: { id: j.id, stage: 'after' } })} />
        </Notice>
      ) : null}
      {isProvider && j.status === 'completed' && beforePhoto && afterPhoto ? (
        portfolio === 'done' ? (
          <Notice tone="success" title="Added to your portfolio" body="Customers can see the before and after in your gallery." />
        ) : (
          <>
            {portfolio === 'error' ? <Notice tone="error" title="Not added" body="Check your connection and try again." /> : null}
            <Button variant="secondary" label="Add before and after to my portfolio" loading={portfolio === 'busy'} onPress={addToPortfolio} />
          </>
        )
      ) : null}
      {!isProvider && j.status === 'completed' && j.providers?.slug ? (
        <Button variant="secondary" label={`Book ${j.providers.business_name.split(' ')[0]} again`} onPress={() => router.push({ pathname: '/jobs/new', params: { provider: j.providers!.slug } })} />
      ) : null}
      {!isProvider && j.status === 'completed' && !review.data && !review.isLoading ? (
        <Button label="Write a review" onPress={() => router.push({ pathname: '/jobs/[id]/review', params: { id: j.id } })} />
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

      <SectionTitle>Shared attachments</SectionTitle>
      {groups.length ? (
        groups.map((g) => (
          <View key={g.key} style={{ gap: space[8] }}>
            {groups.length > 1 || g.key !== 'other' ? (
              <Text variant="caption" color="muted">
                {g.title}
              </Text>
            ) : null}
            {g.items.map((a) => (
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
            ))}
          </View>
        ))
      ) : (
        <Text variant="small" color="muted">
          No attachments shared
        </Text>
      )}
      {j.status === 'pending' || j.status === 'draft' ? (
        <Button variant="outline" label="Share an attachment" onPress={() => router.push({ pathname: '/jobs/[id]/attachments', params: { id: j.id, stage: 'before' } })} />
      ) : null}

      {['draft', 'pending', 'accepted'].includes(j.status) ? (
        <Button variant="ghost" label={j.status === 'pending' && !isProvider ? 'Cancel request' : 'Cancel job'} onPress={() => setConfirm('cancel')} />
      ) : null}
      {['completed', 'cancelled'].includes(j.status) ? (
        <Button variant="secondary" label="Back to jobs" onPress={() => router.navigate(isProvider ? '/business' : '/jobs')} />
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
