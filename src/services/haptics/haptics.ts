import { Capacitor } from '@capacitor/core';
import { Haptics, ImpactStyle, NotificationType } from '@capacitor/haptics';

class HapticsManager {
  private enabled = true;

  setEnabled = (enabled: boolean): void => {
    this.enabled = enabled;
  };

  light = (): void => {
    if (!this.enabled) return;
    if (Capacitor.isNativePlatform()) {
      void Haptics.impact({ style: ImpactStyle.Light }).catch(() => undefined);
    } else if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
      navigator.vibrate(8);
    }
  };

  selectionChanged = (): void => {
    if (!this.enabled) return;
    if (Capacitor.isNativePlatform()) {
      void Haptics.selectionChanged().catch(() => undefined);
    } else if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
      navigator.vibrate(4);
    }
  };

  slash = (multi = 1): void => {
    if (!this.enabled) return;
    const isMulti = multi >= 2;
    if (Capacitor.isNativePlatform()) {
      void Haptics.impact({
        style: isMulti ? ImpactStyle.Heavy : ImpactStyle.Medium,
      }).catch(() => undefined);
    } else if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
      navigator.vibrate(isMulti ? [16, 12, 24] : 18);
    }
  };

  heavy = (): void => {
    if (!this.enabled) return;
    if (Capacitor.isNativePlatform()) {
      void Haptics.impact({ style: ImpactStyle.Heavy }).catch(() => undefined);
    } else if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
      navigator.vibrate([20, 15, 25]);
    }
  };

  success = (): void => {
    if (!this.enabled) return;
    if (Capacitor.isNativePlatform()) {
      void Haptics.notification({ type: NotificationType.Success }).catch(() => undefined);
    } else if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
      navigator.vibrate([12, 20, 22]);
    }
  };
}

export const haptics = new HapticsManager();
