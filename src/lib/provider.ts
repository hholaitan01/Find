import * as ImagePicker from 'expo-image-picker';

import { uploadQuality } from '@/state/Preferences';
import { supabase } from './supabase';
import type { Provider } from './types';

function slugify(s: string) {
  return s
    .toLowerCase()
    .replace(/&/g, 'and')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40);
}

export type ProviderDetails = {
  businessName: string;
  service: string;
  description: string;
  experience: string;
};

/** Create the signed-in user's provider profile, or update it if it exists. */
export async function saveMyProvider(userId: string, d: ProviderDetails, extra: Partial<Provider> = {}) {
  const { data: profile } = await supabase.from('profiles').select('full_name, location, phone').eq('id', userId).single();
  const name = d.businessName.trim() || profile?.full_name || 'My business';
  const description = d.description.trim();
  const tagline = (description.split(/(?<=[.!?])\s/)[0] ?? description).slice(0, 120);
  const fields = {
    business_name: name,
    category_slug: d.service,
    about: description,
    tagline,
    years_experience: Number(d.experience.match(/\d+/)?.[0] ?? 0),
    ...extra,
  };
  const { data: existing } = await supabase.from('providers').select('id').eq('owner_id', userId).maybeSingle();
  if (existing) {
    const { error } = await supabase.from('providers').update(fields).eq('id', existing.id);
    if (error) throw error;
    return existing.id as string;
  }
  const { data, error } = await supabase
    .from('providers')
    .insert({
      ...fields,
      owner_id: userId,
      slug: `${slugify(name)}-${Math.random().toString(36).slice(2, 6)}`,
      location: profile?.location ?? 'Yaba, Lagos',
      phone: profile?.phone ?? '',
      available_now: true,
      reply_minutes: 30,
      distance_m: 1000,
    })
    .select('id')
    .single();
  if (error) throw error;
  return data.id as string;
}

/** Let the user pick an image from their library. Returns null if cancelled. */
export async function pickImage() {
  const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: uploadQuality(0.8), allowsEditing: true, aspect: [16, 10] });
  if (res.canceled || !res.assets?.[0]) return null;
  return res.assets[0];
}

async function toArrayBuffer(uri: string) {
  const r = await fetch(uri);
  return await r.arrayBuffer();
}

/** Upload a portfolio photo and attach it to the provider. */
export async function addWorkPhoto(userId: string, providerId: string, asset: ImagePicker.ImagePickerAsset, title = '', caption = '') {
  const ext = (asset.mimeType?.split('/')[1] ?? 'jpg').replace('jpeg', 'jpg');
  const path = `${userId}/${Date.now()}.${ext}`;
  const { error: upErr } = await supabase.storage
    .from('provider-photos')
    .upload(path, await toArrayBuffer(asset.uri), { contentType: asset.mimeType ?? 'image/jpeg' });
  if (upErr) throw upErr;
  const { count } = await supabase.from('provider_photos').select('id', { count: 'exact', head: true }).eq('provider_id', providerId);
  const { error } = await supabase
    .from('provider_photos')
    .insert({ provider_id: providerId, image: path, title, caption, sort: count ?? 0 });
  if (error) throw error;
}

export async function removeWorkPhoto(photo: { id: string; image: string }) {
  const { error } = await supabase.from('provider_photos').delete().eq('id', photo.id);
  if (error) throw error;
  if (!photo.image.startsWith('asset:')) await supabase.storage.from('provider-photos').remove([photo.image]);
}

export { toArrayBuffer };
