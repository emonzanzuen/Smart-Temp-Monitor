import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { ArrowLeft, Bell, Check, Home } from 'lucide-react-native';
import { theme } from '../constants/theme';
import { usePreferencesStore, type NotifPreferences } from '../store/usePreferencesStore';
import { hapticSelection, hapticSuccess } from '../utils/haptics';

const ROOM_PRESETS = ['Smart Temp Monitor', 'Lab Komputer SMKN 1', 'Ruang Server', 'Ruang Kelas'];

const NOTIF_ITEMS: { key: keyof NotifPreferences; title: string; subtitle: string }[] = [
  {
    key: 'tempStep',
    title: 'Suhu Bertingkat (+5°C)',
    subtitle: 'Push saat suhu melewati >30°C, >35°C, >40°C, dst.',
  },
  {
    key: 'fan',
    title: 'Status Kipas (ON / OFF)',
    subtitle: 'Push saat kipas menyala atau mati',
  },
  {
    key: 'mode',
    title: 'Perubahan Mode Operasi',
    subtitle: 'Push saat berpindah antara AUTO dan MANUAL',
  },
  {
    key: 'pir',
    title: 'Sensor PIR AM312',
    subtitle: 'Push saat ada orang terdeteksi di ruangan',
  },
  {
    key: 'device',
    title: 'Status Perangkat & Sensor',
    subtitle: 'Push saat NodeMCU offline/online atau sensor bermasalah',
  },
];

