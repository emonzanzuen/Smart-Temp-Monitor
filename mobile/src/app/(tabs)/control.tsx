import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  Check,
  ChevronDown,
  ChevronUp,
  Fan,
  Gauge,
  SlidersHorizontal,
  Volume2,
  VolumeX,
  Wifi,
  WifiOff,
} from 'lucide-react-native';
import { DashboardHeader } from '../../components/dashboard/DashboardHeader';
import { theme } from '../../constants/theme';
import {
  publishBuzzer,
  publishMode,
  publishRelay,
  publishThreshold,
} from '../../services/mqttClient';
import { useIotStore } from '../../store/useIotStore';
import type { ControlMode, HardwareFlags } from '../../types/iot';

const MIN_THRESHOLD = 15;
const MAX_THRESHOLD = 50;
const THRESHOLD_STEP = 0.5;

const hardwareLabels: { key: keyof HardwareFlags; label: string }[] = [
  { key: 'ds18b20', label: 'Sensor suhu DS18B20' },
  { key: 'dht11', label: 'Sensor kelembapan DHT11' },
  { key: 'pir', label: 'Sensor gerak PIR AM312' },
  { key: 'relay', label: 'Relay kipas' },
  { key: 'buzzer', label: 'Buzzer alarm' },
  { key: 'oled', label: 'Layar OLED' },
  { key: 'lcd1602', label: 'Layar LCD 1602' },
  { key: 'leds', label: 'LED indikator' },
];

