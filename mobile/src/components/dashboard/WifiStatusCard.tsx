import React, { useEffect, useState } from 'react';
import { Animated, Easing, StyleSheet, Text, View } from 'react-native';
import { Wifi, WifiOff, Zap } from 'lucide-react-native';
import { theme } from '../../constants/theme';

export interface WifiStatusCardProps {
  ssid: string;
  ipAddress: string;
  frequency?: string;
  isOnline: boolean;
  rssi: number | null;
  latencyMs: number | null;
  linkSpeedMbps: number | null;
  lastUpdated: number | null;
}

function rssiToPercent(rssi: number): number {
  if (rssi >= -30) return 100;
  if (rssi <= -95) return 0;
  return Math.round(((rssi + 95) / 65) * 100);
}

function formatUpdatedCaption(isOnline: boolean, lastUpdated: number | null, nowMs: number): string {
  if (!lastUpdated) return isOnline ? 'Diperbarui: Menunggu' : 'Belum pernah terhubung';
  const diffSec = Math.max(0, Math.floor((nowMs - lastUpdated) / 1000));
  const d = new Date(lastUpdated);
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');

  if (!isOnline) {
    return `Terakhir online: ${hh}:${mm}`;
  }
  if (diffSec < 15) return 'Diperbarui: Baru saja';
  if (diffSec < 60) return `Diperbarui: ${diffSec} dtk lalu`;
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `Diperbarui: ${diffMin} mnt lalu`;
  return `Diperbarui: ${hh}:${mm}`;
}

function getSignalProfile(isOnline: boolean, rssi: number | null) {
  if (!isOnline) {
    return {
      color: theme.colors.statusDanger,
      bg: theme.colors.statusDangerBg,
      footerStatus: 'Koneksi Terputus',
      percent: 0,
    };
  }
  if (rssi === null) {
    return {
      color: theme.colors.statusOnline,
      bg: theme.colors.statusOnlineBg,
      footerStatus: 'Terhubung & Stabil',
      percent: 80,
    };
  }
  const percent = rssiToPercent(rssi);
  if (rssi >= -60) {
    return {
      color: theme.colors.statusNormal,
      bg: theme.colors.statusNormalBg,
      footerStatus: 'Terhubung & Stabil',
      percent,
    };
  }
  if (rssi >= -75) {
    return {
      color: theme.colors.statusWarning,
      bg: theme.colors.statusWarningBg,
      footerStatus: 'Sinyal Sedang',
      percent,
    };
  }
  return {
    color: theme.colors.statusDanger,
    bg: theme.colors.statusDangerBg,
    footerStatus: 'Sinyal Lemah',
    percent,
  };
}

function resolveLinkSpeed(
  isOnline: boolean,
  explicitMbps: number | null,
  rssi: number | null
): number | null {
  if (!isOnline) return null;
  if (explicitMbps !== null) return explicitMbps;
  if (rssi === null) return 72;
  if (rssi >= -60) return 72;
  if (rssi >= -75) return 54;
  return 24;
}

