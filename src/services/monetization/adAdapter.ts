import {
  AdMob,
  AdmobConsentStatus,
  BannerAdPosition,
  BannerAdSize,
} from '@capacitor-community/admob';
import { Capacitor } from '@capacitor/core';

export type AdPlatform = 'ios' | 'android' | 'web';
export type AdFormat = 'rewarded' | 'interstitial' | 'banner';
export type RewardedPlacement =
  | 'revive'
  | 'double_gold'
  | 'booster_shield'
  | 'booster_head_start'
  | 'daily_bounty_bonus'
  | 'trial_blade'
  | 'shop_free_gold'
  | 'scroll_reroll'
  | 'shrine_free_draw';

export interface AdUnitGroup {
  readonly rewarded: string;
  readonly interstitial: string;
  readonly banner: string;
}

export const GOOGLE_TEST_PUBLISHER_PREFIX = 'ca-app-pub-3940256099942544/';

const envStr = (key: string, fallback: string): string => {
  const val = (import.meta.env as Record<string, unknown>)[key];
  return typeof val === 'string' && val.trim().length > 0 ? val.trim() : fallback;
};

/**
 * AdMob 광고 활성화 플래그.
 * - `.env`에 `VITE_ADMOB_ENABLED=true`를 설정하면 전면/보상형/배너 광고와 ATT·UMP 동의가 활성화됩니다.
 */
export const isAdMobEnabled = (): boolean => {
  const raw = (import.meta.env as Record<string, unknown>).VITE_ADMOB_ENABLED;
  if (raw === 'false' || raw === false) return false;
  return true;
};

export const isAdMobTestMode = (): boolean => {
  const raw = (import.meta.env as Record<string, unknown>).VITE_ADMOB_TEST_MODE;
  return raw === 'true' || raw === true;
};

/**
 * Google AdMob 실제 프로덕션 광고 단위 ID (`.env`로 오버라이드 가능).
 * - iOS 앱 ID: `ios/App/App/Info.plist` (`ca-app-pub-2849444125420269~8200009787`)
 * - Android 앱 ID: `android/app/src/main/AndroidManifest.xml` (`ca-app-pub-2849444125420269~8230074572`)
 */
export const ADMOB_IDS: Record<'ios' | 'android', AdUnitGroup> = {
  ios: {
    rewarded: envStr(
      'VITE_ADMOB_IOS_REWARDED_ID',
      'ca-app-pub-2849444125420269/1281522849',
    ),
    interstitial: envStr(
      'VITE_ADMOB_IOS_INTERSTITIAL_ID',
      'ca-app-pub-2849444125420269/3734151169',
    ),
    banner: envStr(
      'VITE_ADMOB_IOS_BANNER_ID',
      'ca-app-pub-2849444125420269/4260764779',
    ),
  },
  android: {
    rewarded: envStr(
      'VITE_ADMOB_ANDROID_REWARDED_ID',
      'ca-app-pub-2849444125420269/4460763685',
    ),
    interstitial: envStr(
      'VITE_ADMOB_ANDROID_INTERSTITIAL_ID',
      'ca-app-pub-2849444125420269/6960390784',
    ),
    banner: envStr(
      'VITE_ADMOB_ANDROID_BANNER_ID',
      'ca-app-pub-2849444125420269/4972521690',
    ),
  },
} as const;

/**
 * 프로덕션 출시 전 테스트 광고 ID 잔존 여부를 점검합니다.
 * (`VITE_ADMOB_ENABLED=true && VITE_ADMOB_TEST_MODE=false` 환경에서 테스트 ID 사용 방지)
 */
export const findRemainingTestAdUnitIds = (
  ids: Record<'ios' | 'android', AdUnitGroup> = ADMOB_IDS,
): string[] => {
  const hits: string[] = [];
  for (const platform of ['ios', 'android'] as const) {
    for (const format of ['rewarded', 'interstitial', 'banner'] as const) {
      const unitId = ids[platform][format];
      if (unitId.startsWith(GOOGLE_TEST_PUBLISHER_PREFIX)) {
        hits.push(`${platform}.${format}`);
      }
    }
  }
  return hits;
};

