import React, { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
  type LayoutChangeEvent,
} from 'react-native';
import Svg, {
  Circle,
  Defs,
  Line,
  LinearGradient,
  Path,
  Stop,
  Text as SvgText,
} from 'react-native-svg';
import { Droplets, Fan, RefreshCw, TrendingDown, TrendingUp } from 'lucide-react-native';
import { theme } from '../../constants/theme';
import type { AlertStatus, ChartDataPoint, MonitorTimeRange } from '../../types/iot';

const RANGES: { key: MonitorTimeRange; label: string }[] = [
  { key: '15m', label: '15 Menit' },
  { key: '1h', label: '1 Jam' },
  { key: '24h', label: '24 Jam' },
  { key: '7d', label: '7 Hari' },
];

const CHART_HEIGHT = 186;
const PAD_TOP = 16;
const PAD_BOTTOM = 26;
const PAD_LEFT = 38;
const PAD_RIGHT = 14;

function formatPointTime(ts: number, range: MonitorTimeRange): string {
  const d = new Date(ts);
  if (range === '7d') {
    return new Intl.DateTimeFormat('id-ID', {
      day: '2-digit',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    }).format(d);
  }
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  const ss = String(d.getSeconds()).padStart(2, '0');
  return range === '15m' ? `${hh}:${mm}:${ss}` : `${hh}:${mm}`;
}

function formatAxisLabel(ts: number, range: MonitorTimeRange): string {
  const d = new Date(ts);
  if (range === '7d') {
    return new Intl.DateTimeFormat('id-ID', {
      day: '2-digit',
      month: 'short',
    }).format(d);
  }
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  return `${hh}:${mm}`;
}

function getStatusColor(status: AlertStatus): string {
  if (status === 'PANAS') return theme.colors.statusDanger;
  if (status === 'HANGAT') return theme.colors.statusWarning;
  return theme.colors.statusNormal;
}

interface TempTrendChartProps {
  range: MonitorTimeRange;
  onSelectRange: (next: MonitorTimeRange) => void;
  points: ChartDataPoint[];
  threshold: number;
  loading: boolean;
  error: string | null;
  onRefresh: () => void;
}

