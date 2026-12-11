import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { ChevronRight, Wifi, WifiOff } from 'lucide-react-native';
import { router } from 'expo-router';
import { theme } from '../../constants/theme';
import { useIotStore } from '../../store/useIotStore';

function resolveSummaryLine(
  isOn: boolean,
  rssi: number | null,
  latencyMs: number | null,
  linkSpeed: number | null
): string {
  if (!isOn) return 'Perangkat tidak terhubung';
  const parts: string[] = [];
  if (rssi !== null) parts.push(`${rssi} dBm`);
  if (latencyMs !== null) parts.push(`${latencyMs} ms`);
  if (linkSpeed !== null) parts.push(`${linkSpeed} Mbps`);
  return parts.length > 0 ? parts.join(' • ') : 'ESP8266 • 802.11n';
}

export function WifiSummaryCard() {
  const mqttConnected = useIotStore((s) => s.mqttConnected);
  const deviceStatus = useIotStore((s) => s.connectionStatus);
  const rssi = useIotStore((s) => s.wifiRssi);
  const latencyMs = useIotStore((s) => s.mqttLatencyMs);
  const linkSpeed = useIotStore((s) => s.wifiLinkSpeedMbps);

  const isOn = mqttConnected && deviceStatus === 'online';
  const summaryLine = resolveSummaryLine(isOn, rssi, latencyMs, linkSpeed);

  return (
    <Pressable
      onPress={() => router.push('/(tabs)/control')}
      accessibilityRole="button"
      accessibilityLabel="Lihat detail Wi-Fi NodeMCU"
      style={({ pressed }) => [styles.card, pressed && styles.cardPressed]}
    >
      <View style={styles.leftGroup}>
        <View style={[styles.iconBox, isOn ? styles.iconBoxOn : styles.iconBoxOff]}>
          {isOn ? (
            <Wifi size={20} color={theme.colors.statusOnline} strokeWidth={2.1} />
          ) : (
            <WifiOff size={20} color={theme.colors.statusDanger} strokeWidth={2.1} />
          )}
        </View>
        <View style={styles.textGroup}>
          <Text style={styles.label}>Wi-Fi NodeMCU</Text>
          <Text style={[styles.statusTitle, isOn ? styles.statusOn : styles.statusOff]}>
            {isOn ? 'Wi-Fi ON' : 'Wi-Fi OFF'}
          </Text>
          <Text style={styles.subtext} numberOfLines={1}>
            {summaryLine}
          </Text>
        </View>
      </View>

      <View style={styles.rightGroup}>
        <View style={[styles.statePill, isOn ? styles.pillOn : styles.pillOff]}>
          <Text style={[styles.pillText, isOn ? styles.statusOn : styles.statusOff]}>
            {isOn ? 'ON' : 'OFF'}
          </Text>
        </View>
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
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconBoxOn: {
    backgroundColor: theme.colors.statusOnlineBg,
  },
  iconBoxOff: {
    backgroundColor: theme.colors.statusDangerBg,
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
    fontSize: 14,
    fontWeight: '600',
    marginTop: 1,
  },
  statusOn: {
    color: theme.colors.statusOnline,
  },
  statusOff: {
    color: theme.colors.statusDanger,
  },
  subtext: {
    color: theme.colors.textMuted,
    fontSize: 11.5,
    marginTop: 2,
    fontVariant: ['tabular-nums'],
  },
  rightGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  statePill: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: theme.radius.pill,
  },
  pillOn: {
    backgroundColor: theme.colors.statusOnlineBg,
  },
  pillOff: {
    backgroundColor: theme.colors.statusDangerBg,
  },
  pillText: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.4,
  },
});
