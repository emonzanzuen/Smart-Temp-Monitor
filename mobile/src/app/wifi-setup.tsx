import React, { useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as Linking from 'expo-linking';
import { router } from 'expo-router';
import {
  ArrowLeft,
  CheckCircle2,
  ExternalLink,
  Eye,
  EyeOff,
  Lock,
  LockOpen,
  Radar,
  RefreshCw,
  RotateCcw,
  Wifi,
  X,
} from 'lucide-react-native';
import { theme } from '../constants/theme';
import {
  LOCAL_AP_PASSWORD,
  LOCAL_AP_SSID,
  LOCAL_PORTAL_BASE_URL,
  probeLocalPortal,
  resetLocalWifi,
  saveLocalWifi,
  scanLocalWifi,
  type LocalPortalStatus,
  type ScannedWifiNetwork,
} from '../services/localPortal';
import { useIotStore } from '../store/useIotStore';
import { hapticLight, hapticMedium, hapticSelection, hapticSuccess } from '../utils/haptics';

function getRssiMeta(rssi: number) {
  if (rssi >= -60) return { color: theme.colors.statusNormal, bars: 4 };
  if (rssi >= -75) return { color: theme.colors.statusWarning, bars: 3 };
  return { color: theme.colors.statusDanger, bars: 1 };
}

export default function WifiSetupScreen() {
  const demoMode = useIotStore((s) => s.demoMode);

  const [probing, setProbing] = useState(false);
  const [portalConnected, setPortalConnected] = useState(false);
  const [portalStatus, setPortalStatus] = useState<LocalPortalStatus | null>(null);
  const [probeError, setProbeError] = useState<string | null>(null);

  const [scanning, setScanning] = useState(false);
  const [networks, setNetworks] = useState<ScannedWifiNetwork[]>([]);
  const [scanError, setScanError] = useState<string | null>(null);

  const [ssid, setSsid] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [ssidFocused, setSsidFocused] = useState(false);
  const [passFocused, setPassFocused] = useState(false);

  const [saving, setSaving] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [confirmResetVisible, setConfirmResetVisible] = useState(false);
  const [actionResult, setActionResult] = useState<{
    ok: boolean;
    message: string;
    isSaved?: boolean;
  } | null>(null);

  const handleProbe = async () => {
    if (probing) return;
    hapticLight();
    setProbing(true);
    setProbeError(null);
    const res = await probeLocalPortal();
    setProbing(false);
    setPortalConnected(res.connected);
    setPortalStatus(res.status ?? null);
    if (res.connected) {
      hapticSuccess();
    } else {
      setProbeError(res.error || 'Belum terhubung ke portal lokal.');
    }
  };

  const handleOpenBrowser = async () => {
    hapticLight();
    try {
      await Linking.openURL(LOCAL_PORTAL_BASE_URL);
    } catch {
      setProbeError(`Buka ${LOCAL_PORTAL_BASE_URL} secara manual di browser HP.`);
    }
  };

  const handleScan = async () => {
    if (scanning) return;
    hapticLight();
    setScanning(true);
    setScanError(null);
    const res = await scanLocalWifi();
    setScanning(false);
    if (res.ok) {
      setPortalConnected(true);
      setNetworks(res.networks);
      if (res.networks.length === 0) {
        setScanError('Tidak ada jaringan Wi-Fi 2.4 GHz yang ditemukan.');
      } else {
        hapticSuccess();
      }
    } else {
      setScanError(res.error || 'Gagal memindai Wi-Fi sekitar.');
    }
  };

  const handleSave = async () => {
    if (saving) return;
    const cleanSsid = ssid.trim();
    if (cleanSsid.length < 1 || cleanSsid.length > 32) {
      setActionResult({
        ok: false,
        message: 'Nama SSID Wi-Fi wajib diisi (1–32 karakter).',
      });
      return;
    }
    if (password.length > 0 && (password.length < 8 || password.length > 64)) {
      setActionResult({
        ok: false,
        message: 'Password Wi-Fi harus kosong (Open Wi-Fi) atau 8–64 karakter.',
      });
      return;
    }

    hapticMedium();
    setSaving(true);
    setActionResult(null);
    const res = await saveLocalWifi(cleanSsid, password);
    setSaving(false);
    setActionResult({
      ok: res.ok,
      message: res.message,
      isSaved: res.ok,
    });
    if (res.ok) {
      hapticSuccess();
    }
  };

  const handleConfirmReset = async () => {
    setConfirmResetVisible(false);
    if (resetting) return;
    hapticMedium();
    setResetting(true);
    setActionResult(null);
    const res = await resetLocalWifi();
    setResetting(false);
    setActionResult({
      ok: res.ok,
      message: res.message,
      isSaved: res.ok,
    });
    if (res.ok) {
      hapticSuccess();
      setSsid('');
      setPassword('');
    }
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      {/* Header */}
      <View style={styles.header}>
        <Pressable
          onPress={() => router.back()}
          style={styles.backBtn}
          accessibilityRole="button"
          accessibilityLabel="Kembali"
        >
          <ArrowLeft size={20} color={theme.colors.textPrimary} />
        </Pressable>
        <View style={styles.headerCopy}>
          <Text style={styles.headerTitle} numberOfLines={1}>
            Setup Wi-Fi NodeMCU
          </Text>
          <Text style={styles.headerSub} numberOfLines={1}>
            Mode Lokal • {LOCAL_PORTAL_BASE_URL}
          </Text>
        </View>
        {demoMode && (
          <View style={styles.demoTag}>
            <Text style={styles.demoTagText}>DEMO</Text>
          </View>
        )}
      </View>

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        {/* Card 1: Panduan Koneksi AP */}
        <View style={styles.card}>
          <View style={styles.cardTopRow}>
            <Text style={styles.eyebrow}>1. HUBUNGKAN KE HOTSPOT ALAT</Text>
            <View
              style={[
                styles.statusBadge,
                portalConnected ? styles.statusBadgeOn : styles.statusBadgeOff,
              ]}
            >
              <View
                style={[
                  styles.statusDot,
                  {
                    backgroundColor: portalConnected
                      ? theme.colors.statusOnline
                      : theme.colors.statusWarning,
                  },
                ]}
              />
              <Text
                style={[
                  styles.statusBadgeText,
                  {
                    color: portalConnected
                      ? theme.colors.statusOnline
                      : theme.colors.statusWarning,
                  },
                ]}
              >
                {portalConnected ? 'Terhubung ke Mode Lokal' : 'Belum Terhubung'}
              </Text>
            </View>
          </View>

          <View style={styles.apGrid}>
            <View style={styles.apTile}>
              <Text style={styles.apLabel}>SSID Hotspot</Text>
              <Text style={styles.apValue} selectable>
                {LOCAL_AP_SSID}
              </Text>
            </View>
            <View style={styles.apTile}>
              <Text style={styles.apLabel}>Password</Text>
              <Text style={styles.apValue} selectable>
                {LOCAL_AP_PASSWORD}
              </Text>
            </View>
          </View>

          {portalConnected && portalStatus && (
            <View style={styles.portalMetaRow}>
              <Wifi size={13} color={theme.colors.statusOnline} />
              <Text style={styles.portalMetaText} numberOfLines={1}>
                Aktif: {portalStatus.active_ssid || '-'} • STA {portalStatus.sta_ip}
              </Text>
            </View>
          )}

          <View style={styles.apActions}>
            <Pressable
              onPress={() => void handleProbe()}
              disabled={probing}
              accessibilityRole="button"
              style={({ pressed }) => [
                styles.primaryBtn,
                probing && styles.disabledBtn,
                pressed && styles.pressed,
              ]}
            >
              {probing ? (
                <ActivityIndicator size="small" color={theme.colors.background} />
              ) : (
                <Radar size={15} color={theme.colors.background} />
              )}
              <Text style={styles.primaryBtnText}>
                {probing ? 'Mengecek…' : 'Cek Koneksi ke 192.168.4.1'}
              </Text>
            </Pressable>

            <Pressable
              onPress={() => void handleOpenBrowser()}
              accessibilityRole="button"
              style={({ pressed }) => [styles.secondaryBtn, pressed && styles.pressed]}
            >
              <ExternalLink size={14} color={theme.colors.textSecondary} />
              <Text style={styles.secondaryBtnText}>
                Buka di Browser ({LOCAL_PORTAL_BASE_URL})
              </Text>
            </Pressable>
          </View>

          {probeError && <Text style={styles.errorNote}>{probeError}</Text>}
        </View>

        {/* Card 2: Scan & Pilih Wi-Fi 2.4 GHz */}
        <View style={styles.card}>
          <View style={styles.cardTopRow}>
            <Text style={styles.eyebrow}>2. PILIH & SIMPAN WI-FI 2.4 GHZ</Text>
            <Pressable
              onPress={() => void handleScan()}
              disabled={scanning}
              accessibilityRole="button"
              style={({ pressed }) => [
                styles.scanBtn,
                scanning && styles.disabledBtn,
                pressed && styles.pressed,
              ]}
            >
              {scanning ? (
                <ActivityIndicator size="small" color={theme.colors.humidityAccent} />
              ) : (
                <RefreshCw size={13} color={theme.colors.humidityAccent} />
              )}
              <Text style={styles.scanBtnText}>
                {scanning ? 'Memindai…' : 'Scan Wi-Fi Sekitar'}
              </Text>
            </Pressable>
          </View>

          {scanError && <Text style={styles.errorNote}>{scanError}</Text>}

          {networks.length > 0 && (
            <View style={styles.networkList}>
              {networks.map((net) => {
                const selected = ssid.trim() === net.ssid;
                const rssiMeta = getRssiMeta(net.rssi);
                return (
                  <Pressable
                    key={`${net.ssid}-${net.rssi}`}
                    onPress={() => {
                      hapticSelection();
                      setSsid(net.ssid);
                      setActionResult(null);
                    }}
                    accessibilityRole="button"
                    style={({ pressed }) => [
                      styles.networkRow,
                      selected && styles.networkRowSelected,
                      pressed && styles.pressed,
                    ]}
                  >
                    <View style={styles.networkLeft}>
                      {net.secure ? (
                        <Lock size={14} color={theme.colors.textMuted} />
                      ) : (
                        <LockOpen size={14} color={theme.colors.statusOnline} />
                      )}
                      <Text
                        style={[
                          styles.networkSsid,
                          selected && styles.networkSsidSelected,
                        ]}
                        numberOfLines={1}
                      >
                        {net.ssid}
                      </Text>
                    </View>

                    <View style={styles.networkRight}>
                      <Text style={styles.networkRssi}>{net.rssi} dBm</Text>
                      <View style={styles.barsWrap}>
                        {[5, 8, 11, 14].map((h, i) => (
                          <View
                            key={h}
                            style={[
                              styles.bar,
                              {
                                height: h,
                                backgroundColor:
                                  i < rssiMeta.bars
                                    ? rssiMeta.color
                                    : theme.colors.surfaceElevated,
                              },
                            ]}
                          />
                        ))}
                      </View>
                    </View>
                  </Pressable>
                );
              })}
            </View>
          )}

          {/* Input SSID */}
          <View style={styles.fieldGroup}>
            <View style={styles.fieldLabelRow}>
              <Text style={styles.fieldLabel}>SSID Wi-Fi (2.4 GHz)</Text>
              <Text style={styles.charCount}>{ssid.length}/32</Text>
            </View>
            <View style={[styles.inputShell, ssidFocused && styles.inputShellFocused]}>
              <TextInput
                value={ssid}
                onChangeText={setSsid}
                onFocus={() => setSsidFocused(true)}
                onBlur={() => setSsidFocused(false)}
                placeholder="Nama jaringan Wi-Fi 2.4 GHz"
                placeholderTextColor={theme.colors.textMuted}
                maxLength={32}
                autoCapitalize="none"
                autoCorrect={false}
                style={styles.textInput}
              />
              {ssid.length > 0 && (
                <Pressable
                  onPress={() => {
                    hapticLight();
                    setSsid('');
                  }}
                  style={styles.clearBtn}
                  accessibilityRole="button"
                  accessibilityLabel="Hapus SSID"
                >
                  <X size={13} color={theme.colors.textMuted} />
                </Pressable>
              )}
            </View>
          </View>

          {/* Input Password */}
          <View style={styles.fieldGroup}>
            <View style={styles.fieldLabelRow}>
              <Text style={styles.fieldLabel}>Password Wi-Fi</Text>
              <Text style={styles.charCount}>
                {password.length === 0 ? 'Open' : `${password.length}/64`}
              </Text>
            </View>
            <View style={[styles.inputShell, passFocused && styles.inputShellFocused]}>
              <TextInput
                value={password}
                onChangeText={setPassword}
                onFocus={() => setPassFocused(true)}
                onBlur={() => setPassFocused(false)}
                placeholder="Kosong (Open) atau 8–64 karakter"
                placeholderTextColor={theme.colors.textMuted}
                maxLength={64}
                secureTextEntry={!showPassword}
                autoCapitalize="none"
                autoCorrect={false}
                style={styles.textInput}
              />
              <Pressable
                onPress={() => {
                  hapticLight();
                  setShowPassword((prev) => !prev);
                }}
                style={styles.clearBtn}
                accessibilityRole="button"
                accessibilityLabel={showPassword ? 'Sembunyikan password' : 'Tampilkan password'}
              >
                {showPassword ? (
                  <EyeOff size={15} color={theme.colors.textMuted} />
                ) : (
                  <Eye size={15} color={theme.colors.textMuted} />
                )}
              </Pressable>
            </View>
          </View>

          <Text style={styles.helperNote}>
            ESP8266 hanya mendukung Wi-Fi 2.4 GHz (WPA/WPA2-PSK atau Open, tanpa halaman login
            browser).
          </Text>

          {actionResult && (
            <View
              style={[
                styles.resultBanner,
                actionResult.ok ? styles.resultOk : styles.resultErr,
              ]}
            >
              <View style={styles.resultTop}>
                {actionResult.ok && (
                  <CheckCircle2 size={15} color={theme.colors.statusNormal} />
                )}
                <Text
                  style={[
                    styles.resultTitle,
                    {
                      color: actionResult.ok
                        ? theme.colors.statusNormal
                        : theme.colors.statusDanger,
                    },
                  ]}
                >
                  {actionResult.message}
                </Text>
              </View>
              {actionResult.isSaved && (
                <Text style={styles.resultHint}>
                  Tunggu ±10 detik hingga NodeMCU terhubung ke Wi-Fi baru, lalu pindahkan kembali
                  Wi-Fi HP ke jaringan utama untuk memantau via MQTT.
                </Text>
              )}
            </View>
          )}

          {/* Tombol Simpan & Reset */}
          <View style={styles.submitGroup}>
            <Pressable
              onPress={() => void handleSave()}
              disabled={saving || resetting}
              accessibilityRole="button"
              style={({ pressed }) => [
                styles.primaryBtn,
                (saving || resetting) && styles.disabledBtn,
                pressed && styles.pressed,
              ]}
            >
              {saving ? (
                <ActivityIndicator size="small" color={theme.colors.background} />
              ) : (
                <Wifi size={15} color={theme.colors.background} />
              )}
              <Text style={styles.primaryBtnText}>
                {saving ? 'Menyimpan…' : 'Simpan & Hubungkan'}
              </Text>
            </Pressable>

            <Pressable
              onPress={() => {
                hapticLight();
                setConfirmResetVisible(true);
              }}
              disabled={saving || resetting}
              accessibilityRole="button"
              style={({ pressed }) => [
                styles.resetBtn,
                (saving || resetting) && styles.disabledBtn,
                pressed && styles.pressed,
              ]}
            >
              {resetting ? (
                <ActivityIndicator size="small" color={theme.colors.statusDanger} />
              ) : (
                <RotateCcw size={14} color={theme.colors.statusDanger} />
              )}
              <Text style={styles.resetBtnText}>Reset ke Wi-Fi Default</Text>
            </Pressable>
          </View>
        </View>
      </ScrollView>

      {/* Modal Konfirmasi Reset */}
      <Modal
        visible={confirmResetVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setConfirmResetVisible(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <View style={styles.modalIconWrap}>
              <RotateCcw size={20} color={theme.colors.statusDanger} />
            </View>
            <Text style={styles.modalTitle}>Reset ke Wi-Fi Default?</Text>
            <Text style={styles.modalSub}>
              Kredensial Wi-Fi custom di EEPROM NodeMCU akan dihapus dan perangkat akan kembali ke
              Wi-Fi bawaan (secrets.h).
            </Text>
            <View style={styles.modalActions}>
              <Pressable
                onPress={() => {
                  hapticLight();
                  setConfirmResetVisible(false);
                }}
                accessibilityRole="button"
                style={({ pressed }) => [styles.modalCancelBtn, pressed && styles.pressed]}
              >
                <Text style={styles.modalCancelText}>Batal</Text>
              </Pressable>
              <Pressable
                onPress={() => void handleConfirmReset()}
                accessibilityRole="button"
                style={({ pressed }) => [styles.modalConfirmBtn, pressed && styles.pressed]}
              >
                <Text style={styles.modalConfirmText}>Reset Wi-Fi</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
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
  headerCopy: {
    flex: 1,
    minWidth: 0,
  },
  headerTitle: {
    color: theme.colors.textPrimary,
    fontSize: 16.5,
    fontWeight: '600',
  },
  headerSub: {
    color: theme.colors.textMuted,
    fontSize: 11.5,
    marginTop: 1,
  },
  demoTag: {
    backgroundColor: theme.colors.statusOnlineBg,
    borderRadius: theme.radius.pill,
    paddingHorizontal: 9,
    paddingVertical: 4,
  },
  demoTagText: {
    color: theme.colors.humidityAccent,
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
  content: {
    paddingHorizontal: 16,
    paddingBottom: 32,
    gap: 14,
  },
  card: {
    backgroundColor: theme.colors.surface,
    borderColor: theme.colors.surfaceBorder,
    borderWidth: 1,
    borderRadius: theme.radius.card,
    padding: 18,
    gap: 13,
  },
  cardTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 8,
  },
  eyebrow: {
    color: theme.colors.textMuted,
    fontSize: 10.5,
    fontWeight: '700',
    letterSpacing: 0.9,
  },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: theme.radius.pill,
  },
  statusBadgeOn: {
    backgroundColor: theme.colors.statusOnlineBg,
  },
  statusBadgeOff: {
    backgroundColor: theme.colors.statusWarningBg,
  },
  statusDot: {
    width: 6,
    height: 6,
    borderRadius: theme.radius.pill,
  },
  statusBadgeText: {
    fontSize: 11,
    fontWeight: '600',
  },
  apGrid: {
    flexDirection: 'row',
    gap: 10,
  },
  apTile: {
    flex: 1,
    backgroundColor: theme.colors.toggleTrack,
    borderColor: theme.colors.surfaceBorder,
    borderWidth: 1,
    borderRadius: 16,
    paddingHorizontal: 12,
    paddingVertical: 10,
    gap: 3,
  },
  apLabel: {
    color: theme.colors.textMuted,
    fontSize: 10.5,
    fontWeight: '500',
  },
  apValue: {
    color: theme.colors.textPrimary,
    fontSize: 13.5,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  portalMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    backgroundColor: theme.colors.toggleTrack,
    borderRadius: 12,
    paddingHorizontal: 11,
    paddingVertical: 8,
  },
  portalMetaText: {
    color: theme.colors.textSecondary,
    fontSize: 12,
    flex: 1,
  },
  apActions: {
    gap: 8,
  },
  primaryBtn: {
    height: 44,
    borderRadius: theme.radius.pill,
    backgroundColor: theme.colors.humidityAccent,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  primaryBtnText: {
    color: theme.colors.background,
    fontSize: 13,
    fontWeight: '700',
  },
  secondaryBtn: {
    height: 40,
    borderRadius: theme.radius.pill,
    backgroundColor: theme.colors.surfaceElevated,
    borderColor: theme.colors.surfaceBorder,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
  },
  secondaryBtnText: {
    color: theme.colors.textSecondary,
    fontSize: 12,
    fontWeight: '600',
  },
  scanBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: theme.colors.statusOnlineBg,
    borderRadius: theme.radius.pill,
    paddingHorizontal: 11,
    paddingVertical: 6,
  },
  scanBtnText: {
    color: theme.colors.humidityAccent,
    fontSize: 11.5,
    fontWeight: '600',
  },
  networkList: {
    gap: 6,
  },
  networkRow: {
    backgroundColor: theme.colors.toggleTrack,
    borderColor: theme.colors.surfaceBorder,
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  networkRowSelected: {
    backgroundColor: theme.colors.surfaceActive,
    borderColor: 'rgba(30, 227, 207, 0.35)',
  },
  networkLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flex: 1,
    minWidth: 0,
  },
  networkSsid: {
    color: theme.colors.textSecondary,
    fontSize: 13,
    fontWeight: '500',
    flex: 1,
  },
  networkSsidSelected: {
    color: theme.colors.textPrimary,
    fontWeight: '600',
  },
  networkRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  networkRssi: {
    color: theme.colors.textMuted,
    fontSize: 11,
    fontVariant: ['tabular-nums'],
  },
  barsWrap: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 2,
    height: 14,
  },
  bar: {
    width: 3,
    borderRadius: 1.5,
  },
  fieldGroup: {
    gap: 6,
  },
  fieldLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  fieldLabel: {
    color: theme.colors.textSecondary,
    fontSize: 12,
    fontWeight: '600',
  },
  charCount: {
    color: theme.colors.textMuted,
    fontSize: 11,
    fontVariant: ['tabular-nums'],
  },
  inputShell: {
    height: 46,
    backgroundColor: theme.colors.toggleTrack,
    borderColor: theme.colors.surfaceBorder,
    borderWidth: 1,
    borderRadius: 15,
    paddingLeft: 13,
    paddingRight: 9,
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
    fontSize: 13.5,
    fontWeight: '500',
  },
  clearBtn: {
    width: 26,
    height: 26,
    borderRadius: theme.radius.pill,
    backgroundColor: theme.colors.surfaceElevated,
    alignItems: 'center',
    justifyContent: 'center',
  },
  helperNote: {
    color: theme.colors.textMuted,
    fontSize: 11.5,
    lineHeight: 16.5,
  },
  errorNote: {
    color: theme.colors.statusWarning,
    fontSize: 12,
    lineHeight: 17,
  },
  resultBanner: {
    borderRadius: 16,
    padding: 12,
    gap: 5,
    borderWidth: 1,
  },
  resultOk: {
    backgroundColor: theme.colors.statusNormalBg,
    borderColor: 'rgba(123, 232, 91, 0.3)',
  },
  resultErr: {
    backgroundColor: theme.colors.statusDangerBg,
    borderColor: 'rgba(255, 51, 31, 0.3)',
  },
  resultTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  resultTitle: {
    fontSize: 12.5,
    fontWeight: '600',
    flex: 1,
  },
  resultHint: {
    color: theme.colors.textSecondary,
    fontSize: 11.5,
    lineHeight: 16.5,
  },
  submitGroup: {
    gap: 8,
    marginTop: 2,
  },
  resetBtn: {
    height: 40,
    borderRadius: theme.radius.pill,
    backgroundColor: theme.colors.statusDangerBg,
    borderColor: 'rgba(255, 51, 31, 0.22)',
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
  },
  resetBtnText: {
    color: theme.colors.statusDanger,
    fontSize: 12.5,
    fontWeight: '600',
  },
  disabledBtn: {
    opacity: 0.55,
  },
  pressed: {
    opacity: 0.85,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.72)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  modalCard: {
    width: '100%',
    maxWidth: 340,
    backgroundColor: theme.colors.surface,
    borderColor: theme.colors.surfaceBorder,
    borderWidth: 1,
    borderRadius: 26,
    padding: 20,
    alignItems: 'center',
    gap: 10,
  },
  modalIconWrap: {
    width: 46,
    height: 46,
    borderRadius: theme.radius.pill,
    backgroundColor: theme.colors.statusDangerBg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalTitle: {
    color: theme.colors.textPrimary,
    fontSize: 16,
    fontWeight: '700',
    textAlign: 'center',
  },
  modalSub: {
    color: theme.colors.textMuted,
    fontSize: 12.5,
    textAlign: 'center',
    lineHeight: 18,
  },
  modalActions: {
    flexDirection: 'row',
    gap: 10,
    width: '100%',
    marginTop: 6,
  },
  modalCancelBtn: {
    flex: 1,
    height: 42,
    borderRadius: theme.radius.pill,
    backgroundColor: theme.colors.surfaceElevated,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalCancelText: {
    color: theme.colors.textSecondary,
    fontSize: 13,
    fontWeight: '600',
  },
  modalConfirmBtn: {
    flex: 1,
    height: 42,
    borderRadius: theme.radius.pill,
    backgroundColor: theme.colors.statusDanger,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalConfirmText: {
    color: theme.colors.textPrimary,
    fontSize: 13,
    fontWeight: '700',
  },
});
