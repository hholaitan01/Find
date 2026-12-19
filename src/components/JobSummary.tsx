import { View } from 'react-native';

import { naira } from '@/lib/format';
import { STATUS_LABEL } from '@/lib/jobs';
import type { Job } from '@/lib/types';
import { space } from '@/theme/tokens';
import { Text } from './Text';
import { Card, InfoRow } from './blocks';

/** Provider / Work / Price / When / Where summary used across the job agreement screens. */
export function JobSummary({ job, who, showStatus = true }: { job: Partial<Job>; who: string; showStatus?: boolean }) {
  return (
    <Card>
      {showStatus && job.status ? (
        <View style={{ marginBottom: space[4] }}>
          <Text variant="caption" color="green">
            {STATUS_LABEL[job.status].toUpperCase()}
          </Text>
        </View>
      ) : null}
      <InfoRow label={who.startsWith('Customer') ? 'Customer' : 'Provider'} value={who.replace(/^Customer: /, '')} />
      <InfoRow label="Work" value={job.description || '—'} />
      <InfoRow label="Price" value={job.price ? naira(job.price) : 'To be agreed'} />
      <InfoRow label="When" value={job.scheduled_for || 'To be agreed'} />
      <InfoRow label="Where" value={job.location || 'To be agreed'} />
      {job.proposed_time ? <InfoRow label="New time proposed" value={job.proposed_time} /> : null}
    </Card>
  );
}
