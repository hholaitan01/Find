import { router, useLocalSearchParams } from 'expo-router';

import { Button } from '@/components/Button';
import { JobEditor } from '@/components/JobEditor';
import { Screen } from '@/components/Screen';
import { SignInGate } from '@/components/SignInGate';
import { BackButton, Loading, PageTitle } from '@/components/blocks';
import { useJob, useProviderById } from '@/lib/api';

/** Edit a draft (or declined) request before sending it. */
export default function EditJob() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const job = useJob(id);
  const provider = useProviderById(job.data?.provider_id);
  const editable = job.data && ['draft', 'declined'].includes(job.data.status);

  return (
    <SignInGate>
      {editable && provider.data ? (
        <JobEditor provider={provider.data} job={job.data} />
      ) : (
        <Screen>
          <BackButton to="/jobs" />
          {job.isLoading || provider.isLoading ? (
            <Loading />
          ) : (
            <>
              <PageTitle title="This job can’t be edited" subtitle="Agreed details are fixed. Cancel and send a new request to change them." />
              {job.data ? <Button label="View job" onPress={() => router.replace({ pathname: '/jobs/[id]', params: { id } })} /> : null}
            </>
          )}
        </Screen>
      )}
    </SignInGate>
  );
}
