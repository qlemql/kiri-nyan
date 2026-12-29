import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  CAT_SKINS,
  CONSUMABLE_BUNDLES,
  getTrainingCost,
  LUCKY_POUCH_COST,
  MAX_LUCKY_POUCH_PER_DAY,
  PRE_RUN_BOOSTERS,
} from '@/constants/gameData';
import {
  INTERSTITIAL_COOLDOWN_MS,
  MAX_SHOP_FREE_GOLD_PER_DAY,
  shouldTriggerInterstitial,
} from '@/services/monetization/adAdapter';
import { SHOP_FREE_GOLD_REWARD, useKiriStore } from '@/stores/useKiriStore';
import type { PlayHudState } from '@/types';

const makeHud = (overrides: Partial<PlayHudState> = {}): PlayHudState => ({
  heightMeters: 110,
  score: 1850,
  goldEarned: 95,
  combo: 6,
  maxCombo: 6,
  slicedCount: 28,
  bossesDefeated: 0,
  dashesLeft: 2,
  maxDashes: 2,
  fever: 40,
  isSakuraRush: false,
  isSlowMo: false,
  shieldActive: false,
  started: true,
  canRevive: false,
  gameOver: true,
  deathReason: 'mist',
  ...overrides,
});

describe('useKiriStore (일섬! 벚꽃 냥) & monetization funnel', () => {
  beforeEach(() => {
    window.localStorage.clear();
    useKiriStore.getState().resetForTests();
  });

  it('upgrades swordsmanship training (도장 수련) and deducts gold', () => {
    const before = useKiriStore.getState().save.gold;
    const cost = getTrainingCost('slashWidth', 0);
    expect(useKiriStore.getState().upgradeTraining('slashWidth')).toBe(true);
    expect(useKiriStore.getState().save.training.slashWidth).toBe(1);
    expect(useKiriStore.getState().save.gold).toBe(before - cost);
    expect(useKiriStore.getState().toast).toContain('참격 범위 수련');
  });

  it('toggles pre-run shield booster (수호 부적) with gold and consumes it on run start', () => {
    const startGold = useKiriStore.getState().save.gold;
    const cost = PRE_RUN_BOOSTERS.shield.goldCost;
    expect(useKiriStore.getState().togglePreRunBooster('shield')).toBe(true);
    expect(useKiriStore.getState().save.activeBoosters.shield).toBe(true);
    expect(useKiriStore.getState().save.gold).toBe(startGold - cost);
    expect(useKiriStore.getState().toast).toContain('수호 부적');

    const consumed = useKiriStore.getState().consumeActiveBoosters();
    expect(consumed.shield).toBe(true);
    expect(useKiriStore.getState().save.activeBoosters.shield).toBe(false);
  });

  it('claims daily check-in once per day and updates/claims daily bounties + climb pass', async () => {
    expect(useKiriStore.getState().claimDailyCheckIn()).toBe(true);
    expect(useKiriStore.getState().claimDailyCheckIn()).toBe(false);

    useKiriStore.getState().recordRun(makeHud());
    expect(useKiriStore.getState().save.bestHeight).toBe(110);

    expect(useKiriStore.getState().claimBounty('b_slice')).toBe(true);
    expect(useKiriStore.getState().claimPassTier(1, 'free')).toBe(true);

    // VIP 패스 미구매 시 VIP 보상 클릭하면 결제 모달 오픈
    expect(useKiriStore.getState().claimPassTier(1, 'vip')).toBe(false);
    expect(useKiriStore.getState().offerModal?.id).toBe('climb_pass_vip');
    expect(useKiriStore.getState().offerModal?.name).toBe('천상 등반 패스 (VIP)');

    await useKiriStore.getState().confirmOffer();
    expect(useKiriStore.getState().save.passVipActive).toBe(true);
    expect(useKiriStore.getState().claimPassTier(1, 'vip')).toBe(true);
  });

  it('unlocks gold dragon blade and gold via starter pack offer', async () => {
    useKiriStore.getState().openOffer('starter_ronin');
    await useKiriStore.getState().confirmOffer();

    const { save } = useKiriStore.getState();
    expect(save.starterBought).toBe(true);
    expect(save.ownedBlades).toContain('gold_dragon');
    expect(save.equippedBlade).toBe('gold_dragon');
    expect(save.gold).toBeGreaterThanOrEqual(1750);
  });

  it('protects first 2 onboarding runs from interstitial ads', () => {
    expect(shouldTriggerInterstitial(false, 1, 3)).toBe(false);
    expect(shouldTriggerInterstitial(false, 2, 3)).toBe(false);
    expect(shouldTriggerInterstitial(false, 3, 2)).toBe(false);
    expect(shouldTriggerInterstitial(false, 3, 3)).toBe(true);
    expect(shouldTriggerInterstitial(true, 10, 5)).toBe(false);
  });

  it('prevents booster gold exploit on free grant while refunding gold-paid toggles', () => {
    const startGold = useKiriStore.getState().save.gold;

    // Ad-granted free booster toggled off must NOT refund gold
    useKiriStore.getState().grantPreRunBoosterFree('shield');
    expect(useKiriStore.getState().save.activeBoosters.shield).toBe(true);
    expect(useKiriStore.getState().save.gold).toBe(startGold);

    expect(useKiriStore.getState().togglePreRunBooster('shield')).toBe(true);
    expect(useKiriStore.getState().save.activeBoosters.shield).toBe(false);
    expect(useKiriStore.getState().save.gold).toBe(startGold);

    // Gold-paid booster toggled on -> off DOES refund gold
    const shieldCost = PRE_RUN_BOOSTERS.shield.goldCost;
    expect(useKiriStore.getState().togglePreRunBooster('shield')).toBe(true);
    expect(useKiriStore.getState().save.activeBoosters.shield).toBe(true);
    expect(useKiriStore.getState().save.gold).toBe(startGold - shieldCost);

    expect(useKiriStore.getState().togglePreRunBooster('shield')).toBe(true);
    expect(useKiriStore.getState().save.activeBoosters.shield).toBe(false);
    expect(useKiriStore.getState().save.gold).toBe(startGold);
  });

  it('buys consumable bundle and prioritizes tickets over gold with ticket refund on untoggle', () => {
    const shieldPackCost = CONSUMABLE_BUNDLES.find((b) => b.id === 'shield_pack')!.cost;
    useKiriStore.getState().addGold(shieldPackCost);
    const startGold = useKiriStore.getState().save.gold;
    useKiriStore.getState().buyConsumableBundle('shield_pack');

    expect(useKiriStore.getState().save.gold).toBe(startGold - shieldPackCost);
    expect(useKiriStore.getState().save.consumables?.shield).toBe(3);

    const goldAfterBundle = useKiriStore.getState().save.gold;
    expect(useKiriStore.getState().togglePreRunBooster('shield')).toBe(true);
    expect(useKiriStore.getState().save.activeBoosters.shield).toBe(true);
    expect(useKiriStore.getState().save.consumables?.shield).toBe(2);
    expect(useKiriStore.getState().save.gold).toBe(goldAfterBundle);

    // Untoggling refunds the ticket, not gold
    expect(useKiriStore.getState().togglePreRunBooster('shield')).toBe(true);
    expect(useKiriStore.getState().save.activeBoosters.shield).toBe(false);
    expect(useKiriStore.getState().save.consumables?.shield).toBe(3);
    expect(useKiriStore.getState().save.gold).toBe(goldAfterBundle);
  });

  it('buys cat skins when sufficient gold, blocks when insufficient, and equips owned skins', () => {
    const calicoCost = CAT_SKINS.calico.cost;
    // Insufficient gold
    useKiriStore.getState().buyOrEquipSkin('calico');
    expect(useKiriStore.getState().save.ownedSkins).not.toContain('calico');
    expect(useKiriStore.getState().save.equippedSkin).toBe('classic');

    // Add gold and purchase calico
    useKiriStore.getState().addGold(calicoCost);
    const goldBeforeBuy = useKiriStore.getState().save.gold;
    useKiriStore.getState().buyOrEquipSkin('calico');

    expect(useKiriStore.getState().save.gold).toBe(goldBeforeBuy - calicoCost);
    expect(useKiriStore.getState().save.ownedSkins).toContain('calico');
    expect(useKiriStore.getState().save.equippedSkin).toBe('calico');

    // Equip already-owned classic skin without deducting gold
    const goldAfterBuy = useKiriStore.getState().save.gold;
    useKiriStore.getState().buyOrEquipSkin('classic');
    expect(useKiriStore.getState().save.equippedSkin).toBe('classic');
    expect(useKiriStore.getState().save.gold).toBe(goldAfterBuy);
  });

  it('opens lucky pouch, deducts 600 gold, returns reward, and enforces 3/day cap', () => {
    useKiriStore.getState().addGold(3000);
    const randomSpy = vi.spyOn(Math, 'random').mockReturnValue(0.1);
    try {
      for (let i = 0; i < MAX_LUCKY_POUCH_PER_DAY; i += 1) {
        const beforeGold = useKiriStore.getState().save.gold;
        const result = useKiriStore.getState().openLuckyPouch();
        expect(result).not.toBeNull();
        expect(result?.label).toBeTruthy();
        // Roll 0.1 yields shieldReward 2 + goldReward 250, minus LUCKY_POUCH_COST (600)
        expect(useKiriStore.getState().save.gold).toBe(beforeGold - LUCKY_POUCH_COST + 250);
      }

      expect(useKiriStore.getState().getRemainingLuckyPouchClaims()).toBe(0);
      const goldBeforeBlocked = useKiriStore.getState().save.gold;
      expect(useKiriStore.getState().openLuckyPouch()).toBeNull();
      expect(useKiriStore.getState().save.gold).toBe(goldBeforeBlocked);
    } finally {
      randomSpy.mockRestore();
    }
  });

  it('pays 150 gold for shop free gold up to 3/day and blocks the 4th claim', () => {
    const startGold = useKiriStore.getState().save.gold;

    for (let i = 0; i < MAX_SHOP_FREE_GOLD_PER_DAY; i += 1) {
      expect(useKiriStore.getState().claimShopFreeGold()).toBe(true);
    }
    expect(useKiriStore.getState().save.gold).toBe(
      startGold + SHOP_FREE_GOLD_REWARD * MAX_SHOP_FREE_GOLD_PER_DAY,
    );

    expect(useKiriStore.getState().claimShopFreeGold()).toBe(false);
    expect(useKiriStore.getState().save.gold).toBe(
      startGold + SHOP_FREE_GOLD_REWARD * MAX_SHOP_FREE_GOLD_PER_DAY,
    );
  });

  it('arms trial blade and consumes it once before returning null', () => {
    useKiriStore.getState().grantTrialBlade('gold_dragon');
    expect(useKiriStore.getState().trialBladeId).toBe('gold_dragon');

    expect(useKiriStore.getState().consumeTrialBlade()).toBe('gold_dragon');
    expect(useKiriStore.getState().trialBladeId).toBeNull();
    expect(useKiriStore.getState().consumeTrialBlade()).toBeNull();
  });

  it('enforces interstitial 90s cooldown and rewarded ad courtesy skip', () => {
    const now = 200_000;

    // Blocks when watchedRewardedThisRun is true
    expect(
      shouldTriggerInterstitial({
        adsRemoved: false,
        totalRuns: 5,
        runsSinceInterstitial: 3,
        lastInterstitialAt: now - INTERSTITIAL_COOLDOWN_MS,
        nowMs: now,
        watchedRewardedThisRun: true,
      }),
    ).toBe(false);

    // Blocks when < 90_000ms since lastInterstitialAt
    expect(
      shouldTriggerInterstitial({
        adsRemoved: false,
        totalRuns: 5,
        runsSinceInterstitial: 3,
        lastInterstitialAt: now - (INTERSTITIAL_COOLDOWN_MS - 1),
        nowMs: now,
        watchedRewardedThisRun: false,
      }),
    ).toBe(false);

    // Allows when >= 90_000ms and !watchedRewardedThisRun
    expect(
      shouldTriggerInterstitial({
        adsRemoved: false,
        totalRuns: 5,
        runsSinceInterstitial: 3,
        lastInterstitialAt: now - INTERSTITIAL_COOLDOWN_MS,
        nowMs: now,
        watchedRewardedThisRun: false,
      }),
    ).toBe(true);
  });

  it('toggles BGM and updates settingsOpen modal state', () => {
    expect(useKiriStore.getState().save.bgmOn).toBe(true);
    useKiriStore.getState().toggleBgm();
    expect(useKiriStore.getState().save.bgmOn).toBe(false);
    useKiriStore.getState().toggleBgm();
    expect(useKiriStore.getState().save.bgmOn).toBe(true);

    expect(useKiriStore.getState().settingsOpen).toBe(false);
    useKiriStore.getState().setSettingsOpen(true);
    expect(useKiriStore.getState().settingsOpen).toBe(true);
    useKiriStore.getState().setSettingsOpen(false);
    expect(useKiriStore.getState().settingsOpen).toBe(false);
  });

  it('accumulates and claims idle dojo gold with 2x rewarded option', () => {
    const twoHoursAgo = Date.now() - 2 * 60 * 60 * 1000;
    useKiriStore.setState((s) => ({
      save: { ...s.save, lastActiveAt: twoHoursAgo },
    }));

    const pending = useKiriStore.getState().getPendingIdleGold();
    expect(pending.gold).toBeGreaterThanOrEqual(60);

    const beforeGold = useKiriStore.getState().save.gold;
    const awarded = useKiriStore.getState().claimIdleGold(true);
    expect(awarded).toBe(pending.gold * 2);
    expect(useKiriStore.getState().save.gold).toBe(beforeGold + awarded);
    expect(useKiriStore.getState().getPendingIdleGold().gold).toBe(0);
  });

  it('claims completed achievements and equips unlocked titles', () => {
    useKiriStore.setState((s) => ({
      save: { ...s.save, bestHeight: 120 },
    }));

    const beforeGold = useKiriStore.getState().save.gold;
    expect(useKiriStore.getState().claimAchievement('ach_height_100')).toBe(true);
    expect(useKiriStore.getState().save.gold).toBe(beforeGold + 200);
    expect(useKiriStore.getState().save.claimedAchievements).toContain('ach_height_100');
    expect(useKiriStore.getState().save.equippedTitle).toBe('🌸 벚꽃 검객');

    // Second claim is rejected
    expect(useKiriStore.getState().claimAchievement('ach_height_100')).toBe(false);

    useKiriStore.getState().equipTitle('🌙 월야 검성');
    expect(useKiriStore.getState().save.equippedTitle).toBe('🌙 월야 검성');
  });

  it('tracks daily challenge progress and awards gold plus shield ticket on claim', () => {
    useKiriStore.getState().startDailyChallenge();
    expect(useKiriStore.getState().activeDailyChallenge).toBe(true);

    useKiriStore.getState().recordRun({
      heightMeters: 150,
      score: 4000,
      goldEarned: 100,
      combo: 4,
      maxCombo: 4,
      slicedCount: 25,
      bossesDefeated: 1,
      dashesLeft: 2,
      maxDashes: 3,
      fever: 50,
      isSakuraRush: false,
      isSlowMo: false,
      shieldActive: false,
      started: true,
      canRevive: false,
      gameOver: true,
      deathReason: 'mist',
    });

    const beforeGold = useKiriStore.getState().save.gold;
    const beforeTickets = useKiriStore.getState().save.consumables?.shield ?? 0;
    expect(useKiriStore.getState().claimDailyChallenge(false)).toBe(true);
    expect(useKiriStore.getState().save.gold).toBeGreaterThan(beforeGold);
    expect(useKiriStore.getState().save.consumables?.shield).toBe(beforeTickets + 1);
    expect(useKiriStore.getState().claimDailyChallenge(false)).toBe(false);
  });

  it('fulfills master_bundle with no-ads, VIP pass, shadow skin, revive tickets, and 6,000 gold', async () => {
    const beforeGold = useKiriStore.getState().save.gold;
    useKiriStore.getState().openOffer('master_bundle');
    expect(await useKiriStore.getState().confirmOffer()).toBe(true);

    const { save } = useKiriStore.getState();
    expect(save.masterBundleBought).toBe(true);
    expect(save.adsRemoved).toBe(true);
    expect(save.passVipActive).toBe(true);
    expect(save.ownedSkins).toContain('shadow');
    expect(save.reviveTickets).toBe(5);
    expect(save.gold).toBe(beforeGold + 6000);
  });

  it('consumes revives in priority order: daily free -> ticket -> gold -> insufficient', () => {
    // 1. Daily free revive (1/day for non-VIP)
    expect(useKiriStore.getState().getDailyFreeRevivesRemaining()).toBe(1);
    expect(useKiriStore.getState().consumeRevive()).toBe('free');
    expect(useKiriStore.getState().getDailyFreeRevivesRemaining()).toBe(0);

    // 2. Revive ticket bundle (3 tickets for 750 gold)
    useKiriStore.getState().addGold(800);
    useKiriStore.getState().buyConsumableBundle('revive_pack');
    expect(useKiriStore.getState().save.reviveTickets).toBe(3);
    expect(useKiriStore.getState().consumeRevive()).toBe('ticket');
    expect(useKiriStore.getState().save.reviveTickets).toBe(2);

    // Exhaust remaining tickets
    expect(useKiriStore.getState().consumeRevive()).toBe('ticket');
    expect(useKiriStore.getState().consumeRevive()).toBe('ticket');
    expect(useKiriStore.getState().save.reviveTickets).toBe(0);

    // 3. Instant gold revive (300 gold)
    const goldBeforeRevive = useKiriStore.getState().save.gold;
    expect(useKiriStore.getState().consumeRevive()).toBe('gold');
    expect(useKiriStore.getState().save.gold).toBe(goldBeforeRevive - 300);

    // 4. Insufficient gold returns null
    useKiriStore.setState((s) => ({ save: { ...s.save, gold: 50 } }));
    expect(useKiriStore.getState().consumeRevive()).toBeNull();
  });

  it('grants 1 free daily trial blade without ads and enforces 1/day cap', () => {
    expect(useKiriStore.getState().canUseDailyTrialBlade()).toBe(true);
    expect(useKiriStore.getState().claimDailyTrialBlade('gold_dragon')).toBe(true);
    expect(useKiriStore.getState().trialBladeId).toBe('gold_dragon');
    expect(useKiriStore.getState().canUseDailyTrialBlade()).toBe(false);
    expect(useKiriStore.getState().claimDailyTrialBlade('eclipse_blade')).toBe(false);
  });

  it('doubles run gold and idle gold automatically with permanent 2x gold blessing (remove_ads)', async () => {
    useKiriStore.getState().openOffer('remove_ads');
    expect(await useKiriStore.getState().confirmOffer()).toBe(true);
    expect(useKiriStore.getState().save.adsRemoved).toBe(true);

    const beforeRunGold = useKiriStore.getState().save.gold;
    useKiriStore.getState().recordRun(makeHud({ goldEarned: 100 }));
    expect(useKiriStore.getState().save.gold).toBe(beforeRunGold + 200);
  });
});
