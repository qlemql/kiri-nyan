import { create } from 'zustand';
import {
  BLADES,
  CLIMB_PASS_TIERS,
  DAILY_CHECKIN_REWARDS,
  getTrainingCost,
  PRE_RUN_BOOSTERS,
  SAVE_KEY,
  TRAINING_META,
} from '@/constants/gameData';
import { slashAudio } from '@/services/audio/slashAudio';
import { haptics } from '@/services/haptics/haptics';
import {
  executePurchase,
  findStoreOffer,
  restorePurchases,
} from '@/services/monetization/iapAdapter';
import type {
  AppRoute,
  BladeId,
  DailyBounty,
  PlayerSave,
  PlayHudState,
  PreRunBoosterId,
  StoreOffer,
  StoreOfferId,
  TrainingKey,
} from '@/types';

const getTodayKey = (): string => {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
};

export const createDailyBounties = (): DailyBounty[] => [
  {
    id: 'b_slice',
    title: '등불 25회 베기',
    metric: 'sliced',
    target: 25,
    progress: 0,
    rewardGold: 160,
    claimed: false,
  },
  {
    id: 'b_height',
    title: '단일 출격 80m 도달',
    metric: 'height',
    target: 80,
    progress: 0,
    rewardGold: 220,
    claimed: false,
  },
  {
    id: 'b_combo',
    title: '5연쇄 일섬 달성',
    metric: 'combo',
    target: 5,
    progress: 0,
    rewardGold: 260,
    claimed: false,
  },
];

const createDefaultSave = (): PlayerSave => ({
  version: 2,
  gold: 250,
  bestHeight: 0,
  bestScore: 0,
  totalSliced: 0,
  totalBossesDefeated: 0,
  totalRuns: 0,
  runsSinceInterstitial: 0,
  training: {
    slashWidth: 0,
    focusTime: 0,
    goldBonus: 0,
  },
  ownedBlades: ['sakura'],
  equippedBlade: 'sakura',
  activeBoosters: {
    shield: false,
    headStart: false,
  },
  adsRemoved: false,
  starterBought: false,
  passVipActive: false,
  claimedFreePassTiers: [],
  claimedVipPassTiers: [],
  dailyStreak: 0,
  lastCheckInDate: null,
  bountyDate: getTodayKey(),
  bounties: createDailyBounties(),
  soundOn: true,
  hapticsOn: true,
});

const loadSave = (): PlayerSave => {
  const fallback = createDefaultSave();
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = window.localStorage.getItem(SAVE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<PlayerSave>;
    const today = getTodayKey();
    const isNewDay = parsed.bountyDate !== today;

    return {
      ...fallback,
      ...parsed,
      training: {
        ...fallback.training,
        ...(parsed.training ?? {}),
      },
      activeBoosters: {
        ...fallback.activeBoosters,
        ...(parsed.activeBoosters ?? {}),
      },
      ownedBlades: Array.isArray(parsed.ownedBlades) ? parsed.ownedBlades : fallback.ownedBlades,
      claimedFreePassTiers: Array.isArray(parsed.claimedFreePassTiers)
        ? parsed.claimedFreePassTiers
        : [],
      claimedVipPassTiers: Array.isArray(parsed.claimedVipPassTiers)
        ? parsed.claimedVipPassTiers
        : [],
      bountyDate: today,
      bounties: isNewDay || !Array.isArray(parsed.bounties) ? createDailyBounties() : parsed.bounties,
    };
  } catch {
    return fallback;
  }
};

const persistSave = (save: PlayerSave): void => {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(SAVE_KEY, JSON.stringify(save));
  } catch {
    // 스토리지 예외 무시
  }
};

interface AdOverlayState {
  open: boolean;
  title: string;
  desc: string;
  isInterstitial: boolean;
}

interface KiriStoreState {
  route: AppRoute;
  save: PlayerSave;
  adOverlay: AdOverlayState;
  adCallback: (() => void) | null;
  offerModal: StoreOffer | null;
  toast: string | null;

  goTo: (route: AppRoute) => void;
  showToast: (msg: string) => void;
  clearToast: () => void;

  toggleSound: () => void;
  toggleHaptics: () => void;

