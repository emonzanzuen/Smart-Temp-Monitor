import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Droplets, Fan, Thermometer } from 'lucide-react-native';
import { DashboardHeader } from '../../components/dashboard/DashboardHeader';
import { DeviceAlertBanner } from '../../components/dashboard/DeviceAlertBanner';
import { PirStatusCard } from '../../components/monitor/PirStatusCard';
import { TempTrendChart } from '../../components/monitor/TempTrendChart';
import { theme } from '../../constants/theme';
import { fetchMonitorSeries } from '../../services/supabase';
import { useIotStore } from '../../store/useIotStore';
import type { AlertStatus, ChartDataPoint, MonitorTimeRange } from '../../types/iot';

function getStatusBadge(status: AlertStatus) {
  if (status === 'PANAS') {
    return { color: theme.colors.statusDanger, bg: theme.colors.statusDangerBg };
  }
  if (status === 'HANGAT') {
    return { color: theme.colors.statusWarning, bg: theme.colors.statusWarningBg };
  }
  return { color: theme.colors.statusNormal, bg: theme.colors.statusNormalBg };
}

export default function MonitorScreen() {
  const suhu = useIotStore((s) => s.suhu);
  const kelembapan = useIotStore((s) => s.kelembapan);
  const hasHumidity = useIotStore((s) => s.hasHumidity);
  const kipas = useIotStore((s) => s.kipas);
  const mode = useIotStore((s) => s.mode);
  const status = useIotStore((s) => s.status);
  const threshold = useIotStore((s) => s.threshold);
  const pir = useIotStore((s) => s.pir);
  const lastPirDetectedAt = useIotStore((s) => s.lastPirDetectedAt);
  const pirLog = useIotStore((s) => s.pirLog);
  const realtimeHistory = useIotStore((s) => s.realtimeHistory);
  const demoMode = useIotStore((s) => s.demoMode);

  const [range, setRange] = useState<MonitorTimeRange>('15m');
  const [remotePoints, setRemotePoints] = useState<ChartDataPoint[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [refreshTick, setRefreshTick] = useState(0);
  const requestId = useRef(0);

  useEffect(() => {
    let active = true;
    const currentReq = ++requestId.current;

    if (range === '15m') {
      fetchMonitorSeries('15m')
        .then((rows) => {
          if (active && requestId.current === currentReq) {
            setRemotePoints(rows);
          }
        })
        .catch(() => {
          if (active && requestId.current === currentReq) {
            setRemotePoints([]);
          }
        });
      return () => {
        active = false;
      };
    }

    fetchMonitorSeries(range)
      .then((rows) => {
        if (!active || requestId.current !== currentReq) return;
        setRemotePoints(rows);
        setError(null);
      })
      .catch((err: unknown) => {
        if (!active || requestId.current !== currentReq) return;
        setRemotePoints([]);
        setError(err instanceof Error ? err.message : 'Gagal memuat grafik dari Supabase.');
      })
      .finally(() => {
        if (active && requestId.current === currentReq) {
          setLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, [range, refreshTick, demoMode]);

  const handleSelectRange = useCallback((nextRange: MonitorTimeRange) => {
    setRange(nextRange);
    setError(null);
    setLoading(nextRange !== '15m');
  }, []);

  const handleRefresh = useCallback(() => {
    setError(null);
    if (range !== '15m') {
      setLoading(true);
    }
    setRefreshTick((t) => t + 1);
  }, [range]);

  const chartPoints = useMemo(() => {
    if (range !== '15m') return remotePoints;
    if (remotePoints.length === 0) return realtimeHistory;
    if (realtimeHistory.length === 0) return remotePoints;

    const lastRemoteTs = remotePoints[remotePoints.length - 1].timestamp;
    const newerRealtime = realtimeHistory.filter((pt) => pt.timestamp > lastRemoteTs);
    return [...remotePoints, ...newerRealtime].slice(-40);
  }, [range, remotePoints, realtimeHistory]);

  const badge = getStatusBadge(status);

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={loading}
            onRefresh={handleRefresh}
            tintColor={theme.colors.humidityAccent}
            colors={[theme.colors.humidityAccent]}
          />
        }
      >
        <DashboardHeader />
        <DeviceAlertBanner />

        {/* Ringkasan Sensor Realtime */}
        <View style={styles.liveCard}>
          <View style={styles.liveMain}>
            <View style={styles.liveMetric}>
              <Thermometer size={18} color={theme.colors.statusWarning} />
              <Text style={styles.liveTemp}>{suhu.toFixed(1)}°C</Text>
            </View>
            <View style={[styles.statusPill, { backgroundColor: badge.bg }]}>
              <Text style={[styles.statusPillText, { color: badge.color }]}>
                {status}
              </Text>
            </View>
          </View>

          <View style={styles.liveMetaRow}>
            <View style={styles.metaChip}>
              <Droplets size={13} color={theme.colors.humidityAccent} />
              <Text style={styles.metaText}>
                Kelembapan {hasHumidity ? `${Math.round(kelembapan)}%` : 'N/A'}
              </Text>
            </View>
            <View style={styles.metaChip}>
              <Fan
                size={13}
                color={kipas === 'ON' ? theme.colors.fanActive : theme.colors.textMuted}
              />
              <Text style={[styles.metaText, kipas === 'ON' && styles.fanOnText]}>
                Kipas {kipas} • {mode}
              </Text>
            </View>
          </View>
        </View>

        {/* Grafik Garis Tren Suhu + Garis Threshold + Statistik */}
        <TempTrendChart
          range={range}
          onSelectRange={handleSelectRange}
          points={chartPoints}
          threshold={threshold}
          loading={loading}
          error={error}
          onRefresh={handleRefresh}
        />

        {/* Modul Sensor PIR AM312 */}
        <PirStatusCard
          detected={pir}
          lastDetectedAt={lastPirDetectedAt}
          automationActive={mode === 'AUTO'}
          pirLog={pirLog}
        />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: theme.colors.background,
  },
  scroll: {
    flex: 1,
  },
  content: {
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 20,
    gap: 14,
  },
  liveCard: {
    backgroundColor: theme.colors.surface,
    borderColor: theme.colors.surfaceBorder,
    borderWidth: 1,
    borderRadius: theme.radius.cardCompact,
    paddingHorizontal: 16,
    paddingVertical: 14,
    gap: 10,
  },
  liveMain: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  liveMetric: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  liveTemp: {
    color: theme.colors.textPrimary,
    fontSize: 28,
    fontWeight: '700',
    letterSpacing: -0.6,
  },
  statusPill: {
    paddingHorizontal: 11,
    paddingVertical: 5,
    borderRadius: theme.radius.pill,
  },
  statusPillText: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.4,
  },
  liveMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    flexWrap: 'wrap',
  },
  metaChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: theme.colors.toggleTrack,
    borderRadius: theme.radius.pill,
    paddingHorizontal: 11,
    paddingVertical: 6,
  },
  metaText: {
    color: theme.colors.textSecondary,
    fontSize: 12,
    fontWeight: '500',
  },
  fanOnText: {
    color: theme.colors.fanActive,
  },
});