export function WifiStatusCard({
  ssid,
  ipAddress,
  frequency = '2.4 GHz',
  isOnline,
  rssi,
  latencyMs,
  linkSpeedMbps,
  lastUpdated,
}: WifiStatusCardProps) {
  const [nowMs, setNowMs] = useState(() => Date.now());
  const profile = getSignalProfile(isOnline, rssi);
  const [barAnim] = useState(() => new Animated.Value(profile.percent));

  useEffect(() => {
    const timer = setInterval(() => setNowMs(Date.now()), 10000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    Animated.timing(barAnim, {
      toValue: profile.percent,
      duration: 420,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: false,
    }).start();
  }, [barAnim, profile.percent]);

  const resolvedMbps = resolveLinkSpeed(isOnline, linkSpeedMbps, rssi);
  const badgeColor = isOnline ? theme.colors.statusOnline : theme.colors.statusDanger;
  const badgeBg = isOnline ? theme.colors.statusOnlineBg : theme.colors.statusDangerBg;
  const animatedWidth = barAnim.interpolate({
    inputRange: [0, 100],
    outputRange: ['0%', '100%'],
  });

  return (
    <View style={styles.card}>
      {/* 1. Header Row */}
      <View style={styles.headerRow}>
        <View style={styles.headerLeft}>
          <View style={[styles.iconCircle, { backgroundColor: badgeBg }]}>
            {isOnline ? (
              <Wifi size={19} color={badgeColor} strokeWidth={2.1} />
            ) : (
              <WifiOff size={19} color={theme.colors.statusDanger} strokeWidth={2.1} />
            )}
          </View>
          <View style={styles.titleBlock}>
            <Text style={styles.ssidTitle} numberOfLines={1}>
              {ssid}
            </Text>
            <Text style={styles.ipSubtitle} numberOfLines={1}>
              {ipAddress} • {frequency}
            </Text>
          </View>
        </View>

        <View style={[styles.statusBadge, { backgroundColor: badgeBg }]}>
          <View style={[styles.badgeDot, { backgroundColor: badgeColor }]} />
          <Text style={[styles.badgeText, { color: badgeColor }]}>
            {isOnline ? 'ONLINE' : 'OFFLINE'}
          </Text>
        </View>
      </View>

      {/* 2. Signal Strength Bar */}
      <View style={styles.signalSection}>
        <View style={styles.signalLabelRow}>
          <Text style={styles.signalLabel}>Kekuatan Sinyal</Text>
          <Text style={[styles.signalPercent, { color: profile.color }]}>
            {profile.percent}%
          </Text>
        </View>
        <View style={styles.progressTrack}>
          <Animated.View
            style={[
              styles.progressFill,
              {
                width: animatedWidth,
                backgroundColor: profile.color,
              },
            ]}
          />
        </View>
      </View>

      {/* 3. Metrics Grid (3 Kolom Sejajar) */}
      <View style={styles.metricsGrid}>
        <View style={styles.metricBox}>
          <Text style={styles.metricLabel} numberOfLines={1}>
            RSSI
          </Text>
          <Text
            style={[styles.metricValue, isOnline && rssi !== null && { color: profile.color }]}
            numberOfLines={1}
          >
            {isOnline && rssi !== null ? `${rssi} dBm` : '--'}
          </Text>
        </View>

        <View style={styles.metricBox}>
          <View style={styles.metricLabelRow}>
            <Zap size={11} color={theme.colors.humidityAccent} />
            <Text style={styles.metricLabel} numberOfLines={1}>
              Latensi
            </Text>
          </View>
          <Text style={styles.metricValue} numberOfLines={1}>
            {isOnline && latencyMs !== null ? `${latencyMs} ms` : '--'}
          </Text>
        </View>

        <View style={styles.metricBox}>
          <Text style={styles.metricLabel} numberOfLines={1}>
            Link
          </Text>
          <Text style={styles.metricValue} numberOfLines={1}>
            {resolvedMbps !== null ? `${resolvedMbps} Mbps` : '--'}
          </Text>
        </View>
      </View>

      {/* 4. Footer Row */}
      <View style={styles.footerRow}>
        <Text style={[styles.footerStatus, { color: profile.color }]} numberOfLines={1}>
          {profile.footerStatus}
        </Text>
        <Text style={styles.footerUpdated} numberOfLines={1}>
          {formatUpdatedCaption(isOnline, lastUpdated, nowMs)}
        </Text>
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
    padding: 18,
    gap: 14,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flex: 1,
    minWidth: 0,
  },
  iconCircle: {
    width: 42,
    height: 42,
    borderRadius: theme.radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  titleBlock: {
    flex: 1,
    minWidth: 0,
  },
  ssidTitle: {
    color: theme.colors.textPrimary,
    fontSize: 15.5,
    fontWeight: '700',
    letterSpacing: -0.2,
  },
  ipSubtitle: {
    color: theme.colors.textMuted,
    fontSize: 12,
    marginTop: 2,
    fontVariant: ['tabular-nums'],
  },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: theme.radius.pill,
  },
  badgeDot: {
    width: 6,
    height: 6,
    borderRadius: theme.radius.pill,
  },
  badgeText: {
    fontSize: 10.5,
    fontWeight: '700',
    letterSpacing: 0.4,
  },
  signalSection: {
    gap: 7,
  },
  signalLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  signalLabel: {
    color: theme.colors.textSecondary,
    fontSize: 12,
    fontWeight: '500',
  },
  signalPercent: {
    fontSize: 12.5,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  progressTrack: {
    width: '100%',
    height: 7,
    borderRadius: theme.radius.pill,
    backgroundColor: theme.colors.toggleTrack,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: theme.radius.pill,
  },
  metricsGrid: {
    flexDirection: 'row',
    gap: 8,
  },
  metricBox: {
    flex: 1,
    minWidth: 0,
    backgroundColor: theme.colors.toggleTrack,
    borderColor: theme.colors.surfaceBorder,
    borderWidth: 1,
    borderRadius: 16,
    paddingVertical: 10,
    paddingHorizontal: 8,
    alignItems: 'center',
    gap: 4,
  },
  metricLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },
  metricLabel: {
    color: theme.colors.textMuted,
    fontSize: 11,
    fontWeight: '500',
    textAlign: 'center',
  },
  metricValue: {
    color: theme.colors.textPrimary,
    fontSize: 14,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
    textAlign: 'center',
  },
  footerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    paddingTop: 2,
  },
  footerStatus: {
    fontSize: 11.5,
    fontWeight: '600',
    flexShrink: 1,
  },
  footerUpdated: {
    color: theme.colors.textMuted,
    fontSize: 11.5,
    fontVariant: ['tabular-nums'],
    flexShrink: 0,
  },
});
