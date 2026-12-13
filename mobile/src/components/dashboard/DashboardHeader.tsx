import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import {
  Bell,
  ChevronDown,
  ChevronUp,
  Cpu,
  Flame,
  Radar,
  Snowflake,
  WifiOff,
} from 'lucide-react-native';
import { router } from 'expo-router';
import { theme } from '../../constants/theme';
import {
  startDemoMode,
  stopDemoMode,
  triggerDemoHeatSpike,
  triggerDemoNormal,
  triggerDemoOfflineToggle,
  triggerDemoPirToggle,
} from '../../services/demoSimulator';
import { useIotStore } from '../../store/useIotStore';
import { usePreferencesStore } from '../../store/usePreferencesStore';
import { hapticLight, hapticMedium, hapticSelection } from '../../utils/haptics';
import { RoomIcon } from '../ui/RoomIcon';

function formatClock(timestamp: number | null): string {
  if (!timestamp) return 'Menunggu data';
  const d = new Date(timestamp);
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  const ss = String(d.getSeconds()).padStart(2, '0');
  return `Update ${hh}:${mm}:${ss}`;
}

export function DashboardHeader() {
  const connectionStatus = useIotStore((s) => s.connectionStatus);
  const lastUpdated = useIotStore((s) => s.lastUpdated);
  const demoMode = useIotStore((s) => s.demoMode);
  const presentationMode = useIotStore((s) => s.presentationMode);
  const togglePresentationMode = useIotStore((s) => s.togglePresentationMode);
  const roomName = usePreferencesStore((s) => s.roomName);
  const roomIcon = usePreferencesStore((s) => s.roomIcon);
  const unreadCount = useIotStore(
    (s) => s.notifications.filter((n) => !n.read).length
  );
  const [demoCollapsed, setDemoCollapsed] = useState(false);

  const showDemoControls = demoMode && !presentationMode;

  const statusMeta =
    connectionStatus === 'online'
      ? {
          label: showDemoControls ? 'Demo Online' : 'Online',
          color: theme.colors.statusOnline,
        }
      : connectionStatus === 'offline'
        ? {
            label: showDemoControls ? 'Demo Offline' : 'Offline',
            color: theme.colors.statusDangerDot,
          }
        : { label: 'Menghubungkan', color: theme.colors.statusWarning };

  const handleToggleDemo = () => {
    hapticSelection();
    if (demoMode) {
      stopDemoMode();
      setDemoCollapsed(false);
    } else {
      startDemoMode();
      setDemoCollapsed(false);
    }
  };

  return (
    <View style={styles.wrapper}>
      <View style={styles.container}>
        <View style={styles.leftGroup}>
          <Pressable
            onLongPress={() => {
              hapticMedium();
              togglePresentationMode();
            }}
            delayLongPress={550}
            accessibilityRole="button"
            accessibilityLabel="Tekan tahan untuk Mode Presentasi"
            style={styles.iconAvatar}
          >
            <RoomIcon icon={roomIcon} size={21} color={theme.colors.humidityAccent} strokeWidth={2.2} />
          </Pressable>
          <View style={styles.titleBlock}>
            <Text style={styles.title} numberOfLines={1}>
              {roomName}
            </Text>
            <View style={styles.statusRow}>
              <View style={[styles.statusDot, { backgroundColor: statusMeta.color }]} />
              <Text style={styles.subtitle} numberOfLines={1}>
                {statusMeta.label} • {formatClock(lastUpdated)}
              </Text>
            </View>
          </View>
        </View>

        <View style={styles.rightActions}>
          {!presentationMode && (
            <Pressable
              onPress={handleToggleDemo}
              accessibilityRole="button"
              accessibilityLabel={demoMode ? 'Matikan Mode Demo NodeMCU' : 'Aktifkan Mode Demo NodeMCU'}
              style={({ pressed }) => [
                styles.demoBtn,
                demoMode && styles.demoBtnActive,
                pressed && styles.btnPressed,
              ]}
            >
              <Cpu
                size={14}
                color={demoMode ? theme.colors.humidityAccent : theme.colors.textMuted}
              />
              <Text style={[styles.demoBtnText, demoMode && styles.demoBtnTextActive]}>
                Demo
              </Text>
            </Pressable>
          )}

          <Pressable
            onPress={() => router.push('/notifications')}
            accessibilityRole="button"
            accessibilityLabel="Buka Notifikasi"
            style={({ pressed }) => [styles.bellButton, pressed && styles.btnPressed]}
          >
            <Bell size={20} color={theme.colors.textPrimary} strokeWidth={1.9} />
            {unreadCount > 0 && <View style={styles.unreadDot} />}
          </Pressable>
        </View>
      </View>

      {showDemoControls && (
        <View style={styles.demoStrip}>
          <Pressable
            onPress={() => {
              hapticLight();
              setDemoCollapsed((prev) => !prev);
            }}
            accessibilityRole="button"
            accessibilityLabel={demoCollapsed ? 'Tampilkan kontrol demo' : 'Sembunyikan kontrol demo'}
            style={styles.demoStripHeader}
          >
            <Text style={styles.demoStripTitle}>Simulasi NodeMCU Aktif</Text>
            <View style={styles.collapseBtn}>
              <Text style={styles.collapseText}>
                {demoCollapsed ? 'Buka' : 'Tutup'}
              </Text>
              {demoCollapsed ? (
                <ChevronDown size={13} color={theme.colors.textMuted} />
              ) : (
                <ChevronUp size={13} color={theme.colors.textMuted} />
              )}
            </View>
          </Pressable>

          {!demoCollapsed && (
            <View style={styles.demoChips}>
              <Pressable
                onPress={() => {
                  hapticLight();
                  triggerDemoNormal();
                }}
                style={({ pressed }) => [styles.simChip, pressed && styles.btnPressed]}
              >
                <Snowflake size={12} color={theme.colors.statusNormal} />
                <Text style={styles.simChipText}>Normal</Text>
              </Pressable>
              <Pressable
                onPress={() => {
                  hapticLight();
                  triggerDemoHeatSpike();
                }}
                style={({ pressed }) => [styles.simChip, pressed && styles.btnPressed]}
              >
                <Flame size={12} color={theme.colors.statusDanger} />
                <Text style={styles.simChipText}>Panas +5°</Text>
              </Pressable>
              <Pressable
                onPress={() => {
                  hapticLight();
                  triggerDemoPirToggle();
                }}
                style={({ pressed }) => [styles.simChip, pressed && styles.btnPressed]}
              >
                <Radar size={12} color={theme.colors.statusWarning} />
                <Text style={styles.simChipText}>PIR</Text>
              </Pressable>
              <Pressable
                onPress={() => {
                  hapticLight();
                  triggerDemoOfflineToggle();
                }}
                style={({ pressed }) => [styles.simChip, pressed && styles.btnPressed]}
              >
                <WifiOff size={12} color={theme.colors.textSecondary} />
                <Text style={styles.simChipText}>
                  {connectionStatus === 'offline' ? 'Online' : 'Offline'}
                </Text>
              </Pressable>
            </View>
          )}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    gap: 8,
  },
  container: {
    backgroundColor: theme.colors.surface,
    borderColor: theme.colors.surfaceBorder,
    borderWidth: 1,
    borderRadius: theme.radius.card,
    padding: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  leftGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
  },
  iconAvatar: {
    width: 44,
    height: 44,
    borderRadius: theme.radius.pill,
    backgroundColor: theme.colors.surfaceElevated,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  titleBlock: {
    flex: 1,
  },
  title: {
    color: theme.colors.textPrimary,
    fontSize: 15,
    fontWeight: '600',
    letterSpacing: -0.2,
  },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 3,
  },
  statusDot: {
    width: 7,
    height: 7,
    borderRadius: theme.radius.pill,
  },
  subtitle: {
    color: theme.colors.textMuted,
    fontSize: 11.5,
    flexShrink: 1,
  },
  rightActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  demoBtn: {
    height: 36,
    paddingHorizontal: 10,
    borderRadius: theme.radius.pill,
    backgroundColor: theme.colors.surfaceElevated,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.05)',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  demoBtnActive: {
    backgroundColor: theme.colors.statusOnlineBg,
    borderColor: 'rgba(24, 224, 209, 0.35)',
  },
  demoBtnText: {
    color: theme.colors.textMuted,
    fontSize: 11.5,
    fontWeight: '600',
  },
  demoBtnTextActive: {
    color: theme.colors.humidityAccent,
  },
  bellButton: {
    width: 42,
    height: 42,
    borderRadius: theme.radius.pill,
    backgroundColor: theme.colors.surfaceElevated,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.05)',
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  btnPressed: {
    opacity: 0.85,
    transform: [{ scale: 0.96 }],
  },
  unreadDot: {
    position: 'absolute',
    top: 9,
    right: 9,
    width: 8,
    height: 8,
    borderRadius: theme.radius.pill,
    backgroundColor: theme.colors.statusDangerDot,
    borderWidth: 1.5,
    borderColor: theme.colors.surfaceElevated,
  },
  demoStrip: {
    backgroundColor: theme.colors.surface,
    borderColor: 'rgba(24, 224, 209, 0.22)',
    borderWidth: 1,
    borderRadius: 20,
    paddingHorizontal: 12,
    paddingVertical: 9,
    gap: 8,
  },
  demoStripHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  demoStripTitle: {
    color: theme.colors.humidityAccent,
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.3,
  },
  collapseBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },
  collapseText: {
    color: theme.colors.textMuted,
    fontSize: 11,
    fontWeight: '500',
  },
  demoChips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  simChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: theme.colors.surfaceElevated,
    borderRadius: theme.radius.pill,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.05)',
  },
  simChipText: {
    color: theme.colors.textSecondary,
    fontSize: 11.5,
    fontWeight: '500',
  },
});
