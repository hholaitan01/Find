import { router } from 'expo-router';
import { useState } from 'react';

import { Button } from '@/components/Button';
import { Screen } from '@/components/Screen';
import { BackButton, Notice, PageTitle, Photo } from '@/components/blocks';
import { addWorkPhoto, pickImage, removeWorkPhoto } from '@/lib/provider';
import { useApp } from '@/state/AppState';

/** "Provider photos / …" and "Provider photos Added / …". */
export default function ProviderPhotos() {
  const { userId, myProvider, refreshProfile } = useApp();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const photos = myProvider?.provider_photos ?? [];

  const add = async () => {
    if (!userId || !myProvider) return;
    const asset = await pickImage();
    if (!asset) return;
    setBusy(true);
    setError(null);
    try {
      await addWorkPhoto(userId, myProvider.id, asset, asset.fileName ?? 'Work sample');
      await refreshProfile();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Check your connection, then try again.');
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    const last = photos[photos.length - 1];
    if (!last) return;
    setBusy(true);
    setError(null);
    try {
      await removeWorkPhoto(last);
      await refreshProfile();
    } catch {
      setError('Check your connection, then try again.');
    } finally {
      setBusy(false);
    }
  };
  const finish = () => router.replace('/business');

  return (
    <Screen hideMode>
      <BackButton to="/onboarding/provider-setup" />
      <PageTitle
        title={photos.length ? 'Looking good' : 'Show your work'}
        subtitle={
          photos.length
            ? `${photos.length} work photo${photos.length > 1 ? 's' : ''} added.`
            : 'Add photos to help customers compare your work.'
        }
      />
      {photos.map((p) => (
        <Photo key={p.id} image={p.image} height={210} label={p.title} />
      ))}
      {error ? <Notice tone="error" title="Unable to upload" body={error} /> : null}
      {photos.length ? (
        <>
          <Button variant="secondary" label="Remove photo" loading={busy} onPress={remove} />
          <Button label="Finish setup" onPress={finish} />
        </>
      ) : (
        <>
          <Button label="+ Add work photo" loading={busy} onPress={add} />
          <Button variant="secondary" label="Skip for now" onPress={finish} />
        </>
      )}
    </Screen>
  );
}
