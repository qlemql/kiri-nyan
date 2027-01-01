import { create } from 'zustand';
import {
  ACHIEVEMENTS,
  BLADES,
  CAT_SKINS,
  CLIMB_PASS_TIERS,
  CONSUMABLE_BUNDLES,
  DAILY_CHECKIN_REWARDS,
  getTodayDailyChallenge,
  getTrainingCost,
  IDLE_GOLD_PER_HOUR,
  IDLE_MAX_HOURS,
  IDLE_MIN_GOLD,
  LUCKY_POUCH_COST,
  MAX_LUCKY_POUCH_PER_DAY,
  PRE_RUN_BOOSTERS,
  REVIVE_GOLD_COST,
  SAVE_KEY,
  TRAINING_META,
} from '@/constants/gameData';
import { slashAudio } from '@/services/audio/slashAudio';
import { haptics } from '@/services/haptics/haptics';
import {
  buildInterstitialAdRequest,
  buildRewardedAdRequest,
  isNativeStorePlatform,
  MAX_SHOP_FREE_GOLD_PER_DAY,
  showNativeInterstitialAd,
  showNativeRewardedAd,
  type AdPlatform,
  type RewardedPlacement,
} from '@/services/monetization/adAdapter';
import {
  executePurchase,
  fetchLocalizedStorePrices,
  findStoreOffer,
  restorePurchases,
  syncEntitlementsWithStore,
  type StorePriceInfo,
} from '@/services/monetization/iapAdapter';
import {
  getHeightBucket,
  setAnalyticsUserProperties,
  trackAdEvent,
  trackEvent,
  trackIapFailure,
  trackIapOfferView,
  trackIapPurchase,
  trackIapRefundRevoked,
  trackIapRestore,
  trackRunEnd,
  trackTutorialComplete,
  trackUnlockItem,
  trackUpgradeTraining,
} from '@/services/analytics/analytics';
import type {
  AchievementDef,
  AppRoute,
  BladeId,
  CatSkinId,
  ConsumableBundleDef,
  DailyBounty,
  PlayerSave,
  PlayHudState,
  PreRunBoosterId,
  StoreOffer,
  StoreOfferId,
  TrainingKey,
} from '@/types';

export const STARTER_OFFER_WINDOW_MS = 48 * 60 * 60 * 1000;
export const SHOP_FREE_GOLD_REWARD = 120;
const DEFAULT_EQUIPPED_TITLE = '🐾 수련생 냥';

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
    rewardGold: 120,
    claimed: false,
  },
  {
    id: 'b_height',
    title: '단일 출격 80m 도달',
    metric: 'height',
    target: 80,
    progress: 0,
    rewardGold: 180,
    claimed: false,
  },
  {
    id: 'b_combo',
    title: '5연쇄 일섬 달성',
    metric: 'combo',
    target: 5,
    progress: 0,
    rewardGold: 220,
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
  ownedSkins: ['classic'],
  equippedSkin: 'classic',
  consumables: {
    shield: 0,
    headStart: 0,
  },
  reviveTickets: 0,
  dailyFreeReviveDate: getTodayKey(),
  dailyFreeRevivesUsed: 0,
  dailyTrialBladeDate: getTodayKey(),
  dailyTrialBladeUsed: false,
  luckyPouchClaimsToday: 0,
  luckyPouchDate: getTodayKey(),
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
  lastActiveAt: Date.now(),
  claimedAchievements: [],
  equippedTitle: DEFAULT_EQUIPPED_TITLE,
  dailyChallengeDate: getTodayKey(),
  dailyChallengeBestMeters: 0,
  dailyChallengeClaimed: false,
  masterBundleBought: false,
  soundOn: true,
  bgmOn: true,
  hapticsOn: true,
});

interface PersistedMonetizationMeta {
  boosterPaidGold: Record<PreRunBoosterId, boolean>;
  boosterUsedTicket: Record<PreRunBoosterId, boolean>;
  shopFreeGoldClaimsToday: number;
  shopFreeGoldDate: string;
  starterOfferFirstSeenAt: number | null;
}

const createDefaultMeta = (): PersistedMonetizationMeta => ({
  boosterPaidGold: { shield: false, headStart: false },
  boosterUsedTicket: { shield: false, headStart: false },
  shopFreeGoldClaimsToday: 0,
  shopFreeGoldDate: getTodayKey(),
  starterOfferFirstSeenAt: null,
});

type StoredPayload = Partial<PlayerSave> & Partial<PersistedMonetizationMeta>;

const loadInitialData = (): { save: PlayerSave; meta: PersistedMonetizationMeta } => {
  const fallbackSave = createDefaultSave();
  const fallbackMeta = createDefaultMeta();
  if (typeof window === 'undefined') {
    return { save: fallbackSave, meta: fallbackMeta };
  }
  try {
    const raw = window.localStorage.getItem(SAVE_KEY);
    if (!raw) return { save: fallbackSave, meta: fallbackMeta };
    const parsed = JSON.parse(raw) as StoredPayload;
    const today = getTodayKey();
    const isNewDay = parsed.bountyDate !== today;
    const isNewShopDay = (parsed.shopFreeGoldDate ?? parsed.bountyDate) !== today;
    const isNewLuckyPouchDay = parsed.luckyPouchDate !== today;
    const isNewDailyChallengeDay = parsed.dailyChallengeDate !== today;
    const isNewFreeReviveDay = parsed.dailyFreeReviveDate !== today;
    const isNewTrialBladeDay = parsed.dailyTrialBladeDate !== today;

    const ownedSkins: CatSkinId[] =
      Array.isArray(parsed.ownedSkins) && parsed.ownedSkins.length > 0
        ? parsed.ownedSkins
        : ['classic'];
    const equippedSkin: CatSkinId =
      parsed.equippedSkin && parsed.equippedSkin in CAT_SKINS
        ? parsed.equippedSkin
        : 'classic';

    const save: PlayerSave = {
      ...fallbackSave,
      ...parsed,
      training: {
        ...fallbackSave.training,
        ...(parsed.training ?? {}),
      },
      activeBoosters: {
        ...fallbackSave.activeBoosters,
        ...(parsed.activeBoosters ?? {}),
      },
      ownedBlades: Array.isArray(parsed.ownedBlades) ? parsed.ownedBlades : fallbackSave.ownedBlades,
      ownedSkins,
      equippedSkin,
      consumables: {
        shield: Math.max(0, Number(parsed.consumables?.shield ?? 0)),
        headStart: Math.max(0, Number(parsed.consumables?.headStart ?? 0)),
      },
      reviveTickets: Math.max(0, Number(parsed.reviveTickets ?? 0)),
      dailyFreeReviveDate: today,
      dailyFreeRevivesUsed: isNewFreeReviveDay
        ? 0
        : Math.max(0, Number(parsed.dailyFreeRevivesUsed ?? 0)),
      dailyTrialBladeDate: today,
      dailyTrialBladeUsed: isNewTrialBladeDay ? false : Boolean(parsed.dailyTrialBladeUsed),
      luckyPouchClaimsToday: isNewLuckyPouchDay
        ? 0
        : Math.max(0, Number(parsed.luckyPouchClaimsToday ?? 0)),
      luckyPouchDate: today,
      claimedFreePassTiers: Array.isArray(parsed.claimedFreePassTiers)
        ? parsed.claimedFreePassTiers
        : [],
      claimedVipPassTiers: Array.isArray(parsed.claimedVipPassTiers)
        ? parsed.claimedVipPassTiers
        : [],
      bountyDate: today,
      bounties: isNewDay || !Array.isArray(parsed.bounties) ? createDailyBounties() : parsed.bounties,
      lastActiveAt:
        typeof parsed.lastActiveAt === 'number' && Number.isFinite(parsed.lastActiveAt)
          ? parsed.lastActiveAt
          : Date.now(),
      claimedAchievements: Array.isArray(parsed.claimedAchievements)
        ? parsed.claimedAchievements
        : [],
      equippedTitle:
        typeof parsed.equippedTitle === 'string' && parsed.equippedTitle.length > 0
          ? parsed.equippedTitle
          : DEFAULT_EQUIPPED_TITLE,
      dailyChallengeDate: today,
      dailyChallengeBestMeters: isNewDailyChallengeDay
        ? 0
        : Math.max(0, Number(parsed.dailyChallengeBestMeters ?? 0)),
      dailyChallengeClaimed: isNewDailyChallengeDay
        ? false
        : Boolean(parsed.dailyChallengeClaimed),
      masterBundleBought: Boolean(parsed.masterBundleBought),
      bgmOn: parsed.bgmOn ?? true,
    };

    const starterOfferFirstSeenAt =
      typeof parsed.starterOfferFirstSeenAt === 'number'
        ? parsed.starterOfferFirstSeenAt
        : save.totalRuns >= 2 && !save.starterBought
          ? Date.now()
          : null;

    const meta: PersistedMonetizationMeta = {
      boosterPaidGold: {
        shield: Boolean(parsed.boosterPaidGold?.shield),
        headStart: Boolean(parsed.boosterPaidGold?.headStart),
      },
      boosterUsedTicket: {
        shield: Boolean(parsed.boosterUsedTicket?.shield),
        headStart: Boolean(parsed.boosterUsedTicket?.headStart),
      },
      shopFreeGoldClaimsToday: isNewShopDay
        ? 0
        : Math.max(0, Number(parsed.shopFreeGoldClaimsToday ?? 0)),
      shopFreeGoldDate: today,
      starterOfferFirstSeenAt,
    };

    return { save, meta };
  } catch {
    return { save: fallbackSave, meta: fallbackMeta };
  }
};

