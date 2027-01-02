import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Capacitor } from '@capacitor/core';
import { STORE_OFFERS } from '@/constants/gameData';

const mockPurchases = vi.hoisted(() => ({
  setLogLevel: vi.fn(),
  configure: vi.fn(),
  getProducts: vi.fn(),
  purchaseStoreProduct: vi.fn(),
  getCustomerInfo: vi.fn(),
  restorePurchases: vi.fn(),
}));

vi.mock('@revenuecat/purchases-capacitor', () => ({
  LOG_LEVEL: { DEBUG: 'DEBUG' },
  PRODUCT_CATEGORY: { NON_SUBSCRIPTION: 'NON_SUBSCRIPTION' },
  Purchases: mockPurchases,
}));

import {
  executePurchase,
  fetchLocalizedStorePrices,
  resetIapStateForTests,
  resolveOfferDisplayPrice,
  restorePurchases,
  syncEntitlementsWithStore,
} from '@/services/monetization/iapAdapter';

describe('iapAdapter production safety, localized pricing, and refund sync', () => {
  beforeEach(() => {
    resetIapStateForTests();
    vi.restoreAllMocks();
    mockPurchases.setLogLevel.mockReset().mockResolvedValue(undefined);
    mockPurchases.configure.mockReset().mockResolvedValue(undefined);
    mockPurchases.getProducts.mockReset();
    mockPurchases.purchaseStoreProduct.mockReset();
    mockPurchases.getCustomerInfo.mockReset();
    mockPurchases.restorePurchases.mockReset();
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('never grants free items on native platforms when RevenueCat key is missing', async () => {
    vi.spyOn(Capacitor, 'isNativePlatform').mockReturnValue(true);
    vi.spyOn(Capacitor, 'getPlatform').mockReturnValue('ios');
    vi.stubEnv('VITE_REVENUECAT_IOS_KEY', '');

    const receipt = await executePurchase('starter_ronin');
    expect(receipt.verified).toBe(false);
    expect(receipt.errorCode).toBe('store_not_configured');
  });

  it('hides hardcoded KRW prices on native when store prices are loading or unavailable', () => {
    vi.spyOn(Capacitor, 'isNativePlatform').mockReturnValue(true);
    vi.spyOn(Capacitor, 'getPlatform').mockReturnValue('android');
    const offer = STORE_OFFERS[0];

    const loading = resolveOfferDisplayPrice(offer, {}, false);
    expect(loading.purchasable).toBe(false);
    expect(loading.label).toContain('확인 중');

    const unavailable = resolveOfferDisplayPrice(
      offer,
      {
        [offer.id]: {
          offerId: offer.id,
          productId: offer.id,
          priceString: '',
          available: false,
        },
      },
      true,
    );
    expect(unavailable.purchasable).toBe(false);
    expect(unavailable.label).not.toContain('₩');

    const localized = resolveOfferDisplayPrice(
      offer,
      {
        [offer.id]: {
          offerId: offer.id,
          productId: offer.id,
          priceString: '$2.99',
          currencyCode: 'USD',
          available: true,
        },
      },
      true,
    );
    expect(localized.purchasable).toBe(true);
    expect(localized.label).toBe('$2.99');
  });

  it('fetches localized priceString from RevenueCat on native platforms', async () => {
    vi.spyOn(Capacitor, 'isNativePlatform').mockReturnValue(true);
    vi.spyOn(Capacitor, 'getPlatform').mockReturnValue('android');
    vi.stubEnv('VITE_REVENUECAT_ANDROID_KEY', 'goog_test_key_123');
    mockPurchases.getProducts.mockResolvedValue({
      products: [
        {
          identifier: 'starter_ronin',
          priceString: '¥480',
          currencyCode: 'JPY',
        },
      ],
    });

    const prices = await fetchLocalizedStorePrices();
    expect(prices.starter_ronin.available).toBe(true);
    expect(prices.starter_ronin.priceString).toBe('¥480');
    expect(prices.gold_big.available).toBe(false);
  });

  it('classifies cancelled, pending, and already-owned native purchase errors cleanly', async () => {
    vi.spyOn(Capacitor, 'isNativePlatform').mockReturnValue(true);
    vi.spyOn(Capacitor, 'getPlatform').mockReturnValue('ios');
    vi.stubEnv('VITE_REVENUECAT_IOS_KEY', 'appl_test_key_123');
    mockPurchases.getProducts.mockResolvedValue({
      products: [{ identifier: 'com.kirinyan.slash.remove_ads', priceString: '$4.99' }],
    });

    mockPurchases.purchaseStoreProduct.mockRejectedValueOnce({ userCancelled: true });
    const cancelled = await executePurchase('remove_ads');
    expect(cancelled.verified).toBe(false);
    expect(cancelled.cancelled).toBe(true);
    expect(cancelled.errorCode).toBe('cancelled');

    mockPurchases.purchaseStoreProduct.mockRejectedValueOnce({
      code: '20',
      message: 'PAYMENT_PENDING',
    });
    const pending = await executePurchase('remove_ads');
    expect(pending.verified).toBe(false);
    expect(pending.errorCode).toBe('pending');

    mockPurchases.purchaseStoreProduct.mockRejectedValueOnce({
      code: '6',
      message: 'PRODUCT_ALREADY_PURCHASED',
    });
    const owned = await executePurchase('remove_ads');
    expect(owned.verified).toBe(false);
    expect(owned.errorCode).toBe('already_owned');
  });

  it('revokes refunded non-consumable entitlements authoritatively via store sync and restore', async () => {
    vi.spyOn(Capacitor, 'isNativePlatform').mockReturnValue(true);
    vi.spyOn(Capacitor, 'getPlatform').mockReturnValue('ios');
    vi.stubEnv('VITE_REVENUECAT_IOS_KEY', 'appl_test_key_123');

    const mockCustomerInfo = {
      entitlements: {
        active: {
          climb_pass_vip: { isActive: true },
        },
      },
    };
    mockPurchases.getCustomerInfo.mockResolvedValue({ customerInfo: mockCustomerInfo });
    mockPurchases.restorePurchases.mockResolvedValue({ customerInfo: mockCustomerInfo });

    const synced = await syncEntitlementsWithStore({
      adsRemoved: true,
      starterBought: false,
      passVipActive: false,
      masterBundleBought: false,
    });
    expect(synced.authoritative).toBe(true);
    expect(synced.entitlements.adsRemoved).toBe(false);
    expect(synced.entitlements.passVipActive).toBe(true);

    const restored = await restorePurchases({
      adsRemoved: true,
      starterBought: false,
      passVipActive: false,
      masterBundleBought: false,
    });
    expect(restored.authoritative).toBe(true);
    expect(restored.entitlements.adsRemoved).toBe(false);
    expect(restored.entitlements.passVipActive).toBe(true);
    expect(restored.restoredOfferIds).toEqual(['climb_pass_vip']);
  });

  it('retries transient getProducts failures once and matches Google Play colon-suffixed IDs', async () => {
    vi.spyOn(Capacitor, 'isNativePlatform').mockReturnValue(true);
    vi.spyOn(Capacitor, 'getPlatform').mockReturnValue('android');
    vi.stubEnv('VITE_REVENUECAT_ANDROID_KEY', 'goog_retry_test_key');

    mockPurchases.getProducts
      .mockRejectedValueOnce(new Error('transient network error'))
      .mockResolvedValueOnce({
        products: [
          {
            identifier: 'starter_ronin:base',
            priceString: '₩3,300',
            currencyCode: 'KRW',
          },
          {
            identifier: 'gold_big:standard',
            priceString: '₩9,900',
            currencyCode: 'KRW',
          },
        ],
      });

    const prices = await fetchLocalizedStorePrices({ retryDelayMs: 0 });
    expect(mockPurchases.getProducts).toHaveBeenCalledTimes(2);
    expect(prices.starter_ronin.available).toBe(true);
    expect(prices.starter_ronin.priceString).toBe('₩3,300');
    expect(prices.gold_big.available).toBe(true);
    expect(prices.gold_big.priceString).toBe('₩9,900');
  });

  it('classifies purchase timeout cleanly and releases purchaseInFlight lock', async () => {
    vi.spyOn(Capacitor, 'isNativePlatform').mockReturnValue(true);
    vi.spyOn(Capacitor, 'getPlatform').mockReturnValue('ios');
    vi.stubEnv('VITE_REVENUECAT_IOS_KEY', 'appl_timeout_test_key');

    mockPurchases.getProducts.mockResolvedValue({
      products: [{ identifier: 'com.kirinyan.slash.gold_small', priceString: '$1.99' }],
    });
    mockPurchases.purchaseStoreProduct.mockRejectedValueOnce(new Error('timeout'));

    const timedOut = await executePurchase('gold_small');
    expect(timedOut.verified).toBe(false);
    expect(timedOut.errorCode).toBe('offline');
    expect(timedOut.errorMessage).toContain('지연');

    // Immediately retryable (lock was released)
    mockPurchases.purchaseStoreProduct.mockResolvedValueOnce({
      productIdentifier: 'com.kirinyan.slash.gold_small',
      transaction: { transactionIdentifier: 'tx_ok', purchaseDate: '2027-01-02T00:00:00Z' },
    });
    const ok = await executePurchase('gold_small');
    expect(ok.verified).toBe(true);
    expect(ok.transactionId).toBe('tx_ok');
  });
});
