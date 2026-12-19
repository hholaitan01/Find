import { router } from 'expo-router';
import { ImagePlus, Trash2 } from 'lucide-react-native';
import { useState } from 'react';
import { View } from 'react-native';

import { Button } from '@/components/Button';
import { Screen } from '@/components/Screen';
import { SignInGate } from '@/components/SignInGate';
import { Text } from '@/components/Text';
import { BackButton, Card, Notice, PageTitle, Photo } from '@/components/blocks';
import { addWorkPhoto, pickImage, removeWorkPhoto } from '@/lib/provider';
import { useApp } from '@/state/AppState';
import { colors, space } from '@/theme/tokens';

/** "Work photos", "Work photos Added", "Work photos Removed" and "Photos saved". */
export default function WorkPhotos() {
  const { userId, myProvider, refreshProfile } = useApp();
  const [busy, setBusy] = useState<string | null>(null);
  const [status, setStatus] = useState<{ tone: 'success' | 'error' | 'warning'; title: string; body: string } | null>(null);
  const [saved, setSaved] = useState(false);
  const photos = [...(myProvider?.provider_photos ?? [])].sort((a, b) => a.sort - b.sort);

  const add = async () => {
    if (!userId || !myProvider) return;
    const asset = await pickImage();
    if (!asset) return;
    setBusy('add');
    setStatus(null);
    try {
      await addWorkPhoto(userId, myProvider.id, asset, asset.fileName?.replace(/\.\w+$/, '') ?? 'Work sample');
      await refreshProfile();
      setStatus({ tone: 'success', title: 'Photo added', body: 'Customers can now see it on your profile.' });
    } catch {
      setStatus({ tone: 'error', title: 'Unable to upload', body: 'Check your connection, then try again.' });
    } finally {
      setBusy(null);
    }
  };

  const remove = async (photo: { id: string; image: string }) => {
    setBusy(photo.id);
    setStatus(null);
    try {
      await removeWorkPhoto(photo);
      await refreshProfile();
      setStatus(
        photos.length <= 1
          ? { tone: 'warning', title: 'Photo removed', body: 'Add a work photo to complete your profile.' }
          : { tone: 'success', title: 'Photo removed', body: 'It no longer appears on your profile.' },
      );
    } catch {
      setStatus({ tone: 'error', title: 'Not removed', body: 'Check your connection, then try again.' });
    } finally {
      setBusy(null);
    }
  };

  if (saved && myProvider) {
    return (
      <SignInGate>
        <Screen tab="business">
          <PageTitle title="Portfolio updated" subtitle="Your work-photo changes are saved." />
          <Notice title="Photos saved" body="Your portfolio is ready for customers to view." />
          <Button label="Back to dashboard" onPress={() => router.navigate('/business')} />
          <Button variant="secondary" label="View my public profile" onPress={() => router.push({ pathname: '/provider/[slug]', params: { slug: myProvider.slug } })} />
        </Screen>
      </SignInGate>
    );
  }

  return (
    <SignInGate>
      <Screen tab="business">
        <BackButton to="/business" />
        <PageTitle title="Your work photos" subtitle="Add, review or remove portfolio images." />
        {status ? <Notice tone={status.tone} title={status.title} body={status.body} /> : null}
        {photos.map((p) => (
          <Card key={p.id}>
            <Photo image={p.image} height={210} label={p.title} />
            <View style={{ gap: space[4] }}>
              <Text variant="label">{p.title || 'Work photo'}</Text>
              {p.caption ? (
                <Text variant="small" color="muted">
                  {p.caption}
                </Text>
              ) : null}
            </View>
            <Button
              size="sm"
              variant="outline"
              label="Remove photo"
              loading={busy === p.id}
              icon={<Trash2 size={16} color={colors.green} />}
              onPress={() => remove(p)}
            />
          </Card>
        ))}
        {!photos.length ? <Notice tone="info" title="No photos yet" body="Profiles with work photos get more enquiries." /> : null}
        <Button
          variant={photos.length ? 'secondary' : 'primary'}
          label="Add a work photo"
          loading={busy === 'add'}
          icon={<ImagePlus size={16} color={photos.length ? colors.greenDark : colors.white} />}
          onPress={add}
        />
        <Button label="Done" variant={photos.length ? 'primary' : 'secondary'} onPress={() => setSaved(true)} />
      </Screen>
    </SignInGate>
  );
}
