import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  CAT_SKINS,
  computeCollectionMastery,
  computeCombatPower,
  computeWeeklyRank,
  CONSUMABLE_BUNDLES,
  DAILY_AD_SKIP_LIMIT,
  getCurrentWeekKey,
  getTrainingCost,
  getWeeklyLeagueReward,
  getWeeklyRivals,
  LUCKY_POUCH_COST,
  MAX_EQUIPPED_RELICS,
  MAX_LUCKY_POUCH_PER_DAY,
  NEWCOMER_GRAND_RELIC_ID,
  NEWCOMER_GRAND_REWARD_GOLD,
  NEWCOMER_JOURNEY_STEPS,
  PIGGY_BANK_MAX,
  PRE_RUN_BOOSTERS,
  SHRINE_LEGENDARY_PITY,
  SHRINE_MULTI_COST,
  SHRINE_SUMMON_COST,
} from '@/constants/gameData';
import * as iapAdapter from '@/services/monetization/iapAdapter';
import {
  INTERSTITIAL_COOLDOWN_MS,
  MAX_SHOP_FREE_GOLD_PER_DAY,
  shouldTriggerInterstitial,
} from '@/services/monetization/adAdapter';
import { createDailyBounties, SHOP_FREE_GOLD_REWARD, useKiriStore } from '@/stores/useKiriStore';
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
        // Roll 0.1 yields shieldReward 2 + goldReward 150, minus LUCKY_POUCH_COST (600)
        expect(useKiriStore.getState().save.gold).toBe(beforeGold - LUCKY_POUCH_COST + 150);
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

  it('supports shrine relic daily free summon, 10-pull epic+ guarantee, 30-pull pity, and 3-slot equip limit', () => {
    expect(useKiriStore.getState().canUseDailyFreeShrine()).toBe(true);
    const freeRes = useKiriStore.getState().summonShrineRelic(1, true);
    expect(freeRes).toHaveLength(1);
    expect(useKiriStore.getState().canUseDailyFreeShrine()).toBe(false);
    expect(useKiriStore.getState().summonShrineRelic(1, true)).toBeNull();

    // 10-pull with forced low rolls guarantees Epic+ on 10th slot
    useKiriStore.getState().addGold(SHRINE_MULTI_COST + SHRINE_SUMMON_COST);
    const randomSpy = vi.spyOn(Math, 'random').mockReturnValue(0.1);
    try {
      const multi = useKiriStore.getState().summonShrineRelic(10, false);
      expect(multi).toHaveLength(10);
      expect(
        multi!.some((r) => r.rarity === 'epic' || r.rarity === 'legendary' || r.rarity === 'mythic'),
      ).toBe(true);
    } finally {
      randomSpy.mockRestore();
    }

    // Force pity counter to 29 -> next 1-pull guarantees Legendary/Mythic and resets pity to 0
    useKiriStore.setState((s) => ({
      save: { ...s.save, shrinePityCount: SHRINE_LEGENDARY_PITY - 1 },
    }));
    const pityPull = useKiriStore.getState().summonShrineRelic(1, false);
    expect(pityPull).toHaveLength(1);
    expect(['legendary', 'mythic']).toContain(pityPull![0].rarity);
    expect(useKiriStore.getState().save.shrinePityCount).toBe(0);

    // Equip limit is MAX_EQUIPPED_RELICS (3)
    useKiriStore.setState((s) => ({
      save: {
        ...s.save,
        relics: {
          wooden_bell: { level: 1, shards: 0 },
          wind_fan: { level: 1, shards: 0 },
          amber_charm: { level: 1, shards: 0 },
          thunder_drum: { level: 1, shards: 0 },
        },
        equippedRelics: ['wooden_bell', 'wind_fan', 'amber_charm'],
      },
    }));
    expect(useKiriStore.getState().toggleEquipRelic('thunder_drum')).toBe(false);
    expect(useKiriStore.getState().toggleEquipRelic('wooden_bell')).toBe(true);
    expect(useKiriStore.getState().toggleEquipRelic('thunder_drum')).toBe(true);
    expect(useKiriStore.getState().save.equippedRelics).toHaveLength(MAX_EQUIPPED_RELICS);
  });

  it('accumulates golden piggy bank gold up to cap and breaks it via gold_small offer', async () => {
    useKiriStore.getState().recordRun(makeHud({ goldEarned: 1000 }));
    expect(useKiriStore.getState().save.piggyBankGold).toBe(300);

    // Cap enforcement at 6,000
    useKiriStore.getState().recordRun(makeHud({ goldEarned: 30000 }));
    expect(useKiriStore.getState().save.piggyBankGold).toBe(PIGGY_BANK_MAX);

    // Breaking via gold_small pays 2,500 + 6,000 = 8,500 and empties bank
    const goldBefore = useKiriStore.getState().save.gold;
    useKiriStore.getState().openOffer('gold_small');
    expect(await useKiriStore.getState().confirmOffer()).toBe(true);
    expect(useKiriStore.getState().save.gold).toBe(goldBefore + 2500 + PIGGY_BANK_MAX);
    expect(useKiriStore.getState().save.piggyBankGold).toBe(0);
  });

  it('tracks weekly league height and awards weekly season reward once per week', () => {
    const weekKey = getCurrentWeekKey();
    useKiriStore.getState().recordRun(makeHud({ heightMeters: 250 }));
    expect(useKiriStore.getState().save.weeklyKey).toBe(weekKey);
    expect(useKiriStore.getState().save.weeklyBestHeight).toBe(250);

    const beforeGold = useKiriStore.getState().save.gold;
    const reward = useKiriStore.getState().claimWeeklyLeagueReward();
    expect(reward).toBeGreaterThanOrEqual(500);
    expect(useKiriStore.getState().save.gold).toBe(beforeGold + reward);
    expect(useKiriStore.getState().save.weeklyClaimedKey).toBe(weekKey);

    // Cannot claim twice in the same week
    expect(useKiriStore.getState().claimWeeklyLeagueReward()).toBe(0);
  });

  it('computes collection mastery cleanly (zero on fresh save) and scales combat power', () => {
    const freshSave = useKiriStore.getState().save;
    expect(computeCollectionMastery(freshSave)).toEqual({
      bonusRangePx: 0,
      bonusGoldPct: 0,
      bonusFocusSec: 0,
      extraBlades: 0,
      extraSkins: 0,
      totalRelicLevels: 0,
    });
    const freshCp = computeCombatPower(freshSave);
    expect(freshCp).toBe(100);

    useKiriStore.setState((s) => ({
      save: {
        ...s.save,
        ownedBlades: ['sakura', 'crimson'],
        ownedSkins: ['classic', 'calico'],
        relics: {
          wooden_bell: { level: 2, shards: 0 },
          wind_fan: { level: 1, shards: 0 },
        },
        equippedRelics: ['wooden_bell', 'wind_fan'],
      },
    }));
    const upgradedSave = useKiriStore.getState().save;
    const mastery = computeCollectionMastery(upgradedSave);
    expect(mastery.bonusRangePx).toBe(4);
    expect(mastery.bonusGoldPct).toBe(5 + 6 + 6);
    expect(mastery.bonusFocusSec).toBe(0.09);
    expect(computeCombatPower(upgradedSave)).toBeGreaterThan(freshCp);
  });

  it('completes 7-stage newcomer journey, guards grand prize until all steps claimed, and awards phoenix_feather', () => {
    // Premature grand prize rejected
    expect(useKiriStore.getState().claimNewcomerGrandPrize()).toBe(false);

    // Populate progress meeting all 7 steps
    useKiriStore.setState((s) => ({
      save: {
        ...s.save,
        totalRuns: 2,
        training: { slashWidth: 1, focusTime: 0, goldBonus: 0 },
        bestHeight: 260,
        relics: { wooden_bell: { level: 1, shards: 0 } },
        totalBossesDefeated: 1,
        ownedBlades: ['sakura', 'crimson'],
      },
    }));

    for (const step of NEWCOMER_JOURNEY_STEPS) {
      expect(useKiriStore.getState().claimNewcomerStep(step.id)).toBe(true);
      // Double claim blocked
      expect(useKiriStore.getState().claimNewcomerStep(step.id)).toBe(false);
    }

    const goldBeforeGrand = useKiriStore.getState().save.gold;
    expect(useKiriStore.getState().claimNewcomerGrandPrize()).toBe(true);
    expect(useKiriStore.getState().save.gold).toBe(goldBeforeGrand + NEWCOMER_GRAND_REWARD_GOLD);
    expect(useKiriStore.getState().save.relics?.[NEWCOMER_GRAND_RELIC_ID]?.level).toBe(1);
    expect(useKiriStore.getState().save.equippedRelics).toContain(NEWCOMER_GRAND_RELIC_ID);
    // Double claim blocked
    expect(useKiriStore.getState().claimNewcomerGrandPrize()).toBe(false);

    // Duplicate shard upgrade path check
    useKiriStore.setState((s) => ({
      save: {
        ...s.save,
        newcomerGrandClaimed: false,
      },
    }));
    expect(useKiriStore.getState().claimNewcomerGrandPrize()).toBe(true);
    expect(useKiriStore.getState().save.relics?.[NEWCOMER_GRAND_RELIC_ID]?.level).toBe(2);
  });

  it('tracks daily run chests (1/3/5), pays gold+items, blocks duplicate claims, and unlocks relic achievements', () => {
    for (let i = 0; i < 5; i += 1) {
      useKiriStore.getState().recordRun(makeHud({ heightMeters: 60 }));
    }
    expect(useKiriStore.getState().save.dailyRunsToday).toBe(5);

    const goldBefore = useKiriStore.getState().save.gold;
    expect(useKiriStore.getState().claimDailyRunChest(1)).toBe(true);
    expect(useKiriStore.getState().claimDailyRunChest(1)).toBe(false);
    expect(useKiriStore.getState().claimDailyRunChest(3)).toBe(true);
    expect(useKiriStore.getState().claimDailyRunChest(5)).toBe(true);

    expect(useKiriStore.getState().save.gold).toBe(goldBefore + 150 + 250 + 500);
    expect(useKiriStore.getState().save.consumables?.shield).toBe(1);
    expect(useKiriStore.getState().save.reviveTickets).toBe(1);

    // New relic achievements
    useKiriStore.setState((s) => ({
      save: {
        ...s.save,
        relics: {
          wooden_bell: { level: 4, shards: 0 },
          wind_fan: { level: 4, shards: 0 },
          amber_charm: { level: 2, shards: 0 },
        },
      },
    }));
    expect(useKiriStore.getState().claimAchievement('ach_relic_3')).toBe(true);
    expect(useKiriStore.getState().claimAchievement('ach_relic_lv10')).toBe(true);
  });

  it('grants 3 daily ad skips for remove_ads owners, gold_big first-buy 2x, and daily 1x piggy bank break cap', async () => {
    // 1. remove_ads grants 3/day instant rewarded ad skips
    useKiriStore.getState().openOffer('remove_ads');
    await useKiriStore.getState().confirmOffer();
    expect(useKiriStore.getState().getRemainingAdSkips()).toBe(DAILY_AD_SKIP_LIMIT);

    let fired = 0;
    for (let i = 0; i < DAILY_AD_SKIP_LIMIT; i += 1) {
      useKiriStore.getState().requestRewardAd('보상', '설명', () => {
        fired += 1;
      });
      expect(useKiriStore.getState().adOverlay.open).toBe(false);
    }
    expect(fired).toBe(DAILY_AD_SKIP_LIMIT);
    expect(useKiriStore.getState().getRemainingAdSkips()).toBe(0);

    // 4th call opens the normal ad overlay
    useKiriStore.getState().requestRewardAd('보상', '설명', () => {
      fired += 1;
    });
    expect(useKiriStore.getState().adOverlay.open).toBe(true);
    useKiriStore.getState().cancelRewardAd();

    // 2. gold_big awards 30,000 on 1st purchase and 15,000 on 2nd purchase
    const g0 = useKiriStore.getState().save.gold;
    useKiriStore.getState().openOffer('gold_big');
    await useKiriStore.getState().confirmOffer();
    expect(useKiriStore.getState().save.gold).toBe(g0 + 30_000);
    expect(useKiriStore.getState().save.goldBigFirstBought).toBe(true);

    const g1 = useKiriStore.getState().save.gold;
    useKiriStore.getState().openOffer('gold_big');
    await useKiriStore.getState().confirmOffer();
    expect(useKiriStore.getState().save.gold).toBe(g1 + 15_000);

    // 3. Golden Piggy Bank can only break once per day
    useKiriStore.setState((s) => ({
      save: { ...s.save, piggyBankGold: 4000, piggyBankLastBreakDate: null },
    }));
    expect(useKiriStore.getState().canBreakPiggyBankToday()).toBe(true);
    const beforeBreak1 = useKiriStore.getState().save.gold;
    useKiriStore.getState().openOffer('gold_small');
    await useKiriStore.getState().confirmOffer();
    expect(useKiriStore.getState().save.gold).toBe(beforeBreak1 + 2500 + 4000);
    expect(useKiriStore.getState().save.piggyBankGold).toBe(0);
    expect(useKiriStore.getState().canBreakPiggyBankToday()).toBe(false);

    // Refill on same day -> blocked from breaking bonus until tomorrow
    useKiriStore.setState((s) => ({
      save: { ...s.save, piggyBankGold: 4000 },
    }));
    const beforeBreak2 = useKiriStore.getState().save.gold;
    useKiriStore.getState().openOffer('gold_small');
    await useKiriStore.getState().confirmOffer();
    expect(useKiriStore.getState().save.gold).toBe(beforeBreak2 + 2500);
    expect(useKiriStore.getState().save.piggyBankGold).toBe(4000);
  });

  it('bulk-claims ready newcomer steps, climb pass tiers, and achievements idempotently', () => {
    useKiriStore.setState((s) => ({
      save: {
        ...s.save,
        totalRuns: 2,
        training: { slashWidth: 1, focusTime: 0, goldBonus: 0 },
        bestHeight: 260,
        relics: { wooden_bell: { level: 1, shards: 0 } },
        totalBossesDefeated: 1,
        ownedBlades: ['sakura', 'crimson'],
        passVipActive: true,
      },
    }));

    const g0 = useKiriStore.getState().save.gold;
    expect(useKiriStore.getState().claimAllReadyNewcomerSteps()).toBe(7);
    expect(useKiriStore.getState().claimAllReadyNewcomerSteps()).toBe(0);
    expect(useKiriStore.getState().save.gold).toBeGreaterThan(g0);
    expect(useKiriStore.getState().save.consumables?.shield).toBe(3); // Step 2 (1) + Step 6 (2)
    expect(useKiriStore.getState().save.reviveTickets).toBe(1); // Step 4 (1)

    const g1 = useKiriStore.getState().save.gold;
    const passGold = useKiriStore.getState().claimAllReadyPassTiers();
    expect(passGold).toBeGreaterThan(0);
    expect(useKiriStore.getState().claimAllReadyPassTiers()).toBe(0);
    expect(useKiriStore.getState().save.gold).toBe(g1 + passGold);

    const g2 = useKiriStore.getState().save.gold;
    const achGold = useKiriStore.getState().claimAllReadyAchievements();
    expect(achGold).toBeGreaterThan(0);
    expect(useKiriStore.getState().claimAllReadyAchievements()).toBe(0);
    expect(useKiriStore.getState().save.gold).toBe(g2 + achGold);
  });

  it('scales idle dojo gold per hour by bestHeight milestone tiers', () => {
    const oneHourAgo = Date.now() - 60 * 60 * 1000;
    const checkRate = (bestHeight: number) => {
      useKiriStore.setState((s) => ({
        save: { ...s.save, bestHeight, lastActiveAt: oneHourAgo },
      }));
      return useKiriStore.getState().getPendingIdleGold().gold;
    };

    expect(checkRate(0)).toBe(30);
    expect(checkRate(150)).toBe(45);
    expect(checkRate(400)).toBe(60);
    expect(checkRate(800)).toBe(80);
  });

  it('refunds max-level duplicate relics scaled by rarity (400/600/1000/1600)', () => {
    useKiriStore.setState((s) => ({
      save: {
        ...s.save,
        gold: 5000,
        shrinePityCount: 0,
        relics: {
          wooden_bell: { level: 5, shards: 0 },
          wind_fan: { level: 5, shards: 0 },
          amber_charm: { level: 5, shards: 0 },
          thunder_drum: { level: 5, shards: 0 },
          sakura_hairpin: { level: 5, shards: 0 },
          golden_toad: { level: 5, shards: 0 },
          phoenix_feather: { level: 5, shards: 0 },
          celestial_seal: { level: 5, shards: 0 },
        },
      },
    }));

    // rare (roll=0.1) -> 400 refund
    const spyRare = vi.spyOn(Math, 'random').mockReturnValue(0.1);
    const rareRes = useKiriStore.getState().summonShrineRelic(1, false);
    spyRare.mockRestore();
    expect(rareRes?.[0].rarity).toBe('rare');
    expect(rareRes?.[0].refundedGold).toBe(400);

    // epic (roll=0.7) -> 600 refund
    const spyEpic = vi.spyOn(Math, 'random').mockReturnValue(0.7);
    const epicRes = useKiriStore.getState().summonShrineRelic(1, false);
    spyEpic.mockRestore();
    expect(epicRes?.[0].rarity).toBe('epic');
    expect(epicRes?.[0].refundedGold).toBe(600);

    // legendary (roll=0.92) -> 1000 refund
    const spyLeg = vi.spyOn(Math, 'random').mockReturnValue(0.92);
    const legRes = useKiriStore.getState().summonShrineRelic(1, false);
    spyLeg.mockRestore();
    expect(legRes?.[0].rarity).toBe('legendary');
    expect(legRes?.[0].refundedGold).toBe(1000);

    // mythic (roll=0.99) -> 1600 refund
    const spyMythic = vi.spyOn(Math, 'random').mockReturnValue(0.99);
    const mythicRes = useKiriStore.getState().summonShrineRelic(1, false);
    spyMythic.mockRestore();
    expect(mythicRes?.[0].rarity).toBe('mythic');
    expect(mythicRes?.[0].refundedGold).toBe(1600);
  });

  it('scales daily bounty targets and gold rewards across bestHeight tiers', () => {
    const t1 = createDailyBounties(0);
    const t2 = createDailyBounties(250);
    const t3 = createDailyBounties(700);

    const sum = (list: typeof t1) => list.reduce((s, b) => s + b.rewardGold, 0);
    expect(sum(t1)).toBe(520);
    expect(sum(t2)).toBe(920);
    expect(sum(t3)).toBe(1500);
    expect(t3.map((b) => b.id)).toEqual(['b_slice', 'b_height', 'b_combo']);
  });

  it('ignores NaN/negative addGold and rolls stale daily bounties on refreshDailyStateIfNeeded and recordRun', () => {
    const startGold = useKiriStore.getState().save.gold;
    useKiriStore.getState().addGold(Number.NaN);
    useKiriStore.getState().addGold(-200);
    expect(useKiriStore.getState().save.gold).toBe(startGold);

    // Simulate yesterday's claimed bounties
    useKiriStore.setState((s) => ({
      save: {
        ...s.save,
        bestHeight: 650,
        bountyDate: '1999-01-01',
        bounties: s.save.bounties.map((b) => ({ ...b, claimed: true, progress: b.target })),
      },
    }));

    useKiriStore.getState().refreshDailyStateIfNeeded();
    const after = useKiriStore.getState().save;
    expect(after.bountyDate).not.toBe('1999-01-01');
    expect(after.bounties.every((b) => !b.claimed && b.progress === 0)).toBe(true);
    expect(after.bounties[0].target).toBe(75); // 650m tier

    // Also rolls safely inside recordRun when app wakes directly into a run
    useKiriStore.setState((s) => ({
      save: {
        ...s.save,
        bountyDate: '1999-01-02',
        bounties: s.save.bounties.map((b) => ({ ...b, claimed: true, progress: b.target })),
      },
    }));
    useKiriStore.getState().recordRun(makeHud({ slicedCount: 10 }));
    expect(useKiriStore.getState().save.bountyDate).not.toBe('1999-01-02');
    expect(useKiriStore.getState().save.bounties[0].progress).toBe(10);
    expect(useKiriStore.getState().save.bounties[0].claimed).toBe(false);

    // Rolls stale weekly league key cleanly on wake
    useKiriStore.setState((s) => ({
      save: {
        ...s.save,
        weeklyKey: '2020-W01',
        weeklyBestHeight: 888,
      },
    }));
    useKiriStore.getState().refreshDailyStateIfNeeded();
    expect(useKiriStore.getState().save.weeklyKey).toBe(getCurrentWeekKey());
    expect(useKiriStore.getState().save.weeklyBestHeight).toBe(0);
  });

  it('does not overwrite concurrent save mutations when syncStoreEntitlements resolves asynchronously', async () => {
    let resolveSync!: (val: Awaited<ReturnType<typeof iapAdapter.syncEntitlementsWithStore>>) => void;
    const syncSpy = vi.spyOn(iapAdapter, 'syncEntitlementsWithStore').mockImplementation(
      () =>
        new Promise((resolve) => {
          resolveSync = resolve;
        }),
    );

    try {
      const startGold = useKiriStore.getState().save.gold;
      const pending = useKiriStore.getState().syncStoreEntitlements();
      // Mutate save while async store sync is in flight
      useKiriStore.getState().addGold(777);
      resolveSync({
        authoritative: true,
        platform: 'ios',
        entitlements: {
          adsRemoved: true,
          starterBought: false,
          passVipActive: false,
          masterBundleBought: false,
        },
      });
      await pending;

      expect(useKiriStore.getState().save.adsRemoved).toBe(true);
      expect(useKiriStore.getState().save.gold).toBe(startGold + 777);
    } finally {
      syncSpy.mockRestore();
    }
  });

  it('blocks re-opening or re-granting already-owned non-consumable offers (including master_bundle overlapping entitlements)', async () => {
    useKiriStore.getState().openOffer('starter_ronin');
    await useKiriStore.getState().confirmOffer();
    expect(useKiriStore.getState().save.starterBought).toBe(true);
    const goldAfterFirst = useKiriStore.getState().save.gold;

    useKiriStore.getState().openOffer('starter_ronin');
    expect(useKiriStore.getState().offerModal).toBeNull();
    expect(useKiriStore.getState().save.gold).toBe(goldAfterFirst);

    useKiriStore.getState().openOffer('master_bundle');
    await useKiriStore.getState().confirmOffer();
    expect(useKiriStore.getState().save.adsRemoved).toBe(true);
    expect(useKiriStore.getState().save.passVipActive).toBe(true);
    expect(useKiriStore.getState().save.masterBundleBought).toBe(true);
    const goldAfterMaster = useKiriStore.getState().save.gold;

    useKiriStore.getState().openOffer('remove_ads');
    expect(useKiriStore.getState().offerModal).toBeNull();
    expect(useKiriStore.getState().save.gold).toBe(goldAfterMaster);

    useKiriStore.getState().openOffer('climb_pass_vip');
    expect(useKiriStore.getState().offerModal).toBeNull();
    expect(useKiriStore.getState().save.gold).toBe(goldAfterMaster);

    const starterOffer = iapAdapter.findStoreOffer('starter_ronin');
    expect(starterOffer).toBeDefined();
    useKiriStore.setState({ offerModal: starterOffer! });
    const result = await useKiriStore.getState().confirmOffer();
    expect(result).toBe(false);
    expect(useKiriStore.getState().offerModal).toBeNull();
    expect(useKiriStore.getState().save.gold).toBe(goldAfterMaster);
  });

  it('completeRewardAd and cancelRewardAd are idempotent when adOverlay is closed', () => {
    let calls = 0;
    useKiriStore.getState().requestRewardAd('보상', '설명', () => {
      calls += 1;
    });
    expect(useKiriStore.getState().adOverlay.open).toBe(true);

    useKiriStore.getState().completeRewardAd();
    useKiriStore.getState().completeRewardAd();
    expect(calls).toBe(1);
    expect(useKiriStore.getState().adOverlay.open).toBe(false);

    // Calling cancelRewardAd when already closed is a safe no-op
    useKiriStore.getState().cancelRewardAd();
    expect(useKiriStore.getState().adOverlay.open).toBe(false);
  });

  it('does not inflate Pass badge count with Home-only daily run chests', () => {
    const today = new Date();
    const todayKey = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
    useKiriStore.setState((s) => ({
      save: {
        ...s.save,
        lastCheckInDate: todayKey,
        claimedNewcomerSteps: ['nj_first_run'],
      },
    }));

    const beforeRun = useKiriStore.getState().getUnclaimedPassAndAchievementCount();
    useKiriStore.getState().recordRun(makeHud({ heightMeters: 5, slicedCount: 1, combo: 0, maxCombo: 0 }));
    const afterRun = useKiriStore.getState().getUnclaimedPassAndAchievementCount();
    // Home 1-run chest is now ready, so claiming it must NOT change the Pass badge count
    expect(useKiriStore.getState().claimDailyRunChest(1)).toBe(true);
    const afterClaim = useKiriStore.getState().getUnclaimedPassAndAchievementCount();
    expect(afterClaim).toBe(afterRun);
    expect(afterRun).toBe(beforeRun);
  });

  it('computeWeeklyRank and claimWeeklyLeagueReward agree on height ties broken by score', () => {
    const weekKey = getCurrentWeekKey();
    const rivals = getWeeklyRivals(weekKey);
    const sorted = [...rivals].sort(
      (a, b) => b.bestHeight - a.bestHeight || b.bestScore - a.bestScore,
    );
    const target = sorted[1];

    const lowerRank = computeWeeklyRank(weekKey, target.bestHeight, target.bestScore - 1);
    const higherRank = computeWeeklyRank(weekKey, target.bestHeight, target.bestScore + 1);
    expect(higherRank).toBeLessThan(lowerRank);

    useKiriStore.setState((s) => ({
      save: {
        ...s.save,
        weeklyKey: weekKey,
        weeklyClaimedKey: null,
        weeklyBestHeight: target.bestHeight,
        bestScore: target.bestScore - 1,
      },
    }));
    const expectedReward = getWeeklyLeagueReward(lowerRank, target.bestHeight).gold;
    expect(useKiriStore.getState().claimWeeklyLeagueReward()).toBe(expectedReward);
  });

  it('grantPreRunBoosterFree preserves already-armed paid booster by banking a consumable ticket', () => {
    const startGold = useKiriStore.getState().save.gold;
    const shieldCost = PRE_RUN_BOOSTERS.shield.goldCost;

    expect(useKiriStore.getState().togglePreRunBooster('shield')).toBe(true);
    expect(useKiriStore.getState().save.gold).toBe(startGold - shieldCost);
    expect(useKiriStore.getState().save.consumables?.shield ?? 0).toBe(0);

    // Granting free booster while already armed with gold should bank +1 ticket instead of wiping refund flag
    useKiriStore.getState().grantPreRunBoosterFree('shield');
    expect(useKiriStore.getState().save.consumables?.shield).toBe(1);
    expect(useKiriStore.getState().save.activeBoosters.shield).toBe(true);

    // Disarming must still refund the original gold
    expect(useKiriStore.getState().togglePreRunBooster('shield')).toBe(true);
    expect(useKiriStore.getState().save.gold).toBe(startGold);
    expect(useKiriStore.getState().save.consumables?.shield).toBe(1);
  });
});
