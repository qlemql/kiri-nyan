import { useEffect } from 'react';
import { ErrorBoundary } from '@/components/ErrorBoundary';
import { Overlays } from '@/components/Overlays';
import { DojoScreen } from '@/screens/DojoScreen';
import { HomeScreen } from '@/screens/HomeScreen';
import { PassScreen } from '@/screens/PassScreen';
import { PlayScreen } from '@/screens/PlayScreen';
import { ShopScreen } from '@/screens/ShopScreen';
import { trackScreenView } from '@/services/analytics/analytics';
import { useKiriStore } from '@/stores/useKiriStore';

export const App = () => {
  const route = useKiriStore((s) => s.route);
  const loadStorePrices = useKiriStore((s) => s.loadStorePrices);
  const syncStoreEntitlements = useKiriStore((s) => s.syncStoreEntitlements);

  useEffect(() => {
    trackScreenView(route);
  }, [route]);

  useEffect(() => {
    void loadStorePrices();
    void syncStoreEntitlements();

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        void syncStoreEntitlements();
      }
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => document.removeEventListener('visibilitychange', handleVisibilityChange);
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
