import { Platform } from 'react-native';
import * as Haptics from 'expo-haptics';

function can(enabled: boolean): boolean {
  return enabled && Platform.OS !== 'web';
}

export function hapticSelection(enabled: boolean): void {
  if (!can(enabled)) return;
  void Haptics.selectionAsync().catch(() => {});
}

export function hapticLight(enabled: boolean): void {
  if (!can(enabled)) return;
  void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
}

export function hapticSuccess(enabled: boolean): void {
  if (!can(enabled)) return;
  void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
}

export function hapticWarning(enabled: boolean): void {
  if (!can(enabled)) return;
  void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(() => {});
}

export function hapticError(enabled: boolean): void {
  if (!can(enabled)) return;
  void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => {});
}
