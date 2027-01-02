import { Capacitor } from '@capacitor/core';
import { Haptics, ImpactStyle, NotificationType } from '@capacitor/haptics';

class HapticsManager {
  private enabled = true;

  setEnabled = (enabled: boolean): void => {
    this.enabled = enabled;
  };

  private vibrateWeb = (pattern: number | number[]): void => {
    if (typeof navigator === 'undefined' || typeof navigator.vibrate !== 'function') return;
    try {
      navigator.vibrate(pattern);
    } catch {
      // Restricted WebView vibration API 무시
    }
  };

  light = (): void => {
    if (!this.enabled) return;
    if (Capacitor.isNativePlatform()) {
      void Haptics.impact({ style: ImpactStyle.Light }).catch(() => undefined);
    } else {
      this.vibrateWeb(8);
    }
  };

  selectionChanged = (): void => {
    if (!this.enabled) return;
    if (Capacitor.isNativePlatform()) {
      void Haptics.selectionChanged().catch(() => undefined);
    } else {
      this.vibrateWeb(4);
    }
  };

  slash = (multi = 1): void => {
    if (!this.enabled) return;
    const isMulti = multi >= 2;
    if (Capacitor.isNativePlatform()) {
      void Haptics.impact({
        style: isMulti ? ImpactStyle.Heavy : ImpactStyle.Medium,
      }).catch(() => undefined);
    } else {
      this.vibrateWeb(isMulti ? [16, 12, 24] : 18);
    }
  };

  heavy = (): void => {
    if (!this.enabled) return;
    if (Capacitor.isNativePlatform()) {
      void Haptics.impact({ style: ImpactStyle.Heavy }).catch(() => undefined);
    } else {
      this.vibrateWeb([20, 15, 25]);
    }
  };

  success = (): void => {
    if (!this.enabled) return;
    if (Capacitor.isNativePlatform()) {
      void Haptics.notification({ type: NotificationType.Success }).catch(() => undefined);
    } else {
      this.vibrateWeb([12, 20, 22]);
    }
  };
}

export const haptics = new HapticsManager();