/**
 * 전면 광고 노출 정책 상수.
 * 첫 2판은 온보딩 보호 구간으로 전면 광고를 노출하지 않으며,
 * 이후 3판 주기로 1회(최소 90초 쿨다운) 노출합니다.
 */
export const INTERSTITIAL_COOLDOWN_MS = 90_000;
export const MAX_SHOP_FREE_GOLD_PER_DAY = 3;

export const INTERSTITIAL_POLICY = {
  onboardingProtectedRuns: 2,
  runsPerInterstitial: 3,
  cooldownMs: INTERSTITIAL_COOLDOWN_MS,
} as const;

export interface InterstitialCheckOptions {
  lastInterstitialAt?: number;
  nowMs?: number;
  watchedRewardedThisRun?: boolean;
}

export interface InterstitialCheckParams extends InterstitialCheckOptions {
  adsRemoved: boolean;
  totalRuns: number;
  runsSinceInterstitial: number;
}

export interface AdShowResult {
  shown: boolean;
  rewarded: boolean;
  busy?: boolean;
  offline?: boolean;
  platform: AdPlatform;
  adUnitId: string | null;
}

let adMobInitialized = false;
let rewardedPreloaded = false;
let interstitialPreloaded = false;
let adInFlight = false;
let bannerVisible = false;

/**
 * 현재 실행 환경이 네이티브 앱 스토어(iOS / Android)인지 판별합니다.
 */
export const isNativeStorePlatform = (): boolean => {
  const platform = Capacitor.getPlatform();
  return Capacitor.isNativePlatform() && (platform === 'ios' || platform === 'android');
};

/**
 * 현재 실행 플랫폼을 반환합니다.
 */
export const getAdPlatform = (): AdPlatform => {
  if (!isNativeStorePlatform()) {
    return 'web';
  }
  return Capacitor.getPlatform() === 'ios' ? 'ios' : 'android';
};

/**
 * 현재 플랫폼과 광고 포맷에 해당하는 AdMob 광고 단위 ID를 반환합니다.
 * 웹 프리뷰 환경에서는 null을 반환합니다.
 */
export const getAdUnitId = (format: AdFormat): string | null => {
  const platform = getAdPlatform();
  if (platform === 'web') {
    return null;
  }
  return ADMOB_IDS[platform][format];
};

/**
 * 보상형 광고를 백그라운드에서 사전 로드합니다 (클릭 시 대기 시간 최소화).
 */
export const preloadRewardedAd = async (): Promise<boolean> => {
  if (!isAdMobEnabled() || !isNativeStorePlatform() || !adMobInitialized) return false;
  if (rewardedPreloaded) return true;
  const adUnitId = getAdUnitId('rewarded');
  if (!adUnitId) return false;
  try {
    await AdMob.prepareRewardVideoAd({
      adId: adUnitId,
      isTesting: isAdMobTestMode(),
    });
    rewardedPreloaded = true;
    return true;
  } catch {
    rewardedPreloaded = false;
    return false;
  }
};

/**
 * 전면 광고를 백그라운드에서 사전 로드합니다.
 */
export const preloadInterstitialAd = async (): Promise<boolean> => {
  if (!isAdMobEnabled() || !isNativeStorePlatform() || !adMobInitialized) return false;
  if (interstitialPreloaded) return true;
  const adUnitId = getAdUnitId('interstitial');
  if (!adUnitId) return false;
  try {
    await AdMob.prepareInterstitial({
      adId: adUnitId,
      isTesting: isAdMobTestMode(),
    });
    interstitialPreloaded = true;
    return true;
  } catch {
    interstitialPreloaded = false;
    return false;
  }
};

/**
 * 네이티브 앱 부팅 시:
 * 1) iOS ATT 추적 권한 요청
 * 2) Google UMP (EEA/UK GDPR) 동의 폼 처리
 * 3) AdMob SDK 초기화 및 보상형/전면 광고 백그라운드 사전 로드
 */
