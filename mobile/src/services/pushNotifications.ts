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

const ANDROID_CHANNEL_ID = 'temperature-alerts-high-v2';

let initialized = false;
let androidChannelReady = false;

export async function setupPushNotifications(): Promise<{ granted: boolean; reason?: string }> {
  if (Platform.OS === 'web') {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      return { granted: false, reason: 'Browser tidak mendukung Notification API.' };
    }
    if (window.Notification.permission === 'granted') return { granted: true };
    if (window.Notification.permission === 'denied') {
      return { granted: false, reason: 'Izin notifikasi diblokir di pengaturan browser.' };
    }
    try {
      const result = await window.Notification.requestPermission();
      return {
        granted: result === 'granted',
        reason: result === 'granted' ? undefined : 'Izin notifikasi browser ditolak.',
      };
    } catch {
      return { granted: false, reason: 'Gagal meminta izin notifikasi browser.' };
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

  // Isolasi pembuatan channel Android agar NPE di Expo Go tidak membatalkan pengiriman notifikasi
  if (Platform.OS === 'android' && !androidChannelReady) {
    try {
      const ch = await setNotificationChannelAsync(ANDROID_CHANNEL_ID, {
        name: 'Peringatan Suhu',
        importance: AndroidImportance.MAX,
      });
      androidChannelReady = Boolean(ch);
    } catch {
      androidChannelReady = false;
    }
  }

  try {
    const existing = await getPermissionsAsync();
    if (existing.status === 'granted') return { granted: true };

    const requested = await requestPermissionsAsync({
      ios: {
        allowAlert: true,
        allowBadge: true,
        allowSound: true,
      },
    });
    return {
      granted: requested.status === 'granted',
      reason:
        requested.status === 'granted'
          ? undefined
          : 'Izin notifikasi untuk Expo Go belum diaktifkan di Pengaturan HP.',
    };
  } catch (err) {
    return {
      granted: false,
      reason: err instanceof Error ? err.message : 'Gagal inisialisasi notifikasi perangkat.',
    };
  }
}

export async function sendLocalPushNotification(
  title: string,
  body: string
): Promise<{ sent: boolean; reason?: string }> {
  try {
    const perm = await setupPushNotifications();
    if (!perm.granted) return { sent: false, reason: perm.reason };

    if (Platform.OS === 'web') {
      if (typeof window !== 'undefined' && 'Notification' in window) {
        new window.Notification(title, { body });
        return { sent: true };
      }
      return { sent: false, reason: 'Notification API tidak tersedia.' };
    }

    await scheduleNotificationAsync({
      content: {
        title,
        body,
        sound: true,
        priority: AndroidNotificationPriority.MAX,
      },
      trigger:
        Platform.OS === 'android' && androidChannelReady
          ? { channelId: ANDROID_CHANNEL_ID }
          : null,
    });
    return { sent: true };
  } catch (err) {
    return {
      sent: false,
      reason: err instanceof Error ? err.message : 'Gagal menjadwalkan notifikasi lokal.',
    };
  }
}
