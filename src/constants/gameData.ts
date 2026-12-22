import type {
  BladeDef,
  BladeId,
  ClimbPassTier,
  PreRunBoosterId,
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
    cost: 450,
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
    cost: 1100,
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
    cost: 2400,
    trailPrimary: '#D99B00',
    trailSecondary: '#FEF08A',
    scarfColor: '#D99B00',
    bonusRange: 62,
    bonusGoldPct: 40,
  },
};

export const BLADE_LIST: BladeDef[] = Object.values(BLADES);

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
    baseCost: 100,
    maxLevel: 10,
    formatValue: (lv) => `+${lv * 4}px`,
  },
  focusTime: {
    name: '집중 시간',
    desc: '공중 조준 시 슬로우 유지 시간이 증가합니다',
    baseCost: 120,
    maxLevel: 10,
    formatValue: (lv) => `${(2.4 + lv * 0.3).toFixed(2)}초`,
  },
  goldBonus: {
    name: '냥 획득',
    desc: '등불과 요괴 처치 시 냥 획득량이 영구 증가합니다',
    baseCost: 110,
    maxLevel: 12,
    formatValue: (lv) => `+${lv * 15}%`,
  },
};

export const getTrainingCost = (key: TrainingKey, level: number): number =>
  Math.round(TRAINING_META[key].baseCost * Math.pow(1.45, level));

export const PRE_RUN_BOOSTERS: Record<
  PreRunBoosterId,
  { name: string; shortDesc: string; goldCost: number }
> = {
  shield: {
    name: '수호 부적',
    shortDesc: '가시·화살 피격 1회 방어 및 무적 반격',
    goldCost: 100,
  },
  headStart: {
    name: '천상 출발',
    shortDesc: '출격 즉시 벚꽃 무적 질주로 천상 도약',
    goldCost: 150,
  },
};

export const CLIMB_PASS_TIERS: ClimbPassTier[] = [
  { tier: 1, requiredMeters: 40, freeGold: 120, vipGold: 350, vipLabel: '350냥' },
  { tier: 2, requiredMeters: 100, freeGold: 200, vipGold: 550, vipLabel: '550냥' },
  { tier: 3, requiredMeters: 180, freeGold: 320, vipGold: 850, vipLabel: '850냥' },
  { tier: 4, requiredMeters: 300, freeGold: 480, vipGold: 1300, vipLabel: '1,300냥' },
  { tier: 5, requiredMeters: 500, freeGold: 800, vipGold: 2200, vipLabel: '2,200냥' },
];

export const DAILY_CHECKIN_REWARDS = [120, 180, 250, 350, 450, 600, 1200] as const;

export const STORE_OFFERS: StoreOffer[] = [
  {
    id: 'starter_ronin',
    name: '초보 검객 스타터 팩',
    description: '황금 천룡도 즉시 해금 + 1,500냥 (80% 할인)',
    priceLabel: '₩3,300',
    badge: '인기 1위',
    gold: 1500,
    unlockBlade: 'gold_dragon',
  },
  {
    id: 'climb_pass_vip',
    name: '천상 등반 패스 (VIP)',
    description: '패스 프리미엄 보상 해금 + 냥 +20% + 500냥',
    priceLabel: '₩6,600',
    badge: '최고 가성비',
    gold: 500,
    unlocksPassVip: true,
  },
  {
    id: 'remove_ads',
    name: '광고 완전 제거',
    description: '전면 광고 영구 제거 + 400냥',
    priceLabel: '₩5,500',
    badge: '추천',
    gold: 400,
    removesAds: true,
  },
  {
    id: 'gold_small',
    name: '금화 복주머니',
    description: '1,000냥 즉시 지급',
    priceLabel: '₩2,200',
    gold: 1000,
  },
  {
    id: 'gold_big',
    name: '황금 보물 상자',
    description: '5,000냥 (+1,200냥 보너스)',
    priceLabel: '₩9,900',
    badge: '최고 혜택',
    gold: 6200,
  },
];
