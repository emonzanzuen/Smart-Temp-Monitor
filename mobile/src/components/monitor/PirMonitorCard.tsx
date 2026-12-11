import React, { useEffect, useState } from 'react';
import { Animated, StyleSheet, Text, View } from 'react-native';
import { Clock, Radar, UserCheck, UserX } from 'lucide-react-native';
import { theme } from '../../constants/theme';
import { useIotStore } from '../../store/useIotStore';

function formatClock(timestamp: number): string {
  const d = new Date(timestamp);
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  const ss = String(d.getSeconds()).padStart(2, '0');
  return `${hh}:${mm}:${ss}`;
}

function formatRelative(timestamp: number | null, nowMs: number): string {
  if (!timestamp) return 'Belum ada gerakan terdeteksi';
  const diffSec = Math.max(0, Math.floor((nowMs - timestamp) / 1000));
  if (diffSec < 10) return `Terakhir terdeteksi: ${formatClock(timestamp)} (Baru saja)`;
  if (diffSec < 60) return `Terakhir terdeteksi: ${formatClock(timestamp)} (${diffSec} dtk lalu)`;
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `Terakhir terdeteksi: ${formatClock(timestamp)} (${diffMin} mnt lalu)`;
  return `Terakhir terdeteksi: ${formatClock(timestamp)}`;
}

