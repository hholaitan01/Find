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
  if (msg.includes('agreed job details')) return 'Agreed details can’t change. Cancel and send a new request instead.';
  return 'Something went wrong. Check your connection and try again.';
}

export type PickedFile = { uri: string; name: string; mimeType: string; size: number | null; kind: 'photo' | 'document' };

export async function uploadJobAttachment(userId: string, jobId: string, file: PickedFile) {
  const safe = file.name.replace(/[^\w.\-]+/g, '_').slice(-80) || 'file';
  const path = `${userId}/${jobId}/${Date.now()}-${safe}`;
  const { error: upErr } = await supabase.storage
    .from('attachments')
    .upload(path, await toArrayBuffer(file.uri), { contentType: file.mimeType });
  if (upErr) throw upErr;
  const { error } = await supabase
    .from('job_attachments')
    .insert({ job_id: jobId, uploader_id: userId, path, kind: file.kind, name: file.name, size_bytes: file.size });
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
