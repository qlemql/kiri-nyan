import { Capacitor } from '@capacitor/core';
import {
  LOG_LEVEL,
  PRODUCT_CATEGORY,
  Purchases,
  type CustomerInfo,
} from '@revenuecat/purchases-capacitor';
import { STORE_OFFERS } from '@/constants/gameData';
import type { StoreOffer, StoreOfferId } from '@/types';

export type StorePlatform = 'ios' | 'android' | 'web_sandbox';

export interface StoreProductConfig {
  readonly ios: string;
  readonly android: string;
  readonly consumable: boolean;
  readonly entitlementKeys: readonly string[];
}

/**
 * 양대 스토어(App Store Connect / Google Play Console) 및 RevenueCat 매핑용 상품 ID.
 * `capacitor.config.ts`의 `appId` (`com.kirinyan.slash`) 네임스페이스를 따릅니다.
 */
export const STORE_PRODUCT_IDS: Record<StoreOfferId, StoreProductConfig> = {
  starter_ronin: {
    ios: 'com.kirinyan.slash.starter_ronin',
    android: 'starter_ronin',
    consumable: false,
    entitlementKeys: ['starter_ronin'],
  },
  climb_pass_vip: {
    ios: 'com.kirinyan.slash.climb_pass_vip',
    android: 'climb_pass_vip',
    consumable: false,
    entitlementKeys: ['climb_pass_vip', 'vip'],
  },
  remove_ads: {
    ios: 'com.kirinyan.slash.remove_ads',
    android: 'remove_ads',
    consumable: false,
    entitlementKeys: ['remove_ads', 'no_ads'],
  },
  master_bundle: {
    ios: 'com.kirinyan.slash.master_bundle',
    android: 'master_bundle',
    consumable: false,
    entitlementKeys: ['master_bundle'],
  },
  gold_small: {
    ios: 'com.kirinyan.slash.gold_small',
    android: 'gold_small',
    consumable: true,
    entitlementKeys: [],
  },
  gold_big: {
    ios: 'com.kirinyan.slash.gold_big',
    android: 'gold_big',
    consumable: true,
    entitlementKeys: [],
  },
} as const;

export interface PurchaseReceipt {
  readonly transactionId: string;
  readonly offerId: StoreOfferId;
  readonly productId: string;
  readonly platform: StorePlatform;
  readonly purchasedAt: string;
  readonly verified: boolean;
  readonly cancelled?: boolean;
  readonly offer: StoreOffer;
}

export interface RestoreSaveFlags {
  readonly adsRemoved: boolean;
  readonly starterBought: boolean;
  readonly passVipActive: boolean;
  readonly masterBundleBought?: boolean;
}

export interface RestorePurchasesResult {
  readonly restoredOfferIds: StoreOfferId[];
  readonly entitlements: {
    readonly adsRemoved: boolean;
    readonly starterBought: boolean;
    readonly passVipActive: boolean;
    readonly masterBundleBought: boolean;
  };
  readonly platform: StorePlatform;
  readonly restoredAt: string;
  readonly message: string;
}

let revenueCatConfigured = false;

const getRevenueCatApiKey = (platform: StorePlatform): string => {
  const env = import.meta.env;
  if (platform === 'ios') {
    return (env.VITE_REVENUECAT_IOS_KEY as string | undefined)?.trim() ?? '';
  }
  if (platform === 'android') {
    return (env.VITE_REVENUECAT_ANDROID_KEY as string | undefined)?.trim() ?? '';
  }
  return '';
};

const resolveStorePlatform = (): StorePlatform => {
  if (!Capacitor.isNativePlatform()) {
    return 'web_sandbox';
  }
  const platform = Capacitor.getPlatform();
  if (platform === 'ios' || platform === 'android') {
    return platform;
  }
  return 'web_sandbox';
};

const resolveProductId = (id: StoreOfferId, platform: StorePlatform): string => {
  const config = STORE_PRODUCT_IDS[id];
  return platform === 'android' ? config.android : config.ios;
};

