import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { SlidersHorizontal } from 'lucide-react-native';
import { theme } from '../../constants/theme';
import { DashboardHeader } from '../../components/dashboard/DashboardHeader';

export default function ControlScreen() {
  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <View style={styles.container}>
        <DashboardHeader />
        <View style={styles.card}>
          <SlidersHorizontal size={28} color={theme.colors.fanActive} />
          <Text style={styles.title}>Kontrol Kipas & Otomatisasi</Text>
          <Text style={styles.subtitle}>
            Pengaturan Mode AUTO/MANUAL, saklar kipas, slider batas suhu (15–50°C), kontrol
            Buzzer, dan status modul hardware (Fase 3 — FE Dev 1).
          </Text>
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: theme.colors.background },
  container: { flex: 1, paddingHorizontal: 16, paddingTop: 10, gap: 14 },
  card: {
    backgroundColor: theme.colors.surface,
    borderColor: theme.colors.surfaceBorder,
    borderWidth: 1,
    borderRadius: theme.radius.card,
    padding: 24,
    alignItems: 'center',
    gap: 10,
  },
  title: {
    color: theme.colors.textPrimary,
    fontSize: 16,
    fontWeight: '600',
    textAlign: 'center',
  },
  subtitle: {
    color: theme.colors.textMuted,
    fontSize: 13,
    textAlign: 'center',
    lineHeight: 19,
  },
});
