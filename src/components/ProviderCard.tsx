import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { distance, naira } from '@/lib/format';
import type { Provider } from '@/lib/types';
import { colors, radius, space } from '@/theme/tokens';
import { Badges } from './Badges';
import { Photo } from './blocks';
import { Text } from './Text';

/** Find / Provider card — photo, category + rating, name, verification, pitch, distance & price, availability. */
export function ProviderCard({ provider }: { provider: Provider }) {
  const photo = provider.provider_photos?.slice().sort((a, b) => a.sort - b.sort)[0];
  const category = provider.categories?.name ?? '';
  return (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel={`${provider.business_name}, ${category}, rated ${provider.rating}`}
      onPress={() => router.push({ pathname: '/provider/[slug]', params: { slug: provider.slug } })}
      style={({ pressed }) => [styles.card, pressed && { opacity: 0.92 }]}>
      <Photo image={photo?.image} height={162} label={photo?.title} />
      <View style={styles.details}>
        <Text variant="caption" color="greenDark">
          {category.toUpperCase()}
          {'   '}★ {Number(provider.rating).toFixed(1)} ({provider.review_count})
        </Text>
        <Text variant="heading">{provider.business_name}</Text>
        <Text variant="small" color={provider.verified ? 'greenDark' : 'muted'}>
          {provider.verified ? 'Verified provider' : 'Local service provider'}
        </Text>
        <Badges provider={provider} skip={['ID verified']} />
        <Text variant="small" color="muted" numberOfLines={2}>
          {provider.tagline}
        </Text>
        <Text variant="label">
          {distance(provider.distance_m)} • from {naira(provider.starting_price)}
        </Text>
        <Text variant="small" color={provider.available_now && !provider.on_break ? 'greenDark' : 'muted'}>
          {provider.on_break ? 'On a break' : provider.available_now ? 'Available now' : provider.availability_note} • Replies in ~
          {provider.reply_minutes} min
        </Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius[24],
    overflow: 'hidden',
    gap: space[12],
  },
  details: { padding: space[16], paddingTop: 0, gap: space[8] },
});
