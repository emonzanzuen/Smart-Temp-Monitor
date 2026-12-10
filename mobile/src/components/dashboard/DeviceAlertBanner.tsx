import React, { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { AlertTriangle, WifiOff } from 'lucide-react-native';
import { theme } from '../../constants/theme';
import { useIotStore } from '../../store/useIotStore';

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
          Perangkat NodeMCU offline (&gt;15 detik tanpa data). Periksa koneksi Wi-Fi perangkat.
        </Text>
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
});
