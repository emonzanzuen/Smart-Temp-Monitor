import React, { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View, type LayoutChangeEvent } from 'react-native';
import Svg, { Circle, Defs, Line, LinearGradient, Path, Stop } from 'react-native-svg';
import { ArrowDownRight, ArrowUpRight, ChevronRight, Minus } from 'lucide-react-native';
import { router } from 'expo-router';
import { theme } from '../../constants/theme';
import { useIotStore } from '../../store/useIotStore';
import { hapticLight } from '../../utils/haptics';

const SPARK_HEIGHT = 64;
const PAD_Y = 10;
const PAD_X = 8;

interface PointXY {
  x: number;
  y: number;
}

/**
 * Kurva Bezier halus (Catmull-Rom -> Cubic Bezier) agar garis tidak patah-patah.
 */
function buildSmoothPath(coords: PointXY[]): string {
  if (coords.length === 0) return '';
  if (coords.length === 1) return `M ${coords[0].x.toFixed(1)} ${coords[0].y.toFixed(1)}`;

  let d = `M ${coords[0].x.toFixed(1)} ${coords[0].y.toFixed(1)}`;
  for (let i = 0; i < coords.length - 1; i++) {
    const p0 = coords[Math.max(0, i - 1)];
    const p1 = coords[i];
    const p2 = coords[i + 1];
    const p3 = coords[Math.min(coords.length - 1, i + 2)];

    const cp1x = p1.x + (p2.x - p0.x) / 6;
    const cp1y = p1.y + (p2.y - p0.y) / 6;
    const cp2x = p2.x - (p3.x - p1.x) / 6;
    const cp2y = p2.y - (p3.y - p1.y) / 6;

    d += ` C ${cp1x.toFixed(1)} ${cp1y.toFixed(1)}, ${cp2x.toFixed(1)} ${cp2y.toFixed(1)}, ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}`;
  }
  return d;
}

