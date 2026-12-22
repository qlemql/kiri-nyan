import { Capacitor } from '@capacitor/core';

export type AdPlatform = 'ios' | 'android' | 'web';
export type AdFormat = 'rewarded' | 'interstitial' | 'banner';
export type RewardedPlacement =
  | 'revive'
  | 'double_gold'
  | 'booster_shield'
  | 'booster_head_start'
  | 'daily_bounty_bonus';

export interface AdUnitGroup {
  readonly rewarded: string;
  readonly interstitial: string;
  readonly banner: string;
}

/**
 * Google AdMob 공식 테스트 광고 단위 ID.
 * 프로덕션 양대 스토어 배포 전 AdMob 콘솔에서 발급한 실제 광고 단위 ID로 교체하세요.
 * - Android 앱 ID: AndroidManifest.xml (com.google.android.gms.ads.APPLICATION_ID)
 * - iOS 앱 ID: Info.plist (GADApplicationIdentifier)
 */
export const ADMOB_IDS: Record<'ios' | 'android', AdUnitGroup> = {
  ios: {
    // PRODUCTION_SWAP: iOS 보상형 광고 단위 ID (ca-app-pub-XXXXXXXXXXXXXXXX/XXXXXXXXXX)
    rewarded: 'ca-app-pub-3940256099942544/1712485313',
    // PRODUCTION_SWAP: iOS 전면 광고 단위 ID
    interstitial: 'ca-app-pub-3940256099942544/4411468910',
    // PRODUCTION_SWAP: iOS 배너 광고 단위 ID
    banner: 'ca-app-pub-3940256099942544/2934735716',
  },
  android: {
    // PRODUCTION_SWAP: Android 보상형 광고 단위 ID (ca-app-pub-XXXXXXXXXXXXXXXX/XXXXXXXXXX)
    rewarded: 'ca-app-pub-3940256099942544/5224354917',
    // PRODUCTION_SWAP: Android 전면 광고 단위 ID
    interstitial: 'ca-app-pub-3940256099942544/1033173712',
    // PRODUCTION_SWAP: Android 배너 광고 단위 ID
    banner: 'ca-app-pub-3940256099942544/6300978111',
  },
} as const;

/**
 * 전면 광고 노출 정책 상수.
 * 첫 2판은 온보딩 보호 구간으로 전면 광고를 노출하지 않으며,
 * 이후 3판 주기로 1회 노출합니다.
 */
export const INTERSTITIAL_POLICY = {
  onboardingProtectedRuns: 2,
  runsPerInterstitial: 3,
} as const;

export interface AdShowResult {
  shown: boolean;
  rewarded: boolean;
  platform: AdPlatform;
  adUnitId: string | null;
}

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
 * 전면 광고(Interstitial) 노출 여부를 판정합니다.
 * - 광고 제거 상품 구매(`adsRemoved === true`) 시 영구 미노출
 * - 온보딩 보호: 첫 2판(`totalRuns <= 2`)은 미노출
 * - 이후 3판마다(`runsSinceInterstitial >= 3`) 1회 노출
 */
export const shouldTriggerInterstitial = (
  adsRemoved: boolean,
  totalRuns: number,
  runsSinceInterstitial: number,
): boolean => {
  if (adsRemoved) {
    return false;
  }
  if (totalRuns <= INTERSTITIAL_POLICY.onboardingProtectedRuns) {
    return false;
  }
  return runsSinceInterstitial >= INTERSTITIAL_POLICY.runsPerInterstitial;
};

/**
 * 보상형 광고 요청 메타데이터를 생성합니다.
 * 네이티브 빌드에서는 `@capacitor-community/admob`의 `AdMob.prepareRewardVideoAd` 및
 * `AdMob.showRewardVideoAd`로 연결합니다.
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
 * 네이티브 빌드에서는 `@capacitor-community/admob`의 `AdMob.prepareInterstitial` 및
 * `AdMob.showInterstitial`로 연결합니다.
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
