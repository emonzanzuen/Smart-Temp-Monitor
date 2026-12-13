import React, { useEffect, useState } from 'react';
import { Animated, Easing, Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Defs, G, LinearGradient, Path, Stop } from 'react-native-svg';
import { theme } from '../../constants/theme';
import { publishMode } from '../../services/mqttClient';
import { useIotStore } from '../../store/useIotStore';
import { hapticSelection } from '../../utils/haptics';
import type { AlertStatus, ControlMode } from '../../types/iot';

const MIN_TEMP = 15;
const MAX_TEMP = 50;
const CX = 150;
const CY = 148;
const RADIUS = 108;
const START_ANGLE = 155; // derajat (kiri bawah)
const SWEEP_ANGLE = 230; // derajat (busur atas ke kanan bawah)

function polarToCartesian(cx: number, cy: number, r: number, angleDeg: number) {
  const rad = (angleDeg * Math.PI) / 180;
  return {
    x: cx + r * Math.cos(rad),
    y: cy + r * Math.sin(rad),
  };
}

function describeArc(cx: number, cy: number, r: number, startAngle: number, sweepAngle: number) {
  const start = polarToCartesian(cx, cy, r, startAngle);
  const end = polarToCartesian(cx, cy, r, startAngle + sweepAngle);
  const largeArcFlag = sweepAngle > 180 ? 1 : 0;
  return `M ${start.x.toFixed(2)} ${start.y.toFixed(2)} A ${r} ${r} 0 ${largeArcFlag} 1 ${end.x.toFixed(2)} ${end.y.toFixed(2)}`;
}

function tempToAngle(temp: number): number {
  const clamped = Math.min(MAX_TEMP, Math.max(MIN_TEMP, temp));
  const ratio = (clamped - MIN_TEMP) / (MAX_TEMP - MIN_TEMP);
  return START_ANGLE + ratio * SWEEP_ANGLE;
}

function getStatusBadgeStyle(status: AlertStatus) {
  switch (status) {
    case 'PANAS':
      return {
        label: 'PANAS',
        bg: theme.colors.statusDangerBg,
        color: theme.colors.statusDanger,
      };
    case 'HANGAT':
      return {
        label: 'HANGAT',
        bg: theme.colors.statusWarningBg,
        color: theme.colors.statusWarning,
      };
    default:
      return {
        label: 'NORMAL',
        bg: theme.colors.statusNormalBg,
        color: theme.colors.statusNormal,
      };
  }
}

interface TempArcGaugeProps {
  onFeedback?: (msg: string) => void;
}

