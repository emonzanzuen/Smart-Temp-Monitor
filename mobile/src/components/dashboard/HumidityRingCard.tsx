import React, { useEffect, useState } from 'react';
import { Animated, Easing, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import { Droplets } from 'lucide-react-native';
import { theme } from '../../constants/theme';
import { useIotStore } from '../../store/useIotStore';

const AnimatedCircle = Animated.createAnimatedComponent(Circle);

const RING_RADIUS = 46;
const FULL_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS; // ~289.03
const VISIBLE_ARC = 246;
const GAP_ARC = FULL_CIRCUMFERENCE - VISIBLE_ARC;
const START_ROTATION = 90 + (GAP_ARC / FULL_CIRCUMFERENCE) * 180;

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
  const targetValue = hasHumidity ? clamped : 0;
  const [humAnim] = useState(() => new Animated.Value(targetValue));

  useEffect(() => {
    Animated.timing(humAnim, {
      toValue: targetValue,
      duration: 480,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: false,
    }).start();
  }, [humAnim, targetValue]);

  const animatedOffset = humAnim.interpolate({
    inputRange: [0, 100],
    outputRange: [VISIBLE_ARC, 0],
  });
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
            strokeDasharray={`${VISIBLE_ARC} ${GAP_ARC}`}
            rotation={START_ROTATION}
            origin="60, 60"
          />

          {/* Progres cyan */}
          <AnimatedCircle
            cx={60}
            cy={60}
            r={RING_RADIUS}
            fill="none"
            stroke={theme.colors.humidityAccent}
            strokeWidth={7}
            strokeLinecap="round"
            strokeDasharray={`${VISIBLE_ARC} ${FULL_CIRCUMFERENCE}`}
            strokeDashoffset={animatedOffset}
            rotation={START_ROTATION}
            origin="60, 60"
          />
        </Svg>

        <View style={styles.valueOverlay} pointerEvents="none">
          <Text style={styles.valueText}>
            {hasHumidity ? `${Math.round(clamped)}%` : '--%'}
          </Text>
        </View>

        <View style={styles.dropIcon} pointerEvents="none">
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
  valueOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  valueText: {
    color: theme.colors.textPrimary,
    fontSize: 23,
    fontWeight: '600',
    letterSpacing: -0.5,
    fontVariant: ['tabular-nums'],
    textAlign: 'center',
  },
  dropIcon: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  statusText: {
    color: theme.colors.textMuted,
    fontSize: 11,
    fontWeight: '500',
  },
});
