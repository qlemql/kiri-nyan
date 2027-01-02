import { Capacitor } from '@capacitor/core';
import {
  LOG_LEVEL,
  PRODUCT_CATEGORY,
  Purchases,
  type CustomerInfo,
  type PurchasesStoreProduct,
} from '@revenuecat/purchases-capacitor';
import { STORE_OFFERS } from '@/constants/gameData';
import type { StoreOffer, StoreOfferId } from '@/types';

export type StorePlatform = 'ios' | 'android' | 'web_sandbox';

export type PurchaseErrorCode =
  | 'cancelled'
  | 'pending'
  | 'already_owned'
  | 'offline'
  | 'store_not_configured'
  | 'product_unavailable'
  | 'busy'
  | 'unknown';

export interface StoreProductConfig {
  readonly ios: string;
  readonly android: string;
  readonly consumable: boolean;
  readonly entitlementKeys: readonly string[];
}

export interface StorePriceInfo {
  readonly offerId: StoreOfferId;
  readonly productId: string;
  readonly priceString: string;
  readonly currencyCode?: string;
  readonly available: boolean;
}

export interface StoreEntitlements {
  readonly adsRemoved: boolean;
  readonly starterBought: boolean;
  readonly passVipActive: boolean;
  readonly masterBundleBought: boolean;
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
  readonly errorCode?: PurchaseErrorCode;
  readonly errorMessage?: string;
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
  readonly entitlements: StoreEntitlements;
  /** true이면 스토어(RevenueCat) 서버 최신 권한을 기준으로 환불 회수까지 반영됨 */
  readonly authoritative: boolean;
  readonly platform: StorePlatform;
  readonly restoredAt: string;
  readonly message: string;
}

export interface SyncEntitlementsResult {
  readonly authoritative: boolean;
  readonly entitlements: StoreEntitlements;
  readonly platform: StorePlatform;
}

let revenueCatConfigured = false;
let purchaseInFlight = false;
let pricesFetchInFlight: Promise<Record<StoreOfferId, StorePriceInfo>> | null = null;
const cachedStoreProducts = new Map<string, PurchasesStoreProduct>();

const IAP_TIMEOUT_MS = 10_000;
const IAP_PURCHASE_TIMEOUT_MS = 45_000;
const IAP_SYNC_TIMEOUT_MS = 15_000;

const withTimeout = <T>(promise: Promise<T>, ms: number, msg: string): Promise<T> => {
  let timer: ReturnType<typeof setTimeout> | undefined;
  return Promise.race([
    promise,
    new Promise<T>((_resolve, reject) => {
      timer = setTimeout(() => reject(new Error(msg)), ms);
    }),
  ]).finally(() => {
    if (timer !== undefined) clearTimeout(timer);
  });
};

const matchProductById = (
  products: readonly PurchasesStoreProduct[],
  pid: string,
): PurchasesStoreProduct | undefined =>
  products.find((p) => p.identifier === pid || p.identifier.startsWith(`${pid}:`));

const sleep = (ms: number): Promise<void> =>
  new Promise((resolve) => {
    setTimeout(resolve, ms);
  });

const isDeviceOffline = (): boolean =>
  typeof navigator !== 'undefined' && navigator.onLine === false;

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

