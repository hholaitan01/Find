import { useLocalSearchParams } from 'expo-router';

import { JobDetail } from '@/components/JobDetail';
import { SignInGate } from '@/components/SignInGate';

/** "Job provider review": the provider's view of a request or agreement. */
export default function ProviderJobScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return (
    <SignInGate>
      <JobDetail id={id} role="provider" />
    </SignInGate>
  );
}
