import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react-native';

import { Button } from '@/components/Button';
import { Screen } from '@/components/Screen';
import { Text } from '@/components/Text';
import { BackButton, Loading, PageTitle, Photo, Row } from '@/components/blocks';
import { useProvider } from '@/lib/api';
import { useMessageProvider } from '@/lib/contact';
import { colors } from '@/theme/tokens';

/** "Gallery / <provider>" */
export default function Gallery() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const provider = useProvider(slug);
  const contact = useMessageProvider();
  const [index, setIndex] = useState(0);
  const p = provider.data;
  const photos = [...(p?.provider_photos ?? [])].sort((a, b) => a.sort - b.sort);
  const photo = photos[index];

  if (!p) {
    return (
      <Screen>
        <BackButton />
        {provider.isLoading ? <Loading /> : <PageTitle title="No photos" />}
      </Screen>
    );
  }

  return (
    <Screen>
      <BackButton />
      <PageTitle title="Past work" subtitle={`${p.business_name} • ${photos.length ? index + 1 : 0} of ${photos.length}`} />
      {photo ? (
        <>
          <Photo image={photo.image} height={350} label={photo.title} />
          <Text variant="label">{photo.title}</Text>
          {photo.caption ? (
            <Text variant="body" color="muted">
              {photo.caption}
            </Text>
          ) : null}
        </>
      ) : (
        <Text variant="body" color="muted">
          This provider hasn’t added photos yet.
        </Text>
      )}
      {photos.length > 1 ? (
        <Row>
          <Button
            style={{ flex: 1 }}
            variant="secondary"
            label="Previous"
            icon={<ChevronLeft size={16} color={colors.greenDark} />}
            onPress={() => setIndex((i) => (i - 1 + photos.length) % photos.length)}
          />
          <Button
            style={{ flex: 1 }}
            variant="secondary"
            label="Next"
            icon={<ChevronRight size={16} color={colors.greenDark} />}
            onPress={() => setIndex((i) => (i + 1) % photos.length)}
          />
        </Row>
      ) : (
        <Text variant="small" color="muted">
          All available portfolio photos shown.
        </Text>
      )}
      <Button variant="secondary" label="Back to profile" onPress={() => router.back()} />
      <Button label={`Message ${p.business_name}`} loading={contact.busy} onPress={() => contact.message(p.id)} />
    </Screen>
  );
}
