import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  APP_VERSION,
  getHeightBucket,
  getRecentAnalyticsEvents,
  initAnalytics,
  parseKrwPriceValue,
  resetAnalyticsForTests,
  trackAdEvent,
  trackException,
  trackIapPurchase,
  trackIapRefundRevoked,
  trackRunEnd,
  trackRunStart,
} from '@/services/analytics/analytics';

describe('GA4 / Firebase Analytics telemetry', () => {
  beforeEach(() => {
    resetAnalyticsForTests();
    delete window.gtag;
    delete window.dataLayer;
    document.querySelectorAll('script[data-ga4-id]').forEach((el) => el.remove());
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('maps altitude buckets and parses price values accurately', () => {
    expect(getHeightBucket(12)).toBe('0_49');
    expect(getHeightBucket(85)).toBe('50_99');
    expect(getHeightBucket(150)).toBe('100_199');
    expect(getHeightBucket(320)).toBe('200_499');
    expect(getHeightBucket(750)).toBe('500_999');
    expect(getHeightBucket(1250)).toBe('1000_plus');

    expect(parseKrwPriceValue('₩3,300')).toBe(3300);
    expect(parseKrwPriceValue('₩11,000')).toBe(11000);
    expect(parseKrwPriceValue('$2.99')).toBe(2.99);
    expect(parseKrwPriceValue('€4,99')).toBe(4.99);
    expect(parseKrwPriceValue('$1,299.50')).toBe(1299.5);
    expect(parseKrwPriceValue('')).toBe(0);
  });

  it('initializes gtag.js and fires app_open when VITE_GA4_MEASUREMENT_ID is configured', () => {
    vi.stubEnv('VITE_GA4_MEASUREMENT_ID', 'G-TEST123456');

    const ok = initAnalytics();
    expect(ok).toBe(true);
    expect(typeof window.gtag).toBe('function');
    expect(document.querySelector('script[data-ga4-id="G-TEST123456"]')).not.toBeNull();

    const events = getRecentAnalyticsEvents();
    expect(events.some((e) => e.name === 'app_open' && e.params.app_version === APP_VERSION)).toBe(
      true,
    );
  });

  it('records first-run funnel, monetization, and crash events with platform and version', () => {
    const gtagSpy = vi.fn();
    vi.stubEnv('VITE_GA4_MEASUREMENT_ID', 'G-TEST999999');
    window.gtag = gtagSpy;
    initAnalytics();

    trackRunStart({
      runNumber: 1,
      bladeId: 'sakura',
      skinId: 'classic',
      hasShield: false,
      hasHeadStart: false,
      isDailyChallenge: false,
    });
    trackRunEnd({
      runNumber: 1,
      heightMeters: 92,
      score: 1450,
      goldEarned: 110,
      maxCombo: 6,
      bossesDefeated: 0,
      deathReason: 'mist',
      isNewBest: true,
    });
    trackAdEvent('completed', 'rewarded', 'double_gold');
    trackIapPurchase({
      transactionId: 'tx_1',
      offerId: 'starter_ronin',
      productId: 'starter_ronin',
      priceLabel: '₩3,300',
      currencyCode: 'KRW',
    });
    trackIapRefundRevoked(['remove_ads']);
    trackException('Canvas context lost', true, 'error_boundary');

    const names = getRecentAnalyticsEvents().map((e) => e.name);
    expect(names).toContain('level_start');
    expect(names).toContain('level_end');
    expect(names).toContain('first_run_complete');
    expect(names).toContain('ad_impression');
    expect(names).toContain('purchase');
    expect(names).toContain('iap_refund_revoked');
    expect(names).toContain('exception');

    const firstRun = getRecentAnalyticsEvents().find((e) => e.name === 'first_run_complete');
    expect(firstRun?.params.height_bucket).toBe('50_99');
    expect(firstRun?.params.death_reason).toBe('mist');
    expect(firstRun?.params.platform).toBe('web');

    expect(gtagSpy).toHaveBeenCalledWith(
      'event',
      'purchase',
      expect.objectContaining({
        item_id: 'starter_ronin',
        value: 3300,
        currency: 'KRW',
      }),
    );
  });
});
