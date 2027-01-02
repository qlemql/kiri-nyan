export type AppRoute = 'home' | 'play' | 'dojo' | 'shop' | 'pass';

export type TargetKind =
  | 'lantern'
  | 'bomb'
  | 'gold'
  | 'sakura'
  | 'spike'
  | 'boss'
  | 'archer'
  | 'shielded'
  | 'phantom'
  | 'charger';

export type BladeId =
  | 'sakura'
  | 'crimson'
  | 'gold_dragon'
  | 'jade_ink'
  | 'phantom_violet'
  | 'eclipse_blade';

export type CatSkinId =
  | 'classic'
  | 'calico'
  | 'shadow'
  | 'sakura_lord'
  | 'moon_fox'
  | 'emperor';

export type AltitudeZoneId =
  | 'sakura_village'
  | 'sunset_bamboo'
  | 'moonlit_shrine'
  | 'blood_citadel'
  | 'celestial_clouds'
  | 'abyss_eclipse';

export interface CatSkinDef {
  id: CatSkinId;
  name: string;
  tagline: string;
  perkLabel: string;
  cost: number;
  furColor: string;
  accentColor: string;
  eyeColor: string;
  bonusGoldPct: number;
}

export interface ConsumableBundleDef {
  id: 'shield_pack' | 'headstart_pack' | 'revive_pack';
  boosterId: PreRunBoosterId | 'revive';
  name: string;
  desc: string;
  count: number;
  cost: number;
  badge?: string;
}

export type TrainingKey = 'slashWidth' | 'focusTime' | 'goldBonus';

export type PreRunBoosterId = 'shield' | 'headStart';

export type StoreOfferId =
  | 'starter_ronin'
  | 'climb_pass_vip'
  | 'remove_ads'
  | 'master_bundle'
  | 'gold_small'
  | 'gold_big';

export type DailyChallengeModifier = 'bomb_fest' | 'gold_rush' | 'archer_gauntlet';

export interface DailyChallengeDef {
  date: string;
  modifier: DailyChallengeModifier;
  name: string;
  desc: string;
  targetMeters: number;
  rewardGold: number;
  rewardShieldTickets: number;
}

export interface AchievementDef {
  id: string;
  title: string;
  desc: string;
  badgeTitle: string;
  metric:
    | 'bestHeight'
    | 'totalSliced'
    | 'totalBossesDefeated'
    | 'ownedBlades'
    | 'ownedSkins'
    | 'totalRuns'
    | 'ownedRelics'
    | 'totalRelicLevels';
  target: number;
  rewardGold: number;
  rewardShields?: number;
  rewardRevives?: number;
}

export interface BladeDef {
  id: BladeId;
  name: string;
  tagline: string;
  perkLabel: string;
  passiveLabel: string;
  cost: number;
  trailPrimary: string;
  trailSecondary: string;
  scarfColor: string;
  bonusRange: number;
  bonusGoldPct: number;
}

export type RunScrollId =
  | 'lightning_chain'
  | 'four_dashes'
  | 'sakura_bloom'
  | 'gold_magnet'
  | 'boss_slayer'
  | 'iron_mind'
  | 'flame_burst'
  | 'guardian_spirit';

export interface RunScrollDef {
  id: RunScrollId;
  name: string;
  badge: string;
  shortDesc: string;
  color: string;
}

export type RelicRarity = 'rare' | 'epic' | 'legendary' | 'mythic';

export type RelicId =
  | 'wooden_bell'
  | 'wind_fan'
  | 'amber_charm'
  | 'thunder_drum'
  | 'sakura_hairpin'
  | 'golden_toad'
  | 'phoenix_feather'
  | 'celestial_seal';

export interface RelicDef {
  id: RelicId;
  name: string;
  rarity: RelicRarity;
  icon: string;
  desc: string;
  perLevelDesc: string;
}

export interface RelicSaveEntry {
  level: number;
  shards: number;
}

export interface ComputedRelicBonuses {
  bonusRangePx: number;
  bonusGoldPct: number;
  bonusFocusSec: number;
  startingFever: number;
  feverGainPct: number;
  autoShield: boolean;
  shieldInvulnBonusSec: number;
  bossBonusDamage: number;
  lightningEveryKills: number;
  lightningRadiusPx: number;
  piggyBankBonusPct: number;
}

