import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { AlertTriangle, ArrowLeft, BellRing, CheckCheck, Info, ShieldAlert } from 'lucide-react-native';
import { theme } from '../constants/theme';
import { sendLocalPushNotification } from '../services/pushNotifications';
import { useIotStore } from '../store/useIotStore';
import type { NotificationSeverity } from '../types/iot';

function formatTime(ts: number): string {
  const d = new Date(ts);
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  const ss = String(d.getSeconds()).padStart(2, '0');
  return `${hh}:${mm}:${ss}`;
}

function SeverityIcon({ severity }: { severity: NotificationSeverity }) {
  if (severity === 'critical') {
    return <ShieldAlert size={18} color={theme.colors.statusDanger} />;
  }
  if (severity === 'warning') {
    return <AlertTriangle size={18} color={theme.colors.statusWarning} />;
  }
  return <Info size={18} color={theme.colors.humidityAccent} />;
}

export default function NotificationsScreen() {
  const notifications = useIotStore((s) => s.notifications);
  const markAllNotificationsRead = useIotStore((s) => s.markAllNotificationsRead);
  const addNotification = useIotStore((s) => s.addNotification);
  const suhu = useIotStore((s) => s.suhu);
  const [pushFeedback, setPushFeedback] = useState<string | null>(null);

  const handleTestPush = async () => {
    const title = 'Tes Push Notifikasi';
    const body = `Smart Temp Monitor aktif • Suhu saat ini ${suhu.toFixed(1)}°C.`;
    addNotification('info', title, body, false);
    const res = await sendLocalPushNotification(title, body);
    setPushFeedback(
      res.sent
        ? 'Push notifikasi terkirim. Jika belum melayang, aktifkan "Notifikasi Mengambang" untuk Expo Go di Pengaturan HP.'
        : res.reason || 'Izin notifikasi belum diaktifkan di perangkat/browser.'
    );
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <View style={styles.header}>
        <Pressable
          onPress={() => router.back()}
          style={styles.backBtn}
          accessibilityRole="button"
          accessibilityLabel="Kembali"
        >
          <ArrowLeft size={20} color={theme.colors.textPrimary} />
        </Pressable>
        <Text style={styles.headerTitle}>Notifikasi</Text>
        <Pressable
          onPress={() => void handleTestPush()}
          style={styles.testPushBtn}
          accessibilityRole="button"
        >
          <BellRing size={15} color={theme.colors.humidityAccent} />
          <Text style={styles.testPushText}>Tes Push</Text>
        </Pressable>
        <Pressable
          onPress={markAllNotificationsRead}
          style={styles.markAllBtn}
          accessibilityRole="button"
        >
          <CheckCheck size={16} color={theme.colors.primary} />
          <Text style={styles.markAllText}>Baca</Text>
        </Pressable>
      </View>

      {pushFeedback && (
        <View style={styles.feedbackBar}>
          <Text style={styles.feedbackText}>{pushFeedback}</Text>
        </View>
      )}

      <ScrollView contentContainerStyle={styles.list}>
        {notifications.map((item) => (
          <View
            key={item.id}
            style={[styles.itemCard, !item.read && styles.itemCardUnread]}
          >
            <View style={styles.itemIcon}>
              <SeverityIcon severity={item.severity} />
            </View>
            <View style={styles.itemBody}>
              <View style={styles.itemTopRow}>
                <Text style={styles.itemTitle} numberOfLines={1}>
                  {item.title}
                </Text>
                <Text style={styles.itemTime}>{formatTime(item.timestamp)}</Text>
              </View>
              <Text style={styles.itemMessage}>{item.message}</Text>
            </View>
          </View>
        ))}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: theme.colors.background,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    gap: 10,
  },
  backBtn: {
    width: 40,
    height: 40,
    borderRadius: theme.radius.pill,
    backgroundColor: theme.colors.surface,
    borderColor: theme.colors.surfaceBorder,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    color: theme.colors.textPrimary,
    fontSize: 17,
    fontWeight: '600',
    flex: 1,
  },
  markAllBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: theme.colors.surface,
    borderColor: theme.colors.surfaceBorder,
    borderWidth: 1,
    borderRadius: theme.radius.pill,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  markAllText: {
    color: theme.colors.primary,
    fontSize: 12,
    fontWeight: '600',
  },
  testPushBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: theme.colors.statusOnlineBg,
    borderColor: 'rgba(24, 224, 209, 0.3)',
    borderWidth: 1,
    borderRadius: theme.radius.pill,
    paddingHorizontal: 11,
    paddingVertical: 8,
  },
  testPushText: {
    color: theme.colors.humidityAccent,
    fontSize: 12,
    fontWeight: '600',
  },
  feedbackBar: {
    marginHorizontal: 16,
    marginBottom: 10,
    backgroundColor: theme.colors.surfaceElevated,
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  feedbackText: {
    color: theme.colors.textSecondary,
    fontSize: 12,
  },
  list: {
    paddingHorizontal: 16,
    paddingBottom: 24,
    gap: 10,
  },
  itemCard: {
    backgroundColor: theme.colors.surface,
    borderColor: theme.colors.surfaceBorder,
    borderWidth: 1,
    borderRadius: 20,
    padding: 14,
    flexDirection: 'row',
    gap: 12,
  },
  itemCardUnread: {
    borderColor: 'rgba(100, 149, 237, 0.35)',
  },
  itemIcon: {
    width: 36,
    height: 36,
    borderRadius: theme.radius.pill,
    backgroundColor: theme.colors.surfaceElevated,
    alignItems: 'center',
    justifyContent: 'center',
  },
  itemBody: {
    flex: 1,
    gap: 4,
  },
  itemTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  itemTitle: {
    color: theme.colors.textPrimary,
    fontSize: 14,
    fontWeight: '600',
    flex: 1,
  },
  itemTime: {
    color: theme.colors.textMuted,
    fontSize: 11,
  },
  itemMessage: {
    color: theme.colors.textMuted,
    fontSize: 12.5,
    lineHeight: 18,
  },
});
