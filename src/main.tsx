import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from '@/App';
import { initAnalytics } from '@/services/analytics/analytics';
import { initAdMob } from '@/services/monetization/adAdapter';
import { initRevenueCat } from '@/services/monetization/iapAdapter';
import '@/styles/ink.css';

initAnalytics();
void initRevenueCat();
void initAdMob();

const rootEl = document.getElementById('root');
if (rootEl) {
  createRoot(rootEl).render(
    <StrictMode>
      <App />
    </StrictMode>,
  );
}