export interface ShrineSummonResult {
  relicId: RelicId;
  rarity: RelicRarity;
  isNew: boolean;
  leveledUp: boolean;
  newLevel: number;
  refundedGold: number;
}

export type ScrollSynergyId =
  | 'storm_inferno'
  | 'celestial_unleashed'
  | 'golden_execution'
  | 'absolute_aegis';

export interface ScrollSynergyDef {
  id: ScrollSynergyId;
  name: string;
  badge: string;
  requires: readonly [RunScrollId, RunScrollId];
  desc: string;
  color: string;
}

export interface CollectionMasteryBonus {
  bonusRangePx: number;
  bonusGoldPct: number;
  bonusFocusSec: number;
  extraBlades: number;
  extraSkins: number;
  totalRelicLevels: number;
}

export interface NewcomerStepDef {
  id: string;
  step: number;
  title: string;
  desc: string;
  metric:
    | 'totalRuns'
    | 'totalTraining'
    | 'bestHeight'
    | 'ownedRelics'
    | 'totalBossesDefeated'
    | 'ownedBlades';
  target: number;
  rewardGold: number;
  rewardShields?: number;
  rewardRevives?: number;
}

export interface DailyRunChestDef {
  runsRequired: number;
  label: string;
  rewardGold: number;
  rewardShields?: number;
  rewardRevives?: number;
}

export type BossArchetype = 'daruma' | 'shogun' | 'kitsune';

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
  bossArchetype?: BossArchetype;
  bossEnraged?: boolean;
  shieldAngle?: number;
  fireTimer?: number;
  phaseTimer?: number;
  isPhasedOut?: boolean;
  chargeTimer?: number;
  chargeState?: 'idle' | 'telegraph' | 'dashing';
  chargeAngle?: number;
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

export interface ActiveBossHud {
  name: string;
  hint: string;
  archetype: BossArchetype;
  hp: number;
  maxHp: number;
  enraged: boolean;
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
  rushChain?: number;
  isSlowMo: boolean;
  shieldActive: boolean;
  started: boolean;
  canRevive: boolean;
  gameOver: boolean;
  deathReason: 'mist' | 'spike' | 'arrow' | null;
  activeScrolls?: RunScrollId[];
  activeSynergies?: ScrollSynergyId[];
  pendingScrollChoices?: RunScrollId[] | null;
  scrollRerollAvailable?: boolean;
  activeBoss?: ActiveBossHud | null;
  slowMoRatio?: number;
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
  reviveTickets?: number;
  unlockBlade?: BladeId;
  unlockSkin?: CatSkinId;
  removesAds?: boolean;
  grantsDoubleGold?: boolean;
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
  ownedSkins?: CatSkinId[];
  equippedSkin?: CatSkinId;
  consumables?: Record<PreRunBoosterId, number>;
  reviveTickets?: number;
  dailyFreeReviveDate?: string;
  dailyFreeRevivesUsed?: number;
  dailyTrialBladeDate?: string;
  dailyTrialBladeUsed?: boolean;
  luckyPouchClaimsToday?: number;
  luckyPouchDate?: string;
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
  lastActiveAt?: number;
  claimedAchievements?: string[];
  equippedTitle?: string;
  dailyChallengeDate?: string;
  dailyChallengeBestMeters?: number;
  dailyChallengeClaimed?: boolean;
  masterBundleBought?: boolean;
  tutorialSeen?: boolean;
  nickname?: string;
  soundOn: boolean;
  bgmOn?: boolean;
  hapticsOn: boolean;
  relics?: Partial<Record<RelicId, RelicSaveEntry>>;
  equippedRelics?: RelicId[];
  shrinePityCount?: number;
  shrineFreeDrawDate?: string | null;
  shrineFreeDrawUsed?: boolean;
  piggyBankGold?: number;
  weeklyKey?: string | null;
  weeklyBestHeight?: number;
  weeklyClaimedKey?: string | null;
  claimedNewcomerSteps?: string[];
  newcomerGrandClaimed?: boolean;
  dailyRunsDate?: string;
  dailyRunsToday?: number;
  claimedDailyRunChests?: number[];
  adSkipDate?: string;
  adSkipsUsedToday?: number;
  goldBigFirstBought?: boolean;
  piggyBankLastBreakDate?: string | null;
}
