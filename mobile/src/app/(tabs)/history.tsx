import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Calendar } from 'lucide-react-native';
import { theme } from '../../constants/theme';
import { DashboardHeader } from '../../components/dashboard/DashboardHeader';

export default function HistoryScreen() {
  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <View style={styles.container}>
        <DashboardHeader />
        <View style={styles.card}>
          <Calendar size={28} color={theme.colors.humidityAccent} />
          <Text style={styles.title}>Riwayat Suhu & Ekspor CSV</Text>
          <Text style={styles.subtitle}>
            Tabel log temperature_logs dari Supabase dengan filter tanggal/status, paginasi, dan
            ekspor file .csv lintas platform (Fase 4 — FE Dev 2).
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
