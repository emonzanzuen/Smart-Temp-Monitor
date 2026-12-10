import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Bell, Thermometer } from 'lucide-react-native';
import { router } from 'expo-router';
import { theme } from '../../constants/theme';
import { useIotStore } from '../../store/useIotStore';

function formatClock(timestamp: number | null): string {
  if (!timestamp) return 'Menunggu data';
  const d = new Date(timestamp);
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  const ss = String(d.getSeconds()).padStart(2, '0');
  return `Update ${hh}:${mm}:${ss}`;
}

export function DashboardHeader() {
  const connectionStatus = useIotStore((s) => s.connectionStatus);
  const lastUpdated = useIotStore((s) => s.lastUpdated);
  const unreadCount = useIotStore(
    (s) => s.notifications.filter((n) => !n.read).length
  );

  const statusMeta =
    connectionStatus === 'online'
      ? { label: 'Online', color: theme.colors.statusOnline }
      : connectionStatus === 'offline'
        ? { label: 'Offline', color: theme.colors.statusDangerDot }
        : { label: 'Menghubungkan', color: theme.colors.statusWarning };

  return (
    <View style={styles.container}>
      <View style={styles.leftGroup}>
        <View style={styles.iconAvatar}>
          <Thermometer size={22} color={theme.colors.humidityAccent} strokeWidth={2.2} />
        </View>
        <View style={styles.titleBlock}>
          <Text style={styles.title} numberOfLines={1}>
            Smart Temp Monitor
          </Text>
          <View style={styles.statusRow}>
            <View style={[styles.statusDot, { backgroundColor: statusMeta.color }]} />
            <Text style={styles.subtitle} numberOfLines={1}>
              {statusMeta.label} • {formatClock(lastUpdated)}
            </Text>
          </View>
        </View>
      </View>

      <Pressable
        onPress={() => router.push('/notifications')}
        accessibilityRole="button"
        accessibilityLabel="Buka Notifikasi"
        style={({ pressed }) => [styles.bellButton, pressed && styles.bellPressed]}
      >
        <Bell size={20} color={theme.colors.textPrimary} strokeWidth={1.9} />
        {unreadCount > 0 && <View style={styles.unreadDot} />}
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: theme.colors.surface,
    borderColor: theme.colors.surfaceBorder,
    borderWidth: 1,
    borderRadius: theme.radius.card,
    padding: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  leftGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flex: 1,
    paddingRight: 8,
  },
  iconAvatar: {
    width: 46,
    height: 46,
    borderRadius: theme.radius.pill,
    backgroundColor: theme.colors.surfaceElevated,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  titleBlock: {
    flex: 1,
  },
  title: {
    color: theme.colors.textPrimary,
    fontSize: 15,
    fontWeight: '600',
    letterSpacing: -0.2,
  },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 3,
  },
  statusDot: {
    width: 7,
    height: 7,
    borderRadius: theme.radius.pill,
  },
  subtitle: {
    color: theme.colors.textMuted,
    fontSize: 12,
    flexShrink: 1,
  },
  bellButton: {
    width: 44,
    height: 44,
    borderRadius: theme.radius.pill,
    backgroundColor: theme.colors.surfaceElevated,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.05)',
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  bellPressed: {
    backgroundColor: theme.colors.surfaceHover,
    transform: [{ scale: 0.95 }],
  },
  unreadDot: {
    position: 'absolute',
    top: 10,
    right: 10,
    width: 8,
    height: 8,
    borderRadius: theme.radius.pill,
    backgroundColor: theme.colors.statusDangerDot,
    borderWidth: 1.5,
    borderColor: theme.colors.surfaceElevated,
  },
});
