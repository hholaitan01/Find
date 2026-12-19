import type { AccountRole } from './types';

export const ROLE_OPTIONS: { label: string; value: AccountRole; detail?: string }[] = [
  { label: 'Hiring', value: 'seeker', detail: 'Find help' },
  { label: 'Working', value: 'provider', detail: 'Offer services' },
  { label: 'Both', value: 'both', detail: 'Hire and work' },
];
