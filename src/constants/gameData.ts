import type {
  AchievementDef,
  BladeDef,
  BladeId,
  CatSkinDef,
  CatSkinId,
  ClimbPassTier,
  CollectionMasteryBonus,
  ComputedRelicBonuses,
  ConsumableBundleDef,
  DailyChallengeDef,
  DailyChallengeModifier,
  DailyRunChestDef,
  NewcomerStepDef,
  PlayerSave,
  PreRunBoosterId,
  RelicDef,
  RelicId,
  RelicRarity,
  RelicSaveEntry,
  RunScrollDef,
  RunScrollId,
  ScrollSynergyDef,
  ScrollSynergyId,
  StoreOffer,
  TrainingKey,
} from '@/types';

export const WORLD_W = 390;
export const WORLD_H = 660;
export const GRAVITY = 560;
export const BASE_DASH_DIST = 275;
export const SAVE_KEY = 'kiri_nyan_save_v2';

export const INK_PALETTE = {
  paperBg: '#E6DBC7',
  paperWarm: '#D9CBB2',
  sunRed: '#C85A4B',
  inkDark: '#26221E',
  inkMid: '#5A524A',
  lanternRed: '#C95346',
  lanternGold: '#D89B3C',
  bombDark: '#332E2A',
  bombFuse: '#DF6D3D',
  goldBag: '#D8A225',
  sakuraPink: '#D97B9A',
  spikeRed: '#B23A3A',
  bossPurple: '#63439C',
  shieldJade: '#2B8A88',
} as const;

export const BLADES: Record<BladeId, BladeDef> = {
  sakura: {
    id: 'sakura',
    name: '벚꽃 일섬도',
    tagline: '벚꽃잎을 흩날리며 베는 기본 명검',
    perkLabel: '균형 잡힌 기본 검기',
    passiveLabel: '벚꽃 기운 충전 +10%',
    cost: 0,
    trailPrimary: '#D64575',
    trailSecondary: '#FCE7F3',
    scarfColor: '#D94336',
    bonusRange: 0,
    bonusGoldPct: 0,
  },
  crimson: {
    id: 'crimson',
    name: '주홍 화염도',
    tagline: '타오르는 주홍빛 검기로 멀리까지 일섬',
    perkLabel: '일섬 사거리 +12% · 냥 +10%',
    passiveLabel: '3연참 시 화염 충격파 폭발',
    cost: 1200,
    trailPrimary: '#D94336',
    trailSecondary: '#FED7AA',
    scarfColor: '#D94336',
    bonusRange: 30,
    bonusGoldPct: 10,
  },
  jade_ink: {
    id: 'jade_ink',
    name: '청옥 수묵도',
    tagline: '맑은 청옥 먹물 궤적을 남기는 고수의 검',
    perkLabel: '사거리 +18% · 냥 +15%',
    passiveLabel: '패링 범위 +45% · 반사 냥 2배 · 집중 회복',
    cost: 3500,
    trailPrimary: '#0F766E',
    trailSecondary: '#99F6E4',
    scarfColor: '#0F766E',
    bonusRange: 45,
    bonusGoldPct: 15,
  },
  gold_dragon: {
    id: 'gold_dragon',
    name: '황금 천룡도',
    tagline: '황금 용의 기운으로 냥을 쓸어담는 전설의 보검',
    perkLabel: '사거리 +25% · 냥 +40%',
    passiveLabel: '처치 시 20% 확률 +6냥 황금 폭발',
    cost: 8500,
    trailPrimary: '#D99B00',
    trailSecondary: '#FEF08A',
    scarfColor: '#D99B00',
    bonusRange: 62,
    bonusGoldPct: 40,
  },
  phantom_violet: {
    id: 'phantom_violet',
    name: '자전 환상도',
    tagline: '보랏빛 번개 궤적으로 전장을 가르는 비검',
    perkLabel: '사거리 +30% · 냥 +55%',
    passiveLabel: '은신 유령 관통 · 3처치마다 낙뢰 연쇄',
    cost: 16000,
    trailPrimary: '#7C3AED',
    trailSecondary: '#DDD6FE',
    scarfColor: '#6D28D9',
    bonusRange: 76,
    bonusGoldPct: 55,
  },
  eclipse_blade: {
    id: 'eclipse_blade',
    name: '월식 천참도',
    tagline: '붉은 달을 베어내는 최상위 신화 명검',
    perkLabel: '사거리 +36% · 냥 +75%',
    passiveLabel: '공중 4회 일섬 · 5연쇄 시 정면 방패 파괴',
    cost: 32000,
    trailPrimary: '#BE123C',
    trailSecondary: '#FDE047',
    scarfColor: '#9F1239',
    bonusRange: 90,
    bonusGoldPct: 75,
  },
};

export const BLADE_LIST: BladeDef[] = Object.values(BLADES);

