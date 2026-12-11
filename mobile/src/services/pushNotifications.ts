import { Platform } from 'react-native';
import {
  AndroidImportance,
  AndroidNotificationPriority,
  getPermissionsAsync,
  requestPermissionsAsync,
  scheduleNotificationAsync,
  setNotificationChannelAsync,
  setNotificationHandler,
} from 'expo-notifications';

const ANDROID_CHANNEL_ID = 'temperature-alerts';

let initialized = false;

export async function setupPushNotifications(): Promise<boolean> {
  if (Platform.OS === 'web') {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      return false;
    }
    if (window.Notification.permission === 'granted') return true;
    if (window.Notification.permission === 'denied') return false;
    try {
      const result = await window.Notification.requestPermission();
      return result === 'granted';
    } catch {
      return false;
    }
  }

  if (!initialized) {
    setNotificationHandler({
      handleNotification: async () => ({
        shouldShowBanner: true,
        shouldShowList: true,
        shouldPlaySound: true,
        shouldSetBadge: true,
      }),
    });
    initialized = true;
  }

  try {
    if (Platform.OS === 'android') {
      await setNotificationChannelAsync(ANDROID_CHANNEL_ID, {
        name: 'Peringatan Suhu',
        importance: AndroidImportance.MAX,
        vibrationPattern: [0, 250, 150, 250],
        sound: 'default',
      });
    }

    const existing = await getPermissionsAsync();
    if (existing.status === 'granted') return true;

    const requested = await requestPermissionsAsync();
    return requested.status === 'granted';
  } catch {
    return false;
  }
}

export async function sendLocalPushNotification(
  title: string,
  body: string
): Promise<boolean> {
  try {
    const allowed = await setupPushNotifications();
    if (!allowed) return false;

    if (Platform.OS === 'web') {
      if (typeof window !== 'undefined' && 'Notification' in window) {
        new window.Notification(title, { body });
        return true;
      }
      return false;
    }

    await scheduleNotificationAsync({
      content: {
        title,
        body,
        sound: 'default',
        priority: AndroidNotificationPriority.MAX,
        ...(Platform.OS === 'android' ? { channelId: ANDROID_CHANNEL_ID } : {}),
      },
      trigger: null,
    });
    return true;
  } catch {
    return false;
  }
}