export function PirMonitorCard() {
  const pir = useIotStore((s) => s.pir);
  const pirEnabled = useIotStore((s) => s.hw.pir);
  const lastPirDetectedAt = useIotStore((s) => s.lastPirDetectedAt);
  const pirLog = useIotStore((s) => s.pirLog);

  const [pulseAnim] = useState(() => new Animated.Value(1));
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    const timer = setInterval(() => setNowMs(Date.now()), 10000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!pir) {
      pulseAnim.setValue(1);
      return;
    }

    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, {
          toValue: 1.18,
          duration: 850,
          useNativeDriver: false,
        }),
        Animated.timing(pulseAnim, {
          toValue: 1,
          duration: 850,
          useNativeDriver: false,
        }),
      ])
    );

    loop.start();
    return () => loop.stop();
  }, [pir, pulseAnim]);

  return (
    <View style={styles.card}>
      <View style={styles.headerRow}>
        <View style={styles.headerLeft}>
          <Radar size={16} color={theme.colors.statusWarning} />
          <Text style={styles.title}>Sensor PIR AM312</Text>
        </View>
        <View style={[styles.hwPill, pirEnabled && styles.hwPillActive]}>
          <Text style={[styles.hwPillText, pirEnabled && styles.hwPillTextActive]}>
            {pirEnabled ? 'Pin D0 • Aktif' : 'Nonaktif'}
          </Text>
        </View>
      </View>

      {/* Visual Status Keberadaan Orang */}
      <View style={[styles.statusPanel, pir && styles.statusPanelActive]}>
        <View style={styles.pulseWrapper}>
          {pir && (
            <Animated.View
              style={[
                styles.pulseRing,
                { transform: [{ scale: pulseAnim }] },
              ]}
            />
          )}
          <View style={[styles.iconCircle, pir && styles.iconCircleActive]}>
            {pir ? (
              <UserCheck size={24} color={theme.colors.statusWarning} strokeWidth={2.2} />
            ) : (
              <UserX size={24} color={theme.colors.textMuted} strokeWidth={2} />
            )}
          </View>
        </View>

        <View style={styles.statusTextBlock}>
          <Text style={[styles.statusTitle, pir && styles.statusTitleActive]}>
            {pir ? 'Ada Orang Terdeteksi' : 'Ruangan Kosong'}
          </Text>
          <Text style={styles.statusSub}>
            {formatRelative(lastPirDetectedAt, nowMs)}
          </Text>
        </View>
      </View>

      {/* Log Aktivitas Gerakan Terbaru (5-10 kejadian) */}
      <View style={styles.logSection}>
        <Text style={styles.logHeading}>
          Log Aktivitas Gerakan Terbaru ({pirLog.length}/10)
        </Text>

        {pirLog.length === 0 ? (
          <View style={styles.emptyLog}>
            <Text style={styles.emptyLogText}>
              Belum ada aktivitas gerakan tercatat pada sesi ini.
            </Text>
          </View>
        ) : (
          <View style={styles.logList}>
            {pirLog.map((item) => (
              <View key={item.id} style={styles.logRow}>
                <View style={styles.logRowLeft}>
                  <View style={styles.logDot} />
                  <Text style={styles.logLabel}>Ada orang terdeteksi</Text>
                </View>
                <View style={styles.logTimeRow}>
                  <Clock size={12} color={theme.colors.textMuted} />
                  <Text style={styles.logTime}>{formatClock(item.timestamp)}</Text>
                </View>
              </View>
            ))}
          </View>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: theme.colors.surface,
    borderColor: theme.colors.surfaceBorder,
    borderWidth: 1,
    borderRadius: theme.radius.card,
    padding: 16,
    gap: 14,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  title: {
    color: theme.colors.textPrimary,
    fontSize: 16,
    fontWeight: '600',
    letterSpacing: -0.2,
  },
  hwPill: {
    backgroundColor: theme.colors.surfaceElevated,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: theme.radius.pill,
  },
  hwPillActive: {
    backgroundColor: theme.colors.statusNormalBg,
  },
  hwPillText: {
    color: theme.colors.textMuted,
    fontSize: 11,
    fontWeight: '600',
  },
  hwPillTextActive: {
    color: theme.colors.statusNormal,
  },
  statusPanel: {
    backgroundColor: theme.colors.toggleTrack,
    borderRadius: 22,
    padding: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.04)',
  },
  statusPanelActive: {
    borderColor: 'rgba(255, 200, 21, 0.28)',
    backgroundColor: 'rgba(255, 200, 21, 0.06)',
  },
  pulseWrapper: {
    width: 54,
    height: 54,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  pulseRing: {
    position: 'absolute',
    width: 54,
    height: 54,
    borderRadius: theme.radius.pill,
    backgroundColor: 'rgba(255, 200, 21, 0.2)',
  },
  iconCircle: {
    width: 48,
    height: 48,
    borderRadius: theme.radius.pill,
    backgroundColor: theme.colors.surfaceElevated,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconCircleActive: {
    backgroundColor: theme.colors.statusWarningBg,
  },
  statusTextBlock: {
    flex: 1,
    gap: 3,
  },
  statusTitle: {
    color: theme.colors.textSecondary,
    fontSize: 15,
    fontWeight: '600',
  },
  statusTitleActive: {
    color: theme.colors.statusWarning,
  },
  statusSub: {
    color: theme.colors.textMuted,
    fontSize: 12,
    lineHeight: 17,
  },
  logSection: {
    gap: 8,
  },
  logHeading: {
    color: theme.colors.textSecondary,
    fontSize: 12.5,
    fontWeight: '600',
  },
  emptyLog: {
    backgroundColor: theme.colors.toggleTrack,
    borderRadius: 16,
    paddingVertical: 14,
    paddingHorizontal: 12,
    alignItems: 'center',
  },
  emptyLogText: {
    color: theme.colors.textMuted,
    fontSize: 12,
    textAlign: 'center',
  },
  logList: {
    gap: 6,
  },
  logRow: {
    backgroundColor: theme.colors.toggleTrack,
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 9,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  logRowLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  logDot: {
    width: 7,
    height: 7,
    borderRadius: theme.radius.pill,
    backgroundColor: theme.colors.statusWarning,
  },
  logLabel: {
    color: theme.colors.textSecondary,
    fontSize: 12.5,
    fontWeight: '500',
  },
  logTimeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  logTime: {
    color: theme.colors.textMuted,
    fontSize: 12,
    fontVariant: ['tabular-nums'],
  },
});
