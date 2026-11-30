import { Platform, Vibration } from 'react-native';
import * as Haptics from 'expo-haptics';

export function triggerLightHaptic(enabled: boolean): void {
  if (!enabled || Platform.OS === 'web') return;
  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
}

export function triggerMediumHaptic(enabled: boolean): void {
  if (!enabled || Platform.OS === 'web') return;
  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
}

export function triggerSuccessHaptic(enabled: boolean): void {
  if (!enabled || Platform.OS === 'web') return;
  Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
}

export function triggerRestDoneAlert(vibrateEnabled: boolean): void {
  if (!vibrateEnabled || Platform.OS === 'web') return;
  Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
  try {
    Vibration.vibrate([0, 180, 100, 180]);
  } catch {
    // ignore
  }
}