  upgradeTraining: (key: TrainingKey) => boolean;
  buyOrEquipBlade: (id: BladeId) => boolean;

  togglePreRunBooster: (id: PreRunBoosterId) => boolean;
  grantPreRunBoosterFree: (id: PreRunBoosterId) => void;
  consumeActiveBoosters: () => Record<PreRunBoosterId, boolean>;

  claimDailyCheckIn: () => boolean;
  claimBounty: (id: string) => boolean;
  claimPassTier: (tier: number, track: 'free' | 'vip') => boolean;

  recordRun: (hud: PlayHudState) => void;
  addGold: (amount: number) => void;

  requestRewardAd: (title: string, desc: string, onDone: () => void, isInterstitial?: boolean) => void;
  completeRewardAd: () => void;
  cancelRewardAd: () => void;

  openOffer: (id: StoreOfferId) => void;
  closeOffer: () => void;
  confirmOffer: () => Promise<boolean>;
  runRestorePurchases: () => Promise<void>;

  resetForTests: () => void;
}

const initialSave = loadSave();
slashAudio.setEnabled(initialSave.soundOn);
haptics.setEnabled(initialSave.hapticsOn);

export const useKiriStore = create<KiriStoreState>((set, get) => ({
  route: 'home',
  save: initialSave,
  adOverlay: { open: false, title: '', desc: '', isInterstitial: false },
  adCallback: null,
  offerModal: null,
  toast: null,

  goTo: (route) => set({ route }),
  showToast: (msg) => set({ toast: msg }),
  clearToast: () => set({ toast: null }),

  toggleSound: () => {
    const next = !get().save.soundOn;
    slashAudio.setEnabled(next);
    const nextSave: PlayerSave = { ...get().save, soundOn: next };
    persistSave(nextSave);
    set({ save: nextSave });
  },

  toggleHaptics: () => {
    const next = !get().save.hapticsOn;
    haptics.setEnabled(next);
    const nextSave: PlayerSave = { ...get().save, hapticsOn: next };
    persistSave(nextSave);
    set({ save: nextSave });
  },

  upgradeTraining: (key) => {
    const { save } = get();
    const lv = save.training[key];
    const meta = TRAINING_META[key];
    if (lv >= meta.maxLevel) return false;
    const cost = getTrainingCost(key, lv);
    if (save.gold < cost) {
      set({ toast: '냥이 부족합니다.' });
      return false;
    }

    const nextSave: PlayerSave = {
      ...save,
      gold: save.gold - cost,
      training: { ...save.training, [key]: lv + 1 },
    };
    persistSave(nextSave);
    slashAudio.playSakuraRush();
    haptics.light();
    set({ save: nextSave, toast: `${meta.name} 수련 Lv.${lv + 1}` });
    return true;
  },

  buyOrEquipBlade: (id) => {
    const { save } = get();
    const blade = BLADES[id];

    if (save.ownedBlades.includes(id)) {
      const nextSave: PlayerSave = { ...save, equippedBlade: id };
      persistSave(nextSave);
      slashAudio.playDashWhoosh();
      set({ save: nextSave, toast: `${blade.name} 장착 완료` });
      return true;
    }

    if (save.gold < blade.cost) {
      set({ toast: `냥이 ${blade.cost - save.gold}냥 부족합니다.` });
      return false;
    }

    const nextSave: PlayerSave = {
      ...save,
      gold: save.gold - blade.cost,
      ownedBlades: [...save.ownedBlades, id],
      equippedBlade: id,
    };
    persistSave(nextSave);
    slashAudio.playSakuraRush();
    haptics.success();
    set({ save: nextSave, toast: `${blade.name} 해금 및 장착` });
    return true;
  },

  togglePreRunBooster: (id) => {
    const { save } = get();
    const meta = PRE_RUN_BOOSTERS[id];

    if (save.activeBoosters[id]) {
      // 취소 시 냥 반환
      const nextSave: PlayerSave = {
        ...save,
        gold: save.gold + meta.goldCost,
        activeBoosters: { ...save.activeBoosters, [id]: false },
      };
      persistSave(nextSave);
      set({ save: nextSave, toast: `${meta.name} 해제 (냥 반환)` });
      return true;
    }

    if (save.gold < meta.goldCost) {
      return false;
    }

    const nextSave: PlayerSave = {
      ...save,
      gold: save.gold - meta.goldCost,
      activeBoosters: { ...save.activeBoosters, [id]: true },
    };
    persistSave(nextSave);
    slashAudio.playDashWhoosh();
    haptics.light();
    set({ save: nextSave, toast: `${meta.name} 장착 — 출격 시 자동 발동` });
    return true;
  },

  grantPreRunBoosterFree: (id) => {
    const { save } = get();
    const meta = PRE_RUN_BOOSTERS[id];
    const nextSave: PlayerSave = {
      ...save,
      activeBoosters: { ...save.activeBoosters, [id]: true },
    };
    persistSave(nextSave);
    slashAudio.playSakuraRush();
    set({ save: nextSave, toast: `무료 ${meta.name} 장착 완료` });
  },

  consumeActiveBoosters: () => {
    const { save } = get();
    const snapshot = { ...save.activeBoosters };
    if (snapshot.shield || snapshot.headStart) {
      const nextSave: PlayerSave = {
        ...save,
        activeBoosters: { shield: false, headStart: false },
      };
      persistSave(nextSave);
      set({ save: nextSave });
    }
    return snapshot;
  },

  claimDailyCheckIn: () => {
    const { save } = get();
    const today = getTodayKey();
    if (save.lastCheckInDate === today) return false;

    const reward = DAILY_CHECKIN_REWARDS[save.dailyStreak % DAILY_CHECKIN_REWARDS.length];
    const nextSave: PlayerSave = {
      ...save,
      gold: save.gold + reward,
      dailyStreak: save.dailyStreak + 1,
      lastCheckInDate: today,
    };
    persistSave(nextSave);
    slashAudio.playSakuraRush();
    haptics.success();
    set({ save: nextSave, toast: `출석 보상 수령 (+${reward}냥)` });
    return true;
  },

  claimBounty: (id) => {
    const { save } = get();
    const target = save.bounties.find((b) => b.id === id);
    if (!target || target.claimed || target.progress < target.target) return false;

    const nextBounties = save.bounties.map((b) =>
      b.id === id ? { ...b, claimed: true } : b,
    );
    const nextSave: PlayerSave = {
      ...save,
      gold: save.gold + target.rewardGold,
      bounties: nextBounties,
    };
    persistSave(nextSave);
    slashAudio.playSakuraRush();
    haptics.success();
    set({ save: nextSave, toast: `현상금 수령 (+${target.rewardGold}냥)` });
    return true;
  },

  claimPassTier: (tier, track) => {
    const { save } = get();
    const def = CLIMB_PASS_TIERS.find((t) => t.tier === tier);
    if (!def || save.bestHeight < def.requiredMeters) return false;

    if (track === 'free') {
      if (save.claimedFreePassTiers.includes(tier)) return false;
      const nextSave: PlayerSave = {
        ...save,
        gold: save.gold + def.freeGold,
        claimedFreePassTiers: [...save.claimedFreePassTiers, tier],
      };
      persistSave(nextSave);
      slashAudio.playSakuraRush();
      haptics.success();
      set({ save: nextSave, toast: `패스 무료 보상 +${def.freeGold}냥` });
      return true;
    }

    if (!save.passVipActive) {
      get().openOffer('climb_pass_vip');
      return false;
    }
    if (save.claimedVipPassTiers.includes(tier)) return false;

    const nextSave: PlayerSave = {
      ...save,
      gold: save.gold + def.vipGold,
      claimedVipPassTiers: [...save.claimedVipPassTiers, tier],
    };
    persistSave(nextSave);
    slashAudio.playSakuraRush();
    haptics.success();
    set({ save: nextSave, toast: `VIP 패스 보상 +${def.vipGold.toLocaleString()}냥` });
    return true;
  },

  recordRun: (hud) => {
    const { save } = get();
    const vipMult = save.passVipActive ? 1.2 : 1;
    const earned = Math.round(hud.goldEarned * vipMult);

    const updatedBounties = save.bounties.map((b) => {
      if (b.claimed) return b;
      if (b.metric === 'sliced') {
        return { ...b, progress: Math.min(b.target, b.progress + hud.slicedCount) };
      }
      if (b.metric === 'height') {
        return { ...b, progress: Math.min(b.target, Math.max(b.progress, hud.heightMeters)) };
      }
      if (b.metric === 'combo') {
        return { ...b, progress: Math.min(b.target, Math.max(b.progress, hud.maxCombo)) };
      }
      return { ...b, progress: Math.min(b.target, b.progress + hud.bossesDefeated) };
    });

    const nextSave: PlayerSave = {
      ...save,
      gold: save.gold + earned,
      bestHeight: Math.max(save.bestHeight, hud.heightMeters),
      bestScore: Math.max(save.bestScore, hud.score),
      totalSliced: save.totalSliced + hud.slicedCount,
      totalBossesDefeated: save.totalBossesDefeated + hud.bossesDefeated,
      totalRuns: save.totalRuns + 1,
      runsSinceInterstitial: save.runsSinceInterstitial + 1,
      bounties: updatedBounties,
    };
    persistSave(nextSave);
    set({ save: nextSave });
  },

  addGold: (amount) => {
    const { save } = get();
    const nextSave: PlayerSave = { ...save, gold: save.gold + amount };
    persistSave(nextSave);
    set({ save: nextSave });
  },

  requestRewardAd: (title, desc, onDone, isInterstitial = false) => {
    set({
      adOverlay: { open: true, title, desc, isInterstitial },
      adCallback: onDone,
    });
  },

  completeRewardAd: () => {
    const { adCallback, adOverlay, save } = get();
    if (adOverlay.isInterstitial) {
      const nextSave: PlayerSave = { ...save, runsSinceInterstitial: 0 };
      persistSave(nextSave);
      set({ save: nextSave });
    }
    set({
      adOverlay: { open: false, title: '', desc: '', isInterstitial: false },
      adCallback: null,
    });
    if (adCallback) adCallback();
  },

  cancelRewardAd: () => {
    set({
      adOverlay: { open: false, title: '', desc: '', isInterstitial: false },
      adCallback: null,
    });
  },

  openOffer: (id) => {
    const found = findStoreOffer(id) ?? null;
    if (!found) return;
    set({ offerModal: found });
  },

  closeOffer: () => set({ offerModal: null }),

  confirmOffer: async () => {
    const { offerModal, save } = get();
    if (!offerModal) return false;

    const receipt = await executePurchase(offerModal.id);
    if (!receipt.verified) return false;

    const nextBlades =
      offerModal.unlockBlade && !save.ownedBlades.includes(offerModal.unlockBlade)
        ? [...save.ownedBlades, offerModal.unlockBlade]
        : save.ownedBlades;

    const nextSave: PlayerSave = {
      ...save,
      gold: save.gold + (offerModal.gold ?? 0),
      ownedBlades: nextBlades,
      equippedBlade: offerModal.unlockBlade ?? save.equippedBlade,
      adsRemoved: save.adsRemoved || Boolean(offerModal.removesAds),
      starterBought: save.starterBought || offerModal.id === 'starter_ronin',
      passVipActive: save.passVipActive || Boolean(offerModal.unlocksPassVip),
    };
    persistSave(nextSave);
    slashAudio.playSakuraRush();
    haptics.success();
    set({
      save: nextSave,
      offerModal: null,
      toast: `${offerModal.name} 구매 완료`,
    });
    return true;
  },

  runRestorePurchases: async () => {
    const { save } = get();
    const res = await restorePurchases({
      adsRemoved: save.adsRemoved,
      starterBought: save.starterBought,
      passVipActive: save.passVipActive,
    });
    set({
      toast:
        res.restoredOfferIds.length > 0
          ? `구매 항목 ${res.restoredOfferIds.length}건을 복원했습니다.`
          : '복원할 영구 구매 내역이 없습니다.',
    });
  },

  resetForTests: () => {
    const fresh = createDefaultSave();
    persistSave(fresh);
    set({
      route: 'home',
      save: fresh,
      toast: null,
      offerModal: null,
    });
  },
}));
