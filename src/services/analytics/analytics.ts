import { Capacitor } from '@capacitor/core';

export const APP_VERSION = '1.1.0';

export type AnalyticsPlatform = 'ios' | 'android' | 'web';

export type AnalyticsParamValue = string | number | boolean;
export type AnalyticsParams = Record<string, AnalyticsParamValue>;

export interface RecordedAnalyticsEvent {
  readonly name: string;
  readonly params: AnalyticsParams;
  readonly timestamp: number;
}

declare global {
  interface Window {
    dataLayer?: unknown[];
    gtag?: (...args: unknown[]) => void;
  }
}

const MAX_BUFFER_SIZE = 100;
const eventBuffer: RecordedAnalyticsEvent[] = [];

let initialized = false;
let errorHooksInstalled = false;
let activeMeasurementId = '';
let runStartedAtMs: number | null = null;

export const getAnalyticsPlatform = (): AnalyticsPlatform => {
  if (!Capacitor.isNativePlatform()) return 'web';
  const p = Capacitor.getPlatform();
  if (p === 'ios' || p === 'android') return p;
  return 'web';
};

export const getHeightBucket = (meters: number): string => {
  if (meters < 50) return '0_49';
  if (meters < 100) return '50_99';
  if (meters < 200) return '100_199';
  if (meters < 500) return '200_499';
  if (meters < 1000) return '500_999';
  return '1000_plus';
};

export const parseKrwPriceValue = (priceLabel: string): number => {
  const cleaned = priceLabel.replace(/[^0-9.,]/g, '');
  if (!cleaned) return 0;
  const decimalMatch = cleaned.match(/[.,](\d{1,2})$/);
  if (decimalMatch && decimalMatch.index !== undefined) {
    const intPart = cleaned.slice(0, decimalMatch.index).replace(/[.,]/g, '');
    const parsed = Number.parseFloat(`${intPart || '0'}.${decimalMatch[1]}`);
    return Number.isFinite(parsed) ? parsed : 0;
  }
  const intOnly = cleaned.replace(/[.,]/g, '');
  const parsed = Number.parseInt(intOnly, 10);
  return Number.isFinite(parsed) ? parsed : 0;
};

const getMeasurementId = (): string =>
  ((import.meta.env.VITE_GA4_MEASUREMENT_ID as string | undefined) ?? '').trim();

const pushBuffer = (name: string, params: AnalyticsParams): void => {
  eventBuffer.push({ name, params, timestamp: Date.now() });
  if (eventBuffer.length > MAX_BUFFER_SIZE) {
    eventBuffer.shift();
  }
};

export const getRecentAnalyticsEvents = (): readonly RecordedAnalyticsEvent[] => eventBuffer;

export const resetAnalyticsForTests = (): void => {
  initialized = false;
  activeMeasurementId = '';
  runStartedAtMs = null;
  eventBuffer.length = 0;
};

const installGlobalErrorHooks = (): void => {
  if (errorHooksInstalled || typeof window === 'undefined') return;
  errorHooksInstalled = true;

  window.addEventListener('error', (event) => {
    const msg = event.message || (event.error instanceof Error ? event.error.message : 'Script error');
    trackException(msg, false, 'window_error');
  });

  window.addEventListener('unhandledrejection', (event) => {
    const reason = event.reason;
    const msg =
      reason instanceof Error
        ? reason.message
        : typeof reason === 'string'
          ? reason
          : 'Unhandled promise rejection';
    trackException(msg, false, 'unhandledrejection');
  });
};

/**
 * Firebase Analytics / GA4 (`gtag.js`) 초기화.
 * `.env.production`에 `VITE_GA4_MEASUREMENT_ID=G-XXXXXXXXXX`가 설정되면
 * 자동으로 Google Analytics 4 / Firebase 프로젝트로 이벤트를 전송합니다.
 */