export const CAT_SKINS: Record<CatSkinId, CatSkinDef> = {
  classic: {
    id: 'classic',
    name: '백냥 검객',
    tagline: '단정한 흰 털의 정통 벚꽃 검객',
    perkLabel: '기본 복장',
    cost: 0,
    furColor: '#FFFFFF',
    accentColor: '#D94336',
    eyeColor: '#26221E',
    bonusGoldPct: 0,
  },
  calico: {
    id: 'calico',
    name: '삼색 낭인',
    tagline: '주황·먹빛 무늬와 황금 방울을 찬 유랑냥',
    perkLabel: '냥 +5%',
    cost: 1800,
    furColor: '#FFF7ED',
    accentColor: '#EA580C',
    eyeColor: '#26221E',
    bonusGoldPct: 5,
  },
  shadow: {
    id: 'shadow',
    name: '흑영 닌자냥',
    tagline: '칠흑 밤을 가르는 금안의 암행 닌자냥',
    perkLabel: '냥 +10%',
    cost: 4800,
    furColor: '#27272A',
    accentColor: '#EF4444',
    eyeColor: '#FACC15',
    bonusGoldPct: 10,
  },
  sakura_lord: {
    id: 'sakura_lord',
    name: '벚꽃 대감냥',
    tagline: '만개한 벚꽃 관을 쓴 화사한 봄의 대감',
    perkLabel: '냥 +15%',
    cost: 9500,
    furColor: '#FFF1F2',
    accentColor: '#EC4899',
    eyeColor: '#881337',
    bonusGoldPct: 15,
  },
  moon_fox: {
    id: 'moon_fox',
    name: '월광 백호냥',
    tagline: '청옥 달빛 줄무늬를 두른 신비한 백호',
    perkLabel: '냥 +22%',
    cost: 18000,
    furColor: '#F1F5F9',
    accentColor: '#0F766E',
    eyeColor: '#0D9488',
    bonusGoldPct: 22,
  },
  emperor: {
    id: 'emperor',
    name: '황금 천황냥',
    tagline: '황금빛 털과 금관으로 빛나는 천상의 패자',
    perkLabel: '냥 +35%',
    cost: 35000,
    furColor: '#FEF3C7',
    accentColor: '#D97706',
    eyeColor: '#92400E',
    bonusGoldPct: 35,
  },
};

export const CAT_SKIN_LIST: CatSkinDef[] = Object.values(CAT_SKINS);

export const REVIVE_GOLD_COST = 300;

export const CONSUMABLE_BUNDLES: ConsumableBundleDef[] = [
  {
    id: 'shield_pack',
    boosterId: 'shield',
    name: '수호 부적 3장 묶음',
    desc: '개당 200냥 · 출격 시 보유권 우선 사용',
    count: 3,
    cost: 600,
    badge: '20% 할인',
  },
  {
    id: 'headstart_pack',
    boosterId: 'headStart',
    name: '천상 출발 3장 묶음',
    desc: '개당 280냥 · 출격 시 보유권 우선 사용',
    count: 3,
    cost: 840,
    badge: '20% 할인',
  },
  {
    id: 'revive_pack',
    boosterId: 'revive',
    name: '부활권 3장 묶음',
    desc: '개당 250냥 · 위기 순간 즉시 천상 도약 부활',
    count: 3,
    cost: 750,
    badge: '인기',
  },
];

export const LUCKY_POUCH_COST = 600;
export const MAX_LUCKY_POUCH_PER_DAY = 3;

export const TRAINING_META: Record<
  TrainingKey,
  {
    name: string;
    desc: string;
    baseCost: number;
    maxLevel: number;
    formatValue: (lv: number) => string;
  }
> = {
  slashWidth: {
    name: '참격 범위',
    desc: '한 번의 일섬으로 여러 등불을 동시에 싹둑 베어냅니다',
    baseCost: 180,
    maxLevel: 10,
    formatValue: (lv) => `+${lv * 4}px`,
  },
  focusTime: {
    name: '집중 시간',
    desc: '공중 조준 시 슬로우 유지 시간이 증가합니다',
    baseCost: 220,
    maxLevel: 10,
    formatValue: (lv) => `${(2.4 + lv * 0.3).toFixed(2)}초`,
  },
  goldBonus: {
    name: '냥 획득',
    desc: '등불과 요괴 처치 시 냥 획득량이 영구 증가합니다',
    baseCost: 200,
    maxLevel: 12,
    formatValue: (lv) => `+${lv * 15}%`,
  },
};

export const getTrainingCost = (key: TrainingKey, level: number): number =>
  Math.round(TRAINING_META[key].baseCost * Math.pow(1.55, level));

export const PRE_RUN_BOOSTERS: Record<
  PreRunBoosterId,
  { name: string; shortDesc: string; goldCost: number }
> = {
  shield: {
    name: '수호 부적',
    shortDesc: '가시·화살 피격 1회 방어 및 무적 반격',
    goldCost: 250,
  },
  headStart: {
    name: '천상 출발',
    shortDesc: '출격 즉시 벚꽃 무적 질주로 천상 도약',
    goldCost: 350,
  },
};

export const CLIMB_PASS_TIERS: ClimbPassTier[] = [
  { tier: 1, requiredMeters: 40, freeGold: 120, vipGold: 700, vipLabel: '700냥' },
  { tier: 2, requiredMeters: 100, freeGold: 200, vipGold: 1100, vipLabel: '1,100냥' },
  { tier: 3, requiredMeters: 180, freeGold: 320, vipGold: 1700, vipLabel: '1,700냥' },
  { tier: 4, requiredMeters: 300, freeGold: 480, vipGold: 2500, vipLabel: '2,500냥' },
  { tier: 5, requiredMeters: 500, freeGold: 800, vipGold: 3500, vipLabel: '3,500냥' },
  { tier: 6, requiredMeters: 750, freeGold: 1100, vipGold: 4000, vipLabel: '4,000냥' },
  { tier: 7, requiredMeters: 1100, freeGold: 1500, vipGold: 4500, vipLabel: '4,500냥' },
  { tier: 8, requiredMeters: 1500, freeGold: 2200, vipGold: 6000, vipLabel: '6,000냥' },
];

export const DAILY_CHECKIN_REWARDS = [100, 150, 220, 300, 400, 550, 1000] as const;

export const DAILY_AD_SKIP_LIMIT = 3;