export const resolveStorePlatform = (): StorePlatform => {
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

export const resetIapStateForTests = (): void => {
  revenueCatConfigured = false;
  purchaseInFlight = false;
  pricesFetchInFlight = null;
  cachedStoreProducts.clear();
};

/**
 * 앱 부팅 시 네이티브 환경에서 RevenueCat SDK를 초기화합니다.
 * 네이티브에서 키가 누락된 경우 초기화는 false를 반환하며, 결제는 절대 무료 통과되지 않습니다.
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

export const getStoreOffers = (): readonly StoreOffer[] => STORE_OFFERS;

export const findStoreOffer = (id: StoreOfferId): StoreOffer | undefined =>
  STORE_OFFERS.find((offer) => offer.id === id);

/**
 * 스토어(RevenueCat)의 활성 권한(active entitlements) 기준으로 보유 여부를 판정합니다.
 * 환불(Revocation) 발생 시 RevenueCat이 `entitlements.active`에서 즉시 제거하므로
 * 환불된 영구 상품의 권한 회수가 정확하게 반영됩니다.
 */
const extractAuthoritativeEntitlements = (customerInfo: CustomerInfo): StoreEntitlements => {
  const active = customerInfo.entitlements?.active ?? {};
  const isActive = (offerId: StoreOfferId): boolean =>
    STORE_PRODUCT_IDS[offerId].entitlementKeys.some((key) => Boolean(active[key]?.isActive));

  const masterBundleBought = isActive('master_bundle');
  const removeAdsActive = isActive('remove_ads') || masterBundleBought;
  const passVipActive = isActive('climb_pass_vip') || masterBundleBought;
  const starterBought = isActive('starter_ronin');

  return {
    adsRemoved: removeAdsActive,
    starterBought,
    passVipActive,
    masterBundleBought,
  };
};

const classifyPurchaseError = (err: unknown): { code: PurchaseErrorCode; message: string } => {
  if (isDeviceOffline()) {
    return {
      code: 'offline',
      message: '오프라인 상태입니다. 네트워크 연결 후 다시 시도해주세요.',
    };
  }

  if (typeof err === 'object' && err !== null) {
    const rec = err as { userCancelled?: boolean; code?: string | number; message?: string };
    if (rec.userCancelled) {
      return { code: 'cancelled', message: '결제가 취소되었습니다.' };
    }
    const rawCode = String(rec.code ?? '').toUpperCase();
    const rawMsg = String(rec.message ?? '').toLowerCase();

    if (rawCode === '1' || rawCode.includes('CANCEL') || rawMsg.includes('cancel')) {
      return { code: 'cancelled', message: '결제가 취소되었습니다.' };
    }
    if (rawCode === '20' || rawCode.includes('PENDING') || rawMsg.includes('pending')) {
      return {
        code: 'pending',
        message: '결제 승인 대기 중입니다. 승인 완료 후 자동으로 반영됩니다.',
      };
    }
    if (
      rawCode === '6' ||
      rawCode.includes('ALREADY_PURCHASED') ||
      rawMsg.includes('already')
    ) {
      return {
        code: 'already_owned',
        message: '이미 구매한 상품입니다. 하단의 구매 복원을 눌러주세요.',
      };
    }
    if (rawCode === '10' || rawCode.includes('NETWORK') || rawMsg.includes('network')) {
      return {
        code: 'offline',
        message: '네트워크 오류로 결제에 실패했습니다. 잠시 후 다시 시도해주세요.',
      };
    }
    if (rawMsg.includes('timeout')) {
      return {
        code: 'offline',
        message: '스토어 응답이 지연되고 있습니다. 네트워크 확인 후 다시 시도해주세요.',
      };
    }
    if (rawCode === '5' || rawCode.includes('NOT_AVAILABLE') || rawMsg.includes('not available')) {
      return {
        code: 'product_unavailable',
        message: '스토어에서 상품을 불러오지 못했습니다. 잠시 후 다시 시도해주세요.',
      };
    }
  }

  return {
    code: 'unknown',
    message: '결제 처리 중 오류가 발생했습니다. 잠시 후 다시 시도해주세요.',
  };
};

/**
 * 네이티브 스토어(App Store / Google Play)에서 실시간 현지화 가격(`priceString`)을 조회합니다.
 * - 웹 프리뷰에서는 `gameData.ts`의 기본 `priceLabel`을 반환합니다.
 * - 네이티브에서 키 미설정·오프라인·상품 미등록 시 `available: false`를 반환해 잘못된 가격 노출을 막습니다.
 */
export const fetchLocalizedStorePrices = async (options?: {
  retryDelayMs?: number;
}): Promise<Record<StoreOfferId, StorePriceInfo>> => {
  const platform = resolveStorePlatform();
  const result = {} as Record<StoreOfferId, StorePriceInfo>;

  if (platform === 'web_sandbox') {
    for (const offer of STORE_OFFERS) {
      result[offer.id] = {
        offerId: offer.id,
        productId: resolveProductId(offer.id, platform),
        priceString: offer.priceLabel,
        available: true,
      };
    }
    return result;
  }

  if (pricesFetchInFlight) {
    return pricesFetchInFlight;
  }

  const runFetch = async (): Promise<Record<StoreOfferId, StorePriceInfo>> => {
    // 기본값: 스토어 조회 전에는 미노출(unavailable)
    for (const offer of STORE_OFFERS) {
      result[offer.id] = {
        offerId: offer.id,
        productId: resolveProductId(offer.id, platform),
        priceString: '',
        available: false,
      };
    }

    if (isDeviceOffline()) {
      return result;
    }

    if (!revenueCatConfigured) {
      await withTimeout(initRevenueCat(), IAP_TIMEOUT_MS, 'timeout').catch(() => false);
    }
    if (!revenueCatConfigured) {
      return result;
    }

    const productIds = STORE_OFFERS.map((offer) => resolveProductId(offer.id, platform));
    const retryDelayMs = options?.retryDelayMs ?? 300;
    let products: PurchasesStoreProduct[] = [];

    for (let attempt = 0; attempt < 2; attempt += 1) {
      try {
        const res = await withTimeout(
          Purchases.getProducts({
            productIdentifiers: productIds,
            type: PRODUCT_CATEGORY.NON_SUBSCRIPTION,
          }),
          IAP_TIMEOUT_MS,
          'timeout',
        );
        products = Array.isArray(res?.products) ? res.products : [];
        if (products.length > 0) break;
      } catch {
        // Retry once on transient store error / timeout
      }
      if (attempt === 0 && retryDelayMs > 0) {
        await sleep(retryDelayMs);
      }
    }

    for (const offer of STORE_OFFERS) {
      const pid = resolveProductId(offer.id, platform);
      const matched = matchProductById(products, pid);
      if (matched && matched.priceString) {
        cachedStoreProducts.set(pid, matched);
        result[offer.id] = {
          offerId: offer.id,
          productId: pid,
          priceString: matched.priceString,
          currencyCode: matched.currencyCode,
          available: true,
        };
      }
    }

    return result;
  };

  pricesFetchInFlight = runFetch().finally(() => {
    pricesFetchInFlight = null;
  });
  return pricesFetchInFlight;
};

/**
 * UI에 표시할 상품 가격과 구매 가능 여부를 계산합니다.
 */
export const resolveOfferDisplayPrice = (
  offer: StoreOffer,
  prices: Partial<Record<StoreOfferId, StorePriceInfo>>,
  pricesLoaded: boolean,
): { label: string; purchasable: boolean } => {
  const platform = resolveStorePlatform();
  if (platform === 'web_sandbox') {
    return { label: offer.priceLabel, purchasable: true };
  }
  if (!pricesLoaded) {
    return { label: '가격 확인 중...', purchasable: false };
  }
  const info = prices[offer.id];
  if (!info || !info.available || !info.priceString) {
    return { label: '스토어 준비 중', purchasable: false };
  }
  return { label: info.priceString, purchasable: true };
};

/**
 * 인앱 상품 결제를 실행하고 타입이 보장된 `PurchaseReceipt`를 반환합니다.
 * - 네이티브(iOS/Android): RevenueCat + StoreKit/Play Billing 검증을 통과한 경우에만 `verified: true` 반환.
 *   키 누락/초기화 실패 시 절대 무료 지급하지 않고 `store_not_configured`를 반환합니다.
 * - 웹 프리뷰(`web_sandbox`): 테스트용 로컬 샌드박스 영수증 반환.
 */
export const executePurchase = async (id: StoreOfferId): Promise<PurchaseReceipt> => {
  const offer = findStoreOffer(id);
  if (!offer) {
    throw new Error(`Unknown store offer id: ${id}`);
  }

  const platform = resolveStorePlatform();
  const productId = resolveProductId(id, platform);

  if (purchaseInFlight) {
    return {
      transactionId: '',
      offerId: id,
      productId,
      platform,
      purchasedAt: new Date().toISOString(),
      verified: false,
      errorCode: 'busy',
      errorMessage: '이전 결제가 처리 중입니다. 잠시만 기다려주세요.',
      offer,
    };
  }

  if (platform === 'web_sandbox') {
    return {
      transactionId: createTransactionId(id, platform),
      offerId: id,
      productId,
      platform,
      purchasedAt: new Date().toISOString(),
      verified: true,
      offer,
    };
  }

  if (isDeviceOffline()) {
    return {
      transactionId: '',
      offerId: id,
      productId,
      platform,
      purchasedAt: new Date().toISOString(),
      verified: false,
      errorCode: 'offline',
      errorMessage: '오프라인 상태입니다. 네트워크 연결 후 다시 시도해주세요.',
      offer,
    };
  }

  purchaseInFlight = true;
  try {
    if (!revenueCatConfigured) {
      await withTimeout(initRevenueCat(), IAP_TIMEOUT_MS, 'timeout').catch(() => false);
    }
    if (!revenueCatConfigured) {
      return {
        transactionId: '',
        offerId: id,
        productId,
        platform,
        purchasedAt: new Date().toISOString(),
        verified: false,
        errorCode: 'store_not_configured',
        errorMessage: '스토어 결제 모듈이 준비되지 않았습니다. 잠시 후 다시 시도해주세요.',
        offer,
      };
    }

    let product = cachedStoreProducts.get(productId);
    if (!product) {
      const { products } = await withTimeout(
        Purchases.getProducts({
          productIdentifiers: [productId],
          type: PRODUCT_CATEGORY.NON_SUBSCRIPTION,
        }),
        IAP_TIMEOUT_MS,
        'timeout',
      );
      product = matchProductById(products ?? [], productId) ?? products?.[0];
      if (product) {
        cachedStoreProducts.set(productId, product);
      }
    }

    if (!product) {
      return {
        transactionId: '',
        offerId: id,
        productId,
        platform,
        purchasedAt: new Date().toISOString(),
        verified: false,
        errorCode: 'product_unavailable',
        errorMessage: '스토어에서 상품을 불러오지 못했습니다. 잠시 후 다시 시도해주세요.',
        offer,
      };
    }

    const result = await withTimeout(
      Purchases.purchaseStoreProduct({ product }),
      IAP_PURCHASE_TIMEOUT_MS,
      'timeout',
    );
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
    const classified = classifyPurchaseError(err);
    return {
      transactionId: '',
      offerId: id,
      productId,
      platform,
      purchasedAt: new Date().toISOString(),
      verified: false,
      cancelled: classified.code === 'cancelled',
      errorCode: classified.code,
      errorMessage: classified.message,
      offer,
    };
  } finally {
    purchaseInFlight = false;
  }
};

/**
 * 앱 실행/복귀 시 스토어 서버의 최신 권한을 동기화합니다.
 * 환불(Revocation)이 발생한 영구 상품은 `authoritative: true`와 함께 `false`로 내려옵니다.
 */
export const syncEntitlementsWithStore = async (
  saveFlags: RestoreSaveFlags,
): Promise<SyncEntitlementsResult> => {
  const platform = resolveStorePlatform();
  const fallback: StoreEntitlements = {
    adsRemoved: saveFlags.adsRemoved,
    starterBought: saveFlags.starterBought,
    passVipActive: saveFlags.passVipActive,
    masterBundleBought: Boolean(saveFlags.masterBundleBought),
  };

  if (platform === 'web_sandbox' || isDeviceOffline()) {
    return { authoritative: false, entitlements: fallback, platform };
  }

  if (!revenueCatConfigured) {
    await initRevenueCat();
  }
  if (!revenueCatConfigured) {
    return { authoritative: false, entitlements: fallback, platform };
  }

  try {
    const { customerInfo } = await withTimeout(
      Purchases.getCustomerInfo(),
      IAP_SYNC_TIMEOUT_MS,
      'timeout',
    );
    return {
      authoritative: true,
      entitlements: extractAuthoritativeEntitlements(customerInfo),
      platform,
    };
  } catch {
    return { authoritative: false, entitlements: fallback, platform };
  }
};

/**
 * App Store 심사 가이드라인(3.1.1) 준수를 위한 영구 상품 구매 복원 핸들러.
 * 네이티브 RevenueCat 연동 시 서버의 최신 권한으로 동기화하여 환불된 상품은 회수하고
 * 유효한 영구 상품만 정확히 복원합니다.
 */
export const restorePurchases = async (
  saveFlags: RestoreSaveFlags,
): Promise<RestorePurchasesResult> => {
  const platform = resolveStorePlatform();
  let entitlements: StoreEntitlements = {
    adsRemoved: saveFlags.adsRemoved,
    starterBought: saveFlags.starterBought,
    passVipActive: saveFlags.passVipActive,
    masterBundleBought: Boolean(saveFlags.masterBundleBought),
  };
  let authoritative = false;

  if (platform !== 'web_sandbox') {
    if (isDeviceOffline()) {
      return {
        restoredOfferIds: [],
        entitlements,
        authoritative: false,
        platform,
        restoredAt: new Date().toISOString(),
        message: '오프라인 상태에서는 구매 복원을 진행할 수 없습니다.',
      };
    }

    if (!revenueCatConfigured) {
      await initRevenueCat();
    }
    if (!revenueCatConfigured) {
      return {
        restoredOfferIds: [],
        entitlements,
        authoritative: false,
        platform,
        restoredAt: new Date().toISOString(),
        message: '스토어 결제 모듈이 준비되지 않았습니다. 잠시 후 다시 시도해주세요.',
      };
    }

    try {
      const { customerInfo } = await withTimeout(
        Purchases.restorePurchases(),
        IAP_SYNC_TIMEOUT_MS,
        'timeout',
      );
      entitlements = extractAuthoritativeEntitlements(customerInfo);
      authoritative = true;
    } catch {
      return {
        restoredOfferIds: [],
        entitlements,
        authoritative: false,
        platform,
        restoredAt: new Date().toISOString(),
        message: '구매 내역을 불러오지 못했습니다. 잠시 후 다시 시도해주세요.',
      };
    }
  }

  const restoredOfferIds: StoreOfferId[] = [];
  if (entitlements.starterBought) restoredOfferIds.push('starter_ronin');
  if (entitlements.passVipActive) restoredOfferIds.push('climb_pass_vip');
  if (entitlements.adsRemoved) restoredOfferIds.push('remove_ads');
  if (entitlements.masterBundleBought) restoredOfferIds.push('master_bundle');

  const hasRestoredItems = restoredOfferIds.length > 0;

  return {
    restoredOfferIds,
    entitlements,
    authoritative,
    platform,
    restoredAt: new Date().toISOString(),
    message: hasRestoredItems
      ? `영구 상품 ${restoredOfferIds.length}건이 복원되었습니다.`
      : '복원할 영구 구매 내역이 없습니다.',
  };
};
