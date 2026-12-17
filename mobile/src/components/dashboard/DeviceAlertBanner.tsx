import React, { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { AlertTriangle, Wifi, WifiOff } from 'lucide-react-native';
import { theme } from '../../constants/theme';
import { useIotStore } from '../../store/useIotStore';
import { hapticLight } from '../../utils/haptics';

export function DeviceAlertBanner() {
  const connectionStatus = useIotStore((s) => s.connectionStatus);
  const sensorOk = useIotStore((s) => s.sensorOk);
  const lastUpdated = useIotStore((s) => s.lastUpdated);
  const hasReceivedSensorData = useIotStore((s) => s.hasReceivedSensorData);

  const [isStale, setIsStale] = useState(false);

  useEffect(() => {
    const checkStale = () => {
      if (!lastUpdated) {
        setIsStale(false);
        return;
      }
      setIsStale(Date.now() - lastUpdated > 15000);
    };

    checkStale();
    const timer = setInterval(checkStale, 3000);
    return () => clearInterval(timer);
  }, [lastUpdated]);

  if (connectionStatus === 'offline' || (hasReceivedSensorData && isStale)) {
    return (
      <View style={[styles.banner, styles.dangerBanner]}>
        <WifiOff size={16} color={theme.colors.statusDangerDot} />
        <Text style={styles.bannerText}>
          Perangkat NodeMCU offline (&gt;15 detik tanpa data).
        </Text>
        <Pressable
          onPress={() => {
            hapticLight();
            router.push('/wifi-setup');
          }}
          accessibilityRole="button"
          style={({ pressed }) => [styles.wifiBtn, pressed && styles.wifiBtnPressed]}
        >
          <Wifi size={12} color={theme.colors.textPrimary} />
          <Text style={styles.wifiBtnText}>Ganti Wi-Fi</Text>
        </Pressable>
      </View>
    );
  }

  if (hasReceivedSensorData && !sensorOk) {
    return (
      <View style={[styles.banner, styles.warningBanner]}>
        <AlertTriangle size={16} color={theme.colors.statusWarning} />
        <Text style={styles.bannerText}>
          Pembacaan sensor suhu bermasalah (`sensor_ok: false`). Periksa kabel DS18B20 / DHT11.
        </Text>
      </View>
    );
  }

  return null;
}

const styles = StyleSheet.create({
  banner: {
    borderRadius: 18,
    paddingHorizontal: 14,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderWidth: 1,
  },
  dangerBanner: {
    backgroundColor: theme.colors.statusDangerBg,
    borderColor: 'rgba(255, 59, 48, 0.35)',
  },
  warningBanner: {
    backgroundColor: theme.colors.statusWarningBg,
    borderColor: 'rgba(255, 200, 21, 0.35)',
  },
  bannerText: {
    color: theme.colors.textPrimary,
    fontSize: 12,
    lineHeight: 17,
    flex: 1,
  },
  wifiBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: theme.colors.surfaceElevated,
    borderColor: 'rgba(255, 255, 255, 0.12)',
    borderWidth: 1,
    borderRadius: theme.radius.pill,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  wifiBtnPressed: {
    opacity: 0.8,
  },
  wifiBtnText: {
    color: theme.colors.textPrimary,
    fontSize: 11,
    fontWeight: '600',
  },
});