const persistState = (save: PlayerSave, meta: PersistedMonetizationMeta): void => {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(SAVE_KEY, JSON.stringify({ ...save, ...meta }));
  } catch {
    // 스토리지 예외 무시
  }
};

interface AdOverlayState {
  open: boolean;
  title: string;
  desc: string;
  isInterstitial: boolean;
  placement?: RewardedPlacement;
  platform?: AdPlatform;
  adUnitId?: string | null;
}

interface KiriStoreState {
  route: AppRoute;
  save: PlayerSave;
  boosterPaidGold: Record<PreRunBoosterId, boolean>;
  boosterUsedTicket: Record<PreRunBoosterId, boolean>;
  shopFreeGoldClaimsToday: number;
  shopFreeGoldDate: string;
  trialBladeId: BladeId | null;
  activeDailyChallenge: boolean;
  starterOfferFirstSeenAt: number | null;
  lastInterstitialAt: number;
  watchedRewardedThisRun: boolean;
  adOverlay: AdOverlayState;
  adCallback: (() => void) | null;
  offerModal: StoreOffer | null;
  settingsOpen: boolean;
  tutorialOpen: boolean;
  rankingOpen: boolean;
  toast: string | null;
  iapPrices: Partial<Record<StoreOfferId, StorePriceInfo>>;
  iapPricesLoaded: boolean;
  iapBusy: boolean;

  goTo: (route: AppRoute) => void;
  setSettingsOpen: (open: boolean) => void;
  setTutorialOpen: (open: boolean) => void;
  setRankingOpen: (open: boolean) => void;
  setNickname: (name: string) => void;
  completeTutorial: () => void;
  showToast: (msg: string) => void;
  clearToast: () => void;

  toggleSound: () => void;
  toggleBgm: () => void;
  toggleHaptics: () => void;

  upgradeTraining: (key: TrainingKey) => boolean;
  buyOrEquipBlade: (id: BladeId) => boolean;
  buyOrEquipSkin: (id: CatSkinId) => void;
  buyConsumableBundle: (bundleId: ConsumableBundleDef['id']) => void;
  getRemainingLuckyPouchClaims: () => number;
  openLuckyPouch: () => { label: string } | null;
  grantTrialBlade: (id: BladeId) => void;
  consumeTrialBlade: () => BladeId | null;
  canUseDailyTrialBlade: () => boolean;
  claimDailyTrialBlade: (id: BladeId) => boolean;
  getDailyFreeRevivesRemaining: () => number;
  consumeRevive: () => 'free' | 'ticket' | 'gold' | null;

  togglePreRunBooster: (id: PreRunBoosterId) => boolean;
  grantPreRunBoosterFree: (id: PreRunBoosterId) => void;
  consumeActiveBoosters: () => Record<PreRunBoosterId, boolean>;

  canClaimShopFreeGold: () => boolean;
  getRemainingShopFreeGoldClaims: () => number;
  claimShopFreeGold: () => boolean;

  claimDailyCheckIn: (doubleReward?: boolean) => boolean;
  claimBounty: (id: string, doubleReward?: boolean) => boolean;
  claimPassTier: (tier: number, track: 'free' | 'vip') => boolean;

  getPendingIdleGold: (nowMs?: number) => { gold: number; minutes: number };
  claimIdleGold: (doubleReward?: boolean) => number;

  startDailyChallenge: () => void;
  clearDailyChallenge: () => void;
  claimDailyChallenge: (doubleReward?: boolean) => boolean;

  getAchievementProgress: (def: AchievementDef) => number;
  claimAchievement: (id: string) => boolean;
  equipTitle: (badgeTitle: string) => void;
  getUnclaimedPassAndAchievementCount: () => number;

  recordRun: (hud: PlayHudState) => void;
  addGold: (amount: number) => void;

  markInterstitialShown: () => void;
  resetRunAdFlags: () => void;

  requestRewardAd: (
    title: string,
    desc: string,
    onDone: () => void,
    isInterstitial?: boolean,
    placement?: RewardedPlacement,
  ) => void;
  completeRewardAd: () => void;
  cancelRewardAd: () => void;

  openOffer: (id: StoreOfferId) => void;
  closeOffer: () => void;
  confirmOffer: () => Promise<boolean>;
  runRestorePurchases: () => Promise<void>;
  loadStorePrices: () => Promise<void>;
  syncStoreEntitlements: () => Promise<void>;

  resetForTests: () => void;
}

const initialData = loadInitialData();
slashAudio.setEnabled(initialData.save.soundOn);
slashAudio.setBgmEnabled(initialData.save.bgmOn ?? true);
haptics.setEnabled(initialData.save.hapticsOn);

const extractMeta = (state: KiriStoreState): PersistedMonetizationMeta => ({
  boosterPaidGold: state.boosterPaidGold,
  boosterUsedTicket: state.boosterUsedTicket,
  shopFreeGoldClaimsToday: state.shopFreeGoldClaimsToday,
  shopFreeGoldDate: state.shopFreeGoldDate,
  starterOfferFirstSeenAt: state.starterOfferFirstSeenAt,
});