export default function ControlScreen() {
  const mode = useIotStore((state) => state.mode);
  const fanState = useIotStore((state) => state.kipas);
  const threshold = useIotStore((state) => state.threshold);
  const buzzerMuted = useIotStore((state) => state.buzzerMuted);
  const hw = useIotStore((state) => state.hw);
  const mqttConnected = useIotStore((state) => state.mqttConnected);
  const deviceStatus = useIotStore((state) => state.connectionStatus);
  const hasReceivedSensorData = useIotStore((state) => state.hasReceivedSensorData);
  const pendingFanCommand = useIotStore((state) => state.pendingFanCommand);

  const [thresholdDraft, setThresholdDraft] = useState(threshold);
  const [thresholdDirty, setThresholdDirty] = useState(false);
  const [thresholdPending, setThresholdPending] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const feedbackTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const thresholdTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const visibleThreshold = thresholdDirty || thresholdPending ? thresholdDraft : threshold;

  const showFeedback = useCallback((message: string) => {
    setFeedback(message);
    if (feedbackTimer.current) clearTimeout(feedbackTimer.current);
    feedbackTimer.current = setTimeout(() => setFeedback(null), 2800);
  }, []);

  useEffect(() => {
    const unsubscribe = useIotStore.subscribe((state, previousState) => {
      if (
        thresholdPending &&
        state.threshold !== previousState.threshold &&
        Math.abs(state.threshold - thresholdDraft) < 0.05
      ) {
        if (thresholdTimer.current) clearTimeout(thresholdTimer.current);
        setThresholdPending(false);
        setThresholdDirty(false);
        showFeedback('Batas suhu berhasil diperbarui');
      }
    });

    return unsubscribe;
  }, [showFeedback, thresholdDraft, thresholdPending]);

  useEffect(() => {
    return () => {
      if (feedbackTimer.current) clearTimeout(feedbackTimer.current);
      if (thresholdTimer.current) clearTimeout(thresholdTimer.current);
    };
  }, []);

  const sendMode = (nextMode: ControlMode) => {
    if (nextMode === mode) return;
    if (publishMode(nextMode)) {
      showFeedback(`Perintah mode ${nextMode} dikirim`);
    } else {
      showFeedback('MQTT belum terhubung. Mode belum dapat diubah.');
    }
  };

  const changeThreshold = (delta: number) => {
    const current = thresholdDirty ? thresholdDraft : threshold;
    const next = Math.min(
      MAX_THRESHOLD,
      Math.max(MIN_THRESHOLD, Math.round((current + delta) * 10) / 10)
    );
    setThresholdDraft(next);
    setThresholdDirty(Math.abs(next - threshold) >= 0.05);
  };

  const saveThreshold = () => {
    if (!thresholdDirty || thresholdPending) return;
    if (!publishThreshold(thresholdDraft)) {
      showFeedback('MQTT belum terhubung. Batas suhu belum tersimpan.');
      return;
    }

    setThresholdPending(true);
    if (thresholdTimer.current) clearTimeout(thresholdTimer.current);
    thresholdTimer.current = setTimeout(() => {
      setThresholdPending(false);
      showFeedback('Belum ada konfirmasi dari NodeMCU. Coba simpan lagi.');
    }, 6000);
    showFeedback('Menunggu konfirmasi NodeMCU…');
  };

  const toggleBuzzer = () => {
    const nextMuted = !buzzerMuted;
    if (publishBuzzer(nextMuted)) {
      showFeedback(`Perintah buzzer ${nextMuted ? 'MUTE' : 'UNMUTE'} dikirim`);
    } else {
      showFeedback('MQTT belum terhubung. Buzzer belum dapat diubah.');
    }
  };

  const toggleFan = () => {
    if (mode !== 'MANUAL' || pendingFanCommand) return;
    const nextState = fanState === 'ON' ? 'OFF' : 'ON';
    if (!publishRelay(nextState)) {
      showFeedback('MQTT belum terhubung. Perintah kipas gagal dikirim.');
    }
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      {feedback ? (
        <View style={styles.toastWrapper} pointerEvents="none">
          <Text style={styles.toastText}>{feedback}</Text>
        </View>
      ) : null}
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <DashboardHeader />

        <View style={styles.controlHero}>
          <View style={styles.heroTopRow}>
            <View style={styles.heroIcon}>
              <SlidersHorizontal size={19} color={theme.colors.primary} />
            </View>
            <View style={[styles.connectionBadge, mqttConnected ? styles.onlineBadge : styles.offlineBadge]}>
              {mqttConnected ? (
                <Wifi size={13} color={theme.colors.statusOnline} />
              ) : (
                <WifiOff size={13} color={theme.colors.statusDanger} />
              )}
              <Text style={[styles.connectionText, mqttConnected ? styles.onlineText : styles.offlineText]}>
                {mqttConnected ? 'TERHUBUNG' : 'TERPUTUS'}
              </Text>
            </View>
          </View>
          <Text style={styles.eyebrow}>OTOMATISASI RUANGAN</Text>
          <Text style={styles.pageTitle}>Ruang kendalimu</Text>
          <Text style={styles.heroSubtitle}>Atur cara kerja pendingin dan pantau perangkat dalam satu tempat.</Text>
          <View style={styles.heroDivider} />
          <View style={styles.deviceSummary}>
            <View style={[styles.statusDot, deviceStatus === 'online' && styles.statusDotOnline]} />
            <Text style={styles.deviceStatusTitle}>
              NodeMCU {deviceStatus === 'online' ? 'Online' : deviceStatus === 'offline' ? 'Offline' : 'Menghubungkan'}
            </Text>
            <View style={styles.summarySeparator} />
            <Text style={styles.deviceStatusSubtitle}>
              {hasReceivedSensorData ? 'Data perangkat aktif' : 'Menunggu data sensor'}
            </Text>
          </View>
        </View>

        <View style={styles.card}>
          <View style={styles.cardHeading}>
            <View style={[styles.headingIcon, styles.modeIcon]}>
              <Gauge size={18} color={theme.colors.primary} />
            </View>
            <View style={styles.headingCopy}>
              <Text style={styles.cardTitle}>Mode operasi</Text>
              <Text style={styles.cardSubtitle}>Pilih cara kerja kipas pendingin</Text>
            </View>
          </View>
          <View style={styles.segmentedControl}>
            {(['AUTO', 'MANUAL'] as const).map((option) => {
              const active = mode === option;
              return (
                <Pressable
                  key={option}
                  onPress={() => sendMode(option)}
                  accessibilityRole="button"
                  accessibilityState={{ selected: active }}
                  style={[styles.segment, active && styles.segmentActive]}
                >
                  <Text style={[styles.segmentLabel, active && styles.segmentLabelActive]}>{option}</Text>
                  <Text style={[styles.segmentDescription, active && styles.segmentDescriptionActive]}>
                    {option === 'AUTO' ? 'Ikuti batas suhu' : 'Kendalikan sendiri'}
                  </Text>
                </Pressable>
              );
            })}
          </View>
          <Text style={styles.helperText}>
            {mode === 'AUTO'
              ? 'NodeMCU mengatur kipas otomatis berdasarkan batas suhu.'
              : 'Kipas dapat dinyalakan atau dimatikan secara langsung.'}
          </Text>
        </View>

        <View style={styles.card}>
          <View style={styles.cardHeading}>
            <View style={[styles.headingIcon, styles.fanIcon]}>
              <Fan size={18} color={fanState === 'ON' ? theme.colors.fanActive : theme.colors.textMuted} />
            </View>
            <View style={styles.headingCopy}>
              <Text style={styles.cardTitle}>Kipas pendingin</Text>
              <Text style={styles.cardSubtitle}>{mode === 'MANUAL' ? 'Kontrol manual' : 'Dikendalikan mode AUTO'}</Text>
            </View>
            <View style={[styles.statePill, fanState === 'ON' ? styles.fanOnPill : styles.neutralPill]}>
              <Text style={[styles.statePillText, fanState === 'ON' && styles.fanOnText]}>
                {pendingFanCommand ? 'MENUNGGU' : fanState}
              </Text>
            </View>
          </View>
          <View style={styles.fanControlRow}>
            <View style={styles.fanStatusCopy}>
              <Text style={styles.fanStatusTitle}>{fanState === 'ON' ? 'Kipas menyala' : 'Kipas mati'}</Text>
              <Text style={styles.helperText}>
                {mode === 'MANUAL' ? 'Saklar hanya aktif di mode MANUAL.' : 'Pindah ke MANUAL untuk mengubah saklar.'}
              </Text>
            </View>
            <Pressable
              onPress={toggleFan}
              disabled={mode !== 'MANUAL' || pendingFanCommand}
              accessibilityRole="switch"
              accessibilityLabel="Saklar kipas pendingin"
              accessibilityState={{ checked: fanState === 'ON', disabled: mode !== 'MANUAL' || pendingFanCommand }}
              style={[
                styles.switchTrack,
                fanState === 'ON' && styles.switchTrackOn,
                mode !== 'MANUAL' && styles.disabledControl,
              ]}
            >
              {pendingFanCommand ? (
                <ActivityIndicator color={theme.colors.background} size="small" />
              ) : (
                <View style={[styles.switchThumb, fanState === 'ON' && styles.switchThumbOn]} />
              )}
            </Pressable>
          </View>
        </View>

        <View style={styles.card}>
          <View style={styles.cardHeading}>
            <View style={[styles.headingIcon, styles.thresholdIcon]}>
              <Gauge size={18} color={theme.colors.statusWarning} />
            </View>
            <View style={styles.headingCopy}>
              <Text style={styles.cardTitle}>Batas suhu otomatis</Text>
              <Text style={styles.cardSubtitle}>Nilai ini disimpan di NodeMCU</Text>
            </View>
            <View style={styles.currentThreshold}>
              <Text style={styles.currentThresholdLabel}>AKTIF</Text>
              <Text style={styles.currentThresholdValue}>{threshold.toFixed(1)}°C</Text>
            </View>
          </View>
          <View style={styles.stepper}>
            <Pressable
              onPress={() => changeThreshold(-THRESHOLD_STEP)}
              disabled={visibleThreshold <= MIN_THRESHOLD || thresholdPending}
              accessibilityRole="button"
              accessibilityLabel="Kurangi batas suhu setengah derajat"
              style={[styles.stepButton, (visibleThreshold <= MIN_THRESHOLD || thresholdPending) && styles.disabledControl]}
            >
              <ChevronDown size={20} color={theme.colors.textPrimary} />
            </Pressable>
            <View style={styles.thresholdValueWrap}>
              <Text style={styles.thresholdValue}>{visibleThreshold.toFixed(1)}</Text>
              <Text style={styles.thresholdUnit}>°C</Text>
            </View>
            <Pressable
              onPress={() => changeThreshold(THRESHOLD_STEP)}
              disabled={visibleThreshold >= MAX_THRESHOLD || thresholdPending}
              accessibilityRole="button"
              accessibilityLabel="Naikkan batas suhu setengah derajat"
              style={[styles.stepButton, (visibleThreshold >= MAX_THRESHOLD || thresholdPending) && styles.disabledControl]}
            >
              <ChevronUp size={20} color={theme.colors.textPrimary} />
            </Pressable>
          </View>
          <View style={styles.rangeLabels}>
            <Text style={styles.rangeLabel}>MIN {MIN_THRESHOLD}°C</Text>
            <Text style={styles.rangeLabel}>MAKS {MAX_THRESHOLD}°C</Text>
          </View>
          <Pressable
            onPress={saveThreshold}
            disabled={!thresholdDirty || thresholdPending}
            accessibilityRole="button"
            style={[styles.saveButton, (!thresholdDirty || thresholdPending) && styles.saveButtonDisabled]}
          >
            {thresholdPending ? (
              <ActivityIndicator size="small" color={theme.colors.background} />
            ) : (
              <Check size={17} color={theme.colors.background} />
            )}
            <Text style={styles.saveButtonText}>{thresholdPending ? 'Menunggu konfirmasi…' : 'Simpan batas suhu'}</Text>
          </Pressable>
        </View>

        <View style={styles.card}>
          <View style={styles.cardHeading}>
            <View style={[styles.headingIcon, buzzerMuted ? styles.mutedIcon : styles.buzzerIcon]}>
              {buzzerMuted ? (
                <VolumeX size={18} color={theme.colors.textMuted} />
              ) : (
                <Volume2 size={18} color={theme.colors.statusWarning} />
              )}
            </View>
            <View style={styles.headingCopy}>
              <Text style={styles.cardTitle}>Alarm buzzer</Text>
              <Text style={styles.cardSubtitle}>Bunyi peringatan suhu panas</Text>
            </View>
            <Pressable
              onPress={toggleBuzzer}
              accessibilityRole="switch"
              accessibilityLabel="Bisukan buzzer alarm"
              accessibilityState={{ checked: buzzerMuted }}
              style={[styles.switchTrack, !buzzerMuted && styles.buzzerTrackOn]}
            >
              <View style={[styles.switchThumb, !buzzerMuted && styles.switchThumbOn]} />
            </Pressable>
          </View>
          <Text style={styles.helperText}>
            {buzzerMuted ? 'Buzzer dibisukan.' : 'Buzzer aktif dan akan berbunyi saat ada alarm suhu.'}
          </Text>
        </View>

        <View style={styles.card}>
          <View style={styles.cardHeading}>
            <View style={[styles.headingIcon, styles.hardwareIcon]}>
              <Wifi size={18} color={theme.colors.statusOnline} />
            </View>
            <View style={styles.headingCopy}>
              <Text style={styles.cardTitle}>Modul hardware</Text>
              <Text style={styles.cardSubtitle}>Status komponen yang dilaporkan perangkat</Text>
            </View>
          </View>
          {!hasReceivedSensorData ? (
            <Text style={styles.hardwareWaiting}>Status hardware muncul setelah data NodeMCU diterima.</Text>
          ) : (
            <View style={styles.hardwareGrid}>
              {hardwareLabels.map(({ key, label }) => {
                const enabled = hw[key];
                return (
                  <View key={key} style={styles.hardwareRow}>
                    <View style={[styles.hardwareDot, enabled ? styles.hardwareDotOn : styles.hardwareDotOff]} />
                    <Text style={styles.hardwareLabel}>{label}</Text>
                    <Text style={[styles.hardwareValue, enabled ? styles.hardwareValueOn : styles.hardwareValueOff]}>
                      {enabled ? 'AKTIF' : 'NONAKTIF'}
                    </Text>
                  </View>
                );
              })}
            </View>
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: theme.colors.background },
  scroll: { flex: 1 },
  content: { paddingHorizontal: 16, paddingTop: 10, paddingBottom: 30, gap: 14 },
  controlHero: { backgroundColor: theme.colors.surface, borderColor: theme.colors.surfaceBorder, borderWidth: 1, borderRadius: theme.radius.card, padding: 18, gap: 6 },
  heroTopRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 },
  heroIcon: { width: 40, height: 40, borderRadius: 14, backgroundColor: 'rgba(100, 149, 237, 0.14)', alignItems: 'center', justifyContent: 'center' },
  eyebrow: { color: theme.colors.primary, fontSize: 10, fontWeight: '700', letterSpacing: 1.3 },
  pageTitle: { color: theme.colors.textPrimary, fontSize: 18, fontWeight: '600', marginTop: 2, letterSpacing: -0.3 },
  heroSubtitle: { color: theme.colors.textMuted, fontSize: 12, lineHeight: 17 },
  heroDivider: { height: 1, backgroundColor: theme.colors.surfaceBorder, marginTop: 8 },
  deviceSummary: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingTop: 5, flexWrap: 'wrap' },
  summarySeparator: { width: 3, height: 3, borderRadius: 2, backgroundColor: theme.colors.textMuted, marginHorizontal: 1 },
  connectionBadge: { flexDirection: 'row', alignItems: 'center', gap: 6, borderRadius: theme.radius.pill, paddingHorizontal: 10, paddingVertical: 7 },
  onlineBadge: { backgroundColor: theme.colors.statusOnlineBg },
  offlineBadge: { backgroundColor: theme.colors.statusDangerBg },
  connectionText: { fontSize: 9, fontWeight: '700', letterSpacing: 0.4 },
  onlineText: { color: theme.colors.statusOnline },
  offlineText: { color: theme.colors.statusDanger },
  statusDot: { width: 9, height: 9, borderRadius: theme.radius.pill, backgroundColor: theme.colors.statusDanger },
  statusDotOnline: { backgroundColor: theme.colors.statusOnline },
  deviceStatusTitle: { color: theme.colors.textPrimary, fontSize: 13, fontWeight: '600' },
  deviceStatusSubtitle: { color: theme.colors.textMuted, fontSize: 11 },
  card: { backgroundColor: theme.colors.surface, borderColor: theme.colors.surfaceBorder, borderWidth: 1, borderRadius: theme.radius.card, padding: 16, gap: 15 },
  cardHeading: { flexDirection: 'row', alignItems: 'center', gap: 11 },
  headingIcon: { width: 38, height: 38, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  modeIcon: { backgroundColor: 'rgba(100, 149, 237, 0.13)' },
  fanIcon: { backgroundColor: 'rgba(255, 208, 21, 0.12)' },
  thresholdIcon: { backgroundColor: 'rgba(255, 200, 21, 0.12)' },
  buzzerIcon: { backgroundColor: 'rgba(255, 200, 21, 0.12)' },
  mutedIcon: { backgroundColor: 'rgba(142, 146, 155, 0.12)' },
  hardwareIcon: { backgroundColor: theme.colors.statusOnlineBg },
  headingCopy: { flex: 1, gap: 3 },
  cardTitle: { color: theme.colors.textPrimary, fontSize: 14, fontWeight: '600' },
  cardSubtitle: { color: theme.colors.textMuted, fontSize: 11, lineHeight: 15 },
  segmentedControl: { flexDirection: 'row', backgroundColor: theme.colors.toggleTrack, padding: 4, borderRadius: 18, gap: 5 },
  segment: { flex: 1, borderRadius: 14, paddingVertical: 11, paddingHorizontal: 8, alignItems: 'center', gap: 4 },
  segmentActive: { backgroundColor: theme.colors.surfaceActive },
  segmentLabel: { color: theme.colors.textMuted, fontSize: 13, fontWeight: '700', letterSpacing: 0.5 },
  segmentLabelActive: { color: theme.colors.primary },
  segmentDescription: { color: theme.colors.textMuted, fontSize: 10, textAlign: 'center' },
  segmentDescriptionActive: { color: theme.colors.textSecondary },
  helperText: { color: theme.colors.textMuted, fontSize: 11, lineHeight: 16 },
  statePill: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: theme.radius.pill },
  fanOnPill: { backgroundColor: 'rgba(255, 208, 21, 0.14)' },
  neutralPill: { backgroundColor: theme.colors.surfaceElevated },
  statePillText: { color: theme.colors.textMuted, fontSize: 9, fontWeight: '700', letterSpacing: 0.5 },
  fanOnText: { color: theme.colors.fanActive },
  fanControlRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  fanStatusCopy: { flex: 1, gap: 5 },
  fanStatusTitle: { color: theme.colors.textSecondary, fontSize: 13, fontWeight: '600' },
  switchTrack: { width: 56, height: 32, borderRadius: theme.radius.pill, backgroundColor: theme.colors.toggleTrack, borderWidth: 1, borderColor: theme.colors.surfaceBorder, padding: 4, alignItems: 'flex-start', justifyContent: 'center' },
  switchTrackOn: { backgroundColor: 'rgba(255, 208, 21, 0.28)', borderColor: 'rgba(255, 208, 21, 0.45)' },
  buzzerTrackOn: { backgroundColor: 'rgba(255, 200, 21, 0.28)', borderColor: 'rgba(255, 200, 21, 0.45)' },
  switchThumb: { width: 22, height: 22, borderRadius: theme.radius.pill, backgroundColor: theme.colors.toggleThumbOff },
  switchThumbOn: { alignSelf: 'flex-end', backgroundColor: theme.colors.fanActive },
  disabledControl: { opacity: 0.4 },
  currentThreshold: { alignItems: 'flex-end', gap: 2 },
  currentThresholdLabel: { color: theme.colors.textMuted, fontSize: 8, fontWeight: '700', letterSpacing: 0.7 },
  currentThresholdValue: { color: theme.colors.statusWarning, fontSize: 14, fontWeight: '700' },
  stepper: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 28, backgroundColor: theme.colors.surfaceElevated, borderRadius: 20, paddingVertical: 12 },
  stepButton: { width: 40, height: 40, borderRadius: theme.radius.pill, backgroundColor: theme.colors.surfaceHover, alignItems: 'center', justifyContent: 'center' },
  thresholdValueWrap: { flexDirection: 'row', alignItems: 'baseline', gap: 4, minWidth: 86, justifyContent: 'center' },
  thresholdValue: { color: theme.colors.textPrimary, fontSize: 34, fontWeight: '700', fontVariant: ['tabular-nums'] },
  thresholdUnit: { color: theme.colors.textMuted, fontSize: 14, fontWeight: '600' },
  rangeLabels: { flexDirection: 'row', justifyContent: 'space-between', marginTop: -8 },
  rangeLabel: { color: theme.colors.textMuted, fontSize: 9, fontWeight: '600', letterSpacing: 0.5 },
  saveButton: { minHeight: 44, borderRadius: theme.radius.pill, backgroundColor: theme.colors.primary, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  saveButtonDisabled: { opacity: 0.45 },
  saveButtonText: { color: theme.colors.background, fontSize: 12, fontWeight: '700' },
  hardwareWaiting: { color: theme.colors.textMuted, fontSize: 11, lineHeight: 17 },
  hardwareGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  hardwareRow: { width: '48%', flexGrow: 1, minHeight: 38, borderRadius: 12, backgroundColor: theme.colors.surfaceElevated, paddingHorizontal: 9, paddingVertical: 8, flexDirection: 'row', alignItems: 'center', gap: 7 },
  hardwareDot: { width: 7, height: 7, borderRadius: theme.radius.pill },
  hardwareDotOn: { backgroundColor: theme.colors.statusOnline },
  hardwareDotOff: { backgroundColor: theme.colors.textMuted },
  hardwareLabel: { flex: 1, color: theme.colors.textSecondary, fontSize: 9, lineHeight: 12 },
  hardwareValue: { fontSize: 7, fontWeight: '700', letterSpacing: 0.2 },
  hardwareValueOn: { color: theme.colors.statusOnline },
  hardwareValueOff: { color: theme.colors.textMuted },
  toastWrapper: { position: 'absolute', top: 16, left: 22, right: 22, zIndex: 20, alignItems: 'center' },
  toastText: { overflow: 'hidden', backgroundColor: theme.colors.surfaceHover, borderColor: theme.colors.surfaceBorder, borderWidth: 1, borderRadius: theme.radius.pill, paddingHorizontal: 14, paddingVertical: 10, color: theme.colors.textPrimary, fontSize: 11, textAlign: 'center' },
});