export function TempSparklineCard() {
  const realtimeHistory = useIotStore((s) => s.realtimeHistory);
  const threshold = useIotStore((s) => s.threshold);
  const suhu = useIotStore((s) => s.suhu);
  const status = useIotStore((s) => s.status);
  const [plotWidth, setPlotWidth] = useState(0);

  const handleLayout = (event: LayoutChangeEvent) => {
    const w = Math.floor(event.nativeEvent.layout.width);
    if (w > 0 && w !== plotWidth) {
      setPlotWidth(w);
    }
  };

  const summary = useMemo(() => {
    const points = realtimeHistory;
    if (points.length < 2) {
      return {
        delta: 0,
        direction: 'stable' as const,
        min: suhu,
        max: suhu,
      };
    }

    const first = points[0].temperature;
    const last = points[points.length - 1].temperature;
    const delta = Number((last - first).toFixed(1));
    let min = points[0].temperature;
    let max = points[0].temperature;
    for (const p of points) {
      if (p.temperature < min) min = p.temperature;
      if (p.temperature > max) max = p.temperature;
    }

    const direction =
      delta >= 0.3
        ? ('up' as const)
        : delta <= -0.3
          ? ('down' as const)
          : ('stable' as const);

    return { delta, direction, min, max };
  }, [realtimeHistory, suhu]);

  const accentColor =
    status === 'PANAS'
      ? theme.colors.statusDanger
      : status === 'HANGAT'
        ? theme.colors.statusWarning
        : theme.colors.humidityAccent;

  const geometry = useMemo(() => {
    const safeW = Math.max(80, plotWidth);
    const innerW = Math.max(20, safeW - PAD_X * 2);
    const innerH = SPARK_HEIGHT - PAD_Y * 2;
    const points = realtimeHistory;

    if (points.length < 2) {
      return {
        safeW,
        linePath: '',
        areaPath: '',
        threshY: SPARK_HEIGHT / 2,
        lastCoord: null as PointXY | null,
      };
    }

    const temps = points.map((p) => p.temperature);
    const rawMin = Math.min(...temps, threshold);
    const rawMax = Math.max(...temps, threshold);
    const span = Math.max(1.5, rawMax - rawMin);
    const yMin = rawMin - span * 0.16;
    const yMax = rawMax + span * 0.16;
    const ySpan = Math.max(1, yMax - yMin);

    const toY = (v: number) => PAD_Y + ((yMax - v) / ySpan) * innerH;
    const toX = (i: number) => PAD_X + (i / (points.length - 1)) * innerW;

    const coords: PointXY[] = points.map((p, i) => ({
      x: toX(i),
      y: toY(p.temperature),
    }));

    const linePath = buildSmoothPath(coords);
    const bottomY = SPARK_HEIGHT - 2;
    const lastCoord = coords[coords.length - 1];
    const areaPath = `${linePath} L ${lastCoord.x.toFixed(1)} ${bottomY.toFixed(1)} L ${coords[0].x.toFixed(1)} ${bottomY.toFixed(1)} Z`;

    return {
      safeW,
      linePath,
      areaPath,
      threshY: toY(threshold),
      lastCoord,
    };
  }, [plotWidth, realtimeHistory, threshold]);

  const trendMeta =
    summary.direction === 'up'
      ? {
          color: theme.colors.statusWarning,
          value: `+${summary.delta.toFixed(1)}°C`,
          Icon: ArrowUpRight,
        }
      : summary.direction === 'down'
        ? {
            color: theme.colors.humidityAccent,
            value: `${summary.delta.toFixed(1)}°C`,
            Icon: ArrowDownRight,
          }
        : {
            color: theme.colors.statusNormal,
            value: 'Stabil',
            Icon: Minus,
          };

  const TrendIcon = trendMeta.Icon;

  return (
    <Pressable
      onPress={() => {
        hapticLight();
        router.push('/(tabs)/monitor');
      }}
      accessibilityRole="button"
      accessibilityLabel="Buka grafik tren suhu lengkap"
      style={({ pressed }) => [styles.card, pressed && styles.cardPressed]}
    >
      <View style={styles.headerRow}>
        <View style={styles.leftBlock}>
          <Text style={styles.eyebrow}>TREN 15 MENIT</Text>
          <View style={styles.deltaRow}>
            <TrendIcon size={15} color={trendMeta.color} strokeWidth={2.4} />
            <Text style={[styles.deltaValue, { color: trendMeta.color }]}>
              {trendMeta.value}
            </Text>
            <Text style={styles.rangeCaption}>
              • {summary.min.toFixed(1)}°–{summary.max.toFixed(1)}°
            </Text>
          </View>
        </View>

        <View style={styles.chevronCircle}>
          <ChevronRight size={15} color={theme.colors.textSecondary} />
        </View>
      </View>

      <View style={styles.plotWell} onLayout={handleLayout}>
        {realtimeHistory.length < 2 ? (
          <View style={styles.emptyWrap}>
            <View style={styles.emptyLine} />
          </View>
        ) : plotWidth > 0 ? (
          <Svg width={geometry.safeW} height={SPARK_HEIGHT}>
            <Defs>
              <LinearGradient id="sparkFillGrad" x1="0" y1="0" x2="0" y2="1">
                <Stop offset="0%" stopColor={accentColor} stopOpacity="0.3" />
                <Stop offset="75%" stopColor={accentColor} stopOpacity="0.06" />
                <Stop offset="100%" stopColor={accentColor} stopOpacity="0" />
              </LinearGradient>
            </Defs>

            {/* Garis referensi tengah sangat halus */}
            <Line
              x1={PAD_X}
              y1={SPARK_HEIGHT / 2}
              x2={geometry.safeW - PAD_X}
              y2={SPARK_HEIGHT / 2}
              stroke="rgba(255,255,255,0.04)"
              strokeWidth={1}
            />

            {/* Garis batas (threshold) */}
            <Line
              x1={PAD_X}
              y1={geometry.threshY}
              x2={geometry.safeW - PAD_X}
              y2={geometry.threshY}
              stroke={theme.colors.statusOrange}
              strokeWidth={1.1}
              strokeDasharray="4,4"
              opacity={0.65}
            />

            {/* Gradient area */}
            <Path d={geometry.areaPath} fill="url(#sparkFillGrad)" />

            {/* Soft glow di bawah kurva */}
            <Path
              d={geometry.linePath}
              fill="none"
              stroke={accentColor}
              strokeWidth={5.5}
              strokeLinecap="round"
              strokeLinejoin="round"
              opacity={0.18}
            />

            {/* Kurva utama halus */}
            <Path
              d={geometry.linePath}
              fill="none"
              stroke={accentColor}
              strokeWidth={2.2}
              strokeLinecap="round"
              strokeLinejoin="round"
            />

            {/* Titik beacon aktif di titik terakhir */}
            {geometry.lastCoord && (
              <>
                <Circle
                  cx={geometry.lastCoord.x}
                  cy={geometry.lastCoord.y}
                  r={7}
                  fill={accentColor}
                  opacity={0.22}
                />
                <Circle
                  cx={geometry.lastCoord.x}
                  cy={geometry.lastCoord.y}
                  r={3.2}
                  fill={theme.colors.textPrimary}
                  stroke={accentColor}
                  strokeWidth={1.8}
                />
              </>
            )}
          </Svg>
        ) : null}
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
    padding: 15,
    gap: 12,
  },
  cardPressed: {
    backgroundColor: theme.colors.surfaceElevated,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  leftBlock: {
    flex: 1,
    gap: 3,
  },
  eyebrow: {
    color: theme.colors.textMuted,
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.9,
  },
  deltaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  deltaValue: {
    fontSize: 15,
    fontWeight: '700',
    letterSpacing: -0.2,
    fontVariant: ['tabular-nums'],
  },
  rangeCaption: {
    color: theme.colors.textMuted,
    fontSize: 12,
    fontWeight: '500',
    fontVariant: ['tabular-nums'],
    marginLeft: 2,
  },
  chevronCircle: {
    width: 32,
    height: 32,
    borderRadius: theme.radius.pill,
    backgroundColor: theme.colors.surfaceElevated,
    borderWidth: 1,
    borderColor: theme.colors.surfaceBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  plotWell: {
    width: '100%',
    height: SPARK_HEIGHT,
    backgroundColor: theme.colors.toggleTrack,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: theme.colors.surfaceBorder,
    overflow: 'hidden',
    justifyContent: 'center',
  },
  emptyWrap: {
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: 14,
  },
  emptyLine: {
    height: 1.5,
    borderRadius: 2,
    backgroundColor: theme.colors.surfaceElevated,
  },
});