export function TempArcGauge({ onFeedback }: TempArcGaugeProps) {
  const suhu = useIotStore((s) => s.suhu);
  const threshold = useIotStore((s) => s.threshold);
  const status = useIotStore((s) => s.status);
  const mode = useIotStore((s) => s.mode);
  const [tempAnim] = useState(() => new Animated.Value(suhu));
  const [displayTemp, setDisplayTemp] = useState(suhu);

  useEffect(() => {
    const id = tempAnim.addListener(({ value }) => {
      setDisplayTemp(value);
    });
    return () => {
      tempAnim.removeListener(id);
    };
  }, [tempAnim]);

  useEffect(() => {
    Animated.timing(tempAnim, {
      toValue: suhu,
      duration: 480,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: false,
    }).start();
  }, [suhu, tempAnim]);

  const arcPath = describeArc(CX, CY, RADIUS, START_ANGLE, SWEEP_ANGLE);
  const thumbPos = polarToCartesian(CX, CY, RADIUS, tempToAngle(displayTemp));
  const threshPos = polarToCartesian(CX, CY, RADIUS, tempToAngle(threshold));
  const badge = getStatusBadgeStyle(status);

  const handleModePress = (nextMode: ControlMode) => {
    if (nextMode === mode) return;
    hapticSelection();
    const sent = publishMode(nextMode);
    if (sent) {
      onFeedback?.(`Perintah Mode ${nextMode} dikirim ke NodeMCU`);
    } else {
      onFeedback?.('MQTT belum terhubung — mode belum terkirim');
    }
  };

  return (
    <View style={styles.card}>
      <View style={styles.headerRow}>
        <View>
          <Text style={styles.title}>Suhu Ruangan</Text>
          <Text style={styles.subtitle}>
            Batas Otomatis: {threshold.toFixed(1)}°C
          </Text>
        </View>
        <View style={[styles.statusBadge, { backgroundColor: badge.bg }]}>
          <View style={[styles.badgeDot, { backgroundColor: badge.color }]} />
          <Text style={[styles.badgeText, { color: badge.color }]}>
            {badge.label}
          </Text>
        </View>
      </View>

      <View style={styles.gaugeWrapper}>
        <View style={styles.svgBox}>
          <Svg viewBox="0 0 300 204" width="100%" height="100%">
            <Defs>
              <LinearGradient id="tempArcGradient" x1="0%" y1="60%" x2="100%" y2="40%">
                <Stop offset="0%" stopColor={theme.colors.tempGradient.c0} />
                <Stop offset="28%" stopColor={theme.colors.tempGradient.c28} />
                <Stop offset="56%" stopColor={theme.colors.tempGradient.c56} />
                <Stop offset="80%" stopColor={theme.colors.tempGradient.c80} />
                <Stop offset="100%" stopColor={theme.colors.tempGradient.c100} />
              </LinearGradient>
            </Defs>

            {/* Lapisan cahaya lembut di belakang busur */}
            <Path
              d={arcPath}
              fill="none"
              stroke="url(#tempArcGradient)"
              strokeWidth={18}
              strokeLinecap="round"
              opacity={0.22}
            />

            {/* Busur gradasi utama */}
            <Path
              d={arcPath}
              fill="none"
              stroke="url(#tempArcGradient)"
              strokeWidth={11}
              strokeLinecap="round"
            />

            {/* Penanda batas suhu (Threshold marker) */}
            <Circle
              cx={threshPos.x}
              cy={threshPos.y}
              r={4.5}
              fill={theme.colors.background}
              stroke={theme.colors.textPrimary}
              strokeWidth={2}
            />

            {/* Thumb indikator suhu aktual */}
            <G x={thumbPos.x} y={thumbPos.y}>
              <Circle
                cx={0}
                cy={0}
                r={16}
                fill="rgba(255, 255, 255, 0.22)"
                stroke="rgba(255, 255, 255, 0.5)"
                strokeWidth={1.5}
              />
              <Circle cx={0} cy={0} r={5.5} fill="rgba(255, 255, 255, 0.85)" />
            </G>
          </Svg>

          {/* Teks suhu & label presisi di tengah busur */}
          <View style={styles.centerReadout} pointerEvents="none">
            <Text style={styles.tempValue}>{suhu.toFixed(1)}°C</Text>
            <Text style={styles.tempLabel}>Suhu Aktual</Text>
          </View>
        </View>

        {/* Skala kiri & kanan sejajar persis di bawah ujung busur */}
        <View style={styles.scaleRow}>
          <Text style={styles.scaleText}>{MIN_TEMP}°C</Text>
          <Text style={styles.scaleText}>{MAX_TEMP}°C</Text>
        </View>
      </View>

      {/* Pemilih Mode AUTO / MANUAL (gaya pill referensi.html) */}
      <View style={styles.modeRow}>
        {(['AUTO', 'MANUAL'] as const).map((item) => {
          const active = mode === item;
          return (
            <Pressable
              key={item}
              onPress={() => handleModePress(item)}
              accessibilityRole="button"
              style={[styles.modeBtn, active && styles.modeBtnActive]}
            >
              <Text style={[styles.modeText, active && styles.modeTextActive]}>
                Mode {item === 'AUTO' ? 'Otomatis' : 'Manual'}
              </Text>
            </Pressable>
          );
        })}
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
    paddingHorizontal: 18,
    paddingTop: 18,
    paddingBottom: 16,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  title: {
    color: theme.colors.textPrimary,
    fontSize: 18,
    fontWeight: '600',
    letterSpacing: -0.3,
  },
  subtitle: {
    color: theme.colors.textMuted,
    fontSize: 12,
    marginTop: 2,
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
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.4,
  },
  gaugeWrapper: {
    width: '100%',
    maxWidth: 292,
    alignSelf: 'center',
    marginTop: 4,
  },
  svgBox: {
    width: '100%',
    aspectRatio: 300 / 204,
    position: 'relative',
    justifyContent: 'center',
    alignItems: 'center',
  },
  centerReadout: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: '46%',
    alignItems: 'center',
    justifyContent: 'center',
  },
  tempValue: {
    color: theme.colors.textPrimary,
    fontSize: 38,
    fontWeight: '600',
    letterSpacing: -1,
    fontVariant: ['tabular-nums'],
    textAlign: 'center',
  },
  tempLabel: {
    color: theme.colors.textMuted,
    fontSize: 12.5,
    fontWeight: '400',
    marginTop: 2,
    textAlign: 'center',
  },
  scaleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 34,
    marginTop: 2,
    marginBottom: 4,
  },
  scaleText: {
    color: theme.colors.textMuted,
    fontSize: 12,
    fontWeight: '500',
    fontVariant: ['tabular-nums'],
    textAlign: 'center',
  },
  modeRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 8,
    backgroundColor: theme.colors.toggleTrack,
    borderRadius: theme.radius.pill,
    padding: 4,
  },
  modeBtn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: theme.radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modeBtnActive: {
    backgroundColor: theme.colors.surfaceActive,
  },
  modeText: {
    color: theme.colors.textMuted,
    fontSize: 13,
    fontWeight: '500',
  },
  modeTextActive: {
    color: theme.colors.textPrimary,
    fontWeight: '600',
  },
});