export function TempTrendChart({
  range,
  onSelectRange,
  points,
  threshold,
  loading,
  error,
  onRefresh,
}: TempTrendChartProps) {
  const [chartWidth, setChartWidth] = useState(320);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const handleLayout = (event: LayoutChangeEvent) => {
    const w = Math.floor(event.nativeEvent.layout.width);
    if (w > 0 && w !== chartWidth) {
      setChartWidth(w);
    }
  };

  const stats = useMemo(() => {
    if (points.length === 0) return null;
    let min = points[0].temperature;
    let max = points[0].temperature;
    let sum = 0;
    for (const pt of points) {
      if (pt.temperature < min) min = pt.temperature;
      if (pt.temperature > max) max = pt.temperature;
      sum += pt.temperature;
    }
    return {
      min,
      max,
      avg: sum / points.length,
    };
  }, [points]);

  const selectedPoint = useMemo(() => {
    if (points.length === 0) return null;
    if (selectedId) {
      const match = points.find((p) => p.id === selectedId);
      if (match) return match;
    }
    return points[points.length - 1];
  }, [points, selectedId]);

  const geometry = useMemo(() => {
    const plotW = Math.max(120, chartWidth - PAD_LEFT - PAD_RIGHT);
    const plotH = CHART_HEIGHT - PAD_TOP - PAD_BOTTOM;

    const temps = points.map((p) => p.temperature);
    const rawMin = temps.length > 0 ? Math.min(...temps, threshold) : 20;
    const rawMax = temps.length > 0 ? Math.max(...temps, threshold) : 38;
    const padSpan = Math.max(2, (rawMax - rawMin) * 0.2);
    const yMin = Math.floor(rawMin - padSpan);
    const yMax = Math.ceil(rawMax + padSpan);
    const ySpan = Math.max(1, yMax - yMin);

    const toY = (val: number) => PAD_TOP + ((yMax - val) / ySpan) * plotH;
    const toX = (index: number) => {
      if (points.length <= 1) return PAD_LEFT + plotW / 2;
      return PAD_LEFT + (index / (points.length - 1)) * plotW;
    };

    const coords = points.map((pt, i) => ({
      point: pt,
      x: toX(i),
      y: toY(pt.temperature),
    }));

    const linePath =
      coords.length > 0
        ? coords
            .map((c, i) => `${i === 0 ? 'M' : 'L'} ${c.x.toFixed(1)} ${c.y.toFixed(1)}`)
            .join(' ')
        : '';

    const areaPath =
      coords.length > 1
        ? `${linePath} L ${coords[coords.length - 1].x.toFixed(1)} ${(PAD_TOP + plotH).toFixed(1)} L ${coords[0].x.toFixed(1)} ${(PAD_TOP + plotH).toFixed(1)} Z`
        : '';

    const threshY = toY(threshold);
    const yTicks = [yMax, Math.round((yMax + yMin) / 2), yMin];

    return {
      plotW,
      plotH,
      coords,
      linePath,
      areaPath,
      threshY,
      yTicks,
      toY,
    };
  }, [chartWidth, points, threshold]);

  const selectedCoord = selectedPoint
    ? geometry.coords.find((c) => c.point.id === selectedPoint.id) ?? null
    : null;

  return (
    <View style={styles.card}>
      {/* Header & Refresh */}
      <View style={styles.headerRow}>
        <View style={styles.headerLeft}>
          <Text style={styles.title}>Tren Suhu Ruangan</Text>
          <View style={styles.subRow}>
            {range === '15m' && <View style={styles.liveDot} />}
            <Text style={styles.subtitle}>
              {range === '15m'
                ? 'Live MQTT (15 menit terakhir)'
                : `Riwayat Supabase • ${points.length} titik`}
            </Text>
          </View>
        </View>

        <Pressable
          onPress={onRefresh}
          disabled={loading}
          accessibilityRole="button"
          accessibilityLabel="Muat ulang grafik"
          style={({ pressed }) => [styles.refreshBtn, pressed && styles.refreshPressed]}
        >
          <RefreshCw size={15} color={theme.colors.textSecondary} />
        </Pressable>
      </View>

      {/* Filter Rentang Waktu */}
      <View style={styles.rangeBar}>
        {RANGES.map((item) => {
          const active = range === item.key;
          return (
            <Pressable
              key={item.key}
              onPress={() => {
                setSelectedId(null);
                onSelectRange(item.key);
              }}
              accessibilityRole="button"
              style={[styles.rangeBtn, active && styles.rangeBtnActive]}
            >
              <Text style={[styles.rangeText, active && styles.rangeTextActive]}>
                {item.label}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {/* Area Grafik SVG */}
      <View style={styles.chartBox} onLayout={handleLayout}>
        {loading ? (
          <View style={styles.centerState}>
            <ActivityIndicator size="small" color={theme.colors.primary} />
            <Text style={styles.stateText}>Memuat data grafik…</Text>
          </View>
        ) : error ? (
          <View style={styles.centerState}>
            <Text style={styles.errorText}>{error}</Text>
          </View>
        ) : points.length === 0 ? (
          <View style={styles.centerState}>
            <Text style={styles.stateText}>
              {range === '15m'
                ? 'Menunggu data sensor realtime dari MQTT…'
                : 'Belum ada data suhu pada rentang waktu ini.'}
            </Text>
          </View>
        ) : (
          <View style={styles.svgContainer}>
            <Svg width={chartWidth} height={CHART_HEIGHT}>
              <Defs>
                <LinearGradient id="tempAreaGrad" x1="0" y1="0" x2="0" y2="1">
                  <Stop offset="0%" stopColor={theme.colors.humidityAccent} stopOpacity="0.28" />
                  <Stop offset="100%" stopColor={theme.colors.humidityAccent} stopOpacity="0.01" />
                </LinearGradient>
              </Defs>

              {/* Grid horizontal & label Y */}
              {geometry.yTicks.map((tick) => {
                const y = geometry.toY(tick);
                return (
                  <React.Fragment key={`y-${tick}`}>
                    <Line
                      x1={PAD_LEFT}
                      y1={y}
                      x2={chartWidth - PAD_RIGHT}
                      y2={y}
                      stroke="rgba(255,255,255,0.06)"
                      strokeWidth={1}
                    />
                    <SvgText
                      x={PAD_LEFT - 6}
                      y={y + 4}
                      textAnchor="end"
                      fill={theme.colors.textMuted}
                      fontSize={10}
                    >
                      {tick}°
                    </SvgText>
                  </React.Fragment>
                );
              })}

              {/* Garis Threshold (batas suhu otomatis) */}
              <Line
                x1={PAD_LEFT}
                y1={geometry.threshY}
                x2={chartWidth - PAD_RIGHT}
                y2={geometry.threshY}
                stroke={theme.colors.statusOrange}
                strokeWidth={1.4}
                strokeDasharray="5,4"
              />
              <SvgText
                x={chartWidth - PAD_RIGHT}
                y={Math.max(12, geometry.threshY - 5)}
                textAnchor="end"
                fill={theme.colors.statusOrange}
                fontSize={10}
                fontWeight="600"
              >
                Batas {threshold.toFixed(1)}°C
              </SvgText>

              {/* Area gradasi di bawah kurva */}
              {geometry.areaPath ? (
                <Path d={geometry.areaPath} fill="url(#tempAreaGrad)" />
              ) : null}

              {/* Kurva utama */}
              {geometry.linePath ? (
                <Path
                  d={geometry.linePath}
                  fill="none"
                  stroke={theme.colors.humidityAccent}
                  strokeWidth={2.5}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              ) : null}

              {/* Garis bantu & titik terpilih */}
              {selectedCoord && (
                <>
                  <Line
                    x1={selectedCoord.x}
                    y1={PAD_TOP}
                    x2={selectedCoord.x}
                    y2={PAD_TOP + geometry.plotH}
                    stroke="rgba(255,255,255,0.18)"
                    strokeWidth={1}
                    strokeDasharray="3,3"
                  />
                  <Circle
                    cx={selectedCoord.x}
                    cy={selectedCoord.y}
                    r={9}
                    fill="rgba(30, 227, 207, 0.24)"
                  />
                  <Circle
                    cx={selectedCoord.x}
                    cy={selectedCoord.y}
                    r={4.5}
                    fill={theme.colors.textPrimary}
                    stroke={theme.colors.humidityAccent}
                    strokeWidth={2}
                  />
                </>
              )}

              {/* Label X (awal & akhir) */}
              <SvgText
                x={PAD_LEFT}
                y={CHART_HEIGHT - 6}
                textAnchor="start"
                fill={theme.colors.textMuted}
                fontSize={10}
              >
                {formatAxisLabel(points[0].timestamp, range)}
              </SvgText>
              {points.length > 1 && (
                <SvgText
                  x={chartWidth - PAD_RIGHT}
                  y={CHART_HEIGHT - 6}
                  textAnchor="end"
                  fill={theme.colors.textMuted}
                  fontSize={10}
                >
                  {formatAxisLabel(points[points.length - 1].timestamp, range)}
                </SvgText>
              )}
            </Svg>

            {/* Area sentuh interaktif untuk memilih titik tooltip */}
            <View style={styles.touchOverlay} pointerEvents="box-none">
              {geometry.coords.map((c) => {
                const sliceWidth = Math.max(
                  14,
                  geometry.plotW / Math.max(1, geometry.coords.length)
                );
                return (
                  <Pressable
                    key={c.point.id}
                    onPress={() => setSelectedId(c.point.id)}
                    accessibilityRole="button"
                    accessibilityLabel={`Titik suhu ${c.point.temperature.toFixed(1)} derajat`}
                    style={[
                      styles.touchSlot,
                      {
                        left: Math.max(PAD_LEFT, c.x - sliceWidth / 2),
                        width: sliceWidth,
                      },
                    ]}
                  />
                );
              })}
            </View>
          </View>
        )}
      </View>

      {/* Tooltip Interaktif Titik Terpilih */}
      {selectedPoint && !loading && !error && (
        <View style={styles.tooltipCard}>
          <View style={styles.tooltipTop}>
            <Text style={styles.tooltipTime}>
              {formatPointTime(selectedPoint.timestamp, range)}
            </Text>
            <View style={styles.tooltipBadgeRow}>
              <View
                style={[
                  styles.tooltipStatusDot,
                  { backgroundColor: getStatusColor(selectedPoint.alertStatus) },
                ]}
              />
              <Text
                style={[
                  styles.tooltipStatusText,
                  { color: getStatusColor(selectedPoint.alertStatus) },
                ]}
              >
                {selectedPoint.alertStatus}
              </Text>
            </View>
          </View>

          <View style={styles.tooltipMetrics}>
            <Text style={styles.tooltipTemp}>{selectedPoint.temperature.toFixed(1)}°C</Text>
            <View style={styles.tooltipMetaItem}>
              <Droplets size={13} color={theme.colors.humidityAccent} />
              <Text style={styles.tooltipMetaText}>
                {selectedPoint.humidity > 0 ? `${Math.round(selectedPoint.humidity)}%` : 'N/A'}
              </Text>
            </View>
            <View style={styles.tooltipMetaItem}>
              <Fan
                size={13}
                color={
                  selectedPoint.fanOn ? theme.colors.fanActive : theme.colors.textMuted
                }
              />
              <Text
                style={[
                  styles.tooltipMetaText,
                  selectedPoint.fanOn && styles.fanActiveText,
                ]}
              >
                {selectedPoint.fanOn ? 'Kipas ON' : 'Kipas OFF'}
              </Text>
            </View>
          </View>
        </View>
      )}

      {/* Ringkasan Statistik Min / Rata-rata / Max */}
      <View style={styles.statsRow}>
        <View style={styles.statBox}>
          <View style={styles.statLabelRow}>
            <TrendingDown size={12} color={theme.colors.humidityAccent} />
            <Text style={styles.statLabel}>Minimum</Text>
          </View>
          <Text style={styles.statValue}>
            {stats ? `${stats.min.toFixed(1)}°C` : '--'}
          </Text>
        </View>

        <View style={styles.statBox}>
          <Text style={styles.statLabel}>Rata-rata</Text>
          <Text style={[styles.statValue, styles.statAvgValue]}>
            {stats ? `${stats.avg.toFixed(1)}°C` : '--'}
          </Text>
        </View>

        <View style={styles.statBox}>
          <View style={styles.statLabelRow}>
            <TrendingUp size={12} color={theme.colors.statusOrange} />
            <Text style={styles.statLabel}>Maksimum</Text>
          </View>
          <Text style={styles.statValue}>
            {stats ? `${stats.max.toFixed(1)}°C` : '--'}
          </Text>
        </View>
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
    padding: 16,
    gap: 12,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  headerLeft: {
    flex: 1,
  },
  title: {
    color: theme.colors.textPrimary,
    fontSize: 16,
    fontWeight: '600',
    letterSpacing: -0.2,
  },
  subRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 2,
  },
  liveDot: {
    width: 7,
    height: 7,
    borderRadius: theme.radius.pill,
    backgroundColor: theme.colors.statusOnline,
  },
  subtitle: {
    color: theme.colors.textMuted,
    fontSize: 12,
  },
  refreshBtn: {
    width: 34,
    height: 34,
    borderRadius: theme.radius.pill,
    backgroundColor: theme.colors.surfaceElevated,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.05)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  refreshPressed: {
    backgroundColor: theme.colors.surfaceHover,
  },
  rangeBar: {
    flexDirection: 'row',
    backgroundColor: theme.colors.toggleTrack,
    borderRadius: theme.radius.pill,
    padding: 4,
    gap: 4,
  },
  rangeBtn: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: theme.radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rangeBtnActive: {
    backgroundColor: theme.colors.surfaceActive,
  },
  rangeText: {
    color: theme.colors.textMuted,
    fontSize: 11.5,
    fontWeight: '500',
  },
  rangeTextActive: {
    color: theme.colors.textPrimary,
    fontWeight: '600',
  },
  chartBox: {
    width: '100%',
    minHeight: CHART_HEIGHT,
    justifyContent: 'center',
  },
  svgContainer: {
    position: 'relative',
    width: '100%',
    height: CHART_HEIGHT,
  },
  touchOverlay: {
    position: 'absolute',
    top: PAD_TOP,
    left: 0,
    right: 0,
    bottom: PAD_BOTTOM,
  },
  touchSlot: {
    position: 'absolute',
    top: 0,
    bottom: 0,
  },
  centerState: {
    height: CHART_HEIGHT,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingHorizontal: 16,
  },
  stateText: {
    color: theme.colors.textMuted,
    fontSize: 12.5,
    textAlign: 'center',
  },
  errorText: {
    color: theme.colors.statusWarning,
    fontSize: 12.5,
    textAlign: 'center',
    lineHeight: 18,
  },
  tooltipCard: {
    backgroundColor: theme.colors.surfaceElevated,
    borderRadius: 18,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.05)',
    gap: 6,
  },
  tooltipTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  tooltipTime: {
    color: theme.colors.textMuted,
    fontSize: 11.5,
    fontWeight: '500',
  },
  tooltipBadgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  tooltipStatusDot: {
    width: 6,
    height: 6,
    borderRadius: theme.radius.pill,
  },
  tooltipStatusText: {
    fontSize: 11,
    fontWeight: '700',
  },
  tooltipMetrics: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  tooltipTemp: {
    color: theme.colors.textPrimary,
    fontSize: 20,
    fontWeight: '700',
  },
  tooltipMetaItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  tooltipMetaText: {
    color: theme.colors.textSecondary,
    fontSize: 12.5,
    fontWeight: '500',
  },
  fanActiveText: {
    color: theme.colors.fanActive,
  },
  statsRow: {
    flexDirection: 'row',
    gap: 8,
  },
  statBox: {
    flex: 1,
    backgroundColor: theme.colors.toggleTrack,
    borderRadius: 18,
    paddingVertical: 10,
    paddingHorizontal: 10,
    alignItems: 'center',
    gap: 4,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.04)',
  },
  statLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  statLabel: {
    color: theme.colors.textMuted,
    fontSize: 11,
    fontWeight: '500',
  },
  statValue: {
    color: theme.colors.textPrimary,
    fontSize: 15,
    fontWeight: '600',
  },
  statAvgValue: {
    color: theme.colors.humidityAccent,
  },
});
