import React from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { Fan } from 'lucide-react-native';
import { theme } from '../../constants/theme';
import { publishQuickFanToggle } from '../../services/mqttClient';
import { useIotStore } from '../../store/useIotStore';

interface FanQuickCardProps {
  onFeedback?: (msg: string) => void;
}

export function FanQuickCard({ onFeedback }: FanQuickCardProps) {
  const kipas = useIotStore((s) => s.kipas);
  const mode = useIotStore((s) => s.mode);
  const pendingFanCommand = useIotStore((s) => s.pendingFanCommand);
  const isOn = kipas === 'ON';

  const handleToggle = () => {
    if (pendingFanCommand) return;
    const { sent, nextState } = publishQuickFanToggle();
    if (sent) {
      onFeedback?.(
        mode === 'AUTO'
          ? `Beralih ke MANUAL • Kipas ${nextState}`
          : `Perintah Kipas ${nextState} dikirim`
      );
    } else {
      onFeedback?.('MQTT belum terhubung — kontrol kipas gagal dikirim');
    }
  };

  return (
    <View style={styles.card}>
      <View style={styles.topRow}>
        <Text style={styles.title} numberOfLines={1}>
          Kipas Pendingin
        </Text>
        <View style={styles.modeChip}>
          <Text style={styles.modeChipText}>{mode}</Text>
        </View>
      </View>

      <View style={styles.iconWrapper}>
        {pendingFanCommand ? (
          <ActivityIndicator size="large" color={theme.colors.fanActive} />
        ) : (
          <View style={[styles.iconHalo, isOn && styles.iconHaloActive]}>
            <Fan
              size={38}
              color={isOn ? theme.colors.fanActive : theme.colors.toggleThumbOff}
              strokeWidth={2}
            />
          </View>
        )}
        <Text style={[styles.stateLabel, isOn && styles.stateLabelActive]}>
          {pendingFanCommand ? 'Menunggu...' : isOn ? 'MENYALA' : 'MATI'}
        </Text>
      </View>

      <Pressable
        onPress={handleToggle}
        disabled={pendingFanCommand}
        accessibilityRole="switch"
        accessibilityState={{ checked: isOn }}
        accessibilityLabel="Saklar cepat kipas pendingin"
        style={[styles.toggleTrack, !isOn && styles.toggleTrackOff]}
      >
        <View
          style={[
            styles.toggleThumb,
            isOn ? styles.toggleThumbOn : styles.toggleThumbOff,
          ]}
        />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    flex: 1,
    backgroundColor: theme.colors.surface,
    borderColor: theme.colors.surfaceBorder,
    borderWidth: 1,
    borderRadius: theme.radius.cardCompact,
    padding: 15,
    minHeight: 192,
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  topRow: {
    width: '100%',
    alignItems: 'center',
    gap: 4,
  },
  title: {
    color: theme.colors.textSecondary,
    fontSize: 13,
    fontWeight: '500',
    textAlign: 'center',
  },
  modeChip: {
    backgroundColor: theme.colors.surfaceElevated,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: theme.radius.pill,
  },
  modeChipText: {
    color: theme.colors.textMuted,
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
  iconWrapper: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    marginVertical: 6,
  },
  iconHalo: {
    width: 58,
    height: 58,
    borderRadius: theme.radius.pill,
    backgroundColor: 'rgba(255, 255, 255, 0.03)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconHaloActive: {
    backgroundColor: 'rgba(255, 208, 21, 0.14)',
  },
  stateLabel: {
    color: theme.colors.textMuted,
    fontSize: 11,
    fontWeight: '600',
    letterSpacing: 0.6,
  },
  stateLabelActive: {
    color: theme.colors.fanActive,
  },
  toggleTrack: {
    width: '100%',
    maxWidth: 118,
    height: 38,
    borderRadius: theme.radius.pill,
    backgroundColor: theme.colors.toggleTrack,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.05)',
    padding: 4,
    justifyContent: 'center',
  },
  toggleTrackOff: {
    opacity: 0.95,
  },
  toggleThumb: {
    width: 52,
    height: 28,
    borderRadius: theme.radius.pill,
  },
  toggleThumbOn: {
    alignSelf: 'flex-end',
    backgroundColor: theme.colors.fanActive,
  },
  toggleThumbOff: {
    alignSelf: 'flex-start',
    backgroundColor: theme.colors.toggleThumbOff,
  },
});
