import { beforeEach, describe, expect, it } from 'vitest';
import { shouldTriggerInterstitial } from '@/services/monetization/adAdapter';
import { useKiriStore } from '@/stores/useKiriStore';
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
    expect(useKiriStore.getState().upgradeTraining('slashWidth')).toBe(true);
    expect(useKiriStore.getState().save.training.slashWidth).toBe(1);
    expect(useKiriStore.getState().save.gold).toBe(before - 100);
    expect(useKiriStore.getState().toast).toContain('참격 범위 수련');
  });

  it('toggles pre-run shield booster (수호 부적) with gold and consumes it on run start', () => {
    const startGold = useKiriStore.getState().save.gold;
    expect(useKiriStore.getState().togglePreRunBooster('shield')).toBe(true);
    expect(useKiriStore.getState().save.activeBoosters.shield).toBe(true);
    expect(useKiriStore.getState().save.gold).toBe(startGold - 100);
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
});
