import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { ChevronRight, Signal, Wifi } from 'lucide-react-native';
import { theme } from '../../constants/theme';
import { setDemoWifiSignal, type DemoWifiLevel } from '../../services/demoSimulator';
import { useIotStore } from '../../store/useIotStore';
import { hapticLight } from '../../utils/haptics';
import { WifiStatusCard } from './WifiStatusCard';

const DEMO_SIGNAL_OPTIONS: { key: DemoWifiLevel; label: string; color: string }[] = [
  { key: 'strong', label: 'Kuat', color: theme.colors.statusNormal },
  { key: 'medium', label: 'Sedang', color: theme.colors.statusWarning },
  { key: 'weak', label: 'Lemah', color: theme.colors.statusDanger },
];

export function WifiTelemetryCard() {
  const mqttConnected = useIotStore((s) => s.mqttConnected);
  const deviceStatus = useIotStore((s) => s.connectionStatus);
  const demoMode = useIotStore((s) => s.demoMode);
  const presentationMode = useIotStore((s) => s.presentationMode);
  const latencyMs = useIotStore((s) => s.mqttLatencyMs);
  const rssi = useIotStore((s) => s.wifiRssi);
  const linkSpeed = useIotStore((s) => s.wifiLinkSpeedMbps);
  const ssid = useIotStore((s) => s.wifiSsid);
  const ipAddress = useIotStore((s) => s.wifiIp);
  const lastUpdated = useIotStore((s) => s.lastUpdated);

  const isOnline = mqttConnected && deviceStatus === 'online';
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
      <WifiStatusCard
        ssid={ssid}
        ipAddress={ipAddress}
        frequency="2.4 GHz"
        isOnline={isOnline}
        rssi={rssi}
        latencyMs={latencyMs}
        linkSpeedMbps={linkSpeed}
        lastUpdated={lastUpdated}
      />

      <Pressable
        onPress={() => {
          hapticLight();
          router.push('/wifi-setup');
        }}
        accessibilityRole="button"
        style={({ pressed }) => [styles.changeWifiCard, pressed && styles.demoSignalPressed]}
      >
        <View style={styles.changeWifiLeft}>
          <View style={styles.changeWifiIcon}>
            <Wifi size={15} color={theme.colors.humidityAccent} />
          </View>
          <View>
            <Text style={styles.changeWifiTitle}>Ganti Wi-Fi NodeMCU</Text>
            <Text style={styles.changeWifiSub}>Atur jaringan via Mode Lokal (192.168.4.1)</Text>
          </View>
        </View>
        <ChevronRight size={16} color={theme.colors.textMuted} />
      </Pressable>

      {demoMode && !presentationMode && (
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
  changeWifiCard: {
    backgroundColor: theme.colors.surface,
    borderColor: theme.colors.surfaceBorder,
    borderWidth: 1,
    borderRadius: 20,
    paddingHorizontal: 14,
    paddingVertical: 11,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  changeWifiLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
  },
  changeWifiIcon: {
    width: 32,
    height: 32,
    borderRadius: theme.radius.pill,
    backgroundColor: theme.colors.statusOnlineBg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  changeWifiTitle: {
    color: theme.colors.textPrimary,
    fontSize: 13,
    fontWeight: '600',
  },
  changeWifiSub: {
    color: theme.colors.textMuted,
    fontSize: 11,
    marginTop: 1,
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
    borderColor: theme.colors.surfaceBorder,
  },
  demoSignalBtnActive: {
    backgroundColor: theme.colors.surfaceActive,
    borderColor: theme.colors.surfaceHover,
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
