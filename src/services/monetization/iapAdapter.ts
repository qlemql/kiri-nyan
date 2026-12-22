import { Capacitor } from '@capacitor/core';
import { STORE_OFFERS } from '@/constants/gameData';
import type { StoreOffer, StoreOfferId } from '@/types';

export type StorePlatform = 'ios' | 'android' | 'web_sandbox';

export interface StoreProductConfig {
  readonly ios: string;
  readonly android: string;
  readonly consumable: boolean;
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
  },
  climb_pass_vip: {
    ios: 'com.kirinyan.slash.climb_pass_vip',
    android: 'climb_pass_vip',
    consumable: false,
  },
  remove_ads: {
    ios: 'com.kirinyan.slash.remove_ads',
    android: 'remove_ads',
    consumable: false,
  },
  gold_small: {
    ios: 'com.kirinyan.slash.gold_small',
    android: 'gold_small',
    consumable: true,
  },
  gold_big: {
    ios: 'com.kirinyan.slash.gold_big',
    android: 'gold_big',
    consumable: true,
  },
} as const;

export interface PurchaseReceipt {
  readonly transactionId: string;
  readonly offerId: StoreOfferId;
  readonly productId: string;
  readonly platform: StorePlatform;
  readonly purchasedAt: string;
  readonly verified: boolean;
  readonly offer: StoreOffer;
}

export interface RestoreSaveFlags {
  readonly adsRemoved: boolean;
  readonly starterBought: boolean;
  readonly passVipActive: boolean;
}

export interface RestorePurchasesResult {
  readonly restoredOfferIds: StoreOfferId[];
  readonly entitlements: {
    readonly adsRemoved: boolean;
    readonly starterBought: boolean;
    readonly passVipActive: boolean;
  };
  readonly platform: StorePlatform;
  readonly restoredAt: string;
  readonly message: string;
}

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

/**
 * 상점에 노출할 전체 인앱 상품 목록을 반환합니다.
 */
export const getStoreOffers = (): readonly StoreOffer[] => STORE_OFFERS;

/**
 * 상품 ID로 `StoreOffer` 정의를 조회합니다.
 */
export const findStoreOffer = (id: StoreOfferId): StoreOffer | undefined =>
  STORE_OFFERS.find((offer) => offer.id === id);

/**
 * 인앱 상품 결제를 실행하고 타입이 보장된 `PurchaseReceipt`를 반환합니다.
 *
 * 네이티브 프로덕션 연동 시:
 * `@revenuecat/purchases-capacitor`의 `Purchases.purchasePackage`를 호출하고,
 * 반환된 `customerInfo` 및 StoreKit/Play Billing 트랜잭션 ID로 영수증을 채웁니다.
 */
export const executePurchase = async (id: StoreOfferId): Promise<PurchaseReceipt> => {
  const offer = findStoreOffer(id);
  if (!offer) {
    throw new Error(`Unknown store offer id: ${id}`);
  }

  const platform = resolveStorePlatform();
  const productId = resolveProductId(id, platform);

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
 *
 * 네이티브 프로덕션 연동 시:
 * `@revenuecat/purchases-capacitor`의 `Purchases.restorePurchases()` 응답의
 * `customerInfo.entitlements.active`와 로컬 `saveFlags`를 병합합니다.
 */
export const restorePurchases = async (
  saveFlags: RestoreSaveFlags,
): Promise<RestorePurchasesResult> => {
  const platform = resolveStorePlatform();
  const restoredOfferIds: StoreOfferId[] = [];

  if (saveFlags.starterBought) {
    restoredOfferIds.push('starter_ronin');
  }
  if (saveFlags.passVipActive) {
    restoredOfferIds.push('climb_pass_vip');
  }
  if (saveFlags.adsRemoved) {
    restoredOfferIds.push('remove_ads');
  }

  const hasRestoredItems = restoredOfferIds.length > 0;

  return {
    restoredOfferIds,
    entitlements: {
      adsRemoved: saveFlags.adsRemoved,
      starterBought: saveFlags.starterBought,
      passVipActive: saveFlags.passVipActive,
    },
    platform,
    restoredAt: new Date().toISOString(),
    message: hasRestoredItems
      ? `영구 상품 ${restoredOfferIds.length}건이 복원되었습니다.`
      : '복원할 영구 구매 내역이 없습니다.',
  };
};
