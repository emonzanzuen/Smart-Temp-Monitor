import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Calendar, Download, Droplets, Fan, RefreshCw, Thermometer } from 'lucide-react-native';
import { DashboardHeader } from '../../components/dashboard/DashboardHeader';
import { SkeletonBlock } from '../../components/ui/SkeletonBlock';
import { theme } from '../../constants/theme';
import { hapticLight, hapticSuccess } from '../../utils/haptics';
import { exportHistoryCsv } from '../../services/csvExport';
import {
  fetchAllHistoryLogs,
  fetchHistoryPage,
  HISTORY_PAGE_SIZE,
  type HistoryDateRange,
  type HistoryFilters,
  type HistoryStatusFilter,
} from '../../services/supabase';
import { useIotStore } from '../../store/useIotStore';
import type { AlertStatus, TemperatureLog } from '../../types/iot';

const DATE_RANGES: { key: HistoryDateRange; label: string }[] = [
  { key: 'today', label: 'Hari ini' },
  { key: '7days', label: '7 hari' },
  { key: 'custom', label: 'Custom' },
];
const STATUS_FILTERS: { key: HistoryStatusFilter; label: string }[] = [
  { key: 'ALL', label: 'Semua' },
  { key: 'PANAS', label: 'Panas' },
  { key: 'HANGAT', label: 'Hangat' },
  { key: 'NORMAL', label: 'Normal' },
];

