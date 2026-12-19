import { router } from 'expo-router';
import { ImagePlus } from 'lucide-react-native';
import { useState } from 'react';

import { Button } from '@/components/Button';
import { Screen } from '@/components/Screen';
import { BackButton, Notice, PageTitle, Photo } from '@/components/blocks';
import { addWorkPhoto, pickImage } from '@/lib/provider';
import { useApp } from '@/state/AppState';
import { colors } from '@/theme/tokens';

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
      <Button
        variant={photos.length ? 'secondary' : 'primary'}
        label={photos.length ? 'Add another photo' : 'Add a work photo'}
        icon={<ImagePlus size={16} color={photos.length ? colors.greenDark : colors.white} />}
        loading={busy}
        onPress={add}
      />
      <Button
        variant={photos.length ? 'primary' : 'secondary'}
        label={photos.length ? 'Continue' : 'Skip for now'}
        onPress={() => router.push('/onboarding/complete')}
      />
    </Screen>
  );
}
