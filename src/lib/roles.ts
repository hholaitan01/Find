import type { AccountRole } from './types';

/** "Roles" — How will you use Find? */
export const ROLE_INTENT_OPTIONS: { label: string; value: AccountRole }[] = [
  { label: 'I’m looking for services', value: 'seeker' },
  { label: 'I offer services', value: 'provider' },
  { label: 'I hire and offer services', value: 'both' },
];

export const ROLE_OPTIONS: { label: string; value: AccountRole }[] = [
  { label: 'Seeker', value: 'seeker' },
  { label: 'Provider', value: 'provider' },
  { label: 'Both', value: 'both' },
];

export const ROLE_NAME: Record<AccountRole, string> = { seeker: 'Seeker', provider: 'Provider', both: 'Both' };