export const initAdMob = async (): Promise<boolean> => {
  if (!isAdMobEnabled()) return false;
  if (adMobInitialized) return true;
  if (!isNativeStorePlatform()) return false;

  try {
    if (getAdPlatform() === 'ios') {
      try {
        await AdMob.requestTrackingAuthorization();
      } catch {
        // ATT 거부 또는 시뮬레이터 환경에서도 비맞춤형 광고 초기화 진행
      }
    }

    try {
      const consentInfo = await AdMob.requestConsentInfo({});
      if (
        consentInfo.isConsentFormAvailable &&
        consentInfo.status === AdmobConsentStatus.REQUIRED
      ) {
        await AdMob.showConsentForm();
      }
    } catch {
      // UMP 미설정/오프라인 환경에서도 SDK 초기화는 안전하게 계속 진행
    }

    await AdMob.initialize({
      initializeForTesting: isAdMobTestMode(),
    });
    adMobInitialized = true;

    void preloadRewardedAd();
    void preloadInterstitialAd();
    return true;
  } catch {
    adMobInitialized = false;
    return false;
  }
};

/**
 * GDPR / 개인정보 광고 동의 옵션 창을 다시 엽니다 (상점/설정 진입용).
 */
export const openAdPrivacyOptions = async (): Promise<boolean> => {
  if (!isAdMobEnabled() || !isNativeStorePlatform()) return false;
  try {
    await AdMob.showPrivacyOptionsForm();
    return true;
  } catch {
    return false;
  }
};

/**
 * 네이티브 보상형 광고를 재생합니다 (사전 로드 활용 + 중복 연타 방지 락).
 */
export const showNativeRewardedAd = async (
  _placement: RewardedPlacement,
): Promise<AdShowResult> => {
  const platform = getAdPlatform();
  const adUnitId = getAdUnitId('rewarded');
  if (!isAdMobEnabled() || platform === 'web' || !adUnitId) {
    return { shown: false, rewarded: false, platform, adUnitId: null };
  }
  if (adInFlight) {
    return { shown: false, rewarded: false, busy: true, platform, adUnitId };
  }
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return { shown: false, rewarded: false, offline: true, platform, adUnitId };
  }

  adInFlight = true;
  try {
    if (!adMobInitialized) {
      await initAdMob();
    }
    if (!rewardedPreloaded) {
      await AdMob.prepareRewardVideoAd({
        adId: adUnitId,
        isTesting: isAdMobTestMode(),
      });
    }
    rewardedPreloaded = false;
    const reward = await AdMob.showRewardVideoAd();
    void preloadRewardedAd();
    return {
      shown: true,
      rewarded: Boolean(reward),
      platform,
      adUnitId,
    };
  } catch {
    rewardedPreloaded = false;
    void preloadRewardedAd();
    return { shown: false, rewarded: false, platform, adUnitId };
  } finally {
    adInFlight = false;
  }
};

/**
 * 네이티브 전면 광고를 재생합니다 (사전 로드 활용 + 중복 연타 방지 락).
 */
export const showNativeInterstitialAd = async (): Promise<AdShowResult> => {
  const platform = getAdPlatform();
  const adUnitId = getAdUnitId('interstitial');
  if (!isAdMobEnabled() || platform === 'web' || !adUnitId) {
    return { shown: false, rewarded: false, platform, adUnitId: null };
  }
  if (adInFlight) {
    return { shown: false, rewarded: false, busy: true, platform, adUnitId };
  }
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return { shown: false, rewarded: false, offline: true, platform, adUnitId };
  }

  adInFlight = true;
  try {
    if (!adMobInitialized) {
      await initAdMob();
    }
    if (!interstitialPreloaded) {
      await AdMob.prepareInterstitial({
        adId: adUnitId,
        isTesting: isAdMobTestMode(),
      });
    }
    interstitialPreloaded = false;
    await AdMob.showInterstitial();
    void preloadInterstitialAd();
    return { shown: true, rewarded: false, platform, adUnitId };
  } catch {
    interstitialPreloaded = false;
    void preloadInterstitialAd();
    return { shown: false, rewarded: false, platform, adUnitId };
  } finally {
    adInFlight = false;
  }
};

