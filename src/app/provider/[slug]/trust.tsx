import { router, useLocalSearchParams } from 'expo-router';
import { BadgeCheck, Ban, Flag } from 'lucide-react-native';

import { Button } from '@/components/Button';
import { Screen } from '@/components/Screen';
import { BackButton, Notice, PageTitle } from '@/components/blocks';
import { useProvider } from '@/lib/api';
import { colors } from '@/theme/tokens';

/** "Provider trust" */
export default function Trust() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const p = useProvider(slug).data;
  const to = (screen: 'verification' | 'report' | 'block') =>
    router.push({ pathname: `/provider/[slug]/${screen}`, params: { slug } });

  return (
    <Screen>
      <BackButton />
      <PageTitle title="Provider details" subtitle="Verification, reporting and contact controls." />
      <Notice tone="info" title={p?.business_name ?? '…'} body={p?.verified ? 'Verified provider' : 'Not yet verified'} />
      <Button variant="outline" align="start" label="About verification" icon={<BadgeCheck size={16} color={colors.green} />} onPress={() => to('verification')} />
      <Button variant="outline" align="start" label="Report a concern" icon={<Flag size={16} color={colors.green} />} onPress={() => to('report')} />
      <Button variant="outline" align="start" label="Block this provider" icon={<Ban size={16} color={colors.green} />} onPress={() => to('block')} />
      <Button variant="ghost" label="Back to profile" onPress={() => router.back()} />
    </Screen>
  );
}
