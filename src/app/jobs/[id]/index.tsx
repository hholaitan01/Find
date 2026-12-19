import { useLocalSearchParams } from 'expo-router';

import { JobDetail } from '@/components/JobDetail';
import { SignInGate } from '@/components/SignInGate';

/** Customer view of a job agreement. */
export default function JobScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return (
    <SignInGate>
      <JobDetail id={id} role="seeker" />
    </SignInGate>
  );
}