export const useKiriStore = create<KiriStoreState>((set, get) => ({
  route: 'home',
  save: initialData.save,
  boosterPaidGold: initialData.meta.boosterPaidGold,
  boosterUsedTicket: initialData.meta.boosterUsedTicket,
  shopFreeGoldClaimsToday: initialData.meta.shopFreeGoldClaimsToday,
  shopFreeGoldDate: initialData.meta.shopFreeGoldDate,
  trialBladeId: null,
  activeDailyChallenge: false,
  starterOfferFirstSeenAt: initialData.meta.starterOfferFirstSeenAt,
  lastInterstitialAt: 0,
  watchedRewardedThisRun: false,
  adOverlay: { open: false, title: '', desc: '', isInterstitial: false },
  adCallback: null,
  offerModal: null,
  settingsOpen: false,
  tutorialOpen: false,
  rankingOpen: false,
  toast: null,
  iapPrices: {},
  iapPricesLoaded: false,
  iapBusy: false,

  goTo: (route) => set({ route }),
  setSettingsOpen: (open) => set({ settingsOpen: open }),
  setTutorialOpen: (open) => set({ tutorialOpen: open }),
  setRankingOpen: (open) => set({ rankingOpen: open }),
  setNickname: (name) => {
    const state = get();
    const cleaned = name.trim().slice(0, 10) || '나의 검객';
    const nextSave: PlayerSave = { ...state.save, nickname: cleaned };
    persistState(nextSave, extractMeta(state));
    set({ save: nextSave, toast: `닉네임 '${cleaned}' 저장 완료` });
  },
  completeTutorial: () => {
    const state = get();
    if (!state.save.tutorialSeen) {
      const nextSave: PlayerSave = { ...state.save, tutorialSeen: true };
      persistState(nextSave, extractMeta(state));
      trackTutorialComplete(false);
      set({ save: nextSave, tutorialOpen: false });
    } else {
      set({ tutorialOpen: false });
    }
  },
  showToast: (msg) => set({ toast: msg }),
  clearToast: () => set({ toast: null }),

  toggleSound: () => {
    const state = get();
    const next = !state.save.soundOn;
    slashAudio.setEnabled(next);
    const nextSave: PlayerSave = { ...state.save, soundOn: next };
    persistState(nextSave, extractMeta(state));
    set({ save: nextSave });
  },

  toggleBgm: () => {
    const state = get();
    const next = !(state.save.bgmOn ?? true);
    slashAudio.setBgmEnabled(next);
    const nextSave: PlayerSave = { ...state.save, bgmOn: next };
    persistState(nextSave, extractMeta(state));
    set({ save: nextSave });
  },

  toggleHaptics: () => {
    const state = get();
    const next = !state.save.hapticsOn;
    haptics.setEnabled(next);
    const nextSave: PlayerSave = { ...state.save, hapticsOn: next };
    persistState(nextSave, extractMeta(state));
    set({ save: nextSave });
  },

  upgradeTraining: (key) => {
    const state = get();
    const { save } = state;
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
    persistState(nextSave, extractMeta(state));
    slashAudio.playSakuraRush();
    haptics.light();
    trackUpgradeTraining(key, lv + 1, cost);
    set({ save: nextSave, toast: `${meta.name} 수련 Lv.${lv + 1}` });
    return true;
  },

  buyOrEquipBlade: (id) => {
    const state = get();
    const { save } = state;
    const blade = BLADES[id];

    if (save.ownedBlades.includes(id)) {
      const nextSave: PlayerSave = { ...save, equippedBlade: id };
      persistState(nextSave, extractMeta(state));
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
    persistState(nextSave, extractMeta(state));
    slashAudio.playSakuraRush();
    haptics.success();
    trackUnlockItem('blade', id, blade.cost);
    set({
      save: nextSave,
      trialBladeId: state.trialBladeId === id ? null : state.trialBladeId,
      toast: `${blade.name} 해금 및 장착`,
    });
    return true;
  },

  buyOrEquipSkin: (id) => {
    const state = get();
    const { save } = state;
    const skin = CAT_SKINS[id];
    const ownedSkins = save.ownedSkins ?? ['classic'];

    if (ownedSkins.includes(id)) {
      const nextSave: PlayerSave = {
        ...save,
        ownedSkins,
        equippedSkin: id,
      };
      persistState(nextSave, extractMeta(state));
      slashAudio.playDashWhoosh();
      set({ save: nextSave, toast: `${skin.name} 복장 장착 완료` });
      return;
    }

    if (save.gold < skin.cost) {
      set({ toast: `냥이 ${skin.cost - save.gold}냥 부족합니다.` });
      return;
    }

    const nextSave: PlayerSave = {
      ...save,
      gold: save.gold - skin.cost,
      ownedSkins: [...ownedSkins, id],
      equippedSkin: id,
    };
    persistState(nextSave, extractMeta(state));
    slashAudio.playSakuraRush();
    haptics.success();
    trackUnlockItem('skin', id, skin.cost);
    set({
      save: nextSave,
      toast: `${skin.name} 구매 및 장착 완료`,
    });
  },

  buyConsumableBundle: (bundleId) => {
    const state = get();
    const { save } = state;
    const bundle = CONSUMABLE_BUNDLES.find((b) => b.id === bundleId);
    if (!bundle) return;

    if (save.gold < bundle.cost) {
      set({ toast: `냥이 ${bundle.cost - save.gold}냥 부족합니다.` });
      return;
    }

    if (bundle.boosterId === 'revive') {
      const nextTickets = (save.reviveTickets ?? 0) + bundle.count;
      const nextSave: PlayerSave = {
        ...save,
        gold: save.gold - bundle.cost,
        reviveTickets: nextTickets,
      };
      persistState(nextSave, extractMeta(state));
      slashAudio.playSakuraRush();
      haptics.success();
      set({
        save: nextSave,
        toast: `${bundle.name} 구매 완료 (부활권 ${nextTickets}장)`,
      });
      return;
    }

    const currentConsumables = save.consumables ?? { shield: 0, headStart: 0 };
    const nextCount = (currentConsumables[bundle.boosterId] ?? 0) + bundle.count;
    const nextSave: PlayerSave = {
      ...save,
      gold: save.gold - bundle.cost,
      consumables: {
        ...currentConsumables,
        [bundle.boosterId]: nextCount,
      },
    };
    persistState(nextSave, extractMeta(state));
    slashAudio.playSakuraRush();
    haptics.success();
    set({
      save: nextSave,
      toast: `${bundle.name} 구매 완료 (보유 ${nextCount}장)`,
    });
  },

  canUseDailyTrialBlade: () => {
    const { save } = get();
    const today = getTodayKey();
    if (save.dailyTrialBladeDate !== today) return true;
    return !save.dailyTrialBladeUsed;
  },

  claimDailyTrialBlade: (id) => {
    const state = get();
    const { save } = state;
    const today = getTodayKey();
    const used = save.dailyTrialBladeDate === today && Boolean(save.dailyTrialBladeUsed);
    if (used) {
      set({ toast: '오늘의 무료 명검 체험을 이미 사용했습니다.' });
      return false;
    }
    const blade = BLADES[id];
    const nextSave: PlayerSave = {
      ...save,
      dailyTrialBladeDate: today,
      dailyTrialBladeUsed: true,
    };
    persistState(nextSave, extractMeta(state));
    slashAudio.playSakuraRush();
    haptics.success();
    set({
      save: nextSave,
      trialBladeId: id,
      toast: `${blade.name} 무료 1판 체험 장착! 출격해 보세요`,
    });
    return true;
  },

  getDailyFreeRevivesRemaining: () => {
    const { save } = get();
    const today = getTodayKey();
    const maxDaily = save.passVipActive ? 2 : 1;
    const used = save.dailyFreeReviveDate === today ? (save.dailyFreeRevivesUsed ?? 0) : 0;
    return Math.max(0, maxDaily - used);
  },

  consumeRevive: () => {
    const state = get();
    const { save } = state;
    const today = getTodayKey();
    const maxDaily = save.passVipActive ? 2 : 1;
    const usedToday = save.dailyFreeReviveDate === today ? (save.dailyFreeRevivesUsed ?? 0) : 0;

    if (usedToday < maxDaily) {
      const nextSave: PlayerSave = {
        ...save,
        dailyFreeReviveDate: today,
        dailyFreeRevivesUsed: usedToday + 1,
      };
      persistState(nextSave, extractMeta(state));
      slashAudio.playSakuraRush();
      haptics.success();
      set({ save: nextSave, toast: '🌸 오늘의 무료 부활 발동!' });
      return 'free';
    }

    const tickets = save.reviveTickets ?? 0;
    if (tickets > 0) {
      const nextSave: PlayerSave = {
        ...save,
        reviveTickets: tickets - 1,
      };
      persistState(nextSave, extractMeta(state));
      slashAudio.playSakuraRush();
      haptics.success();
      set({ save: nextSave, toast: `🎟️ 부활권 사용! (남은 ${tickets - 1}장)` });
      return 'ticket';
    }

    if (save.gold >= REVIVE_GOLD_COST) {
      const nextSave: PlayerSave = {
        ...save,
        gold: save.gold - REVIVE_GOLD_COST,
      };
      persistState(nextSave, extractMeta(state));
      slashAudio.playSakuraRush();
      haptics.success();
      set({ save: nextSave, toast: `⚡ ${REVIVE_GOLD_COST}냥으로 천상 도약 부활!` });
      return 'gold';
    }

    set({ toast: `냥이 ${REVIVE_GOLD_COST - save.gold}냥 부족합니다.` });
    return null;
  },

  getRemainingLuckyPouchClaims: () => {
    const { save } = get();
    const today = getTodayKey();
    const used = save.luckyPouchDate === today ? (save.luckyPouchClaimsToday ?? 0) : 0;
    return Math.max(0, MAX_LUCKY_POUCH_PER_DAY - used);
  },

  openLuckyPouch: () => {
    const state = get();
    const { save } = state;
    const today = getTodayKey();
    const used = save.luckyPouchDate === today ? (save.luckyPouchClaimsToday ?? 0) : 0;

    if (used >= MAX_LUCKY_POUCH_PER_DAY) {
      set({ toast: '오늘의 행운 주머니 횟수를 모두 사용했습니다.' });
      return null;
    }

    if (save.gold < LUCKY_POUCH_COST) {
      set({ toast: `냥이 ${LUCKY_POUCH_COST - save.gold}냥 부족합니다.` });
      return null;
    }

    const currentConsumables = save.consumables ?? { shield: 0, headStart: 0 };
    const roll = Math.random();
    let label = '';
    let goldReward = 0;
    let shieldReward = 0;
    let headStartReward = 0;

    if (roll < 0.25) {
      label = '수호 부적 2장 + 250냥';
      shieldReward = 2;
      goldReward = 250;
    } else if (roll < 0.5) {
      label = '천상 출발 2장 + 250냥';
      headStartReward = 2;
      goldReward = 250;
    } else if (roll < 0.75) {
      label = '행운 800냥';
      goldReward = 800;
    } else if (roll < 0.9) {
      label = '대박 1,300냥!';
      goldReward = 1300;
    } else {
      label = '초대박 2,000냥 + 수호 부적 1장!';
      goldReward = 2000;
      shieldReward = 1;
    }

    const nextSave: PlayerSave = {
      ...save,
      gold: save.gold - LUCKY_POUCH_COST + goldReward,
      consumables: {
        shield: (currentConsumables.shield ?? 0) + shieldReward,
        headStart: (currentConsumables.headStart ?? 0) + headStartReward,
      },
      luckyPouchClaimsToday: used + 1,
      luckyPouchDate: today,
    };

    persistState(nextSave, extractMeta(state));
    slashAudio.playSakuraRush();
    haptics.success();
    set({
      save: nextSave,
      toast: `행운 주머니: ${label}`,
    });
    return { label };
  },

  grantTrialBlade: (id) => {
    const blade = BLADES[id];
    slashAudio.playSakuraRush();
    haptics.success();
    set({
      trialBladeId: id,
      toast: `${blade.name} 1판 체험 장착! 다음 출격에 적용됩니다`,
    });
  },

  consumeTrialBlade: () => {
    const current = get().trialBladeId;
    if (current !== null) {
      set({ trialBladeId: null });
    }
    return current;
  },

  togglePreRunBooster: (id) => {
    const state = get();
    const { save, boosterPaidGold, boosterUsedTicket } = state;
    const meta = PRE_RUN_BOOSTERS[id];
    const currentConsumables = save.consumables ?? { shield: 0, headStart: 0 };

    if (save.activeBoosters[id]) {
      const wasUsedTicket = boosterUsedTicket[id];
      const wasPaidWithGold = boosterPaidGold[id];
      const nextConsumables = wasUsedTicket
        ? {
            ...currentConsumables,
            [id]: (currentConsumables[id] ?? 0) + 1,
          }
        : currentConsumables;
      const nextSave: PlayerSave = {
        ...save,
        gold: !wasUsedTicket && wasPaidWithGold ? save.gold + meta.goldCost : save.gold,
        consumables: nextConsumables,
        activeBoosters: { ...save.activeBoosters, [id]: false },
      };
      const nextPaidGold: Record<PreRunBoosterId, boolean> = {
        ...boosterPaidGold,
        [id]: false,
      };
      const nextUsedTicket: Record<PreRunBoosterId, boolean> = {
        ...boosterUsedTicket,
        [id]: false,
      };
      persistState(nextSave, {
        ...extractMeta(state),
        boosterPaidGold: nextPaidGold,
        boosterUsedTicket: nextUsedTicket,
      });
      set({
        save: nextSave,
        boosterPaidGold: nextPaidGold,
        boosterUsedTicket: nextUsedTicket,
        toast: wasUsedTicket
          ? `${meta.name} 해제 (보유권 반환)`
          : wasPaidWithGold
            ? `${meta.name} 해제 (냥 반환)`
            : `${meta.name} 해제`,
      });
      return true;
    }

    const ownedTickets = currentConsumables[id] ?? 0;
    if (ownedTickets > 0) {
      const nextSave: PlayerSave = {
        ...save,
        consumables: {
          ...currentConsumables,
          [id]: ownedTickets - 1,
        },
        activeBoosters: { ...save.activeBoosters, [id]: true },
      };
      const nextPaidGold: Record<PreRunBoosterId, boolean> = {
        ...boosterPaidGold,
        [id]: false,
      };
      const nextUsedTicket: Record<PreRunBoosterId, boolean> = {
        ...boosterUsedTicket,
        [id]: true,
      };
      persistState(nextSave, {
        ...extractMeta(state),
        boosterPaidGold: nextPaidGold,
        boosterUsedTicket: nextUsedTicket,
      });
      slashAudio.playDashWhoosh();
      haptics.light();
      set({
        save: nextSave,
        boosterPaidGold: nextPaidGold,
        boosterUsedTicket: nextUsedTicket,
        toast: `${meta.name} 보유권 장착 — 출격 시 자동 발동`,
      });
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
    const nextPaidGold: Record<PreRunBoosterId, boolean> = {
      ...boosterPaidGold,
      [id]: true,
    };
    const nextUsedTicket: Record<PreRunBoosterId, boolean> = {
      ...boosterUsedTicket,
      [id]: false,
    };
    persistState(nextSave, {
      ...extractMeta(state),
      boosterPaidGold: nextPaidGold,
      boosterUsedTicket: nextUsedTicket,
    });
    slashAudio.playDashWhoosh();
    haptics.light();
    set({
      save: nextSave,
      boosterPaidGold: nextPaidGold,
      boosterUsedTicket: nextUsedTicket,
      toast: `${meta.name} 장착 — 출격 시 자동 발동`,
    });
    return true;
  },

  grantPreRunBoosterFree: (id) => {
    const state = get();
    const { save, boosterPaidGold, boosterUsedTicket } = state;
    const meta = PRE_RUN_BOOSTERS[id];
    const nextSave: PlayerSave = {
      ...save,
      activeBoosters: { ...save.activeBoosters, [id]: true },
    };
    const nextPaidGold: Record<PreRunBoosterId, boolean> = {
      ...boosterPaidGold,
      [id]: false,
    };
    const nextUsedTicket: Record<PreRunBoosterId, boolean> = {
      ...boosterUsedTicket,
      [id]: false,
    };
    persistState(nextSave, {
      ...extractMeta(state),
      boosterPaidGold: nextPaidGold,
      boosterUsedTicket: nextUsedTicket,
    });
    slashAudio.playSakuraRush();
    set({
      save: nextSave,
      boosterPaidGold: nextPaidGold,
      boosterUsedTicket: nextUsedTicket,
      toast: `무료 ${meta.name} 장착 완료`,
    });
  },

  consumeActiveBoosters: () => {
    const state = get();
    const { save } = state;
    const snapshot = { ...save.activeBoosters };
    const resetFlags: Record<PreRunBoosterId, boolean> = {
      shield: false,
      headStart: false,
    };
    if (snapshot.shield || snapshot.headStart) {
      const nextSave: PlayerSave = {
        ...save,
        activeBoosters: { shield: false, headStart: false },
      };
      persistState(nextSave, {
        ...extractMeta(state),
        boosterPaidGold: resetFlags,
        boosterUsedTicket: resetFlags,
      });
      set({
        save: nextSave,
        boosterPaidGold: resetFlags,
        boosterUsedTicket: resetFlags,
        watchedRewardedThisRun: false,
      });
    } else {
      set({
        boosterUsedTicket: resetFlags,
        watchedRewardedThisRun: false,
      });
    }
    return snapshot;
  },

  canClaimShopFreeGold: () => {
    const state = get();
    const today = getTodayKey();
    const claims = state.shopFreeGoldDate === today ? state.shopFreeGoldClaimsToday : 0;
    return claims < MAX_SHOP_FREE_GOLD_PER_DAY;
  },

  getRemainingShopFreeGoldClaims: () => {
    const state = get();
    const today = getTodayKey();
    const claims = state.shopFreeGoldDate === today ? state.shopFreeGoldClaimsToday : 0;
    return Math.max(0, MAX_SHOP_FREE_GOLD_PER_DAY - claims);
  },

  claimShopFreeGold: () => {
    const state = get();
    const today = getTodayKey();
    const currentClaims = state.shopFreeGoldDate === today ? state.shopFreeGoldClaimsToday : 0;
    if (currentClaims >= MAX_SHOP_FREE_GOLD_PER_DAY) {
      set({ toast: '오늘 무료 냥 수령 횟수를 모두 사용했습니다.' });
      return false;
    }

    const nextClaims = currentClaims + 1;
    const nextSave: PlayerSave = {
      ...state.save,
      gold: state.save.gold + SHOP_FREE_GOLD_REWARD,
    };
    const nextMeta: PersistedMonetizationMeta = {
      ...extractMeta(state),
      shopFreeGoldClaimsToday: nextClaims,
      shopFreeGoldDate: today,
    };
    persistState(nextSave, nextMeta);
    slashAudio.playSakuraRush();
    haptics.success();
    set({
      save: nextSave,
      shopFreeGoldClaimsToday: nextClaims,
      shopFreeGoldDate: today,
      toast: `${SHOP_FREE_GOLD_REWARD}냥 지급 완료 (${MAX_SHOP_FREE_GOLD_PER_DAY - nextClaims}/${MAX_SHOP_FREE_GOLD_PER_DAY}회 남음)`,
    });
    return true;
  },

  claimDailyCheckIn: (doubleReward = false) => {
    const state = get();
    const { save } = state;
    const today = getTodayKey();
    if (save.lastCheckInDate === today) return false;

    const baseReward = DAILY_CHECKIN_REWARDS[save.dailyStreak % DAILY_CHECKIN_REWARDS.length];
    const finalReward = doubleReward ? baseReward * 2 : baseReward;
    const nextSave: PlayerSave = {
      ...save,
      gold: save.gold + finalReward,
      dailyStreak: save.dailyStreak + 1,
      lastCheckInDate: today,
    };
    persistState(nextSave, extractMeta(state));
    slashAudio.playSakuraRush();
    haptics.success();
    trackEvent('daily_checkin_claim', {
      streak: nextSave.dailyStreak,
      doubled: doubleReward,
      gold_reward: finalReward,
    });
    set({
      save: nextSave,
      toast: doubleReward
        ? `출석 보상 2배 수령 (+${finalReward}냥)`
        : `출석 보상 수령 (+${finalReward}냥)`,
    });
    return true;
  },

  claimBounty: (id, doubleReward = false) => {
    const state = get();
    const { save } = state;
    const target = save.bounties.find((b) => b.id === id);
    if (!target || target.claimed || target.progress < target.target) return false;

    const finalReward = doubleReward ? target.rewardGold * 2 : target.rewardGold;
    const nextBounties = save.bounties.map((b) =>
      b.id === id ? { ...b, claimed: true } : b,
    );
    const nextSave: PlayerSave = {
      ...save,
      gold: save.gold + finalReward,
      bounties: nextBounties,
    };
    persistState(nextSave, extractMeta(state));
    slashAudio.playSakuraRush();
    haptics.success();
    set({
      save: nextSave,
      toast: doubleReward
        ? `현상금 2배 수령 (+${finalReward}냥)`
        : `현상금 수령 (+${finalReward}냥)`,
    });
    return true;
  },

  claimPassTier: (tier, track) => {
    const state = get();
    const { save } = state;
    const def = CLIMB_PASS_TIERS.find((t) => t.tier === tier);
    if (!def || save.bestHeight < def.requiredMeters) return false;

    if (track === 'free') {
      if (save.claimedFreePassTiers.includes(tier)) return false;
      const nextSave: PlayerSave = {
        ...save,
        gold: save.gold + def.freeGold,
        claimedFreePassTiers: [...save.claimedFreePassTiers, tier],
      };
      persistState(nextSave, extractMeta(state));
      slashAudio.playSakuraRush();
      haptics.success();
      trackEvent('pass_tier_claim', { tier, track: 'free', gold_reward: def.freeGold });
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
    persistState(nextSave, extractMeta(state));
    slashAudio.playSakuraRush();
    haptics.success();
    trackEvent('pass_tier_claim', { tier, track: 'vip', gold_reward: def.vipGold });
    set({ save: nextSave, toast: `VIP 패스 보상 +${def.vipGold.toLocaleString()}냥` });
    return true;
  },

  getPendingIdleGold: (nowMs = Date.now()) => {
    const { save } = get();
    const lastActiveAt = save.lastActiveAt ?? nowMs;
    const elapsedMs = Math.max(0, nowMs - lastActiveAt);
    const rawMinutes = Math.floor(elapsedMs / 60_000);
    const minutes = Math.min(IDLE_MAX_HOURS * 60, rawMinutes);
    const gold = Math.floor((minutes / 60) * IDLE_GOLD_PER_HOUR);
    return { gold, minutes };
  },

  claimIdleGold: (doubleReward = false) => {
    const state = get();
    const nowMs = Date.now();
    const { gold } = state.getPendingIdleGold(nowMs);
    if (gold < IDLE_MIN_GOLD) return 0;

    const effectiveDouble = doubleReward || state.save.adsRemoved;
    const awarded = effectiveDouble ? gold * 2 : gold;
    const nextSave: PlayerSave = {
      ...state.save,
      gold: state.save.gold + awarded,
      lastActiveAt: nowMs,
    };
    persistState(nextSave, extractMeta(state));
    slashAudio.playSakuraRush();
    haptics.success();
    set({
      save: nextSave,
      toast: effectiveDouble
        ? `방치 수련 2배 수령 (+${awarded.toLocaleString()}냥)`
        : `방치 수련 보상 수령 (+${awarded.toLocaleString()}냥)`,
    });
    return awarded;
  },

  startDailyChallenge: () => {
    set({ activeDailyChallenge: true, route: 'play' });
  },

  clearDailyChallenge: () => {
    set({ activeDailyChallenge: false });
  },

  claimDailyChallenge: (doubleReward = false) => {
    const state = get();
    const { save } = state;
    const today = getTodayKey();
    const challenge = getTodayDailyChallenge(today);
    const isSameDay = save.dailyChallengeDate === today;
    const bestMeters = isSameDay ? (save.dailyChallengeBestMeters ?? 0) : 0;
    const alreadyClaimed = isSameDay && Boolean(save.dailyChallengeClaimed);

    if (bestMeters < challenge.targetMeters || alreadyClaimed) return false;

    const goldReward = (doubleReward ? 2 : 1) * challenge.rewardGold;
    const currentConsumables = save.consumables ?? { shield: 0, headStart: 0 };
    const nextSave: PlayerSave = {
      ...save,
      gold: save.gold + goldReward,
      consumables: {
        ...currentConsumables,
        shield: (currentConsumables.shield ?? 0) + challenge.rewardShieldTickets,
      },
      dailyChallengeDate: today,
      dailyChallengeBestMeters: bestMeters,
      dailyChallengeClaimed: true,
    };
    persistState(nextSave, extractMeta(state));
    slashAudio.playSakuraRush();
    haptics.success();
    set({
      save: nextSave,
      toast: doubleReward
        ? `일일 시련 2배 보상 (+${goldReward.toLocaleString()}냥 · 수호 부적 +${challenge.rewardShieldTickets})`
        : `일일 시련 보상 수령 (+${goldReward.toLocaleString()}냥 · 수호 부적 +${challenge.rewardShieldTickets})`,
    });
    return true;
  },

  getAchievementProgress: (def) => {
    const { save } = get();
    switch (def.metric) {
      case 'bestHeight':
        return save.bestHeight;
      case 'totalSliced':
        return save.totalSliced;
      case 'totalBossesDefeated':
        return save.totalBossesDefeated;
      case 'ownedBlades':
        return save.ownedBlades.length;
      case 'ownedSkins':
        return (save.ownedSkins ?? ['classic']).length;
      case 'totalRuns':
        return save.totalRuns;
    }
  },

  claimAchievement: (id) => {
    const state = get();
    const { save } = state;
    const def = ACHIEVEMENTS.find((a) => a.id === id);
    if (!def) return false;

    const claimed = save.claimedAchievements ?? [];
    if (claimed.includes(id)) return false;

    const progress = state.getAchievementProgress(def);
    if (progress < def.target) return false;

    const currentTitle = save.equippedTitle ?? DEFAULT_EQUIPPED_TITLE;
    const nextTitle = currentTitle === DEFAULT_EQUIPPED_TITLE ? def.badgeTitle : currentTitle;
    const nextSave: PlayerSave = {
      ...save,
      gold: save.gold + def.rewardGold,
      claimedAchievements: [...claimed, id],
      equippedTitle: nextTitle,
    };
    persistState(nextSave, extractMeta(state));
    slashAudio.playSakuraRush();
    haptics.success();
    set({
      save: nextSave,
      toast: `업적 달성: ${def.title} (+${def.rewardGold.toLocaleString()}냥)`,
    });
    return true;
  },

  equipTitle: (badgeTitle) => {
    const state = get();
    const nextSave: PlayerSave = {
      ...state.save,
      equippedTitle: badgeTitle,
    };
    persistState(nextSave, extractMeta(state));
    slashAudio.playDashWhoosh();
    set({
      save: nextSave,
      toast: `칭호 장착: ${badgeTitle}`,
    });
  },

  getUnclaimedPassAndAchievementCount: () => {
    const state = get();
    const { save } = state;
    const today = getTodayKey();
    const claimedAchievements = save.claimedAchievements ?? [];

    let count = 0;

    for (const tier of CLIMB_PASS_TIERS) {
      if (save.bestHeight >= tier.requiredMeters) {
        if (!save.claimedFreePassTiers.includes(tier.tier)) {
          count += 1;
        }
        if (save.passVipActive && !save.claimedVipPassTiers.includes(tier.tier)) {
          count += 1;
        }
      }
    }

    for (const bounty of save.bounties) {
      if (!bounty.claimed && bounty.progress >= bounty.target) {
        count += 1;
      }
    }

    for (const ach of ACHIEVEMENTS) {
      if (!claimedAchievements.includes(ach.id) && state.getAchievementProgress(ach) >= ach.target) {
        count += 1;
      }
    }

    if (save.lastCheckInDate !== today) {
      count += 1;
    }

    const challenge = getTodayDailyChallenge(today);
    const isSameChallengeDay = save.dailyChallengeDate === today;
    const challengeBest = isSameChallengeDay ? (save.dailyChallengeBestMeters ?? 0) : 0;
    const challengeClaimed = isSameChallengeDay && Boolean(save.dailyChallengeClaimed);
    if (!challengeClaimed && challengeBest >= challenge.targetMeters) {
      count += 1;
    }

    return count;
  },

  recordRun: (hud) => {
    const state = get();
    const { save } = state;
    const today = getTodayKey();
    const vipMult = save.passVipActive ? 1.2 : 1;
    const blessingMult = save.adsRemoved ? 2 : 1;
    const earned = Math.round(hud.goldEarned * vipMult * blessingMult);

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

    const isNewChallengeDay = save.dailyChallengeDate !== today;
    const prevChallengeBest = isNewChallengeDay ? 0 : (save.dailyChallengeBestMeters ?? 0);
    const nextChallengeBest = state.activeDailyChallenge
      ? Math.max(prevChallengeBest, hud.heightMeters)
      : prevChallengeBest;
    const nextChallengeClaimed = isNewChallengeDay ? false : Boolean(save.dailyChallengeClaimed);

    const nextTotalRuns = save.totalRuns + 1;
    const nextStarterFirstSeen =
      state.starterOfferFirstSeenAt ??
      (nextTotalRuns >= 2 && !save.starterBought ? Date.now() : null);

    const nextSave: PlayerSave = {
      ...save,
      gold: save.gold + earned,
      bestHeight: Math.max(save.bestHeight, hud.heightMeters),
      bestScore: Math.max(save.bestScore, hud.score),
      totalSliced: save.totalSliced + hud.slicedCount,
      totalBossesDefeated: save.totalBossesDefeated + hud.bossesDefeated,
      totalRuns: nextTotalRuns,
      runsSinceInterstitial: save.runsSinceInterstitial + 1,
      bounties: updatedBounties,
      lastActiveAt: Date.now(),
      dailyChallengeDate: today,
      dailyChallengeBestMeters: nextChallengeBest,
      dailyChallengeClaimed: nextChallengeClaimed,
    };
    persistState(nextSave, {
      ...extractMeta(state),
      starterOfferFirstSeenAt: nextStarterFirstSeen,
    });
    trackRunEnd({
      runNumber: nextTotalRuns,
      heightMeters: hud.heightMeters,
      score: hud.score,
      goldEarned: earned,
      maxCombo: hud.maxCombo,
      bossesDefeated: hud.bossesDefeated,
      deathReason: hud.deathReason ?? 'unknown',
      isNewBest: hud.heightMeters > save.bestHeight,
    });
    setAnalyticsUserProperties({
      best_height_bucket: getHeightBucket(nextSave.bestHeight),
      total_runs: nextTotalRuns,
      is_payer:
        nextSave.adsRemoved ||
        nextSave.starterBought ||
        nextSave.passVipActive ||
        Boolean(nextSave.masterBundleBought),
    });
    set({
      save: nextSave,
      starterOfferFirstSeenAt: nextStarterFirstSeen,
    });
  },

  addGold: (amount) => {
    const state = get();
    const nextSave: PlayerSave = { ...state.save, gold: state.save.gold + amount };
    persistState(nextSave, extractMeta(state));
    set({ save: nextSave });
  },

  markInterstitialShown: () => {
    const state = get();
    const nextSave: PlayerSave = { ...state.save, runsSinceInterstitial: 0 };
    persistState(nextSave, extractMeta(state));
    set({
      save: nextSave,
      lastInterstitialAt: Date.now(),
    });
  },

  resetRunAdFlags: () => {
    set({ watchedRewardedThisRun: false });
  },

  requestRewardAd: (title, desc, onDone, isInterstitial = false, placement = 'double_gold') => {
    const adType = isInterstitial ? 'interstitial' : 'rewarded';
    const adPlacement = isInterstitial ? 'between_runs' : placement;
    trackAdEvent('requested', adType, adPlacement);

    const req = isInterstitial
      ? buildInterstitialAdRequest()
      : buildRewardedAdRequest(placement);

    if (isNativeStorePlatform()) {
      void (async () => {
        const res = isInterstitial
          ? await showNativeInterstitialAd()
          : await showNativeRewardedAd(placement);

        if (isInterstitial) {
          if (res.shown) {
            trackAdEvent('completed', 'interstitial', adPlacement);
            get().markInterstitialShown();
          } else {
            trackAdEvent('failed', 'interstitial', adPlacement, res.offline ? 'offline' : 'not_shown');
          }
          onDone();
          return;
        }

        if (res.busy) {
          trackAdEvent('failed', 'rewarded', adPlacement, 'busy');
          return;
        }
        if (res.offline) {
          trackAdEvent('failed', 'rewarded', adPlacement, 'offline');
          set({ toast: '인터넷 연결을 확인한 뒤 다시 시도해 주세요.' });
          return;
        }

        if (res.rewarded) {
          trackAdEvent('completed', 'rewarded', adPlacement);
          set({ watchedRewardedThisRun: true });
          onDone();
        } else if (import.meta.env.VITE_ADMOB_TEST_MODE !== 'false') {
          // 테스트 빌드(AdMob 미연동/오프라인)에서는 프리뷰 모달로 안전하게 폴백
          set({
            adOverlay: {
              open: true,
              title,
              desc,
              isInterstitial: false,
              placement,
              platform: req.platform,
              adUnitId: req.adUnitId,
            },
            adCallback: onDone,
          });
        } else {
          trackAdEvent('failed', 'rewarded', adPlacement, 'load_failed');
          set({ toast: '광고를 불러오지 못했습니다. 잠시 후 다시 시도해 주세요.' });
        }
      })();
      return;
    }

    set({
      adOverlay: {
        open: true,
        title,
        desc,
        isInterstitial,
        placement: isInterstitial ? undefined : placement,
        platform: req.platform,
        adUnitId: req.adUnitId,
      },
      adCallback: onDone,
    });
  },

  completeRewardAd: () => {
    const state = get();
    const { adCallback, adOverlay } = state;
    trackAdEvent(
      'completed',
      adOverlay.isInterstitial ? 'interstitial' : 'rewarded',
      adOverlay.placement ?? 'between_runs',
    );
    if (adOverlay.isInterstitial) {
      get().markInterstitialShown();
    } else {
      set({ watchedRewardedThisRun: true });
    }
    set({
      adOverlay: { open: false, title: '', desc: '', isInterstitial: false },
      adCallback: null,
    });
    if (adCallback) adCallback();
  },

  cancelRewardAd: () => {
    const { adOverlay } = get();
    trackAdEvent(
      'failed',
      adOverlay.isInterstitial ? 'interstitial' : 'rewarded',
      adOverlay.placement ?? 'between_runs',
      'cancelled',
    );
    set({
      adOverlay: { open: false, title: '', desc: '', isInterstitial: false },
      adCallback: null,
    });
  },

  openOffer: (id) => {
    const found = findStoreOffer(id) ?? null;
    if (!found) return;
    trackIapOfferView(found.id, found.priceLabel);
    set({ offerModal: found });
  },

  closeOffer: () => {
    if (get().iapBusy) return;
    set({ offerModal: null });
  },

  loadStorePrices: async () => {
    const prices = await fetchLocalizedStorePrices();
    set({ iapPrices: prices, iapPricesLoaded: true });
  },

  syncStoreEntitlements: async () => {
    const state = get();
    const { save } = state;
    const res = await syncEntitlementsWithStore({
      adsRemoved: save.adsRemoved,
      starterBought: save.starterBought,
      passVipActive: save.passVipActive,
      masterBundleBought: Boolean(save.masterBundleBought),
    });

    if (!res.authoritative) return;

    const changed =
      save.adsRemoved !== res.entitlements.adsRemoved ||
      save.starterBought !== res.entitlements.starterBought ||
      save.passVipActive !== res.entitlements.passVipActive ||
      Boolean(save.masterBundleBought) !== res.entitlements.masterBundleBought;

    if (!changed) return;

    const revoked: string[] = [];
    if (save.adsRemoved && !res.entitlements.adsRemoved) revoked.push('remove_ads');
    if (save.starterBought && !res.entitlements.starterBought) revoked.push('starter_ronin');
    if (save.passVipActive && !res.entitlements.passVipActive) revoked.push('climb_pass_vip');
    if (save.masterBundleBought && !res.entitlements.masterBundleBought) {
      revoked.push('master_bundle');
    }
    trackIapRefundRevoked(revoked);

    const nextBlades =
      res.entitlements.starterBought && !save.ownedBlades.includes('gold_dragon')
        ? [...save.ownedBlades, 'gold_dragon' as BladeId]
        : save.ownedBlades;

    const currentSkins = save.ownedSkins ?? ['classic'];
    const nextSkins =
      res.entitlements.masterBundleBought && !currentSkins.includes('shadow')
        ? [...currentSkins, 'shadow' as CatSkinId]
        : currentSkins;

    const nextSave: PlayerSave = {
      ...save,
      ownedBlades: nextBlades,
      ownedSkins: nextSkins,
      adsRemoved: res.entitlements.adsRemoved,
      starterBought: res.entitlements.starterBought,
      passVipActive: res.entitlements.passVipActive,
      masterBundleBought: res.entitlements.masterBundleBought,
    };

    persistState(nextSave, extractMeta(state));
    set({ save: nextSave });
  },

  confirmOffer: async () => {
    const state = get();
    const { offerModal, iapBusy } = state;
    if (!offerModal || iapBusy) return false;

    set({ iapBusy: true });
    try {
      const receipt = await executePurchase(offerModal.id);
      if (!receipt.verified) {
        trackIapFailure(offerModal.id, receipt.errorCode ?? (receipt.cancelled ? 'cancelled' : 'unknown'));
        set({
          offerModal: null,
          toast:
            receipt.errorMessage ??
            (receipt.cancelled
              ? '결제가 취소되었습니다.'
              : '스토어 상품을 불러오지 못했습니다.'),
        });
        return false;
      }

      const priceInfo = get().iapPrices[offerModal.id];
      trackIapPurchase({
        transactionId: receipt.transactionId,
        offerId: offerModal.id,
        productId: receipt.productId,
        priceLabel: priceInfo?.priceString || offerModal.priceLabel,
        currencyCode: priceInfo?.currencyCode,
      });

      const latestSave = get().save;
      const nextBlades =
        offerModal.unlockBlade && !latestSave.ownedBlades.includes(offerModal.unlockBlade)
          ? [...latestSave.ownedBlades, offerModal.unlockBlade]
          : latestSave.ownedBlades;

      const currentSkins = latestSave.ownedSkins ?? ['classic'];
      const nextSkins =
        offerModal.unlockSkin && !currentSkins.includes(offerModal.unlockSkin)
          ? [...currentSkins, offerModal.unlockSkin]
          : currentSkins;

      const isMasterBundle = offerModal.id === 'master_bundle';

      const nextSave: PlayerSave = {
        ...latestSave,
        gold: latestSave.gold + (offerModal.gold ?? 0),
        reviveTickets: (latestSave.reviveTickets ?? 0) + (offerModal.reviveTickets ?? 0),
        ownedBlades: nextBlades,
        equippedBlade: offerModal.unlockBlade ?? latestSave.equippedBlade,
        ownedSkins: nextSkins,
        equippedSkin: offerModal.unlockSkin ?? latestSave.equippedSkin ?? 'classic',
        adsRemoved:
          latestSave.adsRemoved ||
          Boolean(offerModal.removesAds) ||
          Boolean(offerModal.grantsDoubleGold) ||
          isMasterBundle,
        starterBought: latestSave.starterBought || offerModal.id === 'starter_ronin',
        passVipActive:
          latestSave.passVipActive || Boolean(offerModal.unlocksPassVip) || isMasterBundle,
        masterBundleBought: Boolean(latestSave.masterBundleBought) || isMasterBundle,
      };
      persistState(nextSave, extractMeta(get()));
      slashAudio.playSakuraRush();
      haptics.success();
      set({
        save: nextSave,
        offerModal: null,
        toast: `${offerModal.name} 구매 완료`,
      });
      return true;
    } finally {
      set({ iapBusy: false });
    }
  },

  runRestorePurchases: async () => {
    const state = get();
    if (state.iapBusy) return;
    const { save } = state;

    set({ iapBusy: true });
    try {
      const res = await restorePurchases({
        adsRemoved: save.adsRemoved,
        starterBought: save.starterBought,
        passVipActive: save.passVipActive,
        masterBundleBought: Boolean(save.masterBundleBought),
      });

      const latestSave = get().save;
      const nextBlades =
        res.entitlements.starterBought && !latestSave.ownedBlades.includes('gold_dragon')
          ? [...latestSave.ownedBlades, 'gold_dragon' as BladeId]
          : latestSave.ownedBlades;

      const currentSkins = latestSave.ownedSkins ?? ['classic'];
      const nextSkins =
        res.entitlements.masterBundleBought && !currentSkins.includes('shadow')
          ? [...currentSkins, 'shadow' as CatSkinId]
          : currentSkins;

      const nextSave: PlayerSave = res.authoritative
        ? {
            ...latestSave,
            ownedBlades: nextBlades,
            ownedSkins: nextSkins,
            adsRemoved: res.entitlements.adsRemoved,
            starterBought: res.entitlements.starterBought,
            passVipActive: res.entitlements.passVipActive,
            masterBundleBought: res.entitlements.masterBundleBought,
          }
        : {
            ...latestSave,
            ownedBlades: nextBlades,
            ownedSkins: nextSkins,
            adsRemoved: latestSave.adsRemoved || res.entitlements.adsRemoved,
            starterBought: latestSave.starterBought || res.entitlements.starterBought,
            passVipActive: latestSave.passVipActive || res.entitlements.passVipActive,
            masterBundleBought:
              Boolean(latestSave.masterBundleBought) || res.entitlements.masterBundleBought,
          };

      persistState(nextSave, extractMeta(get()));
      trackIapRestore(res.restoredOfferIds.length, res.authoritative);
      set({
        save: nextSave,
        toast: res.message,
      });
    } finally {
      set({ iapBusy: false });
    }
  },

  resetForTests: () => {
    const freshSave = createDefaultSave();
    const freshMeta = createDefaultMeta();
    slashAudio.setEnabled(freshSave.soundOn);
    slashAudio.setBgmEnabled(freshSave.bgmOn ?? true);
    haptics.setEnabled(freshSave.hapticsOn);
    persistState(freshSave, freshMeta);
    set({
      route: 'home',
      save: freshSave,
      boosterPaidGold: freshMeta.boosterPaidGold,
      boosterUsedTicket: freshMeta.boosterUsedTicket,
      shopFreeGoldClaimsToday: 0,
      shopFreeGoldDate: freshMeta.shopFreeGoldDate,
      trialBladeId: null,
      activeDailyChallenge: false,
      starterOfferFirstSeenAt: null,
      lastInterstitialAt: 0,
      watchedRewardedThisRun: false,
      adOverlay: { open: false, title: '', desc: '', isInterstitial: false },
      adCallback: null,
      toast: null,
      offerModal: null,
      settingsOpen: false,
      tutorialOpen: false,
      rankingOpen: false,
      iapPrices: {},
      iapPricesLoaded: false,
      iapBusy: false,
    });
  },
}));
