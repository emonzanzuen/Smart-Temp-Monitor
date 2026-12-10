import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { ChevronRight, UserCheck, UserX } from 'lucide-react-native';
import { router } from 'expo-router';
import { theme } from '../../constants/theme';
import { useIotStore } from '../../store/useIotStore';

function formatLastDetected(timestamp: number | null): string {
  if (!timestamp) return 'Belum ada aktivitas gerak';
  const d = new Date(timestamp);
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  const ss = String(d.getSeconds()).padStart(2, '0');
  return `Terakhir terdeteksi: ${hh}:${mm}:${ss}`;
}

export function PirSummaryCard() {
  const pir = useIotStore((s) => s.pir);
  const lastPirDetectedAt = useIotStore((s) => s.lastPirDetectedAt);

  return (
    <Pressable
      onPress={() => router.push('/(tabs)/monitor')}
      accessibilityRole="button"
      accessibilityLabel="Lihat detail Sensor PIR AM312"
      style={({ pressed }) => [styles.card, pressed && styles.cardPressed]}
    >
      <View style={styles.leftGroup}>
        <View style={[styles.iconBox, pir && styles.iconBoxActive]}>
          {pir ? (
            <UserCheck size={20} color={theme.colors.statusWarning} strokeWidth={2.1} />
          ) : (
            <UserX size={20} color={theme.colors.textMuted} strokeWidth={2} />
          )}
        </View>
        <View style={styles.textGroup}>
          <Text style={styles.label}>Sensor PIR AM312</Text>
          <Text style={[styles.statusTitle, pir && styles.statusTitleActive]}>
            {pir ? 'Ada Orang Terdeteksi' : 'Ruangan Kosong'}
          </Text>
          <Text style={styles.subtext} numberOfLines={1}>
            {formatLastDetected(lastPirDetectedAt)}
          </Text>
        </View>
      </View>

      <View style={styles.rightAction}>
        <Text style={styles.linkText}>Detail</Text>
        <ChevronRight size={16} color={theme.colors.textMuted} />
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: theme.colors.surface,
    borderColor: theme.colors.surfaceBorder,
    borderWidth: 1,
    borderRadius: theme.radius.cardCompact,
    paddingHorizontal: 16,
    paddingVertical: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  cardPressed: {
    backgroundColor: theme.colors.surfaceElevated,
  },
  leftGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flex: 1,
  },
  iconBox: {
    width: 44,
    height: 44,
    borderRadius: theme.radius.pill,
    backgroundColor: theme.colors.surfaceElevated,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconBoxActive: {
    backgroundColor: theme.colors.statusWarningBg,
  },
  textGroup: {
    flex: 1,
  },
  label: {
    color: theme.colors.textMuted,
    fontSize: 11,
    fontWeight: '500',
  },
  statusTitle: {
    color: theme.colors.textSecondary,
    fontSize: 14,
    fontWeight: '600',
    marginTop: 1,
  },
  statusTitleActive: {
    color: theme.colors.statusWarning,
  },
  subtext: {
    color: theme.colors.textMuted,
    fontSize: 11.5,
    marginTop: 2,
  },
  rightAction: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  linkText: {
    color: theme.colors.textMuted,
    fontSize: 12,
    fontWeight: '500',
  },
});
