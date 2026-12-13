import React, { useMemo, useState } from 'react';
import {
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
} from 'react-native-svg';
import { Droplets, Fan, RefreshCw, TrendingDown, TrendingUp } from 'lucide-react-native';
import { theme } from '../../constants/theme';
import { SkeletonBlock } from '../ui/SkeletonBlock';
import type { AlertStatus, ChartDataPoint, MonitorTimeRange } from '../../types/iot';

const RANGES: { key: MonitorTimeRange; label: string }[] = [
  { key: '15m', label: '15m' },
  { key: '1h', label: '1 Jam' },
  { key: '24h', label: '24 Jam' },
  { key: '7d', label: '7 Hari' },
];

const PLOT_HEIGHT = 152;
const PLOT_PAD_Y = 12;
const PLOT_PAD_X = 8;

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
  const [plotWidth, setPlotWidth] = useState(0);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const handlePlotLayout = (event: LayoutChangeEvent) => {
    const w = Math.floor(event.nativeEvent.layout.width);
    if (w > 0 && w !== plotWidth) {
      setPlotWidth(w);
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
    const safeWidth = Math.max(120, plotWidth);
    const innerW = Math.max(40, safeWidth - PLOT_PAD_X * 2);
    const innerH = PLOT_HEIGHT - PLOT_PAD_Y * 2;

    const temps = points.map((p) => p.temperature);
    const rawMin = temps.length > 0 ? Math.min(...temps, threshold) : 20;
    const rawMax = temps.length > 0 ? Math.max(...temps, threshold) : 38;
    const padSpan = Math.max(2, (rawMax - rawMin) * 0.18);
    const yMin = Math.floor(rawMin - padSpan);
    const yMax = Math.ceil(rawMax + padSpan);
    const ySpan = Math.max(1, yMax - yMin);

    const toY = (val: number) => PLOT_PAD_Y + ((yMax - val) / ySpan) * innerH;
    const toX = (index: number) => {
      if (points.length <= 1) return PLOT_PAD_X + innerW / 2;
      return PLOT_PAD_X + (index / (points.length - 1)) * innerW;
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

    const bottomY = PLOT_PAD_Y + innerH;
    const areaPath =
      coords.length > 1
        ? `${linePath} L ${coords[coords.length - 1].x.toFixed(1)} ${bottomY.toFixed(1)} L ${coords[0].x.toFixed(1)} ${bottomY.toFixed(1)} Z`
        : '';

    const threshY = toY(threshold);
    const yTicks = [yMax, Math.round((yMax + yMin) / 2), yMin];

    return {
      safeWidth,
      innerW,
      innerH,
      bottomY,
      coords,
      linePath,
      areaPath,
      threshY,
      yTicks,
      toY,
    };
  }, [plotWidth, points, threshold]);

  const selectedCoord = selectedPoint
    ? geometry.coords.find((c) => c.point.id === selectedPoint.id) ?? null
    : null;

  const midPoint = points.length >= 3 ? points[Math.floor(points.length / 2)] : null;

  return (
    <View style={styles.card}>
      {/* Header & Refresh */}
      <View style={styles.headerRow}>
        <View style={styles.headerLeft}>
          <Text style={styles.title} numberOfLines={1}>
            Tren Suhu Ruangan
          </Text>
          <View style={styles.subRow}>
            {range === '15m' && <View style={styles.liveDot} />}
            <Text style={styles.subtitle} numberOfLines={1}>
              {range === '15m'
                ? 'Live MQTT • 15 menit terakhir'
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
              <Text
                style={[styles.rangeText, active && styles.rangeTextActive]}
                numberOfLines={1}
              >
                {item.label}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {/* Legenda Ringkas (Native Text — anti terpotong) */}
      <View style={styles.legendRow}>
        <View style={styles.legendItem}>
          <View style={styles.legendLineCyan} />
          <Text style={styles.legendText}>Suhu Aktual</Text>
        </View>
        <View style={styles.legendItem}>
          <View style={styles.legendLineThreshold} />
          <Text style={styles.legendThresholdText}>
            Batas {threshold.toFixed(1)}°C
          </Text>
        </View>
      </View>

      {/* Area Grafik (Y-Axis Native + Plot SVG + X-Axis Native) */}
      {loading ? (
        <View style={styles.skeletonWrap}>
          <SkeletonBlock height={PLOT_HEIGHT} borderRadius={16} />
          <View style={styles.skeletonAxisRow}>
            <SkeletonBlock width={44} height={10} borderRadius={6} />
            <SkeletonBlock width={44} height={10} borderRadius={6} />
            <SkeletonBlock width={44} height={10} borderRadius={6} />
          </View>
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
        <View style={styles.chartWrapper}>
          <View style={styles.chartBody}>
            {/* Sumbu Y (Native Text) */}
            <View style={styles.yAxisColumn}>
              {geometry.yTicks.map((tick) => (
                <Text key={`yt-${tick}`} style={styles.axisText} numberOfLines={1}>
                  {tick}°
                </Text>
              ))}
            </View>

            {/* Kanvas Plot SVG */}
            <View style={styles.plotArea} onLayout={handlePlotLayout}>
              {plotWidth > 0 && (
                <>
                  <Svg width={geometry.safeWidth} height={PLOT_HEIGHT}>
                    <Defs>
                      <LinearGradient id="tempAreaGrad" x1="0" y1="0" x2="0" y2="1">
                        <Stop
                          offset="0%"
                          stopColor={theme.colors.humidityAccent}
                          stopOpacity="0.28"
                        />
                        <Stop
                          offset="100%"
                          stopColor={theme.colors.humidityAccent}
                          stopOpacity="0.01"
                        />
                      </LinearGradient>
                    </Defs>

                    {/* Grid horizontal */}
                    {geometry.yTicks.map((tick) => {
                      const y = geometry.toY(tick);
                      return (
                        <Line
                          key={`grid-${tick}`}
                          x1={PLOT_PAD_X}
                          y1={y}
                          x2={geometry.safeWidth - PLOT_PAD_X}
                          y2={y}
                          stroke="rgba(255,255,255,0.07)"
                          strokeWidth={1}
                        />
                      );
                    })}

                    {/* Garis Threshold */}
                    <Line
                      x1={PLOT_PAD_X}
                      y1={geometry.threshY}
                      x2={geometry.safeWidth - PLOT_PAD_X}
                      y2={geometry.threshY}
                      stroke={theme.colors.statusOrange}
                      strokeWidth={1.5}
                      strokeDasharray="5,4"
                    />

                    {/* Area gradasi */}
                    {geometry.areaPath ? (
                      <Path d={geometry.areaPath} fill="url(#tempAreaGrad)" />
                    ) : null}

                    {/* Kurva suhu */}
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
                          y1={PLOT_PAD_Y}
                          x2={selectedCoord.x}
                          y2={geometry.bottomY}
                          stroke="rgba(255,255,255,0.2)"
                          strokeWidth={1}
                          strokeDasharray="3,3"
                        />
                        <Circle
                          cx={selectedCoord.x}
                          cy={selectedCoord.y}
                          r={8.5}
                          fill="rgba(30, 227, 207, 0.24)"
                        />
                        <Circle
                          cx={selectedCoord.x}
                          cy={selectedCoord.y}
                          r={4.2}
                          fill={theme.colors.textPrimary}
                          stroke={theme.colors.humidityAccent}
                          strokeWidth={2}
                        />
                      </>
                    )}
                  </Svg>

                  {/* Area sentuh interaktif untuk memilih titik tooltip */}
                  <View style={styles.touchOverlay} pointerEvents="box-none">
                    {geometry.coords.map((c) => {
                      const sliceWidth = Math.max(
                        12,
                        geometry.innerW / Math.max(1, geometry.coords.length)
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
                              left: Math.max(0, c.x - sliceWidth / 2),
                              width: sliceWidth,
                            },
                          ]}
                        />
                      );
                    })}
                  </View>
                </>
              )}
            </View>
          </View>

          {/* Sumbu X (Native Text — sejajar rapi tanpa terpotong) */}
          <View style={styles.xAxisRow}>
            <Text style={styles.axisText} numberOfLines={1}>
              {formatAxisLabel(points[0].timestamp, range)}
            </Text>
            {midPoint && (
              <Text style={styles.axisText} numberOfLines={1}>
                {formatAxisLabel(midPoint.timestamp, range)}
              </Text>
            )}
            {points.length > 1 && (
              <Text style={styles.axisText} numberOfLines={1}>
                {formatAxisLabel(points[points.length - 1].timestamp, range)}
              </Text>
            )}
          </View>
        </View>
      )}

      {/* Tooltip Interaktif Titik Terpilih */}
      {selectedPoint && !loading && !error && (
        <View style={styles.tooltipCard}>
          <View style={styles.tooltipTop}>
            <Text style={styles.tooltipTime} numberOfLines={1}>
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
            <View style={styles.tooltipMetaGroup}>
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
                  {selectedPoint.fanOn ? 'ON' : 'OFF'}
                </Text>
              </View>
            </View>
          </View>
        </View>
      )}

      {/* Ringkasan Statistik Min / Rata-rata / Maks */}
      <View style={styles.statsRow}>
        <View style={styles.statBox}>
          <View style={styles.statLabelRow}>
            <TrendingDown size={12} color={theme.colors.humidityAccent} />
            <Text style={styles.statLabel} numberOfLines={1}>
              Min
            </Text>
          </View>
          <Text style={styles.statValue} numberOfLines={1}>
            {stats ? `${stats.min.toFixed(1)}°C` : '--'}
          </Text>
        </View>

        <View style={styles.statBox}>
          <Text style={styles.statLabel} numberOfLines={1}>
            Rata-rata
          </Text>
          <Text style={[styles.statValue, styles.statAvgValue]} numberOfLines={1}>
            {stats ? `${stats.avg.toFixed(1)}°C` : '--'}
          </Text>
        </View>

        <View style={styles.statBox}>
          <View style={styles.statLabelRow}>
            <TrendingUp size={12} color={theme.colors.statusOrange} />
            <Text style={styles.statLabel} numberOfLines={1}>
              Maks
            </Text>
          </View>
          <Text style={styles.statValue} numberOfLines={1}>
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
    minWidth: 0,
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
    flexShrink: 1,
  },
  refreshBtn: {
    width: 34,
    height: 34,
    borderRadius: theme.radius.pill,
    backgroundColor: theme.colors.surfaceElevated,
    borderWidth: 1,
    borderColor: theme.colors.surfaceBorder,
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
    paddingHorizontal: 4,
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
  legendRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 2,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  legendLineCyan: {
    width: 12,
    height: 2.5,
    borderRadius: 2,
    backgroundColor: theme.colors.humidityAccent,
  },
  legendLineThreshold: {
    width: 12,
    height: 0,
    borderTopWidth: 2,
    borderStyle: 'dashed',
    borderColor: theme.colors.statusOrange,
  },
  legendText: {
    color: theme.colors.textMuted,
    fontSize: 11,
    fontWeight: '500',
  },
  legendThresholdText: {
    color: theme.colors.statusOrange,
    fontSize: 11,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  chartWrapper: {
    gap: 6,
  },
  chartBody: {
    flexDirection: 'row',
    alignItems: 'stretch',
    height: PLOT_HEIGHT,
  },
  yAxisColumn: {
    width: 34,
    paddingVertical: PLOT_PAD_Y - 6,
    justifyContent: 'space-between',
    alignItems: 'flex-end',
    paddingRight: 6,
  },
  plotArea: {
    flex: 1,
    height: PLOT_HEIGHT,
    position: 'relative',
    overflow: 'hidden',
  },
  xAxisRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingLeft: 36,
    paddingRight: 4,
  },
  axisText: {
    color: theme.colors.textMuted,
    fontSize: 10.5,
    fontWeight: '500',
    fontVariant: ['tabular-nums'],
  },
  touchOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  touchSlot: {
    position: 'absolute',
    top: 0,
    bottom: 0,
  },
  centerState: {
    height: PLOT_HEIGHT + 24,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingHorizontal: 16,
  },
  skeletonWrap: {
    gap: 10,
  },
  skeletonAxisRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: 6,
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
    borderColor: theme.colors.surfaceBorder,
    gap: 6,
  },
  tooltipTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  tooltipTime: {
    color: theme.colors.textMuted,
    fontSize: 11.5,
    fontWeight: '500',
    fontVariant: ['tabular-nums'],
    flexShrink: 1,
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
    fontVariant: ['tabular-nums'],
  },
  tooltipMetaGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  tooltipMetaItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  tooltipMetaText: {
    color: theme.colors.textSecondary,
    fontSize: 12.5,
    fontWeight: '500',
    fontVariant: ['tabular-nums'],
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
    minWidth: 0,
    backgroundColor: theme.colors.toggleTrack,
    borderRadius: 18,
    paddingVertical: 10,
    paddingHorizontal: 8,
    alignItems: 'center',
    gap: 4,
    borderWidth: 1,
    borderColor: theme.colors.surfaceBorder,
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
    textAlign: 'center',
  },
  statValue: {
    color: theme.colors.textPrimary,
    fontSize: 15,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
    textAlign: 'center',
  },
  statAvgValue: {
    color: theme.colors.humidityAccent,
  },
});
