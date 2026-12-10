import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import { Droplets } from 'lucide-react-native';
import { theme } from '../../constants/theme';
import { useIotStore } from '../../store/useIotStore';

const RING_RADIUS = 46;
const VISIBLE_ARC = 254;
const FULL_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS; // ~289

function getHumidityLabel(value: number, available: boolean): string {
  if (!available) return 'Sensor N/A';
  if (value < 40) return 'Kering';
  if (value > 70) return 'Lembap';
  return 'Ideal';
}

export function HumidityRingCard() {
  const kelembapan = useIotStore((s) => s.kelembapan);
  const hasHumidity = useIotStore((s) => s.hasHumidity);

  const clamped = Math.min(100, Math.max(0, kelembapan));
  const progressLength = (clamped / 100) * VISIBLE_ARC;
  const strokeDashoffset = VISIBLE_ARC - progressLength;
  const label = getHumidityLabel(clamped, hasHumidity);

  return (
    <View style={styles.card}>
      <Text style={styles.title}>Kelembapan</Text>

      <View style={styles.ringContainer}>
        <Svg viewBox="0 0 120 120" width={114} height={114}>
          {/* Trek gelap */}
          <Circle
            cx={60}
            cy={60}
            r={RING_RADIUS}
            fill="none"
            stroke="#282B33"
            strokeWidth={7}
            strokeLinecap="round"
            strokeDasharray={`${VISIBLE_ARC} ${FULL_CIRCUMFERENCE - VISIBLE_ARC}`}
            rotation={112}
            origin="60, 60"
          />

          {/* Progres cyan */}
          <Circle
            cx={60}
            cy={60}
            r={RING_RADIUS}
            fill="none"
            stroke={theme.colors.humidityAccent}
            strokeWidth={7}
            strokeLinecap="round"
            strokeDasharray={`${VISIBLE_ARC} ${FULL_CIRCUMFERENCE}`}
            strokeDashoffset={hasHumidity ? strokeDashoffset : VISIBLE_ARC}
            rotation={112}
            origin="60, 60"
          />
        </Svg>

        <Text style={styles.valueText}>
          {hasHumidity ? `${Math.round(clamped)}%` : '--%'}
        </Text>

        <View style={styles.dropIcon}>
          <Droplets size={15} color={theme.colors.humidityAccent} strokeWidth={2.2} />
        </View>
      </View>

      <Text style={styles.statusText}>{label} • DHT11</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    flex: 1,
    backgroundColor: theme.colors.surface,
    borderColor: theme.colors.surfaceBorder,
    borderWidth: 1,
    borderRadius: theme.radius.cardCompact,
    padding: 15,
    minHeight: 192,
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  title: {
    color: theme.colors.textSecondary,
    fontSize: 13,
    fontWeight: '500',
    textAlign: 'center',
  },
  ringContainer: {
    width: 114,
    height: 114,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  valueText: {
    position: 'absolute',
    color: theme.colors.textPrimary,
    fontSize: 23,
    fontWeight: '600',
    letterSpacing: -0.5,
  },
  dropIcon: {
    position: 'absolute',
    bottom: 2,
  },
  statusText: {
    color: theme.colors.textMuted,
    fontSize: 11,
    fontWeight: '500',
  },
});
