import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { theme } from '../../constants/theme';
import { DashboardHeader } from '../../components/dashboard/DashboardHeader';
import { DeviceAlertBanner } from '../../components/dashboard/DeviceAlertBanner';
import { TempArcGauge } from '../../components/dashboard/TempArcGauge';
import { FanQuickCard } from '../../components/dashboard/FanQuickCard';
import { HumidityRingCard } from '../../components/dashboard/HumidityRingCard';
import { PirSummaryCard } from '../../components/dashboard/PirSummaryCard';
import { TempSparklineCard } from '../../components/dashboard/TempSparklineCard';
import { WifiSummaryCard } from '../../components/dashboard/WifiSummaryCard';

export default function DashboardScreen() {
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const showFeedback = useCallback((message: string) => {
    setToastMessage(message);
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => {
      setToastMessage(null);
    }, 2500);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimer.current) clearTimeout(toastTimer.current);
    };
  }, []);

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      {toastMessage && (
        <View style={styles.toastWrapper} pointerEvents="none">
          <View style={styles.toastBanner}>
            <View style={styles.toastDot} />
            <Text style={styles.toastText} numberOfLines={2}>
              {toastMessage}
            </Text>
          </View>
        </View>
      )}

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <DashboardHeader />
        <DeviceAlertBanner />
        <WifiSummaryCard />
        <TempArcGauge onFeedback={showFeedback} />

        <View style={styles.twoColGrid}>
          <FanQuickCard onFeedback={showFeedback} />
          <HumidityRingCard />
        </View>

        <TempSparklineCard />
        <PirSummaryCard />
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
  twoColGrid: {
    flexDirection: 'row',
    gap: 12,
  },
  toastWrapper: {
    position: 'absolute',
    top: 14,
    left: 16,
    right: 16,
    zIndex: 50,
    alignItems: 'center',
  },
  toastBanner: {
    backgroundColor: 'rgba(34, 37, 45, 0.96)',
    borderColor: 'rgba(255, 255, 255, 0.1)',
    borderWidth: 1,
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    maxWidth: '94%',
  },
  toastDot: {
    width: 8,
    height: 8,
    borderRadius: theme.radius.pill,
    backgroundColor: theme.colors.statusOnline,
  },
  toastText: {
    color: theme.colors.textPrimary,
    fontSize: 12,
    fontWeight: '500',
    flexShrink: 1,
  },
});
