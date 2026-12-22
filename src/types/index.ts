export type AppRoute = 'home' | 'play' | 'dojo' | 'shop' | 'pass';

export type TargetKind =
  | 'lantern'
  | 'bomb'
  | 'gold'
  | 'sakura'
  | 'spike'
  | 'boss'
  | 'archer'
  | 'shielded';

export type BladeId = 'sakura' | 'crimson' | 'gold_dragon' | 'jade_ink';

export type TrainingKey = 'slashWidth' | 'focusTime' | 'goldBonus';

export type PreRunBoosterId = 'shield' | 'headStart';

export type StoreOfferId =
  | 'starter_ronin'
  | 'climb_pass_vip'
  | 'remove_ads'
  | 'gold_small'
  | 'gold_big';

export interface BladeDef {
  id: BladeId;
  name: string;
  tagline: string;
  perkLabel: string;
  cost: number;
  trailPrimary: string;
  trailSecondary: string;
  scarfColor: string;
  bonusRange: number;
  bonusGoldPct: number;
}

export interface TargetEntity {
  id: number;
  kind: TargetKind;
  x: number;
  y: number;
  radius: number;
  vx: number;
  phase: number;
  hp: number;
  maxHp: number;
  hitFlash: number;
  shieldAngle?: number;
  fireTimer?: number;
  alive: boolean;
}

export interface ProjectileEntity {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  parried: boolean;
  life: number;
}

export interface AfterimageEntity {
  x: number;
  y: number;
  facing: number;
  alpha: number;
}

export interface SlicedHalf {
  kind: TargetKind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  angle: number;
  vAngle: number;
  color: string;
  side: -1 | 1;
  life: number;
  maxLife: number;
}

export interface SlashTrail {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  color: string;
  glow: string;
  width: number;
  life: number;
  maxLife: number;
}

export interface PetalParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  angle: number;
  vAngle: number;
  color: string;
  life: number;
  maxLife: number;
}

export interface CalloutText {
  x: number;
  y: number;
  vy: number;
  text: string;
  color: string;
  scale: number;
  life: number;
  maxLife: number;
}

export interface PlayHudState {
  heightMeters: number;
  score: number;
  goldEarned: number;
  combo: number;
  maxCombo: number;
  slicedCount: number;
  bossesDefeated: number;
  dashesLeft: number;
  maxDashes: number;
  fever: number;
  isSakuraRush: boolean;
  isSlowMo: boolean;
  shieldActive: boolean;
  started: boolean;
  canRevive: boolean;
  gameOver: boolean;
  deathReason: 'mist' | 'spike' | null;
}

export interface DailyBounty {
  id: string;
  title: string;
  metric: 'sliced' | 'height' | 'combo' | 'boss';
  target: number;
  progress: number;
  rewardGold: number;
  claimed: boolean;
}

export interface ClimbPassTier {
  tier: number;
  requiredMeters: number;
  freeGold: number;
  vipGold: number;
  vipLabel: string;
}

export interface StoreOffer {
  id: StoreOfferId;
  name: string;
  description: string;
  priceLabel: string;
  badge?: string;
  gold?: number;
  unlockBlade?: BladeId;
  removesAds?: boolean;
  unlocksPassVip?: boolean;
}

export interface PlayerSave {
  version: number;
  gold: number;
  bestHeight: number;
  bestScore: number;
  totalSliced: number;
  totalBossesDefeated: number;
  totalRuns: number;
  runsSinceInterstitial: number;
  training: Record<TrainingKey, number>;
  ownedBlades: BladeId[];
  equippedBlade: BladeId;
  activeBoosters: Record<PreRunBoosterId, boolean>;
  adsRemoved: boolean;
  starterBought: boolean;
  passVipActive: boolean;
  claimedFreePassTiers: number[];
  claimedVipPassTiers: number[];
  dailyStreak: number;
  lastCheckInDate: string | null;
  bountyDate: string;
  bounties: DailyBounty[];
  soundOn: boolean;
  hapticsOn: boolean;
}
