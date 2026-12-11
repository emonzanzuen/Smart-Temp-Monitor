import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Activity, Gauge, Signal, Wifi, WifiOff } from 'lucide-react-native';
import { theme } from '../../constants/theme';
import { setDemoWifiSignal, type DemoWifiLevel } from '../../services/demoSimulator';
import { useIotStore } from '../../store/useIotStore';

const DEMO_SIGNAL_OPTIONS: { key: DemoWifiLevel; label: string; color: string }[] = [
  { key: 'strong', label: 'Kuat', color: theme.colors.statusNormal },
  { key: 'medium', label: 'Sedang', color: theme.colors.statusWarning },
  { key: 'weak', label: 'Lemah', color: theme.colors.statusDanger },
];

function rssiToPercent(rssi: number): number {
  if (rssi >= -30) return 100;
  if (rssi <= -95) return 0;
  return Math.round(((rssi + 95) / 65) * 100);
}

function getSignalMeta(rssi: number | null, online: boolean) {
  if (!online) {
    return {
      label: 'OFFLINE',
      color: theme.colors.statusDanger,
      bg: theme.colors.statusDangerBg,
      bars: 0,
    };
  }
  if (rssi === null) {
    return {
      label: 'ONLINE',
      color: theme.colors.statusOnline,
      bg: theme.colors.statusOnlineBg,
      bars: 3,
    };
  }
  if (rssi >= -60) {
    return {
      label: 'KUAT',
      color: theme.colors.statusNormal,
      bg: theme.colors.statusNormalBg,
      bars: 4,
    };
  }
  if (rssi >= -75) {
    return {
      label: 'SEDANG',
      color: theme.colors.statusWarning,
      bg: theme.colors.statusWarningBg,
      bars: 3,
    };
  }
  return {
    label: 'LEMAH',
    color: theme.colors.statusDanger,
    bg: theme.colors.statusDangerBg,
    bars: 1,
  };
}

function resolveLinkSpeed(
  online: boolean,
  explicitMbps: number | null,
  rssi: number | null
): number | null {
  if (!online) return null;
  if (explicitMbps !== null) return explicitMbps;
  if (rssi === null) return 72;
  if (rssi >= -60) return 72;
  if (rssi >= -75) return 54;
  return 24;
}

