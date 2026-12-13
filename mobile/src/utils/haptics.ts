import { Platform } from 'react-native';
import {
  impactAsync,
  ImpactFeedbackStyle,
  notificationAsync,
  NotificationFeedbackType,
  selectionAsync,
} from 'expo-haptics';

export function hapticSelection(): void {
  if (Platform.OS === 'web') return;
  void selectionAsync().catch(() => {});
}

export function hapticLight(): void {
  if (Platform.OS === 'web') return;
  void impactAsync(ImpactFeedbackStyle.Light).catch(() => {});
}

export function hapticMedium(): void {
  if (Platform.OS === 'web') return;
  void impactAsync(ImpactFeedbackStyle.Medium).catch(() => {});
}

export function hapticSuccess(): void {
  if (Platform.OS === 'web') return;
  void notificationAsync(NotificationFeedbackType.Success).catch(() => {});
}
