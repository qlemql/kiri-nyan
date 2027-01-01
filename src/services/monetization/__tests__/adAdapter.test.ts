import { describe, expect, it } from 'vitest';
import {
  ADMOB_IDS,
  findRemainingTestAdUnitIds,
  INTERSTITIAL_COOLDOWN_MS,
  shouldTriggerInterstitial,
} from '@/services/monetization/adAdapter';

describe('adAdapter store compliance & release guards', () => {
  it('detects Google test ad unit IDs before production release', () => {
    const defaultHits = findRemainingTestAdUnitIds(ADMOB_IDS);
    expect(defaultHits.length).toBeGreaterThan(0);

    const prodIds = {
      ios: {
        rewarded: 'ca-app-pub-1234567890123456/1111111111',
        interstitial: 'ca-app-pub-1234567890123456/2222222222',
        banner: 'ca-app-pub-1234567890123456/3333333333',
      },
      android: {
        rewarded: 'ca-app-pub-1234567890123456/4444444444',
        interstitial: 'ca-app-pub-1234567890123456/5555555555',
        banner: 'ca-app-pub-1234567890123456/6666666666',
      },
    } as const;
    expect(findRemainingTestAdUnitIds(prodIds)).toEqual([]);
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