export const initAnalytics = (): boolean => {
  installGlobalErrorHooks();
  if (initialized) return Boolean(activeMeasurementId);
  initialized = true;

  const measurementId = getMeasurementId();
  if (!measurementId || typeof window === 'undefined' || typeof document === 'undefined') {
    return false;
  }

  activeMeasurementId = measurementId;
  window.dataLayer = window.dataLayer ?? [];
  if (typeof window.gtag !== 'function') {
    window.gtag = (...args: unknown[]) => {
      window.dataLayer?.push(args);
    };
  }

  window.gtag('js', new Date());
  window.gtag('config', measurementId, {
    send_page_view: false,
    app_name: 'kiri-nyan',
    app_version: APP_VERSION,
  });

  const existing = document.querySelector(`script[data-ga4-id="${measurementId}"]`);
  if (!existing) {
    const script = document.createElement('script');
    script.async = true;
    script.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(measurementId)}`;
    script.setAttribute('data-ga4-id', measurementId);
    document.head.appendChild(script);
  }

  trackEvent('app_open', {
    platform: getAnalyticsPlatform(),
    app_version: APP_VERSION,
  });
  return true;
};

export const setAnalyticsUserProperties = (props: AnalyticsParams): void => {
  if (typeof window !== 'undefined' && typeof window.gtag === 'function' && activeMeasurementId) {
    window.gtag('set', 'user_properties', props);
  }
};

export const trackEvent = (name: string, params: AnalyticsParams = {}): void => {
  const enriched: AnalyticsParams = {
    platform: getAnalyticsPlatform(),
    app_version: APP_VERSION,
    ...params,
  };
  pushBuffer(name, enriched);

  if (typeof window !== 'undefined' && typeof window.gtag === 'function' && activeMeasurementId) {
    window.gtag('event', name, enriched);
  }
};

export const trackScreenView = (screenName: string): void => {
  trackEvent('screen_view', {
    screen_name: screenName,
    screen_class: screenName,
  });
};

export const trackRunStart = (opts: {
  runNumber: number;
  bladeId: string;
  skinId: string;
  hasShield: boolean;
  hasHeadStart: boolean;
  isDailyChallenge: boolean;
}): void => {
  runStartedAtMs = Date.now();
  trackEvent('level_start', {
    level_name: opts.isDailyChallenge ? 'daily_challenge' : 'endless_tower',
    run_number: opts.runNumber,
    blade_id: opts.bladeId,
    skin_id: opts.skinId,
    has_shield: opts.hasShield,
    has_head_start: opts.hasHeadStart,
  });
};

export const trackRunEnd = (opts: {
  runNumber: number;
  heightMeters: number;
  score: number;
  goldEarned: number;
  maxCombo: number;
  bossesDefeated: number;
  deathReason: string;
  isNewBest: boolean;
}): void => {
  const durationSec =
    runStartedAtMs !== null
      ? Math.max(1, Math.round((Date.now() - runStartedAtMs) / 1000))
      : 0;
  runStartedAtMs = null;

  const isFirstRun = opts.runNumber === 1;
  const payload: AnalyticsParams = {
    level_name: 'endless_tower',
    run_number: opts.runNumber,
    height_meters: opts.heightMeters,
    height_bucket: getHeightBucket(opts.heightMeters),
    score: opts.score,
    gold_earned: opts.goldEarned,
    max_combo: opts.maxCombo,
    bosses_defeated: opts.bossesDefeated,
    death_reason: opts.deathReason || 'unknown',
    duration_sec: durationSec,
    is_new_best: opts.isNewBest,
    is_first_run: isFirstRun,
  };

  trackEvent('level_end', payload);
  if (isFirstRun) {
    trackEvent('first_run_complete', payload);
  }
};

export const trackTutorialComplete = (skipped: boolean): void => {
  trackEvent('tutorial_complete', { skipped });
};

export const trackUpgradeTraining = (
  trainingKey: string,
  newLevel: number,
  goldCost: number,
): void => {
  trackEvent('spend_virtual_currency', {
    item_name: `training_${trainingKey}`,
    virtual_currency_name: 'nyang',
    value: goldCost,
    new_level: newLevel,
  });
  trackEvent('upgrade_training', {
    training_key: trainingKey,
    new_level: newLevel,
    gold_cost: goldCost,
  });
};

export const trackUnlockItem = (
  category: 'blade' | 'skin' | 'consumable',
  itemId: string,
  goldCost: number,
): void => {
  trackEvent('spend_virtual_currency', {
    item_name: `${category}_${itemId}`,
    virtual_currency_name: 'nyang',
    value: goldCost,
  });
};

export const trackReviveUsed = (
  source: 'free' | 'ticket' | 'gold' | 'ad',
  heightMeters: number,
): void => {
  trackEvent('revive_used', {
    revive_source: source,
    height_meters: heightMeters,
    height_bucket: getHeightBucket(heightMeters),
  });
};

export const trackAdEvent = (
  status: 'requested' | 'completed' | 'failed',
  adType: 'rewarded' | 'interstitial',
  placement: string,
  reason?: string,
): void => {
  const eventName =
    status === 'requested'
      ? 'ad_requested'
      : status === 'completed'
        ? 'ad_impression'
        : 'ad_failed';

  trackEvent(eventName, {
    ad_format: adType,
    placement,
    ...(reason ? { error_reason: reason } : {}),
  });
};

export const trackIapOfferView = (offerId: string, priceLabel: string): void => {
  trackEvent('view_item', {
    item_id: offerId,
    price_label: priceLabel,
  });
};

export const trackIapPurchase = (opts: {
  transactionId: string;
  offerId: string;
  productId: string;
  priceLabel: string;
  currencyCode?: string;
}): void => {
  trackEvent('purchase', {
    transaction_id: opts.transactionId,
    item_id: opts.offerId,
    product_id: opts.productId,
    currency: opts.currencyCode ?? 'KRW',
    value: parseKrwPriceValue(opts.priceLabel),
  });
};

export const trackIapFailure = (offerId: string, errorCode: string): void => {
  trackEvent('iap_failed', {
    offer_id: offerId,
    error_code: errorCode,
  });
};

export const trackIapRestore = (restoredCount: number, authoritative: boolean): void => {
  trackEvent('iap_restore', {
    restored_count: restoredCount,
    authoritative,
  });
};

export const trackIapRefundRevoked = (revokedItems: string[]): void => {
  if (revokedItems.length === 0) return;
  trackEvent('iap_refund_revoked', {
    revoked_count: revokedItems.length,
    revoked_items: revokedItems.join(','),
  });
};

export const trackException = (
  description: string,
  fatal: boolean,
  source: 'error_boundary' | 'window_error' | 'unhandledrejection' | 'runtime' = 'runtime',
): void => {
  trackEvent('exception', {
    description: description.slice(0, 150),
    fatal,
    source,
  });
};