const createTransactionId = (offerId: StoreOfferId, platform: StorePlatform): string => {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${platform}_${offerId}_${crypto.randomUUID()}`;
  }
  const timestamp = Date.now().toString(36);
  const randomSuffix = Math.random().toString(36).slice(2, 10);
  return `${platform}_${offerId}_${timestamp}_${randomSuffix}`;
};

export const isRevenueCatReady = (): boolean => revenueCatConfigured;

/**
 * 앱 부팅 시 네이티브 환경에서 RevenueCat SDK를 초기화합니다.
 * `.env`에 `VITE_REVENUECAT_IOS_KEY` / `VITE_REVENUECAT_ANDROID_KEY`가 없으면
 * 안전하게 샌드박스 모드로 유지됩니다.
 */
export const initRevenueCat = async (): Promise<boolean> => {
  if (revenueCatConfigured) return true;

  const platform = resolveStorePlatform();
  if (platform === 'web_sandbox') return false;

  const apiKey = getRevenueCatApiKey(platform);
  if (!apiKey) return false;

  try {
    if (import.meta.env.DEV) {
      await Purchases.setLogLevel({ level: LOG_LEVEL.DEBUG });
    }
    await Purchases.configure({ apiKey });
    revenueCatConfigured = true;
    return true;
  } catch {
    revenueCatConfigured = false;
    return false;
  }
};

/**
 * 상점에 노출할 전체 인앱 상품 목록을 반환합니다.
 */
export const getStoreOffers = (): readonly StoreOffer[] => STORE_OFFERS;

/**
 * 상품 ID로 `StoreOffer` 정의를 조회합니다.
 */
export const findStoreOffer = (id: StoreOfferId): StoreOffer | undefined =>
  STORE_OFFERS.find((offer) => offer.id === id);

const hasEntitlementOrProduct = (
  customerInfo: CustomerInfo,
  offerId: StoreOfferId,
): boolean => {
  const config = STORE_PRODUCT_IDS[offerId];
  const activeEntitlements = customerInfo.entitlements?.active ?? {};
  for (const key of config.entitlementKeys) {
    if (activeEntitlements[key]?.isActive) {
      return true;
    }
  }
  const nonSub = customerInfo.nonSubscriptionTransactions ?? [];
  return nonSub.some(
    (tx) => tx.productIdentifier === config.ios || tx.productIdentifier === config.android,
  );
};

/**
 * 인앱 상품 결제를 실행하고 타입이 보장된 `PurchaseReceipt`를 반환합니다.
 * - 네이티브 + RevenueCat 키 설정 시: 실제 StoreKit / Play Billing 결제 실행
 * - 웹 프리뷰 또는 키 미설정 시: 로컬 샌드박스 영수증 반환
 */
export const executePurchase = async (id: StoreOfferId): Promise<PurchaseReceipt> => {
  const offer = findStoreOffer(id);
  if (!offer) {
    throw new Error(`Unknown store offer id: ${id}`);
  }

  const platform = resolveStorePlatform();
  const productId = resolveProductId(id, platform);

  if (platform !== 'web_sandbox') {
    if (!revenueCatConfigured) {
      await initRevenueCat();
    }
    if (revenueCatConfigured) {
      try {
        const { products } = await Purchases.getProducts({
          productIdentifiers: [productId],
          type: PRODUCT_CATEGORY.NON_SUBSCRIPTION,
        });
        const product = products.find((p) => p.identifier === productId) ?? products[0];
        if (!product) {
          return {
            transactionId: '',
            offerId: id,
            productId,
            platform,
            purchasedAt: new Date().toISOString(),
            verified: false,
            offer,
          };
        }

        const result = await Purchases.purchaseStoreProduct({ product });
        return {
          transactionId:
            result.transaction?.transactionIdentifier || createTransactionId(id, platform),
          offerId: id,
          productId: result.productIdentifier || productId,
          platform,
          purchasedAt: result.transaction?.purchaseDate || new Date().toISOString(),
          verified: true,
          offer,
        };
      } catch (err: unknown) {
        const maybeCancel =
          typeof err === 'object' &&
          err !== null &&
          'userCancelled' in err &&
          Boolean((err as { userCancelled?: boolean }).userCancelled);
        return {
          transactionId: '',
          offerId: id,
          productId,
          platform,
          purchasedAt: new Date().toISOString(),
          verified: false,
          cancelled: maybeCancel,
          offer,
        };
      }
    }
  }

  return {
    transactionId: createTransactionId(id, platform),
    offerId: id,
    productId,
    platform,
    purchasedAt: new Date().toISOString(),
    verified: true,
    offer,
  };
};

/**
 * App Store 심사 가이드라인(3.1.1) 준수를 위한 영구 상품 구매 복원 핸들러.
 * 네이티브 RevenueCat 연동 시 `Purchases.restorePurchases()` 응답과 로컬 상태를 병합합니다.
 */
export const restorePurchases = async (
  saveFlags: RestoreSaveFlags,
): Promise<RestorePurchasesResult> => {
  const platform = resolveStorePlatform();
  let adsRemoved = saveFlags.adsRemoved;
  let starterBought = saveFlags.starterBought;
  let passVipActive = saveFlags.passVipActive;
  let masterBundleBought = Boolean(saveFlags.masterBundleBought);

  if (platform !== 'web_sandbox') {
    if (!revenueCatConfigured) {
      await initRevenueCat();
    }
    if (revenueCatConfigured) {
      try {
        const { customerInfo } = await Purchases.restorePurchases();
        if (hasEntitlementOrProduct(customerInfo, 'master_bundle')) {
          masterBundleBought = true;
          adsRemoved = true;
          passVipActive = true;
        }
        if (hasEntitlementOrProduct(customerInfo, 'remove_ads')) {
          adsRemoved = true;
        }
        if (hasEntitlementOrProduct(customerInfo, 'climb_pass_vip')) {
          passVipActive = true;
        }
        if (hasEntitlementOrProduct(customerInfo, 'starter_ronin')) {
          starterBought = true;
        }
      } catch {
        // 네트워크 오류 시 로컬 상태 기준으로 안전하게 응답
      }
    }
  }

  const restoredOfferIds: StoreOfferId[] = [];
  if (starterBought) restoredOfferIds.push('starter_ronin');
  if (passVipActive) restoredOfferIds.push('climb_pass_vip');
  if (adsRemoved) restoredOfferIds.push('remove_ads');
  if (masterBundleBought) restoredOfferIds.push('master_bundle');

  const hasRestoredItems = restoredOfferIds.length > 0;

  return {
    restoredOfferIds,
    entitlements: {
      adsRemoved,
      starterBought,
      passVipActive,
      masterBundleBought,
    },
    platform,
    restoredAt: new Date().toISOString(),
    message: hasRestoredItems
      ? `영구 상품 ${restoredOfferIds.length}건이 복원되었습니다.`
      : '복원할 영구 구매 내역이 없습니다.',
  };
};
