import { useEffect } from 'react';
import { ErrorBoundary } from '@/components/ErrorBoundary';
import { Overlays } from '@/components/Overlays';
import { DojoScreen } from '@/screens/DojoScreen';
import { HomeScreen } from '@/screens/HomeScreen';
import { PassScreen } from '@/screens/PassScreen';
import { PlayScreen } from '@/screens/PlayScreen';
import { ShopScreen } from '@/screens/ShopScreen';
import { STORE_OFFERS } from '@/constants/gameData';
import { trackScreenView } from '@/services/analytics/analytics';
import { slashAudio } from '@/services/audio/slashAudio';
import { useKiriStore } from '@/stores/useKiriStore';

export const App = () => {
  const route = useKiriStore((s) => s.route);
  const bgmOn = useKiriStore((s) => s.save.bgmOn ?? true);
  const loadStorePrices = useKiriStore((s) => s.loadStorePrices);
  const syncStoreEntitlements = useKiriStore((s) => s.syncStoreEntitlements);

  useEffect(() => {
    trackScreenView(route);
  }, [route]);

  useEffect(() => {
    const unlockOnce = () => {
      slashAudio.unlock();
      window.removeEventListener('pointerdown', unlockOnce);
      window.removeEventListener('keydown', unlockOnce);
    };
    window.addEventListener('pointerdown', unlockOnce, { passive: true });
    window.addEventListener('keydown', unlockOnce, { passive: true });
    return () => {
      window.removeEventListener('pointerdown', unlockOnce);
      window.removeEventListener('keydown', unlockOnce);
    };
  }, []);

  useEffect(() => {
    if (route === 'play') return;
    slashAudio.setBgmMode('lobby');
    slashAudio.setBgmRush(false);
    slashAudio.setBgmCombo(0);
    if (bgmOn) {
      slashAudio.startBgm();
    } else {
      slashAudio.stopBgm();
    }
  }, [route, bgmOn]);

  useEffect(() => {
    void loadStorePrices();
    void syncStoreEntitlements();

    const retryMissingPrices = () => {
      const state = useKiriStore.getState();
      const missingAny = STORE_OFFERS.some((o) => !state.iapPrices[o.id]?.available);
      if (missingAny && !state.iapPricesLoading) {
        void loadStorePrices();
      }
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        useKiriStore.getState().refreshDailyStateIfNeeded();
        void syncStoreEntitlements();
        retryMissingPrices();
      }
    };
    const handleOnline = () => {
      void syncStoreEntitlements();
      retryMissingPrices();
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('online', handleOnline);
    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('online', handleOnline);
    };
  }, [loadStorePrices, syncStoreEntitlements]);

  return (
    <div className="app-frame">
      <div className="device-shell">
        <ErrorBoundary>
          {route === 'home' && <HomeScreen />}
          {route === 'play' && <PlayScreen />}
          {route === 'dojo' && <DojoScreen />}
          {route === 'pass' && <PassScreen />}
          {route === 'shop' && <ShopScreen />}
          <Overlays />
        </ErrorBoundary>
      </div>
    </div>
  );
};
