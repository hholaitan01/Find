import { useQuery } from '@tanstack/react-query';
import * as ImagePicker from 'expo-image-picker';
import { Platform } from 'react-native';

import { useApp } from '@/state/AppState';
import { toArrayBuffer } from './provider';
import { supabase } from './supabase';

export type VerificationRequest = {
  id: string;
  provider_id: string;
  nin_last4: string;
  selfie_path: string;
  id_doc_path: string;
  certificate_path: string | null;
  certificate_kind: string | null;
  status: 'submitted' | 'approved' | 'rejected';
  auto_check: { provider: string; found?: boolean; name_match?: boolean; error?: boolean } | null;
  reviewer_note: string | null;
  created_at: string;
  reviewed_at: string | null;
  providers?: { business_name: string; slug: string; category_slug: string; owner_id: string | null } | null;
};

export const CERTIFICATE_KINDS = ['COREN registration', 'Trade test certificate', 'CAC business registration', 'Other professional certificate'];

export function useMyVerification() {
  const { myProvider } = useApp();
  return useQuery({
    queryKey: ['verification', myProvider?.id],
    enabled: !!myProvider,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('verification_requests')
        .select('*')
        .eq('provider_id', myProvider!.id)
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle();
      if (error) throw error;
      return data as VerificationRequest | null;
    },
  });
}

export function useIsAdmin() {
  const { userId } = useApp();
  return useQuery({
    queryKey: ['is-admin', userId],
    enabled: !!userId,
    staleTime: Infinity,
    queryFn: async () => {
      const { data } = await supabase.rpc('is_admin');
      return data === true;
    },
  });
}

/** Take a photo (selfie uses the front camera); falls back to the photo library on the web. */
export async function capturePhoto(selfie: boolean) {
  if (Platform.OS !== 'web') {
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (perm.granted) {
      const res = await ImagePicker.launchCameraAsync({
        mediaTypes: ['images'],
        quality: 0.7,
        cameraType: selfie ? ImagePicker.CameraType.front : ImagePicker.CameraType.back,
      });
      return res.canceled ? null : res.assets[0];
    }
  }
  const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.7 });
  return res.canceled ? null : res.assets[0];
}

export async function uploadVerificationPhoto(userId: string, asset: ImagePicker.ImagePickerAsset, name: string) {
  const ext = (asset.mimeType?.split('/')[1] ?? 'jpg').replace('jpeg', 'jpg');
  const path = `${userId}/${Date.now()}-${name}.${ext}`;
  const { error } = await supabase.storage
    .from('verification')
    .upload(path, await toArrayBuffer(asset.uri), { contentType: asset.mimeType ?? 'image/jpeg' });
  if (error) throw error;
  return path;
}

export async function submitVerification(body: { nin: string; selfie_path: string; id_doc_path: string; certificate_path?: string | null; certificate_kind?: string | null }) {
  const { data, error } = await supabase.functions.invoke('verify-identity', { body });
  if (error) {
    const ctx = (error as { context?: Response }).context;
    const code = ctx ? (await ctx.json().catch(() => ({})))?.error : '';
    throw new Error(
      code === 'invalid_nin'
        ? 'Your NIN has 11 digits.'
        : code === 'already_submitted'
          ? 'You already have a check in progress.'
          : 'Not submitted. Check your connection and try again.',
    );
  }
  return data;
}

export async function signedVerificationUrl(path: string) {
  const { data } = await supabase.storage.from('verification').createSignedUrl(path, 600);
  return data?.signedUrl ?? null;
}
