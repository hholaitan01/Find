import { useQueryClient } from '@tanstack/react-query';

import { supabase } from './supabase';
import type { Job, JobStatus } from './types';
import { toArrayBuffer } from './provider';

export const STATUS_LABEL: Record<JobStatus, string> = {
  draft: 'Draft',
  pending: 'Waiting for provider',
  accepted: 'Agreed',
  declined: 'Declined',
  completed: 'Completed',
  cancelled: 'Cancelled',
};

const DAY = 24 * 60 * 60 * 1000;
const fmtDay = (d: Date) => d.toLocaleDateString('en-GB', { weekday: 'long' });

/** Preset visit times, as in the "Choose a time" frame, computed from today. */
export function timeOptions(now = new Date()) {
  const tomorrow = new Date(now.getTime() + DAY);
  const saturday = new Date(now.getTime() + (((6 - now.getDay() + 7) % 7) || 7) * DAY);
  const opts = [
    'Today, as soon as possible',
    `Tomorrow, 10:00 (${tomorrow.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })})`,
    `Tomorrow, 14:00 (${tomorrow.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })})`,
    `${fmtDay(saturday)}, 09:00 (${saturday.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })})`,
  ];
  return opts;
}

export function locationOptions(home: string) {
  const area = home.replace(/, Lagos$/, '');
  return [
    `${area}, Lagos • Address shared in chat`,
    ...['Yaba', 'Surulere', 'Ikeja', 'Lekki'].filter((a) => a !== area).slice(0, 2).map((a) => `${a}, Lagos • Address shared in chat`),
    'Remote work • Details shared in chat',
  ];
}

export function useInvalidateJob() {
  const qc = useQueryClient();
  return (id?: string) => {
    qc.invalidateQueries({ queryKey: ['jobs'] });
    if (id) qc.invalidateQueries({ queryKey: ['job', id] });
    qc.invalidateQueries({ queryKey: ['notifications'] });
  };
}

export async function updateJob(id: string, patch: Partial<Job>) {
  const { error } = await supabase.from('jobs').update(patch).eq('id', id);
  if (error) throw error;
}

export function jobErrorMessage(e: unknown) {
  const msg = e && typeof e === 'object' && 'message' in e ? String((e as { message: string }).message) : '';
  if (msg.includes('status change not allowed')) return 'This job has moved on. Refresh to see its latest status.';
  if (msg.includes('work has started')) return 'Work has started, so this job can’t be cancelled for a refund. Report a problem under Payment and we’ll look into it.';
  if (msg.includes('agreed job details')) return 'Agreed details can’t change. Cancel and send a new request instead.';
  if (msg.includes('agree the new time')) return 'The other person needs to agree a new time. Use “Request a new time”.';
  return 'Something went wrong. Check your connection and try again.';
}

export type PickedFile = { uri: string; name: string; mimeType: string; size: number | null; kind: 'photo' | 'document' };

export type Stage = 'before' | 'after' | 'other';

export async function uploadJobAttachment(userId: string, jobId: string, file: PickedFile, stage: Stage = 'other') {
  const safe = file.name.replace(/[^\w.\-]+/g, '_').slice(-80) || 'file';
  const path = `${userId}/${jobId}/${Date.now()}-${safe}`;
  const { error: upErr } = await supabase.storage
    .from('attachments')
    .upload(path, await toArrayBuffer(file.uri), { contentType: file.mimeType });
  if (upErr) throw upErr;
  const { error } = await supabase
    .from('job_attachments')
    .insert({ job_id: jobId, uploader_id: userId, path, kind: file.kind, name: file.name, size_bytes: file.size, stage });
  if (error) throw error;
}

export async function attachmentUrl(path: string) {
  const { data, error } = await supabase.storage.from('attachments').createSignedUrl(path, 60 * 60);
  if (error) throw error;
  return data.signedUrl;
}

export function fileSize(bytes: number | null | undefined) {
  if (!bytes) return '';
  return bytes > 1024 * 1024 ? `${(bytes / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

/** A short title for a job: its first sentence. */
export function jobTitle(description: string) {
  const first = description.trim().split(/(?<=[.!?])\s/)[0] ?? '';
  return first.replace(/[.!?]$/, '');
}

/** Copy a job's before and after photos into the provider's portfolio as one before/after pair. */
export async function addPairToPortfolio(ownerId: string, providerId: string, before: string, after: string, title: string) {
  const copy = async (path: string) => {
    const { data, error } = await supabase.storage.from('attachments').download(path);
    if (error || !data) throw error ?? new Error('download failed');
    const dest = `${ownerId}/${Date.now()}-${path.split('/').pop()}`;
    const { error: upErr } = await supabase.storage.from('provider-photos').upload(dest, await data.arrayBuffer(), { contentType: data.type || 'image/jpeg' });
    if (upErr) throw upErr;
    return dest;
  };
  const [b, a] = [await copy(before), await copy(after)];
  const { count } = await supabase.from('provider_photos').select('id', { count: 'exact', head: true }).eq('provider_id', providerId);
  const { error } = await supabase
    .from('provider_photos')
    .insert({ provider_id: providerId, image: a, before_image: b, title, caption: 'Before and after', sort: count ?? 0 });
  if (error) throw error;
}

export const PROGRESS_LABEL = { on_the_way: 'On the way', arrived: 'Arrived', started: 'Work started' } as const;

export function progressLine(job: Pick<Job, 'progress' | 'eta_minutes' | 'progress_at'>) {
  if (!job.progress) return null;
  if (job.progress === 'on_the_way' && job.eta_minutes && job.progress_at) {
    const at = new Date(new Date(job.progress_at).getTime() + job.eta_minutes * 60000);
    return `On the way • arriving about ${at.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}`;
  }
  return PROGRESS_LABEL[job.progress];
}