export default function SettingsScreen() {
  const roomName = usePreferencesStore((s) => s.roomName);
  const notifPrefs = usePreferencesStore((s) => s.notifPrefs);
  const setRoomName = usePreferencesStore((s) => s.setRoomName);
  const toggleNotifPref = usePreferencesStore((s) => s.toggleNotifPref);

  const [draftName, setDraftName] = useState(roomName);
  const [savedToast, setSavedToast] = useState(false);

  const handleSaveName = () => {
    setRoomName(draftName);
    hapticSuccess();
    setSavedToast(true);
    setTimeout(() => setSavedToast(false), 1800);
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <View style={styles.header}>
        <Pressable
          onPress={() => router.back()}
          style={styles.backBtn}
          accessibilityRole="button"
          accessibilityLabel="Kembali"
        >
          <ArrowLeft size={20} color={theme.colors.textPrimary} />
        </Pressable>
        <Text style={styles.headerTitle}>Preferensi</Text>
      </View>

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        {/* Card 1: Nama Ruangan */}
        <View style={styles.card}>
          <View style={styles.cardHeader}>
            <View style={styles.iconWrap}>
              <Home size={16} color={theme.colors.humidityAccent} />
            </View>
            <View style={styles.cardHeaderText}>
              <Text style={styles.cardTitle}>Nama Ruangan</Text>
              <Text style={styles.cardSub}>Ditampilkan pada header utama aplikasi</Text>
            </View>
          </View>

          <View style={styles.inputRow}>
            <TextInput
              value={draftName}
              onChangeText={setDraftName}
              placeholder="Contoh: Lab Komputer SMKN 1"
              placeholderTextColor={theme.colors.textMuted}
              maxLength={32}
              style={styles.textInput}
            />
            <Pressable
              onPress={handleSaveName}
              accessibilityRole="button"
              style={({ pressed }) => [styles.saveBtn, pressed && styles.pressed]}
            >
              <Check size={15} color={theme.colors.background} />
              <Text style={styles.saveBtnText}>{savedToast ? 'Tersimpan' : 'Simpan'}</Text>
            </Pressable>
          </View>

          <View style={styles.presetRow}>
            {ROOM_PRESETS.map((preset) => {
              const active = draftName.trim() === preset;
              return (
                <Pressable
                  key={preset}
                  onPress={() => {
                    hapticSelection();
                    setDraftName(preset);
                    setRoomName(preset);
                  }}
                  style={[styles.presetChip, active && styles.presetChipActive]}
                >
                  <Text style={[styles.presetText, active && styles.presetTextActive]}>
                    {preset}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        {/* Card 2: Filter Push Notifikasi */}
        <View style={styles.card}>
          <View style={styles.cardHeader}>
            <View style={styles.iconWrap}>
              <Bell size={16} color={theme.colors.primary} />
            </View>
            <View style={styles.cardHeaderText}>
              <Text style={styles.cardTitle}>Filter Push Notifikasi</Text>
              <Text style={styles.cardSub}>Pilih kategori yang memicu notifikasi HP</Text>
            </View>
          </View>

          <View style={styles.toggleList}>
            {NOTIF_ITEMS.map((item) => {
              const enabled = notifPrefs[item.key];
              return (
                <Pressable
                  key={item.key}
                  onPress={() => {
                    hapticSelection();
                    toggleNotifPref(item.key);
                  }}
                  accessibilityRole="switch"
                  accessibilityState={{ checked: enabled }}
                  style={styles.toggleRow}
                >
                  <View style={styles.toggleCopy}>
                    <Text style={styles.toggleTitle}>{item.title}</Text>
                    <Text style={styles.toggleSub}>{item.subtitle}</Text>
                  </View>
                  <View style={[styles.switchTrack, enabled && styles.switchTrackOn]}>
                    <View style={[styles.switchThumb, enabled && styles.switchThumbOn]} />
                  </View>
                </Pressable>
              );
            })}
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: theme.colors.background,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    gap: 12,
  },
  backBtn: {
    width: 40,
    height: 40,
    borderRadius: theme.radius.pill,
    backgroundColor: theme.colors.surface,
    borderColor: theme.colors.surfaceBorder,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    color: theme.colors.textPrimary,
    fontSize: 17,
    fontWeight: '600',
  },
  content: {
    paddingHorizontal: 16,
    paddingBottom: 28,
    gap: 14,
  },
  card: {
    backgroundColor: theme.colors.surface,
    borderColor: theme.colors.surfaceBorder,
    borderWidth: 1,
    borderRadius: theme.radius.card,
    padding: 16,
    gap: 14,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  iconWrap: {
    width: 36,
    height: 36,
    borderRadius: theme.radius.pill,
    backgroundColor: theme.colors.surfaceElevated,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardHeaderText: {
    flex: 1,
  },
  cardTitle: {
    color: theme.colors.textPrimary,
    fontSize: 15,
    fontWeight: '600',
  },
  cardSub: {
    color: theme.colors.textMuted,
    fontSize: 12,
    marginTop: 1,
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  textInput: {
    flex: 1,
    height: 42,
    backgroundColor: theme.colors.toggleTrack,
    borderColor: theme.colors.surfaceBorder,
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: 12,
    color: theme.colors.textPrimary,
    fontSize: 13.5,
  },
  saveBtn: {
    height: 42,
    paddingHorizontal: 14,
    borderRadius: 14,
    backgroundColor: theme.colors.humidityAccent,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  saveBtnText: {
    color: theme.colors.background,
    fontSize: 12.5,
    fontWeight: '700',
  },
  pressed: {
    opacity: 0.85,
  },
  presetRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  presetChip: {
    backgroundColor: theme.colors.toggleTrack,
    borderColor: theme.colors.surfaceBorder,
    borderWidth: 1,
    borderRadius: theme.radius.pill,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  presetChipActive: {
    backgroundColor: theme.colors.statusOnlineBg,
    borderColor: theme.colors.humidityAccent,
  },
  presetText: {
    color: theme.colors.textMuted,
    fontSize: 11.5,
    fontWeight: '500',
  },
  presetTextActive: {
    color: theme.colors.humidityAccent,
    fontWeight: '600',
  },
  toggleList: {
    gap: 8,
  },
  toggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    backgroundColor: theme.colors.toggleTrack,
    borderRadius: 16,
    paddingHorizontal: 12,
    paddingVertical: 11,
  },
  toggleCopy: {
    flex: 1,
    gap: 2,
  },
  toggleTitle: {
    color: theme.colors.textPrimary,
    fontSize: 13.5,
    fontWeight: '600',
  },
  toggleSub: {
    color: theme.colors.textMuted,
    fontSize: 11.5,
  },
  switchTrack: {
    width: 46,
    height: 26,
    borderRadius: theme.radius.pill,
    backgroundColor: theme.colors.surfaceElevated,
    padding: 3,
    justifyContent: 'center',
  },
  switchTrackOn: {
    backgroundColor: theme.colors.humidityAccent,
  },
  switchThumb: {
    width: 20,
    height: 20,
    borderRadius: theme.radius.pill,
    backgroundColor: theme.colors.textMuted,
    alignSelf: 'flex-start',
  },
  switchThumbOn: {
    backgroundColor: theme.colors.background,
    alignSelf: 'flex-end',
  },
});
