import { router, usePathname } from 'expo-router';
import { useState } from 'react';

import { useApp } from '@/state/AppState';
import { openConversation } from './api';

/** Opens (or starts) a chat with a provider; signed-out users are sent to sign in and brought back. */
export function useMessageProvider() {
  const { userId, myProvider } = useApp();
  const path = usePathname();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const message = async (providerId: string) => {
    setError(null);
    if (!userId) {
      router.push({ pathname: '/auth/sign-in', params: { returnTo: path } });
      return;
    }
    if (myProvider?.id === providerId) {
      setError('This is your own business profile.');
      return;
    }
    setBusy(true);
    try {
      const id = await openConversation(userId, providerId);
      router.push({ pathname: '/chat/[id]', params: { id } });
    } catch {
      setError('Unable to open the conversation. Try again.');
    } finally {
      setBusy(false);
    }
  };

  return { message, busy, error };
}
