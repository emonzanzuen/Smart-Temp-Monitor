import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import {
  ArrowLeft,
  Bell,
  Check,
  X,
} from 'lucide-react-native';
import { inferRoomIcon, RoomIcon, type RoomIconKey } from '../components/ui/RoomIcon';
import { theme } from '../constants/theme';
import { usePreferencesStore, type NotifPreferences } from '../store/usePreferencesStore';
import { hapticLight, hapticSelection, hapticSuccess } from '../utils/haptics';

const MAX_ROOM_NAME = 32;

const ROOM_PRESETS: {
  name: string;
  shortLabel: string;
  icon: RoomIconKey;
}[] = [
  { name: 'Lab Komputer SMKN 1', shortLabel: 'Lab Komputer', icon: 'monitor' },
  { name: 'Ruang Server', shortLabel: 'Ruang Server', icon: 'server' },
  { name: 'Ruang Kelas', shortLabel: 'Ruang Kelas', icon: 'book' },
  { name: 'Smart Temp Monitor', shortLabel: 'Default', icon: 'thermometer' },
];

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
  const roomIcon = usePreferencesStore((s) => s.roomIcon);
  const notifPrefs = usePreferencesStore((s) => s.notifPrefs);
  const setRoomName = usePreferencesStore((s) => s.setRoomName);
  const toggleNotifPref = usePreferencesStore((s) => s.toggleNotifPref);

  const [draftName, setDraftName] = useState(roomName);
  const [draftIcon, setDraftIcon] = useState<RoomIconKey>(roomIcon);
  const [inputFocused, setInputFocused] = useState(false);
  const [savedToast, setSavedToast] = useState(false);

  const normalizedDraft = draftName.trim() || 'Smart Temp Monitor';
  const isDirty = normalizedDraft !== roomName || draftIcon !== roomIcon;

  const handleSaveName = () => {
    setRoomName(normalizedDraft, draftIcon);
    setDraftName(normalizedDraft);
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
        {/* Card 1: Identitas & Nama Ruangan */}
        <View style={styles.roomCard}>
          <View style={styles.roomTopRow}>
            <Text style={styles.roomEyebrow}>IDENTITAS RUANGAN</Text>
            <Text style={styles.charCounter}>
              {draftName.length}/{MAX_ROOM_NAME}
            </Text>
          </View>

          {/* Live Preview Header */}
          <View style={styles.previewStage}>
            <View style={styles.previewAvatar}>
              <RoomIcon icon={draftIcon} size={17} color={theme.colors.humidityAccent} strokeWidth={2.2} />
            </View>
            <View style={styles.previewCopy}>
              <Text style={styles.previewTitle} numberOfLines={1}>
                {normalizedDraft}
              </Text>
              <View style={styles.previewStatusRow}>
                <View style={styles.previewOnlineDot} />
                <Text style={styles.previewSub}>Online • Pratinjau Header</Text>
              </View>
            </View>
          </View>

          {/* Precision Input Field */}
          <View style={[styles.inputShell, inputFocused && styles.inputShellFocused]}>
            <TextInput
              value={draftName}
              onChangeText={(text) => {
                setDraftName(text);
                setDraftIcon(inferRoomIcon(text));
              }}
              onFocus={() => setInputFocused(true)}
              onBlur={() => setInputFocused(false)}
              placeholder="Masukkan nama ruangan…"
              placeholderTextColor={theme.colors.textMuted}
              maxLength={MAX_ROOM_NAME}
              returnKeyType="done"
              onSubmitEditing={handleSaveName}
              style={styles.textInput}
            />
            {draftName.length > 0 && (
              <Pressable
                onPress={() => {
                  hapticLight();
                  setDraftName('');
                  setDraftIcon('thermometer');
                }}
                accessibilityRole="button"
                accessibilityLabel="Bersihkan teks"
                style={styles.clearInputBtn}
              >
                <X size={13} color={theme.colors.textMuted} />
              </Pressable>
            )}
          </View>

          {/* 2x2 Architectural Preset Tiles */}
          <View style={styles.presetGrid}>
            {ROOM_PRESETS.map((preset) => {
              const active = normalizedDraft === preset.name && draftIcon === preset.icon;
              return (
                <Pressable
                  key={preset.name}
                  onPress={() => {
                    hapticSelection();
                    setDraftName(preset.name);
                    setDraftIcon(preset.icon);
                  }}
                  accessibilityRole="button"
                  style={({ pressed }) => [
                    styles.presetTile,
                    active && styles.presetTileActive,
                    pressed && styles.pressed,
                  ]}
                >
                  <View style={[styles.presetIconBox, active && styles.presetIconBoxActive]}>
                    <RoomIcon
                      icon={preset.icon}
                      size={15}
                      color={active ? theme.colors.humidityAccent : theme.colors.textMuted}
                      strokeWidth={2}
                    />
                  </View>
                  <Text
                    style={[styles.presetTileLabel, active && styles.presetTileLabelActive]}
                    numberOfLines={1}
                  >
                    {preset.shortLabel}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          {/* Primary Save Action */}
          <Pressable
            onPress={handleSaveName}
            disabled={!isDirty && !savedToast}
            accessibilityRole="button"
            style={({ pressed }) => [
              styles.saveActionBtn,
              isDirty ? styles.saveActionBtnActive : styles.saveActionBtnIdle,
              savedToast && styles.saveActionBtnSaved,
              pressed && isDirty && styles.pressed,
            ]}
          >
            {(savedToast || isDirty) && (
              <Check
                size={15}
                color={
                  savedToast
                    ? theme.colors.statusNormal
                    : theme.colors.background
                }
                strokeWidth={2.5}
              />
            )}
            <Text
              style={[
                styles.saveActionText,
                isDirty && styles.saveActionTextActive,
                savedToast && styles.saveActionTextSaved,
              ]}
            >
              {savedToast
                ? 'Nama Ruangan Tersimpan'
                : isDirty
                  ? 'Simpan Perubahan'
                  : 'Sudah Tersimpan'}
            </Text>
          </Pressable>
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
  roomCard: {
    backgroundColor: theme.colors.surface,
    borderColor: theme.colors.surfaceBorder,
    borderWidth: 1,
    borderRadius: theme.radius.card,
    padding: 18,
    gap: 14,
  },
  roomTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  roomEyebrow: {
    color: theme.colors.textMuted,
    fontSize: 10.5,
    fontWeight: '700',
    letterSpacing: 1.1,
  },
  charCounter: {
    color: theme.colors.textMuted,
    fontSize: 11,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  previewStage: {
    backgroundColor: theme.colors.toggleTrack,
    borderColor: theme.colors.surfaceBorder,
    borderWidth: 1,
    borderRadius: 20,
    padding: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
  },
  previewAvatar: {
    width: 38,
    height: 38,
    borderRadius: theme.radius.pill,
    backgroundColor: theme.colors.surfaceElevated,
    borderColor: theme.colors.surfaceBorder,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  previewCopy: {
    flex: 1,
    minWidth: 0,
  },
  previewTitle: {
    color: theme.colors.textPrimary,
    fontSize: 15,
    fontWeight: '600',
    letterSpacing: -0.2,
  },
  previewStatusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 2,
  },
  previewOnlineDot: {
    width: 6.5,
    height: 6.5,
    borderRadius: theme.radius.pill,
    backgroundColor: theme.colors.statusOnline,
  },
  previewSub: {
    color: theme.colors.textMuted,
    fontSize: 11.5,
  },
  inputShell: {
    height: 48,
    backgroundColor: theme.colors.toggleTrack,
    borderColor: theme.colors.surfaceBorder,
    borderWidth: 1,
    borderRadius: 16,
    paddingLeft: 14,
    paddingRight: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  inputShellFocused: {
    borderColor: theme.colors.humidityAccent,
  },
  textInput: {
    flex: 1,
    color: theme.colors.textPrimary,
    fontSize: 14,
    fontWeight: '500',
  },
  clearInputBtn: {
    width: 24,
    height: 24,
    borderRadius: theme.radius.pill,
    backgroundColor: theme.colors.surfaceElevated,
    alignItems: 'center',
    justifyContent: 'center',
  },
  presetGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  presetTile: {
    width: '48.5%',
    flexGrow: 1,
    backgroundColor: theme.colors.toggleTrack,
    borderColor: theme.colors.surfaceBorder,
    borderWidth: 1,
    borderRadius: 16,
    paddingVertical: 10,
    paddingHorizontal: 11,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
  },
  presetTileActive: {
    backgroundColor: theme.colors.surfaceActive,
    borderColor: 'rgba(30, 227, 207, 0.35)',
  },
  presetIconBox: {
    width: 28,
    height: 28,
    borderRadius: 10,
    backgroundColor: theme.colors.surfaceElevated,
    alignItems: 'center',
    justifyContent: 'center',
  },
  presetIconBoxActive: {
    backgroundColor: theme.colors.statusOnlineBg,
  },
  presetTileLabel: {
    color: theme.colors.textMuted,
    fontSize: 12,
    fontWeight: '500',
    flex: 1,
  },
  presetTileLabelActive: {
    color: theme.colors.textPrimary,
    fontWeight: '600',
  },
  saveActionBtn: {
    height: 44,
    borderRadius: theme.radius.pill,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    marginTop: 2,
  },
  saveActionBtnActive: {
    backgroundColor: theme.colors.humidityAccent,
  },
  saveActionBtnIdle: {
    backgroundColor: theme.colors.surfaceElevated,
  },
  saveActionBtnSaved: {
    backgroundColor: theme.colors.statusNormalBg,
    borderColor: 'rgba(123, 232, 91, 0.3)',
    borderWidth: 1,
  },
  saveActionText: {
    color: theme.colors.textMuted,
    fontSize: 13,
    fontWeight: '600',
  },
  saveActionTextActive: {
    color: theme.colors.background,
    fontWeight: '700',
  },
  saveActionTextSaved: {
    color: theme.colors.statusNormal,
    fontWeight: '700',
  },
  pressed: {
    opacity: 0.85,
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
