import React, { useEffect, useState } from 'react';
import { Animated, Easing, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle as SvgCircle, Path } from 'react-native-svg';
import { Clock, Radar, Zap } from 'lucide-react-native';
import { theme } from '../../constants/theme';
import type { PirActivityItem } from '../../types/iot';

export interface PirStatusCardProps {
  detected: boolean;
  lastDetectedAt: number | null;
  automationActive?: boolean;
  pirLog?: PirActivityItem[];
}

function formatHHMM(timestamp: number): string {
  const d = new Date(timestamp);
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  return `${hh}:${mm}`;
}

function formatSubtitle(detected: boolean, lastDetectedAt: number | null, nowMs: number): string {
  if (!lastDetectedAt) {
    return detected
      ? `Terakhir terdeteksi: Baru saja (${formatHHMM(nowMs)})`
      : 'Belum ada aktivitas gerakan tercatat';
  }

  const diffSec = Math.max(0, Math.floor((nowMs - lastDetectedAt) / 1000));
  const timeStr = formatHHMM(lastDetectedAt);

  if (detected) {
    if (diffSec < 60) return `Terakhir terdeteksi: Baru saja (${timeStr})`;
    return `Terakhir terdeteksi: ${Math.floor(diffSec / 60)} menit lalu (${timeStr})`;
  }

  if (diffSec < 60) return `Terakhir ada gerakan: Baru saja (${timeStr})`;
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `Terakhir ada gerakan: ${diffMin} menit lalu`;
  const diffHr = Math.floor(diffMin / 60);
  return `Terakhir ada gerakan: ${diffHr} jam lalu (${timeStr})`;
}