export const STORE_OFFERS: StoreOffer[] = [
  {
    id: 'starter_ronin',
    name: '초보 검객 스타터 팩',
    description: '황금 천룡도(8,500냥) 즉시 해금 + 2,500냥 + 부활권 3장 (80% 할인)',
    priceLabel: '₩3,300',
    badge: '인기 1위',
    gold: 2500,
    reviveTickets: 3,
    unlockBlade: 'gold_dragon',
  },
  {
    id: 'remove_ads',
    name: '황금 2배 영구 축복',
    description: '전면 광고 영구 제거 + 모든 출격·방치 냥 영구 2배 + 매일 광고 스킵 3회 + 1,200냥',
    priceLabel: '₩5,500',
    badge: '핵심 추천',
    gold: 1200,
    removesAds: true,
    grantsDoubleGold: true,
  },
  {
    id: 'climb_pass_vip',
    name: '천상 등반 패스 (VIP)',
    description: '8단계 VIP 총 24,000냥 보상 해금 + 매일 무료 부활 +1회 + 냥 +20% + 1,000냥',
    priceLabel: '₩6,600',
    badge: '최고 가성비',
    gold: 1000,
    unlocksPassVip: true,
  },
  {
    id: 'master_bundle',
    name: '전설 검객 올인원 팩',
    description: '영구 냥 2배 축복 + 매일 광고 스킵 3회 + VIP 패스 + 흑영 닌자냥(4,800냥) + 6,000냥 + 부활권 5장',
    priceLabel: '₩12,900',
    badge: '최고 가치',
    gold: 6000,
    reviveTickets: 5,
    unlockSkin: 'shadow',
    removesAds: true,
    grantsDoubleGold: true,
    unlocksPassVip: true,
  },
  {
    id: 'gold_small',
    name: '금화 복주머니',
    description: '2,500냥 + 부활권 2장 즉시 지급 (저금통 개봉 가능)',
    priceLabel: '₩2,200',
    gold: 2500,
    reviveTickets: 2,
  },
  {
    id: 'gold_big',
    name: '황금 보물 상자',
    description: '12,000냥 (+3,000냥 보너스) + 부활권 5장 · 첫 구매 시 2배(30,000냥)!',
    priceLabel: '₩9,900',
    badge: '첫 구매 2배',
    gold: 15000,
    reviveTickets: 5,
  },
];

export const IDLE_GOLD_PER_HOUR = 30;
export const IDLE_MAX_HOURS = 8;
export const IDLE_MIN_GOLD = 5;

export const getIdleGoldPerHour = (bestHeight: number): number => {
  if (bestHeight >= 800) return 80;
  if (bestHeight >= 400) return 60;
  if (bestHeight >= 150) return 45;
  return IDLE_GOLD_PER_HOUR;
};

export const ACHIEVEMENTS: AchievementDef[] = [
  {
    id: 'ach_height_100',
    title: '구름 위의 첫 발',
    desc: '최고 고도 100m 도달',
    badgeTitle: '🌸 벚꽃 검객',
    metric: 'bestHeight',
    target: 100,
    rewardGold: 200,
  },
  {
    id: 'ach_height_250',
    title: '월야의 정복자',
    desc: '최고 고도 250m 도달',
    badgeTitle: '🌙 월야 검성',
    metric: 'bestHeight',
    target: 250,
    rewardGold: 450,
  },
  {
    id: 'ach_height_400',
    title: '천상 운해의 패자',
    desc: '최고 고도 400m 도달',
    badgeTitle: '✨ 천상 검황',
    metric: 'bestHeight',
    target: 400,
    rewardGold: 900,
  },
  {
    id: 'ach_height_800',
    title: '무간 월식의 도전자',
    desc: '최고 고도 800m 도달',
    badgeTitle: '🌑 월식 참마',
    metric: 'bestHeight',
    target: 800,
    rewardGold: 1600,
  },
  {
    id: 'ach_height_1500',
    title: '무간 천상 검신',
    desc: '최고 고도 1,500m 돌파',
    badgeTitle: '👑 무간 검신',
    metric: 'bestHeight',
    target: 1500,
    rewardGold: 3500,
  },
  {
    id: 'ach_slice_100',
    title: '백 참의 달인',
    desc: '누적 일섬 100회 달성',
    badgeTitle: '⚔️ 백참 낭인',
    metric: 'totalSliced',
    target: 100,
    rewardGold: 180,
  },
  {
    id: 'ach_slice_500',
    title: '천 참의 전설',
    desc: '누적 일섬 500회 달성',
    badgeTitle: '🔥 천참 무사',
    metric: 'totalSliced',
    target: 500,
    rewardGold: 500,
  },
  {
    id: 'ach_boss_3',
    title: '요괴 달마 사냥꾼',
    desc: '요괴 달마 누적 3회 격파',
    badgeTitle: '👹 달마 사냥꾼',
    metric: 'totalBossesDefeated',
    target: 3,
    rewardGold: 400,
  },
  {
    id: 'ach_blades_3',
    title: '명검 수집가',
    desc: '명검 3자루 이상 보유',
    badgeTitle: '🗡️ 명검 수집가',
    metric: 'ownedBlades',
    target: 3,
    rewardGold: 350,
  },
  {
    id: 'ach_skins_3',
    title: '멋쟁이 고양이',
    desc: '고양이 복장 3벌 이상 보유',
    badgeTitle: '👘 멋쟁이 냥',
    metric: 'ownedSkins',
    target: 3,
    rewardGold: 350,
  },
  {
    id: 'ach_relic_3',
    title: '신사 유물 수집가',
    desc: '신사 유물 3종 이상 보유',
    badgeTitle: '⛩️ 신사 수호자',
    metric: 'ownedRelics',
    target: 3,
    rewardGold: 600,
  },
  {
    id: 'ach_relic_lv10',
    title: '성물 각성의 달인',
    desc: '보유 유물 누적 레벨 Lv.10 달성',
    badgeTitle: '🌟 성물 각성자',
    metric: 'totalRelicLevels',
    target: 10,
    rewardGold: 1200,
  },
  {
    id: 'ach_runs_25',
    title: '백전노장 검귀',
    desc: '누적 출격 25회 달성',
    badgeTitle: '🏆 불패의 검귀',
    metric: 'totalRuns',
    target: 25,
    rewardGold: 800,
  },
];