/**
 * 하단 적응형 배너 광고를 표시합니다 (`adsRemoved === true`이면 표시하지 않음).
 */
export const showNativeBannerAd = async (adsRemoved: boolean): Promise<boolean> => {
  if (adsRemoved || !isAdMobEnabled() || !isNativeStorePlatform()) return false;
  if (bannerVisible) return true;
  const adUnitId = getAdUnitId('banner');
  if (!adUnitId) return false;
  try {
    if (!adMobInitialized) {
      await initAdMob();
    }
    await AdMob.showBanner({
      adId: adUnitId,
      adSize: BannerAdSize.ADAPTIVE_BANNER,
      position: BannerAdPosition.BOTTOM_CENTER,
      margin: 0,
      isTesting: isAdMobTestMode(),
    });
    bannerVisible = true;
    return true;
  } catch {
    return false;
  }
};

/**
 * 하단 배너 광고를 숨기고 제거합니다 (게임 플레이 중 또는 광고 제거 구매 직후 호출).
 */
export const hideNativeBannerAd = async (): Promise<void> => {
  if (!bannerVisible || !isNativeStorePlatform()) return;
  try {
    await AdMob.removeBanner();
  } catch {
    // 배너 미표시 상태 무시
  } finally {
    bannerVisible = false;
  }
};

/**
 * 전면 광고(Interstitial) 노출 여부를 판정합니다.
 */
export function shouldTriggerInterstitial(params: InterstitialCheckParams): boolean;
export function shouldTriggerInterstitial(
  adsRemoved: boolean,
  totalRuns: number,
  runsSinceInterstitial: number,
  options?: InterstitialCheckOptions,
): boolean;
export function shouldTriggerInterstitial(
  adsRemovedOrParams: boolean | InterstitialCheckParams,
  totalRunsArg?: number,
  runsSinceInterstitialArg?: number,
  optionsArg?: InterstitialCheckOptions,
): boolean {
  const params: InterstitialCheckParams =
    typeof adsRemovedOrParams === 'object'
      ? adsRemovedOrParams
      : {
          adsRemoved: adsRemovedOrParams,
          totalRuns: totalRunsArg ?? 0,
          runsSinceInterstitial: runsSinceInterstitialArg ?? 0,
          ...optionsArg,
        };

  if (params.adsRemoved) {
    return false;
  }
  if (params.totalRuns <= INTERSTITIAL_POLICY.onboardingProtectedRuns) {
    return false;
  }
  if (params.watchedRewardedThisRun) {
    return false;
  }
  if (params.lastInterstitialAt !== undefined) {
    const now = params.nowMs ?? Date.now();
    if (now - params.lastInterstitialAt < INTERSTITIAL_COOLDOWN_MS) {
      return false;
    }
  }
  return params.runsSinceInterstitial >= INTERSTITIAL_POLICY.runsPerInterstitial;
}

/**
 * 보상형 광고 요청 메타데이터를 생성합니다.
 */
export const buildRewardedAdRequest = (
  placement: RewardedPlacement,
): {
  placement: RewardedPlacement;
  platform: AdPlatform;
  adUnitId: string | null;
  isNative: boolean;
} => {
  const platform = getAdPlatform();
  return {
    placement,
    platform,
    adUnitId: getAdUnitId('rewarded'),
    isNative: platform !== 'web',
  };
};

/**
 * 전면 광고 요청 메타데이터를 생성합니다.
 */
export const buildInterstitialAdRequest = (): {
  platform: AdPlatform;
  adUnitId: string | null;
  isNative: boolean;
} => {
  const platform = getAdPlatform();
  return {
    platform,
    adUnitId: getAdUnitId('interstitial'),
    isNative: platform !== 'web',
  };
};
