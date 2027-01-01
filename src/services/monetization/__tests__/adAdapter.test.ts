import { describe, expect, it } from 'vitest';
import {
  ADMOB_IDS,
  findRemainingTestAdUnitIds,
  INTERSTITIAL_COOLDOWN_MS,
  shouldTriggerInterstitial,
} from '@/services/monetization/adAdapter';

describe('adAdapter store compliance & release guards', () => {
  it('verifies zero Google test ad unit IDs remain in production ADMOB_IDS', () => {
    expect(findRemainingTestAdUnitIds(ADMOB_IDS)).toEqual([]);

    const sampleWithTestId = {
      ...ADMOB_IDS,
      android: {
        ...ADMOB_IDS.android,
        rewarded: 'ca-app-pub-3940256099942544/5224354917',
      },
    };
    expect(findRemainingTestAdUnitIds(sampleWithTestId)).toEqual(['android.rewarded']);
  });

  it('enforces onboarding protection, rewarded-ad skip, and 90s interstitial cooldown', () => {
    const now = 1_000_000;
    expect(shouldTriggerInterstitial(false, 2, 3, { nowMs: now })).toBe(false);
    expect(shouldTriggerInterstitial(true, 10, 5, { nowMs: now })).toBe(false);
    expect(
      shouldTriggerInterstitial(false, 5, 3, {
        watchedRewardedThisRun: true,
        nowMs: now,
      }),
    ).toBe(false);
    expect(
      shouldTriggerInterstitial(false, 5, 3, {
        lastInterstitialAt: now - INTERSTITIAL_COOLDOWN_MS + 1000,
        nowMs: now,
      }),
    ).toBe(false);
    expect(
      shouldTriggerInterstitial(false, 5, 3, {
        lastInterstitialAt: now - INTERSTITIAL_COOLDOWN_MS - 1000,
        nowMs: now,
      }),
    ).toBe(true);
  });
});