function WalkingPersonIcon({ color }: { color: string }) {
  return (
    <Svg width={32} height={32} viewBox="0 0 24 24" fill="none">
      <SvgCircle cx={13} cy={4.5} r={2.1} fill={color} />
      <Path
        d="M13.5 8.5L10.8 11.2L8.2 10.6M13.5 8.5L15.8 12.2L18 11.4M13.5 8.5L12.1 13.8M12.1 13.8L9.2 19.5M12.1 13.8L15.4 16.2L16.2 19.5"
        stroke={color}
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

function EmptyRoomIcon({ color }: { color: string }) {
  return (
    <Svg width={30} height={30} viewBox="0 0 24 24" fill="none">
      <SvgCircle cx={12} cy={7} r={2.5} stroke={color} strokeWidth={1.8} />
      <Path
        d="M6.5 19.5C7 15.8 9.2 14 12 14C14.8 14 17 15.8 17.5 19.5"
        stroke={color}
        strokeWidth={1.8}
        strokeLinecap="round"
      />
      <Path
        d="M4 4L20 20"
        stroke={color}
        strokeWidth={1.8}
        strokeLinecap="round"
      />
    </Svg>
  );
}

export function PirStatusCard({
  detected,
  lastDetectedAt,
  automationActive = true,
  pirLog = [],
}: PirStatusCardProps) {
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [ring1] = useState(() => new Animated.Value(0));
  const [ring2] = useState(() => new Animated.Value(0));
  const [ring3] = useState(() => new Animated.Value(0));

  useEffect(() => {
    const timer = setInterval(() => setNowMs(Date.now()), 15000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!detected) {
      ring1.setValue(0);
      ring2.setValue(0);
      ring3.setValue(0);
      return;
    }

    const createPulse = (anim: Animated.Value, delay: number) =>
      Animated.loop(
        Animated.sequence([
          Animated.delay(delay),
          Animated.timing(anim, {
            toValue: 1,
            duration: 2100,
            easing: Easing.out(Easing.cubic),
            useNativeDriver: false,
          }),
          Animated.timing(anim, {
            toValue: 0,
            duration: 0,
            useNativeDriver: false,
          }),
        ])
      );

    const a1 = createPulse(ring1, 0);
    const a2 = createPulse(ring2, 700);
    const a3 = createPulse(ring3, 1400);

    a1.start();
    a2.start();
    a3.start();

    return () => {
      a1.stop();
      a2.stop();
      a3.stop();
    };
  }, [detected, ring1, ring2, ring3]);

  const badgeColor = detected ? theme.colors.statusWarning : theme.colors.textMuted;
  const badgeBg = detected ? theme.colors.statusWarningBg : theme.colors.surfaceElevated;
  const latestLogTime = pirLog[0]?.timestamp ?? lastDetectedAt;

  const renderPulseRing = (anim: Animated.Value, key: string) => (
    <Animated.View
      key={key}
      pointerEvents="none"
      style={[
        styles.pulseRing,
        {
          transform: [
            {
              scale: anim.interpolate({
                inputRange: [0, 1],
                outputRange: [1, 2.05],
              }),
            },
          ],
          opacity: anim.interpolate({
            inputRange: [0, 0.2, 1],
            outputRange: [0.45, 0.35, 0],
          }),
        },
      ]}
    />
  );

  return (
    <View style={styles.card}>
      {/* 1. Header Row */}
      <View style={styles.headerRow}>
        <View style={styles.headerLeft}>
          <Radar
            size={16}
            color={detected ? theme.colors.statusWarning : theme.colors.textMuted}
          />
          <Text style={styles.title}>Sensor PIR AM312</Text>
        </View>

        <View style={[styles.statusBadge, { backgroundColor: badgeBg }]}>
          <View style={[styles.badgeDot, { backgroundColor: badgeColor }]} />
          <Text style={[styles.badgeText, { color: badgeColor }]}>
            {detected ? 'TERDETEKSI' : 'KOSONG'}
          </Text>
        </View>
      </View>

      {/* 2. Center Visual Area */}
      <View style={styles.visualArea}>
        {detected ? (
          <View style={styles.radarStage}>
            {renderPulseRing(ring1, 'r1')}
            {renderPulseRing(ring2, 'r2')}
            {renderPulseRing(ring3, 'r3')}
            <View style={styles.activeCenterCircle}>
              <WalkingPersonIcon color={theme.colors.statusWarning} />
            </View>
          </View>
        ) : (
          <View style={styles.dashedOuterCircle}>
            <View style={styles.idleCenterCircle}>
              <EmptyRoomIcon color={theme.colors.textMuted} />
            </View>
          </View>
        )}
      </View>

      {/* 3. Status Text Area */}
      <View style={styles.statusTextArea}>
        <Text style={[styles.statusHeading, detected && styles.statusHeadingActive]}>
          {detected ? 'Ada Orang di Ruangan' : 'Ruangan Kosong'}
        </Text>
        <Text style={styles.statusSubtitle}>
          {formatSubtitle(detected, lastDetectedAt, nowMs)}
        </Text>
      </View>

      {/* 4. Divider Tipis */}
      <View style={styles.divider} />

      {/* 5. Footer Row */}
      <View style={styles.footerRow}>
        {detected && automationActive ? (
          <View style={[styles.footerPill, styles.footerPillActive]}>
            <Zap size={12} color={theme.colors.statusWarning} />
            <Text style={[styles.footerPillText, styles.footerPillTextActive]} numberOfLines={1}>
              Otomatisasi Kipas: Aktif
            </Text>
          </View>
        ) : (
          <View style={styles.footerPill}>
            <Clock size={12} color={theme.colors.textMuted} />
            <Text style={styles.footerPillText} numberOfLines={1}>
              {latestLogTime
                ? `Log: ${formatHHMM(latestLogTime)} Gerakan`
                : 'Belum ada gerakan'}
            </Text>
          </View>
        )}

        <View style={styles.footerPill}>
          <Text style={styles.rawStatusText} numberOfLines={1}>
            {detected ? 'Status: HIGH (1)' : 'Status: LOW (0)'}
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
    padding: 18,
    gap: 14,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  title: {
    color: theme.colors.textPrimary,
    fontSize: 15.5,
    fontWeight: '600',
    letterSpacing: -0.2,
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
    fontSize: 10.5,
    fontWeight: '700',
    letterSpacing: 0.4,
  },
  visualArea: {
    paddingVertical: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radarStage: {
    width: 132,
    height: 132,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pulseRing: {
    position: 'absolute',
    width: 64,
    height: 64,
    borderRadius: theme.radius.pill,
    borderWidth: 1.5,
    borderColor: theme.colors.statusWarning,
    backgroundColor: theme.colors.statusWarningBg,
  },
  activeCenterCircle: {
    width: 68,
    height: 68,
    borderRadius: theme.radius.pill,
    backgroundColor: theme.colors.statusWarningBg,
    borderWidth: 1.5,
    borderColor: theme.colors.statusWarning,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dashedOuterCircle: {
    width: 104,
    height: 104,
    borderRadius: theme.radius.pill,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: theme.colors.surfaceHover,
    alignItems: 'center',
    justifyContent: 'center',
  },
  idleCenterCircle: {
    width: 66,
    height: 66,
    borderRadius: theme.radius.pill,
    backgroundColor: theme.colors.toggleTrack,
    borderWidth: 1,
    borderColor: theme.colors.surfaceBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  statusTextArea: {
    alignItems: 'center',
    gap: 4,
  },
  statusHeading: {
    color: theme.colors.textPrimary,
    fontSize: 17,
    fontWeight: '700',
    letterSpacing: -0.2,
    textAlign: 'center',
  },
  statusHeadingActive: {
    color: theme.colors.statusWarning,
  },
  statusSubtitle: {
    color: theme.colors.textMuted,
    fontSize: 12.5,
    textAlign: 'center',
    fontVariant: ['tabular-nums'],
  },
  divider: {
    height: 1,
    backgroundColor: theme.colors.surfaceBorder,
  },
  footerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 8,
  },
  footerPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: theme.colors.toggleTrack,
    borderColor: theme.colors.surfaceBorder,
    borderWidth: 1,
    borderRadius: theme.radius.pill,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  footerPillActive: {
    backgroundColor: theme.colors.statusWarningBg,
    borderColor: theme.colors.surfaceBorder,
  },
  footerPillText: {
    color: theme.colors.textSecondary,
    fontSize: 11.5,
    fontWeight: '500',
  },
  footerPillTextActive: {
    color: theme.colors.statusWarning,
    fontWeight: '600',
  },
  rawStatusText: {
    color: theme.colors.textMuted,
    fontSize: 11,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
});