const DAILY_CHALLENGE_POOL: readonly Omit<DailyChallengeDef, 'date'>[] = [
  {
    modifier: 'bomb_fest',
    name: '화약 대폭발의 날',
    desc: '화약 달마 군락이 쏟아집니다! 100m 돌파 시 특별 보상',
    targetMeters: 100,
    rewardGold: 300,
    rewardShieldTickets: 1,
  },
  {
    modifier: 'gold_rush',
    name: '황금 복고양이 러시',
    desc: '황금 보물고가 대거 출현합니다! 110m 돌파 시 특별 보상',
    targetMeters: 110,
    rewardGold: 320,
    rewardShieldTickets: 1,
  },
  {
    modifier: 'archer_gauntlet',
    name: '청옥 궁수 패링 시련',
    desc: '궁수 매복을 뚫고 화살을 반사하세요! 120m 돌파 시 특별 보상',
    targetMeters: 120,
    rewardGold: 420,
    rewardShieldTickets: 1,
  },
];

const formatLocalDateKey = (now: Date = new Date()): string =>
  `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;

const hashDateKey = (dateKey: string): number => {
  let hash = 0;
  for (let i = 0; i < dateKey.length; i += 1) {
    hash = (hash * 31 + dateKey.charCodeAt(i)) >>> 0;
  }
  return hash;
};

export const getTodayDailyChallenge = (dateStr?: string): DailyChallengeDef => {
  const date = dateStr ?? formatLocalDateKey();
  const picked = DAILY_CHALLENGE_POOL[hashDateKey(date) % DAILY_CHALLENGE_POOL.length];
  return {
    date,
    modifier: picked.modifier as DailyChallengeModifier,
    name: picked.name,
    desc: picked.desc,
    targetMeters: picked.targetMeters,
    rewardGold: picked.rewardGold,
    rewardShieldTickets: picked.rewardShieldTickets,
  };
};

export interface LeagueTierDef {
  id: string;
  name: string;
  badge: string;
  minMeters: number;
  color: string;
}

export const LEAGUE_TIERS: readonly LeagueTierDef[] = [
  { id: 'wood', name: '목검 리그', badge: '🌱 목검', minMeters: 0, color: '#635D56' },
  { id: 'sakura', name: '벚꽃 리그', badge: '🌸 벚꽃', minMeters: 120, color: '#D6537C' },
  { id: 'sunset', name: '노을 리그', badge: '🌅 노을', minMeters: 260, color: '#DF4B3F' },
  { id: 'moon', name: '월야 리그', badge: '🌙 월야', minMeters: 450, color: '#1B8782' },
  { id: 'blood', name: '혈월 리그', badge: '🔥 혈월', minMeters: 750, color: '#B91C1C' },
  { id: 'celestial', name: '천상 검황', badge: '👑 천상 검황', minMeters: 1200, color: '#B58110' },
] as const;

export const getLeagueForHeight = (meters: number): LeagueTierDef => {
  let current = LEAGUE_TIERS[0];
  for (const tier of LEAGUE_TIERS) {
    if (meters >= tier.minMeters) {
      current = tier;
    }
  }
  return current;
};

export interface RivalEntry {
  id: string;
  name: string;
  title: string;
  bestHeight: number;
  bestScore: number;
}

export const RIVAL_LEADERBOARD: readonly RivalEntry[] = [
  { id: 'r1', name: '천상검성냥', title: '✨ 천상 검황', bestHeight: 1850, bestScore: 94200 },
  { id: 'r2', name: '혈월무사', title: '🔥 천참 무사', bestHeight: 1320, bestScore: 67800 },
  { id: 'r3', name: '달빛일섬', title: '🌙 월야 검성', bestHeight: 960, bestScore: 48500 },
  { id: 'r4', name: '흑영낭인', title: '👹 달마 사냥꾼', bestHeight: 680, bestScore: 34200 },
  { id: 'r5', name: '벚꽃바람', title: '🗡️ 명검 수집가', bestHeight: 490, bestScore: 24800 },
  { id: 'r6', name: '청옥수묵', title: '🌸 벚꽃 검객', bestHeight: 340, bestScore: 17100 },
  { id: 'r7', name: '주홍검객', title: '⚔️ 백참 낭인', bestHeight: 220, bestScore: 11200 },
  { id: 'r8', name: '삼색유랑냥', title: '👘 멋쟁이 냥', bestHeight: 140, bestScore: 6900 },
  { id: 'r9', name: '초보등불꾼', title: '🐾 수련생 냥', bestHeight: 75, bestScore: 3400 },
] as const;

/**
 * 고도 구간별 위험 수당 배율 (고고도 돌파 동기를 부여하되 초반 저고도 반복 파밍 인플레 억제).
 */
export const getAltitudeGoldMultiplier = (heightMeters: number): number => {
  if (heightMeters >= 1100) return 2.25;
  if (heightMeters >= 700) return 1.95;
  if (heightMeters >= 380) return 1.68;
  if (heightMeters >= 220) return 1.42;
  if (heightMeters >= 100) return 1.2;
  return 1.0;
};

export interface ZoneStageSpec {
  minMeters: number;
  zoneLabel: string;
  minBladeRange: number;
  recommendedBladeId: BladeId;
  minFocusLevel: number;
  minTotalTraining: number;
  hazardNote: string;
}

export const ZONE_STAGE_SPECS: readonly ZoneStageSpec[] = [
  {
    minMeters: 1100,
    zoneLabel: '심연 극한(1,100m+)',
    minBladeRange: 90,
    recommendedBladeId: 'eclipse_blade',
    minFocusLevel: 8,
    minTotalTraining: 24,
    hazardNote: '초고속 먹물 안개·심연 복합 처형장 대응을 위해 월식 천참도 & 도장 고레벨 수련이 필요합니다.',
  },
  {
    minMeters: 700,
    zoneLabel: '무간 월식(700m+)',
    minBladeRange: 76,
    recommendedBladeId: 'phantom_violet',
    minFocusLevel: 6,
    minTotalTraining: 17,
    hazardNote: '슬로우 집중 소모가 급증하고 표적 간격이 크게 벌어집니다. 자전 환상도 이상 & 집중 시간 Lv.6+ 권장!',
  },
  {
    minMeters: 380,
    zoneLabel: '천상 운해(380m+)',
    minBladeRange: 62,
    recommendedBladeId: 'gold_dragon',
    minFocusLevel: 4,
    minTotalTraining: 11,
    hazardNote: '회전 방패·화염 오니 복합 매복 구간! 황금 천룡도(사거리 +25%) 및 집중 시간 Lv.4+ 수련을 권장합니다.',
  },
  {
    minMeters: 220,
    zoneLabel: '혈월·월야 심층(220m+)',
    minBladeRange: 45,
    recommendedBladeId: 'jade_ink',
    minFocusLevel: 3,
    minTotalTraining: 7,
    hazardNote: '쌍궁수 교차 저격과 넓어진 도약 간격 돌파를 위해 청옥 수묵도 이상 & 집중 시간 Lv.3+를 추천합니다.',
  },
  {
    minMeters: 95,
    zoneLabel: '노을 대나무숲(95m+)',
    minBladeRange: 30,
    recommendedBladeId: 'crimson',
    minFocusLevel: 1,
    minTotalTraining: 3,
    hazardNote: '이동 표적과 가시 슬라럼이 시작됩니다. 도장에서 참격 범위·집중 시간을 수련하거나 주홍 화염도를 해금해 보세요!',
  },
] as const;

export const getZoneCombatAdvisory = (
  heightMeters: number,
  equippedBlade: BladeId,
  training: Record<TrainingKey, number>,
): { spec: ZoneStageSpec; recommendedBladeName: string } | null => {
  const blade = BLADES[equippedBlade];
  const totalLv = training.slashWidth + training.focusTime + training.goldBonus;
  for (const spec of ZONE_STAGE_SPECS) {
    if (heightMeters >= spec.minMeters) {
      const underBlade = blade.bonusRange < spec.minBladeRange;
      const underFocus = training.focusTime < spec.minFocusLevel;
      const underTotal = totalLv < spec.minTotalTraining;
      if (underBlade || underFocus || underTotal) {
        return {
          spec,
          recommendedBladeName: BLADES[spec.recommendedBladeId].name,
        };
      }
      return null;
    }
  }
  return null;
};

// ===== v1.1.0 인런 로그라이크 비급 (3택 1) =====
export const RUN_SCROLLS: Record<RunScrollId, RunScrollDef> = {
  lightning_chain: {
    id: 'lightning_chain',
    name: '뇌전 연쇄 비급',
    badge: '⚡ 뇌전',
    shortDesc: '2연참 이상 또는 2처치마다 주변 적에게 낙뢰 연쇄',
    color: '#7C3AED',
  },
  four_dashes: {
    id: 'four_dashes',
    name: '천공 사단 도약',
    badge: '🌀 기동',
    shortDesc: '최대 공중 일섬 횟수 +1회 (즉시 충전)',
    color: '#0284C7',
  },
  sakura_bloom: {
    id: 'sakura_bloom',
    name: '만개 벚꽃 오의',
    badge: '🌸 질주',
    shortDesc: '피버 충전 +40% · 무적 질주 시간 +0.7초',
    color: '#D6537C',
  },
  gold_magnet: {
    id: 'gold_magnet',
    name: '황금 복주머니',
    badge: '💰 재화',
    shortDesc: '획득 냥 +35% · 처치마다 +2냥 추가',
    color: '#B58110',
  },
  boss_slayer: {
    id: 'boss_slayer',
    name: '파마 일섬록',
    badge: '⚔️ 보스',
    shortDesc: '보스 피해 +1 · 특수 요괴 처치 시 +4냥 · 피버 +10%',
    color: '#DC2626',
  },
  iron_mind: {
    id: 'iron_mind',
    name: '명경지수 심법',
    badge: '🧘 집중',
    shortDesc: '집중 +35% · 소모 -25% · 참격 폭 +12px',
    color: '#0F766E',
  },
  flame_burst: {
    id: 'flame_burst',
    name: '업화 연참폭',
    badge: '🔥 폭발',
    shortDesc: '2연참 이상 시 화염 충격파로 주변 소탕',
    color: '#EA580C',
  },
  guardian_spirit: {
    id: 'guardian_spirit',
    name: '수호신 결계',
    badge: '🛡️ 수호',
    shortDesc: '즉시 수호 방패 획득 · 보스 격파 시 재충전',
    color: '#1B8782',
  },
};

export const RUN_SCROLL_LIST: RunScrollDef[] = Object.values(RUN_SCROLLS);

export const SCROLL_ALTITUDE_GATES = [45, 130, 260, 440, 680, 980] as const;

export const drawScrollChoices = (
  owned: readonly RunScrollId[],
  count = 3,
  exclude: readonly RunScrollId[] = [],
): RunScrollId[] => {
  const unowned = RUN_SCROLL_LIST.map((s) => s.id).filter((id) => !owned.includes(id));
  const preferred = unowned.filter((id) => !exclude.includes(id));
  const pool = preferred.length >= count ? [...preferred] : [...unowned];
  for (let i = pool.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    const tmp = pool[i];
    pool[i] = pool[j];
    pool[j] = tmp;
  }
  return pool.slice(0, Math.min(count, pool.length));
};

// ===== v1.1.0 도장 신사 유물 소환 & 각성 =====
export const SHRINE_SUMMON_COST = 800;
export const SHRINE_MULTI_COST = 7200;
export const SHRINE_LEGENDARY_PITY = 30;
export const MAX_EQUIPPED_RELICS = 3;
export const MAX_RELIC_LEVEL = 5;
export const RELIC_MAX_DUPLICATE_REFUND = 400;
export const RELIC_MAX_DUPLICATE_REFUND_BY_RARITY: Record<RelicRarity, number> = {
  rare: 400,
  epic: 600,
  legendary: 1000,
  mythic: 1600,
};
export const RELIC_SHARDS_PER_LEVEL = [0, 1, 2, 3, 5] as const;

export const RELIC_RARITY_META: Record<
  RelicRarity,
  { label: string; color: string; bg: string; ratePct: number }
> = {
  rare: { label: '희귀', color: '#1B8782', bg: '#ECFDF5', ratePct: 58 },
  epic: { label: '영웅', color: '#7C3AED', bg: '#F5F3FF', ratePct: 30 },
  legendary: { label: '전설', color: '#D97706', bg: '#FFFBEB', ratePct: 10 },
  mythic: { label: '신화', color: '#BE123C', bg: '#FFF1F2', ratePct: 2 },
};

export const RELICS: Record<RelicId, RelicDef> = {
  wooden_bell: {
    id: 'wooden_bell',
    name: '목탁 방울',
    rarity: 'rare',
    icon: '🔔',
    desc: '획득 냥 영구 증가',
    perLevelDesc: 'Lv당 냥 +8%',
  },
  wind_fan: {
    id: 'wind_fan',
    name: '질풍 부채',
    rarity: 'rare',
    icon: '🪭',
    desc: '일섬 도약 사거리 증가',
    perLevelDesc: 'Lv당 사거리 +12px',
  },
  amber_charm: {
    id: 'amber_charm',
    name: '호박 집중 부적',
    rarity: 'rare',
    icon: '📿',
    desc: '공중 슬로우 집중 시간 증가',
    perLevelDesc: 'Lv당 집중 +0.25초',
  },
  thunder_drum: {
    id: 'thunder_drum',
    name: '뇌신의 북',
    rarity: 'epic',
    icon: '🥁',
    desc: '처치 누적마다 주변 적에게 낙뢰',
    perLevelDesc: 'Lv 상승 시 발동 간격 단축',
  },
  sakura_hairpin: {
    id: 'sakura_hairpin',
    name: '벚꽃 비녀',
    rarity: 'epic',
    icon: '🌺',
    desc: '출격 피버 선충전 + 모든 피버 충전율 증가',
    perLevelDesc: 'Lv당 시작 +12% · 충전 +6%',
  },
  golden_toad: {
    id: 'golden_toad',
    name: '황금 두꺼비',
    rarity: 'epic',
    icon: '🐸',
    desc: '획득 냥 & 황금 저금통 적립률 증가',
    perLevelDesc: 'Lv당 냥 +10% · 적립 +8%',
  },
  phoenix_feather: {
    id: 'phoenix_feather',
    name: '불사조 깃털',
    rarity: 'legendary',
    icon: '🪶',
    desc: '매 출격 수호 방패 자동 장착 + 냥 보너스',
    perLevelDesc: 'Lv당 냥 +12% · 방패 무적 +0.15초',
  },
  celestial_seal: {
    id: 'celestial_seal',
    name: '천상 옥새',
    rarity: 'mythic',
    icon: '👑',
    desc: '보스 타격 +1 · 사거리 · 냥 대폭 강화',
    perLevelDesc: 'Lv당 사거리 +15px · 냥 +18%',
  },
};

export const RELIC_LIST: RelicDef[] = Object.values(RELICS);

export const computeRelicBonuses = (
  relics?: Partial<Record<RelicId, RelicSaveEntry>>,
  equippedRelics?: readonly RelicId[],
): ComputedRelicBonuses => {
  const result: ComputedRelicBonuses = {
    bonusRangePx: 0,
    bonusGoldPct: 0,
    bonusFocusSec: 0,
    startingFever: 0,
    feverGainPct: 0,
    autoShield: false,
    shieldInvulnBonusSec: 0,
    bossBonusDamage: 0,
    lightningEveryKills: 0,
    lightningRadiusPx: 0,
    piggyBankBonusPct: 0,
  };
  if (!relics || !equippedRelics || equippedRelics.length === 0) return result;

  for (const id of equippedRelics) {
    const entry = relics[id];
    const lv = Math.max(0, Math.min(MAX_RELIC_LEVEL, entry?.level ?? 0));
    if (lv <= 0) continue;
    switch (id) {
      case 'wooden_bell':
        result.bonusGoldPct += lv * 8;
        break;
      case 'wind_fan':
        result.bonusRangePx += lv * 12;
        break;
      case 'amber_charm':
        result.bonusFocusSec += lv * 0.25;
        break;
      case 'thunder_drum':
        result.lightningEveryKills =
          result.lightningEveryKills === 0
            ? Math.max(2, 6 - lv)
            : Math.min(result.lightningEveryKills, Math.max(2, 6 - lv));
        result.lightningRadiusPx = Math.max(result.lightningRadiusPx, 175 + lv * 18);
        break;
      case 'sakura_hairpin':
        result.startingFever += lv * 12;
        result.feverGainPct += lv * 6;
        break;
      case 'golden_toad':
        result.bonusGoldPct += lv * 10;
        result.piggyBankBonusPct += lv * 8;
        break;
      case 'phoenix_feather':
        result.autoShield = true;
        result.bonusGoldPct += lv * 12;
        result.shieldInvulnBonusSec += Number((lv * 0.15).toFixed(2));
        break;
      case 'celestial_seal':
        result.bossBonusDamage += 1;
        result.bonusRangePx += lv * 15;
        result.bonusGoldPct += lv * 18;
        break;
    }
  }
  result.startingFever = Math.min(90, result.startingFever);
  return result;
};

// ===== v1.1.0 황금 저금통 =====
export const PIGGY_BANK_UNLOCK_MIN = 2500;
export const PIGGY_BANK_MAX = 6000;
export const PIGGY_BANK_BASE_RATE = 0.3;

// ===== v1.1.0 주간 천상 리그 시즌 =====
export const getCurrentWeekKey = (now: Date = new Date()): string => {
  const temp = new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()));
  const dayNum = temp.getUTCDay() || 7;
  temp.setUTCDate(temp.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(temp.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil(((temp.getTime() - yearStart.getTime()) / 86_400_000 + 1) / 7);
  return `${temp.getUTCFullYear()}-W${String(weekNo).padStart(2, '0')}`;
};

export const getWeeklyResetRemainingMs = (now: Date = new Date()): number => {
  const day = now.getDay(); // 0=Sun, 1=Mon...
  const daysUntilNextMon = day === 0 ? 1 : 8 - day;
  const nextMon = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate() + daysUntilNextMon,
    0,
    0,
    0,
    0,
  );
  return Math.max(0, nextMon.getTime() - now.getTime());
};

export const getWeeklyRivals = (weekKey: string): RivalEntry[] => {
  const seed = hashDateKey(weekKey);
  return RIVAL_LEADERBOARD.map((rival, idx) => {
    const jitter = ((seed + idx * 31) % 7) - 3; // -3..+3
    const scale = 1 + jitter * 0.04;
    const bestHeight = Math.max(40, Math.round(rival.bestHeight * scale));
    const bestScore = Math.max(1500, Math.round(rival.bestScore * scale));
    return {
      ...rival,
      id: `wk_${rival.id}`,
      bestHeight,
      bestScore,
    };
  });
};

export const computeWeeklyRank = (
  weekKey: string,
  weeklyHeight: number,
  bestScore: number,
): number => {
  const rivals = getWeeklyRivals(weekKey);
  return (
    rivals.filter(
      (r) =>
        r.bestHeight > weeklyHeight ||
        (r.bestHeight === weeklyHeight && r.bestScore > bestScore),
    ).length + 1
  );
};

export const getWeeklyLeagueReward = (
  rank: number,
  bestHeight: number,
): { gold: number; tierLabel: string } => {
  if (bestHeight < 50) return { gold: 0, tierLabel: '참가 기준 50m 미달' };
  if (rank === 1) return { gold: 3000, tierLabel: '주간 천상 1위' };
  if (rank <= 3) return { gold: 2000, tierLabel: '주간 최상위 (TOP 3)' };
  if (rank <= 5) return { gold: 1200, tierLabel: '주간 상위 (TOP 5)' };
  return { gold: 500, tierLabel: '주간 시즌 완주' };
};

// ===== v1.2.0 인런 비급 공명 시너지 (Scroll Synergies) =====
export const SCROLL_SYNERGIES: Record<ScrollSynergyId, ScrollSynergyDef> = {
  storm_inferno: {
    id: 'storm_inferno',
    name: '뇌화 폭풍',
    badge: '⚡🔥 뇌화 폭풍',
    requires: ['lightning_chain', 'flame_burst'],
    desc: '화염 충격파 반경 165px 확장 + 2연속 낙뢰 동시 방출',
    color: '#EA580C',
  },
  celestial_unleashed: {
    id: 'celestial_unleashed',
    name: '천상 무쌍',
    badge: '🌀🌸 천상 무쌍',
    requires: ['four_dashes', 'sakura_bloom'],
    desc: '피버 충전 +25% 추가 · 무적 질주 종료 시 대시 +1 초과 충전',
    color: '#D6537C',
  },
  golden_execution: {
    id: 'golden_execution',
    name: '황금 참수',
    badge: '💰⚔️ 황금 참수',
    requires: ['gold_magnet', 'boss_slayer'],
    desc: '보스 타격마다 +15냥 즉석 드롭 · 보스 격파 냥 보상 2배',
    color: '#B58110',
  },
  absolute_aegis: {
    id: 'absolute_aegis',
    name: '절대 결계',
    badge: '🧘🛡️ 절대 결계',
    requires: ['iron_mind', 'guardian_spirit'],
    desc: '수호 방패 발동 시 반경 185px 정화 폭발 + 1.4초 무적 질주',
    color: '#1B8782',
  },
};

export const SCROLL_SYNERGY_LIST: ScrollSynergyDef[] = Object.values(SCROLL_SYNERGIES);

export const getActiveScrollSynergies = (
  owned: readonly RunScrollId[],
): ScrollSynergyId[] =>
  SCROLL_SYNERGY_LIST.filter((s) =>
    s.requires.every((req) => owned.includes(req)),
  ).map((s) => s.id);

export const findCompletableSynergy = (
  owned: readonly RunScrollId[],
  candidate: RunScrollId,
): ScrollSynergyDef | null => {
  if (owned.includes(candidate)) return null;
  for (const syn of SCROLL_SYNERGY_LIST) {
    if (!syn.requires.includes(candidate)) continue;
    const other = syn.requires[0] === candidate ? syn.requires[1] : syn.requires[0];
    if (owned.includes(other)) return syn;
  }
  return null;
};

// ===== v1.2.0 계정 도감 수집 마스터리 & 전투력(CP) =====
const RELIC_CP_WEIGHT: Record<RelicRarity, number> = {
  rare: 90,
  epic: 160,
  legendary: 260,
  mythic: 420,
};

export const computeCollectionMastery = (
  save: Pick<PlayerSave, 'ownedBlades' | 'ownedSkins' | 'relics'>,
): CollectionMasteryBonus => {
  const extraBlades = Math.max(0, (save.ownedBlades?.length ?? 1) - 1);
  const extraSkins = Math.max(0, (save.ownedSkins?.length ?? 1) - 1);
  const totalRelicLevels = Object.values(save.relics ?? {}).reduce(
    (sum, entry) => sum + Math.max(0, entry?.level ?? 0),
    0,
  );
  return {
    bonusRangePx: extraBlades * 4,
    bonusGoldPct: extraBlades * 5 + extraSkins * 6 + totalRelicLevels * 2,
    bonusFocusSec: Number((totalRelicLevels * 0.03).toFixed(2)),
    extraBlades,
    extraSkins,
    totalRelicLevels,
  };
};

export const computeCombatPower = (save: PlayerSave): number => {
  const mastery = computeCollectionMastery(save);
  const trainingCp =
    save.training.slashWidth * 35 +
    save.training.focusTime * 40 +
    save.training.goldBonus * 25;
  const blade = BLADES[save.equippedBlade];
  const bladeCp = blade.bonusRange * 4 + blade.bonusGoldPct * 3;
  const skin = CAT_SKINS[save.equippedSkin ?? 'classic'];
  const skinCp = (skin?.bonusGoldPct ?? 0) * 5;
  const relicCp = (save.equippedRelics ?? []).reduce((sum, rid) => {
    const lv = save.relics?.[rid]?.level ?? 0;
    if (lv <= 0) return sum;
    return sum + RELIC_CP_WEIGHT[RELICS[rid].rarity] * lv;
  }, 0);
  const masteryCp =
    mastery.extraBlades * 80 +
    mastery.extraSkins * 60 +
    mastery.totalRelicLevels * 30;
  return 100 + trainingCp + bladeCp + skinCp + relicCp + masteryCp;
};

// ===== v1.2.0 / v1.4.0 신입 검객 7단계 출정 로드맵 (냥 과잉 억제 · 체감 아이템 전환) =====
export const NEWCOMER_GRAND_REWARD_GOLD = 1500;
export const NEWCOMER_GRAND_RELIC_ID: RelicId = 'phoenix_feather';

export const NEWCOMER_JOURNEY_STEPS: readonly NewcomerStepDef[] = [
  {
    id: 'nj_first_run',
    step: 1,
    title: '첫 번째 일섬',
    desc: '출격 1회 완료',
    metric: 'totalRuns',
    target: 1,
    rewardGold: 200,
  },
  {
    id: 'nj_training',
    step: 2,
    title: '도장 수련 입문',
    desc: '검술 수련 1회 강화',
    metric: 'totalTraining',
    target: 1,
    rewardGold: 250,
    rewardShields: 1,
  },
  {
    id: 'nj_height_100',
    step: 3,
    title: '100m 고지 돌파',
    desc: '최고 고도 100m 달성',
    metric: 'bestHeight',
    target: 100,
    rewardGold: 350,
  },
  {
    id: 'nj_relic',
    step: 4,
    title: '신사 유물 영접',
    desc: '유물 1종 이상 소환',
    metric: 'ownedRelics',
    target: 1,
    rewardGold: 400,
    rewardRevives: 1,
  },
  {
    id: 'nj_boss',
    step: 5,
    title: '달마 관문 파훼',
    desc: '요괴 달마 보스 1회 격파',
    metric: 'totalBossesDefeated',
    target: 1,
    rewardGold: 500,
  },
  {
    id: 'nj_blade',
    step: 6,
    title: '두 번째 명검',
    desc: '명검 2자루 이상 보유',
    metric: 'ownedBlades',
    target: 2,
    rewardGold: 600,
    rewardShields: 2,
  },
  {
    id: 'nj_height_250',
    step: 7,
    title: '월야 신사 정복',
    desc: '최고 고도 250m 달성',
    metric: 'bestHeight',
    target: 250,
    rewardGold: 800,
  },
] as const;

// ===== v1.2.0 일일 출격 보물상자 (1 / 3 / 5판) =====
export const DAILY_RUN_CHESTS: readonly DailyRunChestDef[] = [
  { runsRequired: 1, label: '1판', rewardGold: 150 },
  { runsRequired: 3, label: '3판', rewardGold: 250, rewardShields: 1 },
  { runsRequired: 5, label: '5판', rewardGold: 500, rewardRevives: 1 },
] as const;