function localDateValue(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function getDefaultCustomDates() {
  const today = new Date();
  const start = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  start.setDate(start.getDate() - 6);
  return { startDate: localDateValue(start), endDate: localDateValue(today) };
}

function formatTimestamp(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

function getStatusStyle(status: AlertStatus) {
  if (status === 'PANAS') {
    return { color: theme.colors.statusDanger, backgroundColor: theme.colors.statusDangerBg };
  }
  if (status === 'HANGAT') {
    return { color: theme.colors.statusWarning, backgroundColor: theme.colors.statusWarningBg };
  }
  return { color: theme.colors.statusNormal, backgroundColor: theme.colors.statusNormalBg };
}

function HistoryRow({ item }: { item: TemperatureLog }) {
  const statusStyle = getStatusStyle(item.alert_status);
  return (
    <View style={styles.logCard}>
      <View style={styles.logTopRow}>
        <View style={styles.timestampRow}>
          <View style={styles.dateIcon}>
            <Calendar size={14} color={theme.colors.humidityAccent} />
          </View>
          <Text style={styles.timestamp}>{formatTimestamp(item.created_at)}</Text>
        </View>
        <View style={[styles.statusPill, { backgroundColor: statusStyle.backgroundColor }]}>
          <Text style={[styles.statusLabel, { color: statusStyle.color }]}>{item.alert_status}</Text>
        </View>
      </View>

      <View style={styles.temperaturePanel}>
        <View style={styles.temperatureIcon}>
          <Thermometer size={18} color={theme.colors.statusWarning} />
        </View>
        <View style={styles.temperatureCopy}>
          <Text style={styles.temperatureLabel}>SUHU TERCATAT</Text>
          <Text style={styles.temperatureValue}>{item.temperature.toFixed(1)}°C</Text>
        </View>
      </View>

      <View style={styles.measurementsRow}>
        <View style={styles.measurement}>
          <Droplets size={15} color={theme.colors.humidityAccent} />
          <Text style={styles.measurementValue}>{item.humidity > 0 ? `${item.humidity.toFixed(0)}%` : 'N/A'}</Text>
        </View>
        <View style={styles.measurement}>
          <Fan size={15} color={item.relay_status ? theme.colors.fanActive : theme.colors.textMuted} />
          <Text style={[styles.measurementValue, item.relay_status && styles.fanOnText]}>
            {item.relay_status ? 'Kipas ON' : 'Kipas OFF'}
          </Text>
        </View>
      </View>
    </View>
  );
}

export default function HistoryScreen() {
  const defaultDates = getDefaultCustomDates();
  const [dateRange, setDateRange] = useState<HistoryDateRange>('7days');
  const [statusFilter, setStatusFilter] = useState<HistoryStatusFilter>('ALL');
  const [startDate, setStartDate] = useState(defaultDates.startDate);
  const [endDate, setEndDate] = useState(defaultDates.endDate);
  const [appliedFilters, setAppliedFilters] = useState<HistoryFilters>({
    dateRange: '7days',
    status: 'ALL',
    ...defaultDates,
  });
  const [rows, setRows] = useState<TemperatureLog[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const demoMode = useIotStore((s) => s.demoMode);
  const requestId = useRef(0);

  useEffect(() => {
    let active = true;
    const currentRequest = ++requestId.current;

    fetchHistoryPage(appliedFilters)
      .then((page) => {
        if (!active) return;
        setRows(page.rows);
        setTotal(page.total);
        setError(null);
      })
      .catch((loadError: unknown) => {
        if (!active) return;
        setRows([]);
        setTotal(0);
        setError(loadError instanceof Error ? loadError.message : 'Riwayat gagal dimuat.');
      })
      .finally(() => {
        if (active && requestId.current === currentRequest) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [appliedFilters, demoMode]);

  const applyFilters = (nextFilters: HistoryFilters) => {
    requestId.current += 1;
    setLoading(true);
    setLoadingMore(false);
    setError(null);
    setFeedback(null);
    setRows([]);
    setAppliedFilters(nextFilters);
  };

  const selectDateRange = (nextRange: HistoryDateRange) => {
    setDateRange(nextRange);
    if (nextRange === 'custom') return;
    applyFilters({ ...appliedFilters, dateRange: nextRange, status: statusFilter });
  };

  const selectStatus = (nextStatus: HistoryStatusFilter) => {
    setStatusFilter(nextStatus);
    if (dateRange === 'custom') return;
    applyFilters({ ...appliedFilters, status: nextStatus, dateRange });
  };

  const applyCustomRange = () => {
    applyFilters({ dateRange: 'custom', status: statusFilter, startDate, endDate });
  };

  const loadMore = async () => {
    if (loadingMore || loading || rows.length >= total) return;
    setLoadingMore(true);
    setError(null);
    const thisRequest = requestId.current;
    try {
      const page = await fetchHistoryPage(appliedFilters, rows.length);
      if (requestId.current !== thisRequest) return;
      setRows((current) => [...current, ...page.rows]);
      setTotal(page.total);
    } catch (loadError) {
      if (requestId.current === thisRequest) {
        setError(loadError instanceof Error ? loadError.message : 'Data berikutnya gagal dimuat.');
      }
    } finally {
      if (requestId.current === thisRequest) setLoadingMore(false);
    }
  };

  const exportCsv = async () => {
    setExporting(true);
    setFeedback(null);
    try {
      const allRows = await fetchAllHistoryLogs(appliedFilters);
      await exportHistoryCsv(allRows);
      hapticSuccess();
      setFeedback(`${allRows.length} baris berhasil diekspor ke CSV.`);
    } catch (exportError) {
      setFeedback(exportError instanceof Error ? exportError.message : 'Ekspor CSV gagal.');
    } finally {
      setExporting(false);
    }
  };

  const hasMore = rows.length < total;

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={loading && rows.length > 0}
            onRefresh={() => {
              hapticLight();
              applyFilters({ ...appliedFilters });
            }}
            tintColor={theme.colors.humidityAccent}
            colors={[theme.colors.humidityAccent]}
          />
        }
      >
        <DashboardHeader />

        <View style={styles.historyHero}>
          <View style={styles.heroTopRow}>
            <View style={styles.heroIcon}>
              <Calendar size={19} color={theme.colors.humidityAccent} />
            </View>
            <View style={styles.totalBadge}>
              <Text style={styles.totalValue}>{total}</Text>
              <Text style={styles.totalLabel}>LOG</Text>
            </View>
          </View>
          <Text style={styles.eyebrow}>CATATAN SENSOR</Text>
          <Text style={styles.pageTitle}>Riwayat pemantauan</Text>
          <Text style={styles.heroSubtitle}>Jelajahi rekaman suhu, kelembapan, dan aktivitas kipas.</Text>
        </View>

        <View style={styles.filterCard}>
          <View style={styles.sectionHeading}>
            <View style={styles.filterIcon}>
              <Calendar size={16} color={theme.colors.humidityAccent} />
            </View>
            <Text style={styles.sectionTitle}>Rentang tanggal</Text>
          </View>
          <View style={styles.chipRow}>
            {DATE_RANGES.map((range) => {
              const selected = dateRange === range.key;
              return (
                <Pressable
                  key={range.key}
                  onPress={() => selectDateRange(range.key)}
                  accessibilityRole="button"
                  accessibilityState={{ selected }}
                  style={[styles.filterChip, selected && styles.filterChipSelected]}
                >
                  <Text style={[styles.filterChipText, selected && styles.filterChipTextSelected]}>
                    {range.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          {dateRange === 'custom' ? (
            <View style={styles.customRange}>
              <View style={styles.dateField}>
                <Text style={styles.inputLabel}>DARI</Text>
                <TextInput
                  value={startDate}
                  onChangeText={setStartDate}
                  placeholder="YYYY-MM-DD"
                  placeholderTextColor={theme.colors.textMuted}
                  keyboardType="numbers-and-punctuation"
                  autoCapitalize="none"
                  accessibilityLabel="Tanggal mulai format tahun-bulan-tanggal"
                  style={styles.dateInput}
                />
              </View>
              <View style={styles.dateField}>
                <Text style={styles.inputLabel}>SAMPAI</Text>
                <TextInput
                  value={endDate}
                  onChangeText={setEndDate}
                  placeholder="YYYY-MM-DD"
                  placeholderTextColor={theme.colors.textMuted}
                  keyboardType="numbers-and-punctuation"
                  autoCapitalize="none"
                  accessibilityLabel="Tanggal akhir format tahun-bulan-tanggal"
                  style={styles.dateInput}
                />
              </View>
              <Pressable onPress={applyCustomRange} style={styles.applyButton} accessibilityRole="button">
                <Text style={styles.applyButtonText}>Terapkan</Text>
              </Pressable>
            </View>
          ) : null}

          <View style={styles.filterDivider} />
          <Text style={styles.inputLabel}>KONDISI SUHU</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.statusChipRow}>
            {STATUS_FILTERS.map((status) => {
              const selected = statusFilter === status.key;
              const style = status.key === 'ALL' ? null : getStatusStyle(status.key);
              return (
                <Pressable
                  key={status.key}
                  onPress={() => selectStatus(status.key)}
                  accessibilityRole="button"
                  accessibilityState={{ selected }}
                  style={[
                    styles.statusFilterChip,
                    selected && styles.statusFilterChipSelected,
                    selected && style ? { borderColor: style.color, backgroundColor: style.backgroundColor } : null,
                  ]}
                >
                  <Text
                    style={[
                      styles.statusFilterText,
                      selected && (style ? { color: style.color } : styles.filterChipTextSelected),
                    ]}
                  >
                    {status.label}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>
        </View>

        <View style={styles.recordsHeader}>
          <View style={styles.recordsHeaderTop}>
            <View style={styles.recordsIcon}>
              <Thermometer size={18} color={theme.colors.humidityAccent} />
            </View>
            <View style={styles.recordsTitleGroup}>
              <Text style={styles.recordsEyebrow}>ARSIP PEMANTAUAN</Text>
              <Text style={styles.recordsTitle}>Catatan sensor</Text>
            </View>
            <Pressable
              onPress={exportCsv}
              disabled={exporting || loading}
              accessibilityRole="button"
              accessibilityLabel="Ekspor riwayat ke CSV"
              style={[styles.exportButton, (exporting || loading) && styles.disabledButton]}
            >
              {exporting ? (
                <ActivityIndicator size="small" color={theme.colors.background} />
              ) : (
                <Download size={15} color={theme.colors.background} />
              )}
              <Text style={styles.exportButtonText}>{exporting ? 'Ekspor…' : 'CSV'}</Text>
            </Pressable>
          </View>
          <View style={styles.recordsMetaRow}>
            <View style={styles.recordsCountPill}>
              <View style={styles.recordsCountDot} />
              <Text style={styles.recordsCountText}>
                {loading ? 'Memuat catatan…' : `${rows.length} dari ${total} catatan`}
              </Text>
            </View>
            <Text style={styles.recordsMetaHint}>Urutan terbaru</Text>
          </View>
        </View>

        {feedback ? <Text style={styles.feedbackText}>{feedback}</Text> : null}

        {loading ? (
          <View style={styles.skeletonList}>
            {[0, 1, 2].map((idx) => (
              <View key={idx} style={styles.skeletonCard}>
                <View style={styles.skeletonTopRow}>
                  <SkeletonBlock width="48%" height={12} borderRadius={6} />
                  <SkeletonBlock width={64} height={22} borderRadius={999} />
                </View>
                <SkeletonBlock height={58} borderRadius={16} />
                <View style={styles.skeletonMetricRow}>
                  <SkeletonBlock width="46%" height={28} borderRadius={10} />
                  <SkeletonBlock width="46%" height={28} borderRadius={10} />
                </View>
              </View>
            ))}
          </View>
        ) : error && rows.length === 0 ? (
          <View style={styles.stateCard}>
            <Text style={styles.errorTitle}>Riwayat belum tersedia</Text>
            <Text style={styles.stateText}>{error}</Text>
            <Pressable
              onPress={() => applyFilters({ ...appliedFilters })}
              accessibilityRole="button"
              style={styles.retryButton}
            >
              <RefreshCw size={14} color={theme.colors.textPrimary} />
              <Text style={styles.retryText}>Coba lagi</Text>
            </Pressable>
          </View>
        ) : rows.length === 0 ? (
          <View style={styles.stateCard}>
            <Calendar size={23} color={theme.colors.textMuted} />
            <Text style={styles.emptyTitle}>Belum ada catatan</Text>
            <Text style={styles.stateText}>Tidak ada data untuk rentang tanggal dan kondisi ini.</Text>
          </View>
        ) : (
          <View style={styles.logList}>
            {rows.map((item) => <HistoryRow key={item.id} item={item} />)}
            {error ? <Text style={styles.inlineError}>{error}</Text> : null}
            {hasMore ? (
              <Pressable
                onPress={loadMore}
                disabled={loadingMore}
                accessibilityRole="button"
                style={[styles.loadMoreButton, loadingMore && styles.disabledButton]}
              >
                {loadingMore ? (
                  <ActivityIndicator size="small" color={theme.colors.primary} />
                ) : (
                  <Text style={styles.loadMoreText}>Muat lebih banyak</Text>
                )}
              </Pressable>
            ) : null}
          </View>
        )}
        <Text style={styles.pageSizeHint}>Data dimuat {HISTORY_PAGE_SIZE} catatan per halaman.</Text>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: theme.colors.background },
  scroll: { flex: 1 },
  content: { paddingHorizontal: 16, paddingTop: 10, paddingBottom: 28, gap: 14 },
  historyHero: { backgroundColor: theme.colors.surface, borderColor: theme.colors.surfaceBorder, borderWidth: 1, borderRadius: theme.radius.card, padding: 18, gap: 6 },
  heroTopRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 7 },
  heroIcon: { width: 40, height: 40, borderRadius: 14, backgroundColor: 'rgba(30, 227, 207, 0.1)', alignItems: 'center', justifyContent: 'center' },
  eyebrow: { color: theme.colors.humidityAccent, fontSize: 10, fontWeight: '700', letterSpacing: 1.2 },
  pageTitle: { color: theme.colors.textPrimary, fontSize: 18, fontWeight: '600', marginTop: 2, letterSpacing: -0.3 },
  heroSubtitle: { color: theme.colors.textMuted, fontSize: 12, lineHeight: 17 },
  totalBadge: { minWidth: 56, paddingHorizontal: 10, paddingVertical: 7, borderRadius: 16, alignItems: 'center', backgroundColor: theme.colors.surfaceElevated },
  totalValue: { color: theme.colors.textPrimary, fontSize: 15, fontWeight: '700' },
  totalLabel: { color: theme.colors.textMuted, fontSize: 8, fontWeight: '700', letterSpacing: 0.8, marginTop: 1 },
  filterCard: { backgroundColor: theme.colors.surface, borderColor: theme.colors.surfaceBorder, borderWidth: 1, borderRadius: theme.radius.card, padding: 15, gap: 12 },
  sectionHeading: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  filterIcon: { width: 28, height: 28, borderRadius: 10, backgroundColor: 'rgba(30, 227, 207, 0.1)', alignItems: 'center', justifyContent: 'center' },
  sectionTitle: { color: theme.colors.textPrimary, fontSize: 14, fontWeight: '600' },
  chipRow: { flexDirection: 'row', gap: 7 },
  filterChip: { borderRadius: theme.radius.pill, borderWidth: 1, borderColor: theme.colors.surfaceBorder, paddingHorizontal: 13, paddingVertical: 8, backgroundColor: theme.colors.surfaceElevated },
  filterChipSelected: { backgroundColor: 'rgba(100, 149, 237, 0.15)', borderColor: 'rgba(100, 149, 237, 0.4)' },
  filterChipText: { color: theme.colors.textMuted, fontSize: 10, fontWeight: '600' },
  filterChipTextSelected: { color: theme.colors.primary },
  customRange: { flexDirection: 'row', alignItems: 'flex-end', gap: 7 },
  dateField: { flex: 1, gap: 5 },
  inputLabel: { color: theme.colors.textMuted, fontSize: 8, fontWeight: '700', letterSpacing: 0.8 },
  dateInput: { minHeight: 39, borderWidth: 1, borderColor: theme.colors.surfaceBorder, borderRadius: 11, backgroundColor: theme.colors.surfaceElevated, paddingHorizontal: 9, color: theme.colors.textPrimary, fontSize: 10 },
  applyButton: { minHeight: 39, borderRadius: 11, backgroundColor: theme.colors.primary, paddingHorizontal: 12, alignItems: 'center', justifyContent: 'center' },
  applyButtonText: { color: theme.colors.background, fontSize: 10, fontWeight: '700' },
  filterDivider: { height: 1, backgroundColor: theme.colors.surfaceBorder, marginVertical: 1 },
  statusChipRow: { gap: 7, paddingRight: 4 },
  statusFilterChip: { borderRadius: theme.radius.pill, borderWidth: 1, borderColor: theme.colors.surfaceBorder, paddingHorizontal: 12, paddingVertical: 7, backgroundColor: theme.colors.surfaceElevated },
  statusFilterChipSelected: { borderColor: 'rgba(100, 149, 237, 0.4)', backgroundColor: 'rgba(100, 149, 237, 0.15)' },
  statusFilterText: { color: theme.colors.textMuted, fontSize: 9, fontWeight: '700' },
  recordsHeader: { backgroundColor: theme.colors.surface, borderColor: theme.colors.surfaceBorder, borderWidth: 1, borderRadius: theme.radius.cardCompact, padding: 14, gap: 12, marginTop: 2 },
  recordsHeaderTop: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  recordsIcon: { width: 40, height: 40, borderRadius: 14, backgroundColor: 'rgba(30, 227, 207, 0.1)', alignItems: 'center', justifyContent: 'center' },
  recordsTitleGroup: { flex: 1, gap: 2 },
  recordsEyebrow: { color: theme.colors.humidityAccent, fontSize: 8, fontWeight: '700', letterSpacing: 1 },
  recordsTitle: { color: theme.colors.textPrimary, fontSize: 16, fontWeight: '600', letterSpacing: -0.2 },
  recordsMetaRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderTopWidth: 1, borderTopColor: theme.colors.surfaceBorder, paddingTop: 10 },
  recordsCountPill: { flexDirection: 'row', alignItems: 'center', gap: 6, borderRadius: theme.radius.pill, backgroundColor: theme.colors.surfaceElevated, paddingHorizontal: 9, paddingVertical: 6 },
  recordsCountDot: { width: 6, height: 6, borderRadius: theme.radius.pill, backgroundColor: theme.colors.humidityAccent },
  recordsCountText: { color: theme.colors.textSecondary, fontSize: 10, fontWeight: '600' },
  recordsMetaHint: { color: theme.colors.textMuted, fontSize: 10 },
  exportButton: { minWidth: 70, height: 36, borderRadius: theme.radius.pill, backgroundColor: theme.colors.humidityAccent, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingHorizontal: 10 },
  exportButtonText: { color: theme.colors.background, fontSize: 10, fontWeight: '700' },
  disabledButton: { opacity: 0.5 },
  feedbackText: { color: theme.colors.statusOnline, backgroundColor: theme.colors.statusOnlineBg, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 9, fontSize: 10, lineHeight: 15 },
  stateCard: { minHeight: 140, backgroundColor: theme.colors.surface, borderColor: theme.colors.surfaceBorder, borderWidth: 1, borderRadius: theme.radius.card, padding: 20, alignItems: 'center', justifyContent: 'center', gap: 10 },
  skeletonList: { gap: 10 },
  skeletonCard: { backgroundColor: theme.colors.surface, borderColor: theme.colors.surfaceBorder, borderWidth: 1, borderRadius: theme.radius.cardCompact, padding: 14, gap: 11 },
  skeletonTopRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  skeletonMetricRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  stateText: { color: theme.colors.textMuted, fontSize: 11, lineHeight: 17, textAlign: 'center' },
  errorTitle: { color: theme.colors.statusWarning, fontSize: 13, fontWeight: '700' },
  emptyTitle: { color: theme.colors.textSecondary, fontSize: 13, fontWeight: '600' },
  retryButton: { minHeight: 34, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7, paddingHorizontal: 13, borderRadius: theme.radius.pill, backgroundColor: theme.colors.surfaceElevated, marginTop: 2 },
  retryText: { color: theme.colors.textPrimary, fontSize: 10, fontWeight: '600' },
  logList: { gap: 9 },
  logCard: { backgroundColor: theme.colors.surface, borderColor: theme.colors.surfaceBorder, borderWidth: 1, borderRadius: theme.radius.cardCompact, padding: 14, gap: 11 },
  logTopRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  timestampRow: { flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1 },
  dateIcon: { width: 30, height: 30, borderRadius: 10, backgroundColor: theme.colors.surfaceElevated, alignItems: 'center', justifyContent: 'center' },
  timestamp: { color: theme.colors.textSecondary, fontSize: 11, fontWeight: '500', flexShrink: 1 },
  statusPill: { borderRadius: theme.radius.pill, paddingHorizontal: 9, paddingVertical: 5 },
  statusLabel: { fontSize: 8, fontWeight: '700', letterSpacing: 0.6 },
  temperaturePanel: { minHeight: 74, borderRadius: 16, backgroundColor: theme.colors.surfaceElevated, paddingHorizontal: 13, paddingVertical: 10, flexDirection: 'row', alignItems: 'center', gap: 11, overflow: 'hidden' },
  temperatureIcon: { width: 38, height: 38, borderRadius: 13, backgroundColor: 'rgba(255, 200, 21, 0.12)', alignItems: 'center', justifyContent: 'center' },
  temperatureCopy: { flex: 1, gap: 2 },
  temperatureLabel: { color: theme.colors.textMuted, fontSize: 8, fontWeight: '700', letterSpacing: 0.9 },
  temperatureValue: { color: theme.colors.textPrimary, fontSize: 24, lineHeight: 29, fontWeight: '600', letterSpacing: -0.5 },
  measurementsRow: { flexDirection: 'row', alignItems: 'stretch', justifyContent: 'space-between', gap: 8 },
  measurement: { flex: 1, minHeight: 36, borderRadius: 11, backgroundColor: theme.colors.surfaceElevated, paddingHorizontal: 8, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 5 },
  measurementValue: { color: theme.colors.textSecondary, fontSize: 11, fontWeight: '600' },
  fanOnText: { color: theme.colors.fanActive },
  loadMoreButton: { minHeight: 40, borderRadius: theme.radius.pill, borderWidth: 1, borderColor: theme.colors.surfaceBorder, backgroundColor: theme.colors.surfaceElevated, alignItems: 'center', justifyContent: 'center', marginTop: 3 },
  loadMoreText: { color: theme.colors.primary, fontSize: 11, fontWeight: '700' },
  inlineError: { color: theme.colors.statusDanger, fontSize: 10, lineHeight: 15, paddingHorizontal: 5 },
  pageSizeHint: { color: theme.colors.textMuted, fontSize: 9, textAlign: 'center', marginTop: 1 },
});