export function WifiTelemetryCard() {
  const mqttConnected = useIotStore((s) => s.mqttConnected);
  const deviceStatus = useIotStore((s) => s.connectionStatus);
  const demoMode = useIotStore((s) => s.demoMode);
  const latencyMs = useIotStore((s) => s.mqttLatencyMs);
  const rssi = useIotStore((s) => s.wifiRssi);
  const linkSpeed = useIotStore((s) => s.wifiLinkSpeedMbps);

  const isOnline = mqttConnected && deviceStatus === 'online';
  const signal = getSignalMeta(rssi, isOnline);
  const rssiPercent = rssi !== null && isOnline ? rssiToPercent(rssi) : null;
  const resolvedMbps = resolveLinkSpeed(isOnline, linkSpeed, rssi);
  const activeDemoLevel: DemoWifiLevel | null =
    !isOnline || rssi === null
      ? null
      : rssi >= -60
        ? 'strong'
        : rssi >= -75
          ? 'medium'
          : 'weak';

  return (
    <View style={styles.wrapper}>
      <View style={styles.card}>
      <View style={styles.topRow}>
        <View style={styles.leftGroup}>
          <View style={[styles.iconBox, { backgroundColor: signal.bg }]}>
            {isOnline ? (
              <Wifi size={18} color={signal.color} strokeWidth={2.1} />
            ) : (
              <WifiOff size={18} color={theme.colors.statusDanger} strokeWidth={2.1} />
            )}
          </View>
          <View>
            <Text style={styles.title}>Wi-Fi NodeMCU</Text>
            <Text style={styles.subtitle}>
              {isOnline ? 'ESP8266 • 802.11n' : 'Koneksi terputus'}
            </Text>
          </View>
        </View>

        <View style={styles.rightGroup}>
          <View style={styles.barsWrap} accessibilityLabel={`Sinyal ${signal.label}`}>
            {[7, 11, 15, 19].map((height, idx) => {
              const active = idx < signal.bars;
              return (
                <View
                  key={height}
                  style={[
                    styles.bar,
                    {
                      height,
                      backgroundColor: active ? signal.color : theme.colors.surfaceElevated,
                    },
                  ]}
                />
              );
            })}
          </View>
          <View style={[styles.statusPill, { backgroundColor: signal.bg }]}>
            <Text style={[styles.statusText, { color: signal.color }]}>
              {signal.label}
            </Text>
          </View>
        </View>
      </View>

      <View style={styles.metricsRow}>
        <View style={styles.metricTile}>
          <View style={styles.metricLabelRow}>
            <Activity size={12} color={theme.colors.humidityAccent} />
            <Text style={styles.metricLabel}>Ping MQTT</Text>
          </View>
          <Text style={styles.metricValue}>
            {isOnline && latencyMs !== null ? `${latencyMs} ms` : '-- ms'}
          </Text>
          <Text style={styles.metricSub}>EMQX RTT</Text>
        </View>

        <View style={styles.metricTile}>
          <View style={styles.metricLabelRow}>
            <Signal size={12} color={signal.color} />
            <Text style={styles.metricLabel}>Sinyal</Text>
          </View>
          <Text style={[styles.metricValue, rssi !== null && isOnline && { color: signal.color }]}>
            {isOnline && rssi !== null ? `${rssi} dBm` : '-- dBm'}
          </Text>
          <Text style={styles.metricSub}>
            {rssiPercent !== null ? `${rssiPercent}%` : 'RSSI'}
          </Text>
        </View>

        <View style={styles.metricTile}>
          <View style={styles.metricLabelRow}>
            <Gauge size={12} color={theme.colors.primary} />
            <Text style={styles.metricLabel}>Link</Text>
          </View>
          <Text style={styles.metricValue}>
            {resolvedMbps !== null ? `${resolvedMbps} Mbps` : '--'}
          </Text>
          <Text style={styles.metricSub}>2.4 GHz</Text>
        </View>
      </View>
    </View>

      {demoMode && (
        <View style={styles.demoSignalCard}>
          <View style={styles.demoSignalHeader}>
            <Signal size={14} color={theme.colors.humidityAccent} />
            <Text style={styles.demoSignalTitle}>Demo Sinyal</Text>
          </View>
          <View style={styles.demoSignalRow}>
            {DEMO_SIGNAL_OPTIONS.map((opt) => {
              const selected = activeDemoLevel === opt.key;
              return (
                <Pressable
                  key={opt.key}
                  onPress={() => setDemoWifiSignal(opt.key)}
                  accessibilityRole="button"
                  style={({ pressed }) => [
                    styles.demoSignalBtn,
                    selected && styles.demoSignalBtnActive,
                    pressed && styles.demoSignalPressed,
                  ]}
                >
                  <View style={[styles.demoDot, { backgroundColor: opt.color }]} />
                  <Text
                    style={[
                      styles.demoSignalLabel,
                      selected && { color: opt.color, fontWeight: '700' },
                    ]}
                  >
                    {opt.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    gap: 10,
  },
  card: {
    backgroundColor: theme.colors.surface,
    borderColor: theme.colors.surfaceBorder,
    borderWidth: 1,
    borderRadius: theme.radius.card,
    padding: 16,
    gap: 14,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  leftGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
  },
  iconBox: {
    width: 40,
    height: 40,
    borderRadius: theme.radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    color: theme.colors.textPrimary,
    fontSize: 15,
    fontWeight: '600',
    letterSpacing: -0.2,
  },
  subtitle: {
    color: theme.colors.textMuted,
    fontSize: 12,
    marginTop: 1,
  },
  rightGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  barsWrap: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 2.5,
    height: 19,
  },
  bar: {
    width: 3.5,
    borderRadius: 2,
  },
  statusPill: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: theme.radius.pill,
  },
  statusText: {
    fontSize: 10.5,
    fontWeight: '700',
    letterSpacing: 0.4,
  },
  metricsRow: {
    flexDirection: 'row',
    gap: 8,
  },
  metricTile: {
    flex: 1,
    backgroundColor: theme.colors.toggleTrack,
    borderRadius: 18,
    paddingVertical: 10,
    paddingHorizontal: 10,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.04)',
    gap: 3,
  },
  metricLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  metricLabel: {
    color: theme.colors.textMuted,
    fontSize: 11,
    fontWeight: '500',
  },
  metricValue: {
    color: theme.colors.textPrimary,
    fontSize: 15,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
    marginTop: 2,
  },
  metricSub: {
    color: theme.colors.textMuted,
    fontSize: 10.5,
    fontWeight: '500',
    fontVariant: ['tabular-nums'],
  },
  demoSignalCard: {
    backgroundColor: theme.colors.surface,
    borderColor: theme.colors.surfaceBorder,
    borderWidth: 1,
    borderRadius: 22,
    paddingHorizontal: 14,
    paddingVertical: 11,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  demoSignalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  demoSignalTitle: {
    color: theme.colors.textSecondary,
    fontSize: 12,
    fontWeight: '600',
  },
  demoSignalRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  demoSignalBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: theme.colors.toggleTrack,
    borderRadius: theme.radius.pill,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.04)',
  },
  demoSignalBtnActive: {
    backgroundColor: theme.colors.surfaceActive,
    borderColor: 'rgba(255, 255, 255, 0.1)',
  },
  demoSignalPressed: {
    opacity: 0.85,
  },
  demoDot: {
    width: 6,
    height: 6,
    borderRadius: theme.radius.pill,
  },
  demoSignalLabel: {
    color: theme.colors.textMuted,
    fontSize: 11.5,
    fontWeight: '500',
  },
});
