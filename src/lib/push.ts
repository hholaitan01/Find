import Constants from 'expo-constants';
import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import { AndroidImportance } from 'expo-notifications';
import { router, type Href } from 'expo-router';
import { useEffect } from 'react';
import { Platform } from 'react-native';

import { supabase } from './supabase';

// Show alerts while the app is open too.
if (Platform.OS !== 'web') {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: true }),
  });
}

export type PushResult = 'registered' | 'denied' | 'unsupported' | 'not-configured';

function projectId(): string | undefined {
  const extra = Constants.expoConfig?.extra as { eas?: { projectId?: string } } | undefined;
  return extra?.eas?.projectId ?? Constants.easConfig?.projectId;
}

/** Ask for permission (if needed) and save this phone's push token so alerts reach the lock screen. */
export async function registerForPush(userId: string, ask = true): Promise<PushResult> {
  if (Platform.OS === 'web' || !Device.isDevice) return 'unsupported';
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('default', {
      name: 'Messages and jobs',
      importance: AndroidImportance.MAX,
      vibrationPattern: [0, 250, 250, 250],
      lightColor: '#0B6E4F',
    });
  }
  let { status } = await Notifications.getPermissionsAsync();
  if (status !== 'granted' && ask) status = (await Notifications.requestPermissionsAsync()).status;
  if (status !== 'granted') return 'denied';
  const id = projectId();
  if (!id) return 'not-configured';
  const { data: token } = await Notifications.getExpoPushTokenAsync({ projectId: id });
  await supabase
    .from('push_tokens')
    .upsert({ token, user_id: userId, platform: Platform.OS, last_seen: new Date().toISOString() });
  return 'registered';
}

export async function unregisterPush() {
  if (Platform.OS === 'web' || !Device.isDevice || !projectId()) return;
  try {
    const { data: token } = await Notifications.getExpoPushTokenAsync({ projectId: projectId()! });
    await supabase.from('push_tokens').delete().eq('token', token);
  } catch {
    // nothing registered
  }
}

/** Keeps the token fresh while signed in, and opens the right screen when an alert is tapped. */
export function usePushNotifications(userId: string | null, enabled: boolean) {
  useEffect(() => {
    if (userId && enabled) registerForPush(userId, false).catch(() => undefined);
  }, [userId, enabled]);

  useEffect(() => {
    if (Platform.OS === 'web') return;
    const open = (link: unknown) => {
      if (typeof link === 'string' && link.startsWith('/')) router.push(link as Href);
    };
    Notifications.getLastNotificationResponseAsync().then((r) => open(r?.notification.request.content.data?.link));
    const sub = Notifications.addNotificationResponseReceivedListener((r) => open(r.notification.request.content.data?.link));
    return () => sub.remove();
  }, []);
}
