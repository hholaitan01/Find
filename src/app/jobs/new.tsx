import { useLocalSearchParams } from 'expo-router';

import { JobEditor } from '@/components/JobEditor';
import { Screen } from '@/components/Screen';
import { SignInGate } from '@/components/SignInGate';
import { BackButton, Loading, PageTitle } from '@/components/blocks';
import { useProvider } from '@/lib/api';
import { useApp } from '@/state/AppState';

/** New job request for a provider: /jobs/new?provider=<slug> */
export default function NewJob() {
  const { provider: slug } = useLocalSearchParams<{ provider: string }>();
  const provider = useProvider(slug);
  const { myProvider } = useApp();
  return (
    <SignInGate title="Sign in to request a job" subtitle="Job agreements are saved to your account.">
      {provider.data && provider.data.id !== myProvider?.id ? (
        <JobEditor provider={provider.data} />
      ) : (
        <Screen>
          <BackButton />
          {provider.isLoading ? (
            <Loading />
          ) : (
            <PageTitle
              title={provider.data ? 'This is your business' : 'Choose a provider'}
              subtitle={provider.data ? 'You can’t send a job request to yourself.' : 'Open a provider’s profile to request a job.'}
            />
          )}
        </Screen>
      )}
    </SignInGate>
  );
}
