import {
  BASE_DASH_DIST,
  computeRelicBonuses,
  drawScrollChoices,
  getActiveScrollSynergies,
  getAltitudeGoldMultiplier,
  GRAVITY,
  INK_PALETTE,
  RUN_SCROLL_LIST,
  RUN_SCROLLS,
  SCROLL_ALTITUDE_GATES,
  SCROLL_SYNERGIES,
  WORLD_H,
  WORLD_W,
} from '@/constants/gameData';
import {
  drawBestHeightHorizon,
  drawCrossSlashBeam,
  drawDetailedTarget,
  drawFirstRunAimGuide,
  drawInkBackground,
  drawInkMistWave,
  drawProjectileArrow,
  drawRadialSpeedLines,
  drawSamuraiCatHero,
  drawSlicedSpriteHalf,
  drawTaperedSlashTrail,
  getAltitudeZone,
  type CrossSlashBeam,
} from '@/engine/inkArtRenderer';
import { preloadTargetSprites } from '@/engine/spriteAtlas';
import { slashAudio } from '@/services/audio/slashAudio';
import { haptics } from '@/services/haptics/haptics';
import type {
  ActiveBossHud,
  AfterimageEntity,
  AltitudeZoneId,
  BladeDef,
  BossArchetype,
  CalloutText,
  CatSkinId,
  CollectionMasteryBonus,
  ComputedRelicBonuses,
  DailyChallengeModifier,
  PetalParticle,
  PlayHudState,
  ProjectileEntity,
  RunScrollId,
  ScrollSynergyId,
  SlashTrail,
  SlicedHalf,
  TargetEntity,
  TargetKind,
} from '@/types';

export interface KiriEngineConfig {
  blade: BladeDef;
  skinId?: CatSkinId;
  slashWidthBonus: number;
  focusDurationSec: number;
  goldBonusPct: number;
  hasShield?: boolean;
  hasHeadStart?: boolean;
  worldHeight?: number;
  bestHeight?: number;
  challengeModifier?: DailyChallengeModifier;
  relicBonuses?: ComputedRelicBonuses;
  collectionBonus?: Pick<
    CollectionMasteryBonus,
    'bonusRangePx' | 'bonusGoldPct' | 'bonusFocusSec'
  >;
  enableScrollDraft?: boolean;
}

export interface KiriEngineCallbacks {
  onHud: (hud: PlayHudState) => void;
  onGameOver: (hud: PlayHudState) => void;
}

const clamp = (v: number, min: number, max: number): number =>
  Math.max(min, Math.min(max, v));

const minimalAngleDiff = (a: number, b: number): number => {
  let diff = Math.abs(a - b) % (Math.PI * 2);
  if (diff > Math.PI) diff = Math.PI * 2 - diff;
  return diff;
};

// 점 (px, py)와 선분 (x1, y1)-(x2, y2) 사이의 최단 거리
const distToSegment = (
  px: number,
  py: number,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
): number => {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const lenSq = dx * dx + dy * dy;
  if (lenSq < 0.0001) return Math.hypot(px - x1, py - y1);
  const t = clamp(((px - x1) * dx + (py - y1) * dy) / lenSq, 0, 1);
  return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
};

export class KiriSlashEngine {
  private cfg: KiriEngineConfig;
  private cb: KiriEngineCallbacks;
  private worldH: number;

  private playerX = WORLD_W / 2;
  private playerY = WORLD_H - 130;
  private playerVx = 0;
  private playerVy = 0;
  private facing = 1;
  private startY = WORLD_H - 130;

  private cameraY = 0;
  private mistY = WORLD_H + 55;
  private highestSpawnedY = WORLD_H - 180;

  private targets: TargetEntity[] = [];
  private projectiles: ProjectileEntity[] = [];
  private afterimages: AfterimageEntity[] = [];
  private halves: SlicedHalf[] = [];
  private trails: SlashTrail[] = [];
  private petals: PetalParticle[] = [];
  private callouts: CalloutText[] = [];
  private cutFlashes: Array<{
    x: number;
    y: number;
    angle: number;
    color: string;
    life: number;
    maxLife: number;
  }> = [];
  private ambientPetals: Array<{ x: number; y: number; s: number; spd: number; phase: number }> = [];
  private announcedBossIds = new Set<number>();
  private parriedBossHits = new Map<number, Set<number>>();

  private nextId = 1;
  private timeSec = 0;
  private hitStop = 0;
  private shake = 0;

  private started = false;
  private paused = false;
  private gameOver = false;
  private reviveUsed = false;
  private deathReason: 'mist' | 'spike' | 'arrow' | null = null;
  private seenMechanicHints = new Set<string>();
  private deathImpactX = 0;
  private deathImpactY = 0;
  private deathImpactRing = 0;
  private deathFlash = 0;
  private bestHeightTarget = 0;
  private surpassedBest = false;

  private score = 0;
  private goldEarned = 0;
  private heightMeters = 0;
  private combo = 0;
  private maxCombo = 0;
  private slicedCount = 0;
  private bossesDefeated = 0;
  private shieldActive = false;
  private nextBossAltitude = 120;
  private bossCountSpawned = 0;
  private formationIndex = 0;
  private currentZoneId: AltitudeZoneId = 'sakura_village';

  private maxDashes = 3;
  private dashesLeft = 3;

  private fever = 0;
  private rushTimer = 0;
  private rushDuration = 3.2;
  private rushChain = 0;
  private rushChainKeepTimer = 0;

  private isAiming = false;
  private aimWorldX = WORLD_W / 2;
  private aimWorldY = WORLD_H - 280;
  private slowMoRemaining = 1.8;
  private prevLockCount = 0;

  private slashAnimTimer = 0;
  private slashAnimAngle = -Math.PI / 2;
  private slashSwingDir: 1 | -1 = 1;
  private hurtAnimTimer = 0;
  private ascentMomentum = 0;
  private windScrollOffset = 0;
  private stageBanner: {
    eyebrow: string;
    title: string;
    accent: string;
    life: number;
    maxLife: number;
  } | null = null;

  // v1.1.0 / v1.2.0 비급 · 시너지 · 유물 · 도감 마스터리 · 명검 고유 효과 상태
  private readonly relic: ComputedRelicBonuses;
  private readonly collection: Pick<
    CollectionMasteryBonus,
    'bonusRangePx' | 'bonusGoldPct' | 'bonusFocusSec'
  >;
  private activeScrolls: RunScrollId[] = [];
  private activeSynergies: ScrollSynergyId[] = [];
  private triggeredComboMilestones = new Set<number>();
  private aegisRushCooldown = 0;
  private shieldInvulnTimer = 0;
  private bossLanternRespawnTimer = 1.4;
  private pendingScrollChoices: RunScrollId[] | null = null;
  private scrollRerollAvailable = false;
  private lastBossHudKey = '';
  private lastSlowMoBucket = -1;
  private nextScrollGateIndex = 0;
  private killCounterForRelic = 0;
  private killCounterForBlade = 0;
  private killCounterForScroll = 0;
  private lightningArcs: Array<{
    x1: number;
    y1: number;
    x2: number;
    y2: number;
    life: number;
    maxLife: number;
    color: string;
  }> = [];
  private shockwaves: Array<{
    x: number;
    y: number;
    maxRadius: number;
    life: number;
    maxLife: number;
    color: string;
  }> = [];

  // v1.3.0 화려한 타격감 ("뽕맛") 이펙트 풀
  private impactFlash = 0;
  private impactFlashColor = '#FFFFFF';
  private rushBurstOverlay = 0;
  private sparkStreaks: Array<{
    x: number;
    y: number;
    vx: number;
    vy: number;
    len: number;
    color: string;
    life: number;
    maxLife: number;
    isInk?: boolean;
  }> = [];
  private coinBursts: Array<{
    x: number;
    y: number;
    vx: number;
    vy: number;
    rot: number;
    vRot: number;
    life: number;
    maxLife: number;
  }> = [];
  private slashBeams: CrossSlashBeam[] = [];

  constructor(cfg: KiriEngineConfig, cb: KiriEngineCallbacks) {
    preloadTargetSprites();
    this.cfg = cfg;
    this.cb = cb;
    this.relic = cfg.relicBonuses ?? computeRelicBonuses();
    this.collection = cfg.collectionBonus ?? {
      bonusRangePx: 0,
      bonusGoldPct: 0,
      bonusFocusSec: 0,
    };
    this.worldH = cfg.worldHeight ?? WORLD_H;
    this.playerY = this.worldH - 130;
    this.startY = this.worldH - 130;
    this.mistY = this.worldH + 90;
    this.highestSpawnedY = this.worldH - 180;
    this.aimWorldY = this.worldH - 280;
    this.maxDashes = 3 + (cfg.blade.id === 'eclipse_blade' ? 1 : 0);
    this.dashesLeft = this.maxDashes;
    this.shieldActive = Boolean(cfg.hasShield || this.relic.autoShield);
    this.fever = Math.min(90, this.relic.startingFever);
    this.slowMoRemaining = this.getEffectiveFocusDuration();
    this.bossesDefeated = 0;
    this.bestHeightTarget = Math.max(0, cfg.bestHeight ?? 0);
    this.surpassedBest = false;

    for (let i = 0; i < 16; i += 1) {
      this.ambientPetals.push({
        x: Math.random() * WORLD_W,
        y: Math.random() * this.worldH,
        s: 3 + Math.random() * 4,
        spd: 22 + Math.random() * 28,
        phase: Math.random() * Math.PI * 2,
      });
    }

    // 첫 튜토리얼용 표적 3개를 보기 좋게 위쪽에 배치 (한 번에 2~3연 일섬 맛보기!)
    this.targets.push(
      {
        id: this.nextId++,
        kind: 'lantern',
        x: WORLD_W / 2,
        y: this.playerY - 125,
        radius: 22,
        vx: 0,
        phase: 0,
        hp: 1,
        maxHp: 1,
        hitFlash: 0,
        alive: true,
      },
      {
        id: this.nextId++,
        kind: 'lantern',
        x: WORLD_W / 2 + 12,
        y: this.playerY - 210,
        radius: 22,
        vx: 0,
        phase: 1.2,
        hp: 1,
        maxHp: 1,
        hitFlash: 0,
        alive: true,
      },
      {
        id: this.nextId++,
        kind: 'gold',
        x: WORLD_W / 2 - 75,
        y: this.playerY - 285,
        radius: 21,
        vx: 0,
        phase: 2.1,
        hp: 1,
        maxHp: 1,
        hitFlash: 0,
        alive: true,
      },
    );
    this.highestSpawnedY = this.playerY - 310;
    this.ensureTargetsAbove();
    this.emitHud();
  }

  private getActiveBossHud = (): ActiveBossHud | null => {
    const boss = this.targets.find(
      (t) =>
        t.alive &&
        t.kind === 'boss' &&
        t.y >= this.cameraY - 90 &&
        t.y <= this.cameraY + this.worldH + 40,
    );
    if (!boss) return null;
    const archetype: BossArchetype = boss.bossArchetype ?? 'daruma';
    const meta =
      archetype === 'shogun'
        ? { name: '강철 장군', hint: '방패 뒤 약점 공략' }
        : archetype === 'kitsune'
          ? { name: '구미호 환수', hint: '실체화 순간 일섬' }
          : { name: '요괴 달마', hint: '화살 반사 2타' };
    return {
      name: meta.name,
      hint: meta.hint,
      archetype,
      hp: Math.max(0, boss.hp),
      maxHp: boss.maxHp,
      enraged: Boolean(boss.bossEnraged),
    };
  };

  private getSlowMoRatio = (): number =>
    Math.max(0, Math.min(1, this.slowMoRemaining / Math.max(0.1, this.getEffectiveFocusDuration())));

  private getBossHudKey = (boss: ActiveBossHud | null): string =>
    boss ? `${boss.archetype}:${boss.hp}/${boss.maxHp}:${boss.enraged ? 1 : 0}` : '';

  getHud = (): PlayHudState => ({
    heightMeters: this.heightMeters,
    score: Math.round(this.score),
    goldEarned: Math.round(this.goldEarned),
    combo: this.combo,
    maxCombo: this.maxCombo,
    slicedCount: this.slicedCount,
    bossesDefeated: this.bossesDefeated,
    dashesLeft: this.dashesLeft,
    maxDashes: this.maxDashes,
    fever: Math.round(this.fever),
    isSakuraRush: this.rushTimer > 0,
    rushChain: this.rushChain,
    isSlowMo: this.isAiming && this.slowMoRemaining > 0 && this.started,
    shieldActive: this.shieldActive,
    started: this.started,
    canRevive: !this.reviveUsed,
    gameOver: this.gameOver,
    deathReason: this.deathReason,
    activeScrolls: [...this.activeScrolls],
    activeSynergies: [...this.activeSynergies],
    pendingScrollChoices: this.pendingScrollChoices ? [...this.pendingScrollChoices] : null,
    scrollRerollAvailable: this.scrollRerollAvailable,
    activeBoss: this.getActiveBossHud(),
    slowMoRatio: this.getSlowMoRatio(),
  });

  private hasScroll = (id: RunScrollId): boolean => this.activeScrolls.includes(id);

  private hasSynergy = (id: ScrollSynergyId): boolean => this.activeSynergies.includes(id);

  private getEffectiveFocusDuration = (): number =>
    (this.cfg.focusDurationSec + this.relic.bonusFocusSec + this.collection.bonusFocusSec) *
    (this.hasScroll('iron_mind') ? 1.35 : 1);

  private handleShieldBreak = (originX: number, originY: number): void => {
    this.shieldActive = false;
    const invulnDur = 0.75 + this.relic.shieldInvulnBonusSec;
    this.shieldInvulnTimer = Math.max(this.shieldInvulnTimer, invulnDur);
    this.hurtAnimTimer = 0.28;
    this.shake = Math.max(this.shake, 11);
    this.impactFlash = Math.max(this.impactFlash, 0.22);
    this.impactFlashColor = '#99F6E4';
    slashAudio.playShieldBreak();
    haptics.heavy();
    this.spawnPetals(originX, originY, INK_PALETTE.shieldJade, 14);
    this.spawnSparks(originX, originY, '#5EEAD4', 12);

    // 방패 파괴 직후 근접 적 탄막을 제거해 연속 피격 즉사 방지
    for (const proj of this.projectiles) {
      if (proj.parried) continue;
      if (Math.hypot(proj.x - originX, proj.y - originY) <= 90) {
        proj.life = 0;
      }
    }

    if (this.hasSynergy('absolute_aegis') && this.aegisRushCooldown <= 0) {
      this.aegisRushCooldown = 12;
      const cleanseRadius = 185;
      this.shockwaves.push({
        x: originX,
        y: originY,
        maxRadius: cleanseRadius,
        life: 0.42,
        maxLife: 0.42,
        color: '#1B8782',
      });
      for (const target of this.targets) {
        if (!target.alive || target.kind === 'boss') continue;
        if (Math.hypot(target.x - originX, target.y - originY) <= cleanseRadius) {
          this.killTarget(target, 0, 2, false);
        }
      }
      for (const proj of this.projectiles) {
        if (proj.parried) continue;
        if (Math.hypot(proj.x - originX, proj.y - originY) <= cleanseRadius) {
          proj.life = 0;
        }
      }
      this.dashesLeft = this.maxDashes;
      this.activateSakuraRush(1.4);
      this.spawnCallout(originX, originY - 40, '절대 결계 정화', '#1B8782', 1.24);
    } else {
      this.spawnCallout(this.playerX, this.playerY - 38, '수호 발동', INK_PALETTE.shieldJade, 1.18);
    }
  };

  private openScrollDraft = (): void => {
    if (!this.cfg.enableScrollDraft || this.gameOver || this.pendingScrollChoices) return;
    if (this.activeScrolls.length >= RUN_SCROLL_LIST.length) return;
    const choices = drawScrollChoices(this.activeScrolls, 3);
    if (choices.length === 0) return;
    this.pendingScrollChoices = choices;
    this.scrollRerollAvailable = true;
    this.isAiming = false;
    this.prevLockCount = 0;
    slashAudio.playBossAppear();
    haptics.success();
    this.emitHud();
  };

  selectScroll = (id: RunScrollId): boolean => {
    if (this.gameOver || !this.pendingScrollChoices || !this.pendingScrollChoices.includes(id)) {
      return false;
    }
    if (!this.activeScrolls.includes(id)) {
      this.activeScrolls.push(id);
    }
    this.pendingScrollChoices = null;
    this.scrollRerollAvailable = false;

    if (id === 'four_dashes') {
      this.maxDashes += 1;
      this.dashesLeft = this.maxDashes;
    } else if (id === 'guardian_spirit') {
      this.shieldActive = true;
    }

    const def = RUN_SCROLLS[id];
    const nextSynergies = getActiveScrollSynergies(this.activeScrolls);
    const newlyUnlocked = nextSynergies.filter((syn) => !this.activeSynergies.includes(syn));
    this.activeSynergies = nextSynergies;

    if (newlyUnlocked.length > 0) {
      const synDef = SCROLL_SYNERGIES[newlyUnlocked[0]];
      slashAudio.playSynergyAwaken();
      this.shake = Math.max(this.shake, 11);
      this.impactFlash = Math.max(this.impactFlash, 0.34);
      this.impactFlashColor = '#FDE047';
      this.rushBurstOverlay = 1;
      this.shockwaves.push({
        x: this.playerX,
        y: this.playerY,
        maxRadius: 155,
        life: 0.45,
        maxLife: 0.45,
        color: synDef.color,
      });
      this.spawnSparks(this.playerX, this.playerY, '#FACC15', 16);
      this.spawnPetals(this.playerX, this.playerY, '#FACC15', 18);
      this.showStageBanner('SYNERGY', `${synDef.name} 공명 각성!`, synDef.color, 2.3);
    } else {
      slashAudio.playScrollSelect();
      this.spawnSparks(this.playerX, this.playerY, def.color, 8);
      this.showStageBanner('SCROLL', `${def.name} 습득`, def.color, 1.8);
    }
    this.emitHud();
    return true;
  };

  rerollScrollChoices = (): boolean => {
    if (this.gameOver || !this.pendingScrollChoices || !this.scrollRerollAvailable) return false;
    this.scrollRerollAvailable = false;
    const fresh = drawScrollChoices(this.activeScrolls, 3, this.pendingScrollChoices);
    if (fresh.length > 0) {
      this.pendingScrollChoices = fresh;
    }
    slashAudio.playDashWhoosh();
    haptics.light();
    this.emitHud();
    return true;
  };

  // 테스트 및 특수 이벤트용 표적 직접 배치
  spawnTarget = (target: Omit<TargetEntity, 'id'>): TargetEntity => {
    const entity: TargetEntity = {
      ...target,
      id: this.nextId++,
    };
    this.targets.push(entity);
    return entity;
  };

  // 테스트 및 특수 이벤트용 투사체 직접 배치
  spawnProjectile = (proj: Omit<ProjectileEntity, 'id'>): ProjectileEntity => {
    const entity: ProjectileEntity = {
      ...proj,
      id: this.nextId++,
    };
    this.projectiles.push(entity);
    return entity;
  };

  getPlayerPosition = (): { x: number; y: number } => ({
    x: this.playerX,
    y: this.playerY,
  });

  getTargets = (): readonly TargetEntity[] => this.targets;

  private getBaseMistSpeed = (altitudeMeters: number): number => {
    if (altitudeMeters <= 120) {
      // 초반 0~120m: 첫판 무강화 유저가 조준·연쇄 리듬을 익힐 수 있도록 완만한 안개 상승
      return 24 + altitudeMeters * 0.35;
    }
    if (altitudeMeters <= 500) {
      return 66 + ((altitudeMeters - 120) * 202) / 380;
    }
    return 268 + (altitudeMeters - 500) * 0.22;
  };

  private getFocusDrainMult = (altitudeMeters: number): number => {
    if (altitudeMeters <= 120) {
      return 1 + altitudeMeters * 0.0012;
    }
    return 1.144 + (altitudeMeters - 120) * 0.00375;
  };

  private getSlowMoTimeScale = (altitudeMeters: number): number => {
    if (altitudeMeters < 120) {
      return 0.12 + (altitudeMeters / 120) * 0.0856;
    }
    return 0.16 + Math.min(0.42, altitudeMeters * 0.00038);
  };

  getDifficultyMetrics = (
    altitudeMeters: number = this.heightMeters,
  ): {
    focusDrainMult: number;
    effectiveFocusSec: number;
    slowMoTimeScale: number;
    mistSpeed: number;
    gapScale: number;
    enemyPatrolSpeed: number;
    hazardPayMult: number;
    dashRange: number;
  } => {
    const focusDrainMult = this.getFocusDrainMult(altitudeMeters);
    const effectiveFocusSec = this.cfg.focusDurationSec / focusDrainMult;
    const slowMoTimeScale = this.getSlowMoTimeScale(altitudeMeters);
    const mistSpeed = this.getBaseMistSpeed(altitudeMeters);
    const gapScale = 1 + Math.min(0.38, Math.max(0, altitudeMeters - 90) * 0.00036);
    const enemyPatrolSpeed = 54 + Math.min(160, altitudeMeters * 0.16);
    const hazardPayMult = getAltitudeGoldMultiplier(altitudeMeters);
    return {
      focusDrainMult,
      effectiveFocusSec,
      slowMoTimeScale,
      mistSpeed,
      gapScale,
      enemyPatrolSpeed,
      hazardPayMult,
      dashRange: this.getDashRange(altitudeMeters),
    };
  };

  getWorldHeight = (): number => this.worldH;

  setPaused = (paused: boolean): void => {
    this.paused = paused;
    if (paused) {
      this.isAiming = false;
      this.prevLockCount = 0;
      this.emitHud();
    }
  };

  isPaused = (): boolean => this.paused;

  setWorldHeight = (height: number): void => {
    if (!Number.isFinite(height) || height <= 0) return;
    const nextH = Math.max(400, Math.round(height));
    if (nextH === this.worldH) return;

    const delta = nextH - this.worldH;
    this.worldH = nextH;

    if (!this.started) {
      this.playerY += delta;
      this.startY += delta;
      this.mistY += delta;
      this.aimWorldY += delta;
      this.highestSpawnedY += delta;
      for (const t of this.targets) {
        t.y += delta;
      }
      for (const p of this.ambientPetals) {
        p.y = Math.random() * this.worldH;
      }
    }
    this.ensureTargetsAbove();
  };

  private emitHud = (): void => {
    const hud = this.getHud();
    this.lastBossHudKey = this.getBossHudKey(hud.activeBoss ?? null);
    this.lastSlowMoBucket = Math.round((hud.slowMoRatio ?? 1) * 20);
    this.cb.onHud(hud);
  };

  // 연속 상승 기세(ascentMomentum) + 연속 게이지 질주(rushChain) 기반 가속 배율
  // (고도 고정 보너스 없이, 연속으로 올라가지 못하면 즉시 1.00x 기본 속도로 복귀!)
  getClimbSpeedMult = (): number => {
    const rushChainBonus = Math.min(0.45, Math.max(0, this.rushChain - 1) * 0.15);
    const momentumAccel = this.ascentMomentum * 0.36;
    const comboAccel = Math.min(0.24, this.combo * 0.022);
    return 1 + Math.min(0.95, rushChainBonus + momentumAccel + comboAccel);
  };

  // 게이지가 100% 차서 올라가는 '벚꽃 질주'가 연속 발동될수록 단계별로 크게 가속!
  getRushUpwardVelocity = (): number => {
    const chainStage = Math.max(1, this.rushChain);
    const chainAccel = Math.min(940, (chainStage - 1) * 240);
    return -(860 + chainAccel);
  };

  getRushChain = (): number => this.rushChain;

  getAscentMomentum = (): number => this.ascentMomentum;

  private resetClimbAcceleration = (): void => {
    this.combo = 0;
    this.ascentMomentum = 0;
    this.rushChain = 0;
    this.rushChainKeepTimer = 0;
  };

  private maybeEnrageBoss = (boss: TargetEntity): void => {
    if (
      boss.kind !== 'boss' ||
      boss.bossEnraged ||
      boss.hp <= 0 ||
      boss.maxHp < 4 ||
      boss.hp > Math.ceil(boss.maxHp / 2)
    ) {
      return;
    }
    boss.bossEnraged = true;
    boss.vx *= 1.35;
    this.shake = Math.max(this.shake, 10);
    this.impactFlash = Math.max(this.impactFlash, 0.2);
    this.impactFlashColor = '#FDA4AF';
    this.spawnPetals(boss.x, boss.y, '#E11D48', 16);
    this.spawnSparks(boss.x, boss.y, '#E11D48', 12);
    this.showStageBanner('BOSS ENRAGE', '보스 광폭화! 이동·탄막 가속', '#E11D48', 1.9);
  };
  private getDashRange = (_altitudeMeters: number = this.heightMeters): number =>
    BASE_DASH_DIST +
    this.cfg.blade.bonusRange +
    this.relic.bonusRangePx +
    this.collection.bonusRangePx +
    Math.round(this.ascentMomentum * 26 + Math.min(26, this.combo * 2.2));

  private getScaledRushDuration = (): number =>
    this.heightMeters >= 700 ? 1.75 : this.heightMeters >= 260 ? 2.15 : 2.55;

  private getSlashHitPadding = (): number =>
    26 + this.cfg.slashWidthBonus + (this.hasScroll('iron_mind') ? 12 : 0);

  private getParryPadding = (): number =>
    Math.round((this.getSlashHitPadding() + 8) * (this.cfg.blade.id === 'jade_ink' ? 1.45 : 1));

  private getEarlyHitAssist = (): number =>
    this.heightMeters < 140 ? Math.round((1 - this.heightMeters / 140) * 5) : 0;

  private getGoldMultiplier = (): number =>
    1 +
    (this.cfg.goldBonusPct +
      this.cfg.blade.bonusGoldPct +
      this.relic.bonusGoldPct +
      this.collection.bonusGoldPct +
      (this.hasScroll('gold_magnet') ? 35 : 0)) /
      100;

  // --- 사용자 원터치 조준 & 일섬 ---
  beginAim = (screenX: number, screenY: number): void => {
    if (this.paused || this.gameOver || this.pendingScrollChoices || this.rushTimer > 0) return;
    if (this.dashesLeft <= 0) return;

    slashAudio.unlock();
    this.isAiming = true;
    this.prevLockCount = 0;
    // 허공 난사로 슬로우를 무한 초기화하지 못하도록 최소 비상 조준 유예(0.18s)만 보장
    const maxFocus = this.getEffectiveFocusDuration();
    this.slowMoRemaining = Math.min(maxFocus, Math.max(this.slowMoRemaining, 0.18));
    if (this.started) {
      slashAudio.playSlowMoEnter();
    }
    this.updateAim(screenX, screenY);
    this.emitHud();
  };

  updateAim = (screenX: number, screenY: number): void => {
    if (this.paused || !this.isAiming) return;
    this.aimWorldX = screenX;
    this.aimWorldY = screenY + this.cameraY;

    const lockCount = this.countAimLockedTargets();
    if (lockCount > this.prevLockCount) {
      haptics.selectionChanged();
    }
    this.prevLockCount = lockCount;
  };

  cancelAim = (): void => {
    if (!this.isAiming) return;
    this.isAiming = false;
    this.prevLockCount = 0;
    this.emitHud();
  };

  releaseSlash = (): boolean => {
    if (this.paused || !this.isAiming || this.gameOver) return false;
    this.isAiming = false;
    this.prevLockCount = 0;

    if (this.dashesLeft <= 0) {
      this.emitHud();
      return false;
    }

    const dx = this.aimWorldX - this.playerX;
    const dy = this.aimWorldY - this.playerY;
    const rawDist = Math.hypot(dx, dy);

    // 너무 가까우면 바로 위쪽으로 자동 조준
    const angle = rawDist < 12 ? -Math.PI / 2 : Math.atan2(dy, dx);
    return this.executeSlash(angle);
  };

  // 테스트/단축키용 직접 일섬 실행
  executeSlash = (angle: number): boolean => {
    if (!Number.isFinite(angle) || this.gameOver || this.pendingScrollChoices || this.dashesLeft <= 0) {
      return false;
    }

    const isFirstSlash = !this.started;
    this.started = true;
    this.dashesLeft -= 1;

    const range = this.getDashRange();
    const startX = this.playerX;
    const startY = this.playerY;
    const endX = clamp(startX + Math.cos(angle) * range, 24, WORLD_W - 24);
    const endY = startY + Math.sin(angle) * range;

    this.facing = endX >= startX ? 1 : -1;
    this.slashAnimTimer = 0.28;
    this.slashAnimAngle = angle;
    this.slashSwingDir = this.slashSwingDir === 1 ? -1 : 1;

    // 검기 궤적 기록
    this.trails.push({
      x1: startX,
      y1: startY,
      x2: endX,
      y2: endY,
      color: this.cfg.blade.trailPrimary,
      glow: this.cfg.blade.trailSecondary,
      width: 14,
      life: 0.34,
      maxLife: 0.34,
    });

    // 일섬 잔상 3개 보간 생성
    for (let i = 1; i <= 3; i += 1) {
      const t = i / 4;
      this.afterimages.push({
        x: startX + (endX - startX) * t,
        y: startY + (endY - startY) * t,
        facing: this.facing,
        alpha: 0.24 + i * 0.14,
      });
    }

    slashAudio.playDashWhoosh();
    haptics.light();

    // 경로 상의 적 투사체 패링 판정
    const hitPad = this.getSlashHitPadding();
    const parryPad = this.getParryPadding();
    const parryGoldMult = this.cfg.blade.id === 'jade_ink' ? 2 : 1;
    let parriedCount = 0;
    let parryFeverGained = 0;
    for (const proj of this.projectiles) {
      if (proj.parried || proj.life <= 0) continue;
      const d = distToSegment(proj.x, proj.y, startX, startY, endX, endY);
      if (d <= proj.radius + parryPad) {
        proj.parried = true;
        proj.vx = -proj.vx * 2.1;
        proj.vy = -proj.vy * 2.1;
        proj.life = Math.max(proj.life, 2.5);
        parriedCount += 1;

        this.score += 150;
        this.goldEarned += Math.max(5, Math.round(5 * this.getGoldMultiplier())) * parryGoldMult;
        this.spawnPetals(proj.x, proj.y, INK_PALETTE.goldBag, 10);
        if (this.rushTimer <= 0 && parryFeverGained < 45) {
          const stepFever = parriedCount === 1 ? 25 : parriedCount === 2 ? 12 : 6;
          const actualFever = Math.min(stepFever, 45 - parryFeverGained);
          parryFeverGained += actualFever;
          this.fever = Math.min(100, this.fever + actualFever);
        }
      }
    }

    // 경로 상의 표적 충돌 및 근접 스침(Graze) 판정
    const hitTargets: TargetEntity[] = [];
    const blockedShields: TargetEntity[] = [];
    const grazedSpikes: TargetEntity[] = [];
    const grazedTargetIds = new Set<number>();
    let hitSpike: TargetEntity | null = null;

    for (const target of this.targets) {
      if (!target.alive) continue;
      const d = distToSegment(target.x, target.y, startX, startY, endX, endY);
      if (target.kind === 'spike') {
        // 가시는 칼날 반경 기준 정밀 판정 + 스치면 간발의 차 보너스!
        if (d <= target.radius + 9) {
          hitSpike = target;
        } else if (d <= target.radius + 38 && !grazedTargetIds.has(target.id)) {
          grazedTargetIds.add(target.id);
          grazedSpikes.push(target);
        }
        continue;
      }

      const targetHitPad =
        target.kind === 'shielded' ? hitPad : hitPad + this.getEarlyHitAssist();
      if (d <= target.radius + targetHitPad) {
        if (
          (target.kind === 'phantom' ||
            (target.kind === 'boss' && target.bossArchetype === 'kitsune')) &&
          target.isPhasedOut &&
          this.rushTimer <= 0 &&
          this.cfg.blade.id !== 'phantom_violet'
        ) {
          this.spawnCallout(
            target.x,
            target.y - 22,
            target.kind === 'boss' ? '구미호 은신' : '은신',
            '#6366F1',
            0.95,
          );
          continue;
        }
        if (
          (target.kind === 'shielded' ||
            (target.kind === 'boss' && target.bossArchetype === 'shogun')) &&
          this.rushTimer <= 0
        ) {
          const attackFromAngle = Math.atan2(startY - target.y, startX - target.x);
          const shieldAngle = target.shieldAngle ?? Math.PI / 2;
          const angleDiff = minimalAngleDiff(attackFromAngle, shieldAngle);
          const blockHalfAngle = target.kind === 'boss' ? 1.05 : 1.15;
          const canBreakShield =
            this.cfg.blade.id === 'eclipse_blade' && this.combo >= 5;
          if (angleDiff < blockHalfAngle && !canBreakShield) {
            blockedShields.push(target);
          } else {
            if (angleDiff < blockHalfAngle && canBreakShield) {
              slashAudio.playShieldShatterBreak();
              this.impactFlash = Math.max(this.impactFlash, 0.2);
              this.impactFlashColor = '#FDE047';
              this.slashBeams.push({
                x: target.x,
                y: target.y,
                angle: Math.atan2(endY - startY, endX - startX),
                length: 140,
                width: 9,
                color: '#FDE047',
                cross: true,
                life: 0.28,
                maxLife: 0.28,
              });
              this.spawnSparks(target.x, target.y, '#E2E8F0', 14);
              this.spawnCallout(target.x, target.y - 28, '방패 파쇄', '#BE123C', 1.16);
              this.spawnPetals(target.x, target.y, '#FDE047', 10);
            }
            hitTargets.push(target);
          }
        } else {
          hitTargets.push(target);
        }
      }
    }

    // 이동 적용 (정면 방패에 막힌 경우, 다른 표적이 있더라도 방패를 관통하지 않고 앞에서 강하게 튕겨남!)
    const primaryBlockedShield =
      blockedShields.length > 0
        ? blockedShields.reduce((closest, cur) =>
            Math.hypot(cur.x - startX, cur.y - startY) <
            Math.hypot(closest.x - startX, closest.y - startY)
              ? cur
              : closest,
          )
        : null;

    if (primaryBlockedShield) {
      const shieldDist = Math.hypot(
        primaryBlockedShield.x - startX,
        primaryBlockedShield.y - startY,
      );

      // 방패 뒤쪽에 있던 표적들은 관통 베기에서 제외 (방패 앞쪽 표적만 유효)
      for (let i = hitTargets.length - 1; i >= 0; i -= 1) {
        const t = hitTargets[i];
        if (Math.hypot(t.x - startX, t.y - startY) > shieldDist + 4) {
          hitTargets.splice(i, 1);
        }
      }
      // 방패 뒤쪽의 가시·스침도 물리적으로 도달하지 않으므로 제외
      if (
        hitSpike &&
        Math.hypot(hitSpike.x - startX, hitSpike.y - startY) > shieldDist + 4
      ) {
        hitSpike = null;
      }
      for (let i = grazedSpikes.length - 1; i >= 0; i -= 1) {
        const s = grazedSpikes[i];
        if (Math.hypot(s.x - startX, s.y - startY) > shieldDist + 4) {
          grazedSpikes.splice(i, 1);
        }
      }

      const toStartX = startX - primaryBlockedShield.x;
      const toStartY = startY - primaryBlockedShield.y;
      const toStartDist = Math.hypot(toStartX, toStartY) || 1;
      const bounceOffset = primaryBlockedShield.radius + 28;
      const impactX = clamp(
        primaryBlockedShield.x + (toStartX / toStartDist) * bounceOffset,
        24,
        WORLD_W - 24,
      );
      const impactY = primaryBlockedShield.y + (toStartY / toStartDist) * bounceOffset;

      // 검기 궤적 및 잔상도 방패 충돌 지점에서 끊기도록 조정
      const lastTrail = this.trails[this.trails.length - 1];
      if (lastTrail) {
        lastTrail.x2 = impactX;
        lastTrail.y2 = impactY;
      }
      const recentAfterimages = this.afterimages.slice(-3);
      for (let i = 0; i < recentAfterimages.length; i += 1) {
        const t = (i + 1) / 4;
        recentAfterimages[i].x = startX + (impactX - startX) * t;
        recentAfterimages[i].y = startY + (impactY - startY) * t;
      }

      this.playerX = impactX;
      this.playerY = impactY;
      // 방패에 부딪혀 뒤로 + 측면으로 튕겨나가는 물리 반동
      const sideKick = startX >= primaryBlockedShield.x ? 95 : -95;
      this.playerVx = -Math.cos(angle) * 280 + sideKick;
      this.playerVy = Math.max(130, -Math.sin(angle) * 260);
    } else {
      const airSpeedMult = 1 + (this.getClimbSpeedMult() - 1) * 0.55;
      this.playerX = endX;
      this.playerY = endY;
      this.playerVx = Math.cos(angle) * 115 * (1 + this.ascentMomentum * 0.2);
      this.playerVy = Math.min(-315 * airSpeedMult, Math.sin(angle) * 345 * airSpeedMult);
    }

    // 가시 충돌 처리: 수호 부적 보유 시 방어 + 가시 파괴 + 상향 반동
    if (hitSpike && this.rushTimer <= 0 && this.shieldInvulnTimer <= 0) {
      if (this.shieldActive) {
        hitSpike.alive = false;
        this.dashesLeft = this.maxDashes;
        this.playerVy = -340;
        this.spawnPetals(hitSpike.x, hitSpike.y, INK_PALETTE.spikeRed, 10);
        this.handleShieldBreak(hitSpike.x, hitSpike.y);
      } else {
        // 가시 충돌 지점에서 멈추고 강한 피격·충격파·반동 연출 후 게임오버!
        const toStartX = startX - hitSpike.x;
        const toStartY = startY - hitSpike.y;
        const toStartDist = Math.hypot(toStartX, toStartY) || 1;
        const impactX = clamp(
          hitSpike.x + (toStartX / toStartDist) * (hitSpike.radius + 10),
          24,
          WORLD_W - 24,
        );
        const impactY = hitSpike.y + (toStartY / toStartDist) * (hitSpike.radius + 10);

        const lastTrail = this.trails[this.trails.length - 1];
        if (lastTrail) {
          lastTrail.x2 = impactX;
          lastTrail.y2 = impactY;
        }
        const recentAfterimages = this.afterimages.slice(-3);
        for (let i = 0; i < recentAfterimages.length; i += 1) {
          const t = (i + 1) / 4;
          recentAfterimages[i].x = startX + (impactX - startX) * t;
          recentAfterimages[i].y = startY + (impactY - startY) * t;
        }

        this.playerX = impactX;
        this.playerY = impactY;
        this.playerVx = -Math.cos(angle) * 210;
        this.playerVy = -190;
        this.deathImpactX = hitSpike.x;
        this.deathImpactY = hitSpike.y;
        this.deathImpactRing = 1;
        this.deathFlash = 0.85;
        this.hitStop = Math.max(this.hitStop, 0.085);
        this.shake = Math.max(this.shake, 14);

        this.spawnPetals(hitSpike.x, hitSpike.y, '#E11D48', 16);
        this.spawnPetals(hitSpike.x, hitSpike.y, '#18181B', 8);
        this.spawnCallout(hitSpike.x, hitSpike.y - 30, '치명상', '#E11D48', 1.24);
        this.triggerGameOver('spike');
        return true;
      }
    }

    // 화살 패링 성공 보상 & 연출
    if (parriedCount > 0) {
      this.dashesLeft = this.maxDashes;
      this.ascentMomentum = Math.min(1, this.ascentMomentum + 0.22);
      if (this.cfg.blade.id === 'jade_ink') {
        this.slowMoRemaining = this.getEffectiveFocusDuration();
      } else {
        const maxFocus = this.getEffectiveFocusDuration();
        this.slowMoRemaining = Math.min(
          maxFocus,
          this.slowMoRemaining + maxFocus * 0.35 * parriedCount,
        );
      }
      if (this.rushChain > 0) {
        this.rushChainKeepTimer = Math.max(this.rushChainKeepTimer, 6.2);
      }
      const parryMult = 1 + (this.getClimbSpeedMult() - 1) * 0.65;
      this.playerVy = Math.round(-425 * parryMult);
      this.hitStop = Math.max(this.hitStop, 0.036);
      this.shake = Math.max(this.shake, 7);
      slashAudio.playParry();
      haptics.heavy();
      this.spawnCallout(this.playerX, this.playerY - 40, '화살 반사', INK_PALETTE.goldBag, 1.24);
      if (this.rushTimer <= 0 && this.fever >= 100) {
        this.activateSakuraRush(this.getScaledRushDuration());
      }
    }

    // 철방패 정면 막힘 처리 (강한 튕겨남 + 금속 스파크 + 히트스톱)
    if (blockedShields.length > 0) {
      for (const shielded of blockedShields) {
        shielded.hitFlash = 1;
        this.spawnPetals(shielded.x, shielded.y, '#E2E8F0', 12);
        this.spawnPetals(shielded.x, shielded.y, '#38BDF8', 7);
        this.spawnCallout(shielded.x, shielded.y - 26, '튕겨남', '#0284C7', 1.12);
      }
      slashAudio.playShieldClank();
      haptics.heavy();
      this.hurtAnimTimer = 0.34;
      this.hitStop = Math.max(this.hitStop, 0.045);
      this.shake = Math.max(this.shake, 8.0);
    }

    if (hitTargets.length > 0) {
      this.resolveSlicedTargets(hitTargets, angle);
      if (primaryBlockedShield) {
        // 방패에 막혀 튕겨나면 연속 상승 흐름이 끊겨 속도가 기본으로 떨어짐
        this.resetClimbAcceleration();
        const sideKick = startX >= primaryBlockedShield.x ? 95 : -95;
        this.playerVx = -Math.cos(angle) * 280 + sideKick;
        this.playerVy = Math.max(130, -Math.sin(angle) * 260);
      }
    } else if (!hitSpike && parriedCount === 0) {
      // 표적을 연속으로 베고 올라가지 못하면(허공 대시 / 방패 막힘) 가속 즉시 초기화!
      this.resetClimbAcceleration();
      if (!primaryBlockedShield) {
        this.playerVx = Math.cos(angle) * 110;
        this.playerVy = Math.min(-310, Math.sin(angle) * 340);
      }
    }

    // 가시 간발의 차 근접 회피 보너스
    if (grazedSpikes.length > 0) {
      for (const spike of grazedSpikes) {
        this.score += 30;
        if (this.rushTimer <= 0) {
          this.fever = Math.min(100, this.fever + 8);
          if (this.fever >= 100) {
            this.activateSakuraRush(this.getScaledRushDuration());
          }
        }
        slashAudio.playGraze();
        haptics.light();
        this.spawnPetals(spike.x, spike.y, '#FACC15', 8);
        this.spawnCallout(spike.x, spike.y - 22, '간발의 차 +30', '#D97706', 1.06);
      }
    }

    // 일일 시련 개시 배너 (상단 시네마틱 리본)
    if (isFirstSlash && this.cfg.challengeModifier) {
      const challengeTitle =
        this.cfg.challengeModifier === 'bomb_fest'
          ? '화약 대폭발의 날'
          : this.cfg.challengeModifier === 'gold_rush'
            ? '황금 복고양이 러시'
            : '청옥 궁수 패링 시련';
      this.showStageBanner('DAILY TRIAL', challengeTitle, INK_PALETTE.goldBag, 2.1);
    }

    // 천상 출발 부스터: 첫 일섬 즉시 2.2초 벚꽃 무적 질주 발동!
    if (isFirstSlash && this.cfg.hasHeadStart) {
      this.activateSakuraRush(Math.max(this.rushTimer, 2.2));
    }

    this.updateHeightAndCamera();
    this.ensureTargetsAbove();
    this.emitHud();
    return true;
  };

  revive = (): boolean => {
    if (!this.gameOver || this.reviveUsed) return false;
    this.reviveUsed = true;
    this.gameOver = false;
    this.deathReason = null;
    this.hurtAnimTimer = 0;
    this.resetClimbAcceleration();

    // 무적 벚꽃 질주로 즉시 부활 + 안개 아래로 밀어냄 + 잔존 적 탄막 제거 + 집중 시간 회복
    this.projectiles = this.projectiles.filter((p) => {
      if (!p.parried) {
        this.parriedBossHits.delete(p.id);
        return false;
      }
      return true;
    });
    this.shieldInvulnTimer = Math.max(this.shieldInvulnTimer, 0.8);
    this.slowMoRemaining = this.getEffectiveFocusDuration();
    this.mistY = this.playerY + 260;
    this.dashesLeft = this.maxDashes;
    this.activateSakuraRush(2.8);
    this.showStageBanner('REVIVE', '천상 도약 부활', INK_PALETTE.sakuraPink, 1.6);
    this.emitHud();
    return true;
  };

  private resolveSlicedTargets = (hits: TargetEntity[], slashAngle: number): void => {
    // 베기 성공 시 공중 대시 & 슬로우 집중 시간 풀 충전 + 연속 상승 가속!
    this.dashesLeft = this.maxDashes;
    this.slowMoRemaining = this.getEffectiveFocusDuration();
    const multi = hits.length;
    this.combo += multi;
    if (this.combo > this.maxCombo) this.maxCombo = this.combo;
    this.ascentMomentum = Math.min(1, this.ascentMomentum + 0.16 + multi * 0.06);
    if (this.rushChain > 0) {
      this.rushChainKeepTimer = Math.min(7.5, Math.max(this.rushChainKeepTimer, 5.2) + 0.9);
    }

    const baseLift = multi >= 2 ? -475 : -435;
    const speedMult = this.getClimbSpeedMult();
    this.playerVy = Math.round(baseLift * (1 + (speedMult - 1) * 0.72));

    // 고속 상승 중일수록 히트스톱을 경쾌하게 줄여 속도감이 끊기지 않게 처리
    const speedSnap = Math.max(0.66, 1 - this.ascentMomentum * 0.3);
    if (multi >= 2) {
      this.hitStop = Math.max(this.hitStop, 0.068 * speedSnap);
      this.shake = Math.max(this.shake, Math.min(13, 5 + multi * 2.4));
      this.impactFlash = Math.max(this.impactFlash, Math.min(0.22, 0.1 + multi * 0.035));
      this.impactFlashColor = '#FFFFFF';
      this.rushBurstOverlay = Math.max(this.rushBurstOverlay, Math.min(0.85, 0.35 + multi * 0.15));
      const lastTrail = this.trails[this.trails.length - 1];
      if (lastTrail) lastTrail.width = 14 + Math.min(12, multi * 3);
    } else {
      this.hitStop = Math.max(this.hitStop, 0.026 * speedSnap);
      this.shake = Math.max(this.shake, 3.8);
    }

    if (this.combo >= 8) {
      this.shake = Math.max(this.shake, 9.5);
    }

    const hasNonBoss = hits.some((t) => t.kind !== 'boss');
    if (hasNonBoss) {
      slashAudio.playSliceHit(this.combo, multi);
    }
    haptics.slash(multi);

    let bombHit: TargetEntity | null = null;
    let sakuraHit = false;

    const bossDmg = Math.min(
      3,
      1 + (this.hasScroll('boss_slayer') ? 1 : 0) + this.relic.bossBonusDamage,
    );

    for (const target of hits) {
      if (target.kind === 'boss' && this.hasSynergy('golden_execution')) {
        this.goldEarned += 15;
        this.spawnPetals(target.x, target.y, '#FACC15', 6);
        this.spawnCallout(target.x, target.y - 52, '참수 +15냥', '#B58110', 1.06);
      }
      if (target.kind === 'boss' && target.hp > bossDmg) {
        target.hp -= bossDmg;
        target.hitFlash = 1;
        this.hitStop = Math.max(this.hitStop, 0.04);
        this.shake = Math.max(this.shake, 7);
        slashAudio.playBossHit();
        haptics.heavy();
        this.spawnPetals(target.x, target.y, INK_PALETTE.bossPurple, 10);
        this.spawnCallout(
          target.x,
          target.y - 34,
          bossDmg > 1 ? `강타 -${bossDmg} (${target.hp}/${target.maxHp})` : `타격 ${target.hp}/${target.maxHp}`,
          bossDmg > 1 ? '#DC2626' : INK_PALETTE.bossPurple,
          bossDmg > 1 ? 1.15 : 1.08,
        );
        this.maybeEnrageBoss(target);
      } else {
        this.killTarget(target, slashAngle, multi);
        if (target.kind === 'bomb') bombHit = target;
        if (target.kind === 'sakura') sakuraHit = true;
      }
    }

    // 콤보 피버 마일스톤 보너스 (10 / 20 / 30연)
    const comboMilestones: readonly [number, number][] = [
      [10, 15],
      [20, 35],
      [30, 60],
    ];
    for (const [m, bonusGold] of comboMilestones) {
      if (this.combo >= m && !this.triggeredComboMilestones.has(m)) {
        this.triggeredComboMilestones.add(m);
        this.goldEarned += bonusGold;
        slashAudio.playComboMilestone(m);
        slashAudio.playCoinBurst(2);
        this.impactFlash = Math.max(this.impactFlash, 0.24);
        this.impactFlashColor = '#FEF08A';
        this.rushBurstOverlay = Math.max(this.rushBurstOverlay, 0.85);
        this.spawnCoins(this.playerX, this.playerY, 8);
        this.spawnPetals(this.playerX, this.playerY, '#FACC15', 14);
        this.spawnCallout(
          this.playerX,
          this.playerY - 58,
          `${m}연 보너스 +${bonusGold}냥`,
          '#B58110',
          1.18,
        );
      }
    }

    // 화염 충격파 패시브: 주홍 화염도(3연참+) 또는 업화 연참폭 비급(2연참+)
    const triggerFlameWave =
      (this.cfg.blade.id === 'crimson' && multi >= 3) ||
      (this.hasScroll('flame_burst') && multi >= 2);
    if (triggerFlameWave) {
      const waveRadius = this.hasSynergy('storm_inferno') ? 165 : 120;
      this.triggerFlameShockwave(this.playerX, this.playerY, waveRadius);
    }

    if (this.combo >= 8) {
      this.spawnPetals(this.playerX, this.playerY, '#FACC15', 12);
      this.spawnCallout(
        this.playerX,
        this.playerY - 40,
        `신섬 ×${this.combo}`,
        '#D97706',
        1.32,
      );
    } else if (this.combo >= 5) {
      this.spawnPetals(this.playerX, this.playerY, INK_PALETTE.sunRed, 8);
      this.spawnCallout(
        this.playerX,
        this.playerY - 38,
        `천섬 ×${this.combo}`,
        INK_PALETTE.sunRed,
        1.22,
      );
    } else if (this.combo >= 3) {
      this.spawnCallout(
        this.playerX,
        this.playerY - 36,
        `${this.combo}연 일섬`,
        INK_PALETTE.sunRed,
        1.14,
      );
    } else if (multi >= 2) {
      this.spawnCallout(
        this.playerX,
        this.playerY - 36,
        `${multi}연참`,
        INK_PALETTE.sunRed,
        1.12,
      );
    }

    if (bombHit) {
      this.triggerBombBlast(bombHit.x, bombHit.y);
    }

    if (sakuraHit && this.rushTimer <= 0) {
      this.activateSakuraRush(this.getScaledRushDuration());
    }
  };

  private killTarget = (
    target: TargetEntity,
    slashAngle: number,
    multi: number,
    allowChain: boolean = true,
  ): void => {
    if (!target.alive) return;
    target.alive = false;
    target.hp = 0;
    this.slicedCount += 1;

    const color = this.getTargetColor(target.kind);

    // 반으로 쫙 갈라지는 연출!
    const perpX = -Math.sin(slashAngle);
    const perpY = Math.cos(slashAngle);
    for (const side of [-1, 1] as const) {
      this.halves.push({
        kind: target.kind,
        x: target.x + perpX * side * 4,
        y: target.y + perpY * side * 4,
        vx: perpX * side * (95 + Math.random() * 50),
        vy: perpY * side * 65 - 110,
        radius: target.radius,
        angle: slashAngle,
        vAngle: side * (4 + Math.random() * 3),
        color,
        side,
        life: 0.55,
        maxLife: 0.55,
      });
    }

    const comboTierBonus = this.combo >= 8 ? 1.3 : this.combo >= 5 ? 1.15 : 1;
    const hazardPayMult = getAltitudeGoldMultiplier(this.heightMeters);

    if (target.kind === 'boss') {
      this.bossesDefeated += 1;
      const bossBaseGold = 60 + Math.max(0, target.maxHp - 3) * 18;
      const execMult = this.hasSynergy('golden_execution') ? 2 : 1;
      const gainedGold = Math.max(
        1,
        Math.round(bossBaseGold * this.getGoldMultiplier() * comboTierBonus * hazardPayMult) *
          execMult,
      );
      this.score += Math.round((600 + Math.max(0, target.maxHp - 3) * 180) * comboTierBonus);
      this.goldEarned += gainedGold;
      this.hitStop = Math.max(this.hitStop, 0.085);
      this.shake = 14;
      this.impactFlash = 0.38;
      this.impactFlashColor = '#FEF08A';
      this.rushBurstOverlay = 1;
      this.slashBeams.push({
        x: target.x,
        y: target.y,
        angle: slashAngle,
        length: 235,
        width: 15,
        color: '#FACC15',
        cross: true,
        life: 0.42,
        maxLife: 0.42,
      });
      this.shockwaves.push({
        x: target.x,
        y: target.y,
        maxRadius: 175,
        life: 0.48,
        maxLife: 0.48,
        color: '#7C3AED',
      });
      this.spawnCoins(target.x, target.y, 14);
      this.spawnSparks(target.x, target.y, '#FEF08A', 18);
      this.spawnSparks(target.x, target.y, '#1C1917', 10, true);
      slashAudio.playBossDefeat();
      slashAudio.playCoinBurst(2);
      haptics.success();
      this.spawnPetals(target.x, target.y, INK_PALETTE.bossPurple, 24);
      this.spawnPetals(target.x, target.y, INK_PALETTE.goldBag, 14);
      const slainName =
        target.bossArchetype === 'shogun'
          ? '강철 장군'
          : target.bossArchetype === 'kitsune'
            ? '구미호 환수'
            : '요괴 달마';
      this.showStageBanner('BOSS SLAIN', `${slainName} 격파  +${gainedGold}냥`, INK_PALETTE.goldBag, 2.0);
      if (this.hasScroll('guardian_spirit')) {
        this.shieldActive = true;
      }
      if (this.rushTimer <= 0) {
        this.fever = Math.min(100, this.fever + 32);
        if (this.fever >= 100) {
          this.activateSakuraRush(this.getScaledRushDuration());
        }
      }
      this.openScrollDraft();
      return;
    }

    this.spawnPetals(target.x, target.y, color, 8);
    this.spawnSparks(target.x, target.y, this.cfg.blade.trailPrimary, multi >= 2 ? 9 : 5);
    this.spawnSparks(target.x, target.y, '#1C1917', 3, true);
    this.slashBeams.push({
      x: target.x,
      y: target.y,
      angle: slashAngle,
      length: multi >= 3 ? 165 : multi >= 2 ? 132 : 98,
      width: multi >= 3 ? 10 : 7,
      color: this.cfg.blade.trailPrimary,
      cross: multi >= 3,
      life: 0.24,
      maxLife: 0.24,
    });
    if (target.kind === 'gold') {
      this.spawnCoins(target.x, target.y, 6);
      slashAudio.playCoinBurst(1);
    }
    this.cutFlashes.push({
      x: target.x,
      y: target.y,
      angle: slashAngle,
      color: this.cfg.blade.trailPrimary,
      life: 0.24,
      maxLife: 0.24,
    });
    if (this.combo >= 8) {
      this.spawnPetals(target.x, target.y, '#FACC15', 5);
    } else if (this.combo >= 5) {
      this.spawnPetals(target.x, target.y, INK_PALETTE.goldBag, 3);
    }

    // 점수 & 금화 (초반 저고도 파밍 인플레를 조이고 고고도 위험 수당으로 보상!)
    const baseScore =
      target.kind === 'charger'
        ? 260
        : target.kind === 'phantom'
          ? 220
          : target.kind === 'shielded'
            ? 180
            : target.kind === 'gold'
              ? 120
              : target.kind === 'archer'
                ? 100
                : target.kind === 'bomb'
                  ? 90
                  : 50;
    const gainedScore = Math.round(
      baseScore * (1 + (multi - 1) * 0.5) * (1 + this.combo * 0.06) * comboTierBonus,
    );
    const baseGold =
      target.kind === 'gold'
        ? 12
        : target.kind === 'charger'
          ? 13
          : target.kind === 'phantom'
            ? 10
            : target.kind === 'shielded'
              ? 8
              : target.kind === 'sakura'
                ? 5
                : target.kind === 'archer'
                  ? 5
                  : 2;
    const gainedGold = Math.max(
      1,
      Math.round(baseGold * this.getGoldMultiplier() * comboTierBonus * hazardPayMult),
    );

    this.score += gainedScore;
    this.goldEarned += gainedGold + (this.hasScroll('gold_magnet') ? 2 : 0);

    // 황금 천룡도 고유 패시브: 처치 시 20% 확률 +6냥 황금 폭발
    if (this.cfg.blade.id === 'gold_dragon' && Math.random() < 0.2) {
      this.goldEarned += 6;
      slashAudio.playCoinBurst(2);
      this.spawnCoins(target.x, target.y, 7);
      this.spawnPetals(target.x, target.y, '#FACC15', 8);
      this.spawnCallout(target.x, target.y - 30, '용금 +6', '#D97706', 1.06);
    }

    // 파마 일섬록 비급: 특수 요괴(방패/유령/오니) 처치 시 +4냥 · 피버 +10%
    if (
      this.hasScroll('boss_slayer') &&
      (target.kind === 'shielded' || target.kind === 'phantom' || target.kind === 'charger')
    ) {
      this.goldEarned += 4;
      if (this.rushTimer <= 0) {
        this.fever = Math.min(100, this.fever + 10);
      }
      this.spawnCallout(target.x, target.y - 38, '파마 +4냥', '#DC2626', 1.02);
    }

    if (target.kind === 'shielded') {
      this.spawnCallout(target.x, target.y - 24, '약점 일섬', INK_PALETTE.sunRed, 1.12);
    } else if (target.kind === 'phantom') {
      this.spawnCallout(target.x, target.y - 24, '영혼 처단', '#4F46E5', 1.1);
    } else if (target.kind === 'charger') {
      this.spawnCallout(target.x, target.y - 24, '돌격 저지', '#EA580C', 1.12);
    } else if (target.kind === 'gold') {
      this.spawnCallout(target.x, target.y - 16, `+${gainedGold}`, '#B45309', 1.08);
    }

    // 낙뢰 연쇄 (뇌전 비급: 2연참+ 또는 2처치 / 자전 환상도: 3처치 / 뇌신의 북 유물: N처치)
    if (allowChain) {
      this.killCounterForBlade += 1;
      this.killCounterForRelic += 1;
      this.killCounterForScroll += 1;
      const shouldChainScroll =
        this.hasScroll('lightning_chain') &&
        (multi >= 2 || this.killCounterForScroll % 2 === 0);
      const shouldChainBlade =
        this.cfg.blade.id === 'phantom_violet' && this.killCounterForBlade % 3 === 0;
      const shouldChainRelic =
        this.relic.lightningEveryKills > 0 &&
        this.killCounterForRelic % this.relic.lightningEveryKills === 0;

      if (shouldChainScroll || shouldChainBlade || shouldChainRelic) {
        const radius = Math.max(190, this.relic.lightningRadiusPx);
        const color = shouldChainBlade ? '#7C3AED' : '#0EA5E9';
        this.triggerLightningChain(target.x, target.y, radius, color);
      }
    }

    // 피버 게이지 충전 (고도가 오를수록 피버 충전율·지속시간을 조여 무한 무적 날먹 원천 차단!)
    if (this.rushTimer <= 0) {
      const feverScale =
        this.heightMeters >= 750
          ? 0.28
          : this.heightMeters >= 380
            ? 0.42
            : this.heightMeters >= 150
              ? 0.62
              : 0.92;
      const feverBoostMult =
        (this.cfg.blade.id === 'sakura' ? 1.1 : 1) *
        (this.hasScroll('sakura_bloom') ? 1.4 : 1) *
        (this.hasSynergy('celestial_unleashed') ? 1.25 : 1) *
        (1 + this.relic.feverGainPct / 100);
      const feverDelta =
        target.kind === 'sakura'
          ? Math.round(85 * feverScale * feverBoostMult)
          : Math.round((11 + multi * 4) * feverScale * feverBoostMult);
      this.fever = Math.min(100, this.fever + feverDelta);
      if (this.fever >= 100) {
        this.activateSakuraRush(this.getScaledRushDuration());
      }
    }
  };

  private triggerFlameShockwave = (ox: number, oy: number, radius: number): void => {
    slashAudio.playFlameWave();
    this.impactFlash = Math.max(this.impactFlash, 0.16);
    this.impactFlashColor = '#FED7AA';
    this.rushBurstOverlay = Math.max(this.rushBurstOverlay, 0.65);
    this.shockwaves.push({
      x: ox,
      y: oy,
      maxRadius: radius,
      life: 0.4,
      maxLife: 0.4,
      color: '#EA580C',
    });
    this.spawnSparks(ox, oy, '#FB923C', 16);
    this.spawnPetals(ox, oy, '#FB923C', 14);
    this.spawnCallout(ox, oy - 36, '화염 충격파', '#EA580C', 1.16);
    this.shake = Math.max(this.shake, 9.5);
    for (const t of this.targets) {
      if (!t.alive || t.kind === 'spike') continue;
      if (Math.hypot(t.x - ox, t.y - oy) <= radius) {
        if (t.kind === 'boss') {
          if (t.hp > 1) {
            t.hp -= 1;
            t.hitFlash = 1;
            this.maybeEnrageBoss(t);
          } else {
            this.killTarget(t, 0, 2, false);
          }
        } else {
          this.killTarget(t, 0, 2, false);
        }
      }
    }

    if (this.hasSynergy('storm_inferno')) {
      this.triggerLightningChain(ox, oy, 220, '#F97316');
      this.triggerLightningChain(ox, oy, 240, '#7C3AED');
    }
  };

  private triggerLightningChain = (
    ox: number,
    oy: number,
    radius: number,
    color: string,
  ): void => {
    let closest: TargetEntity | null = null;
    let closestDist = radius;
    for (const t of this.targets) {
      if (!t.alive || t.kind === 'spike' || t.kind === 'boss') continue;
      const d = Math.hypot(t.x - ox, t.y - oy);
      if (d > 8 && d <= closestDist) {
        closestDist = d;
        closest = t;
      }
    }
    if (!closest) return;
    slashAudio.playLightning();
    this.impactFlash = Math.max(this.impactFlash, 0.12);
    this.impactFlashColor = '#E0F2FE';
    this.lightningArcs.push({
      x1: ox,
      y1: oy,
      x2: closest.x,
      y2: closest.y,
      life: 0.28,
      maxLife: 0.28,
      color,
    });
    this.spawnSparks(closest.x, closest.y, color, 10);
    this.spawnCallout(closest.x, closest.y - 22, '낙뢰 연쇄', color, 1.02);
    this.killTarget(closest, Math.atan2(closest.y - oy, closest.x - ox), 1, false);
  };

  private triggerBombBlast = (bx: number, by: number): void => {
    const blastRadius = 165;
    slashAudio.playBomb();
    haptics.heavy();
    this.shake = 4.5;
    this.spawnPetals(bx, by, INK_PALETTE.bombFuse, 22);
    this.spawnCallout(bx, by - 24, '화약 폭발', INK_PALETTE.bombFuse, 1.18);

    for (const t of this.targets) {
      if (!t.alive) continue;
      if (Math.hypot(t.x - bx, t.y - by) <= blastRadius) {
        if (t.kind === 'boss' && t.hp > 2) {
          t.hp -= 2;
          t.hitFlash = 1;
          slashAudio.playBossHit();
          haptics.heavy();
          this.spawnPetals(t.x, t.y, INK_PALETTE.bombFuse, 10);
          this.spawnCallout(
            t.x,
            t.y - 34,
            `폭탄 치명타 ${t.hp}/${t.maxHp}`,
            INK_PALETTE.bombFuse,
            1.12,
          );
          this.maybeEnrageBoss(t);
        } else {
          this.killTarget(t, 0, 2);
        }
      }
    }
  };

  private activateSakuraRush = (duration: number): void => {
    const finalDuration = duration + (this.hasScroll('sakura_bloom') ? 0.7 : 0);
    const canChain = this.rushTimer > 0 || this.rushChainKeepTimer > 0;
    this.rushChain = canChain ? this.rushChain + 1 : 1;
    this.rushChainKeepTimer = 7.5;
    this.rushTimer = finalDuration;
    this.rushDuration = finalDuration;

    this.ascentMomentum = Math.min(1, 0.45 + (this.rushChain - 1) * 0.22);
    this.fever = 100;
    this.isAiming = false;
    this.prevLockCount = 0;
    this.dashesLeft = this.maxDashes;
    this.slowMoRemaining = this.getEffectiveFocusDuration();
    slashAudio.setBgmRush(true);
    slashAudio.playSakuraRush();
    haptics.success();

    const rushLabel =
      this.rushChain >= 2 ? `${this.rushChain}연속 질주` : '무적 질주';
    this.spawnCallout(
      this.playerX,
      this.playerY - 42,
      rushLabel,
      this.rushChain >= 3 ? '#E11D48' : INK_PALETTE.sakuraPink,
      this.rushChain >= 2 ? 1.32 : 1.24,
    );
    if (this.rushChain >= 2) {
      this.shake = Math.max(this.shake, Math.min(12, 5 + this.rushChain * 1.6));
    }
  };

  private triggerGameOver = (reason: 'mist' | 'spike' | 'arrow'): void => {
    if (this.gameOver) return;
    this.gameOver = true;
    this.isAiming = false;
    this.prevLockCount = 0;
    this.pendingScrollChoices = null;
    this.scrollRerollAvailable = false;
    this.deathReason = reason;
    this.slashAnimTimer = 0;
    this.hurtAnimTimer = 0.9;
    slashAudio.setBgmRush(false);
    slashAudio.playFail();
    haptics.heavy();
    const finalHud = this.getHud();
    this.cb.onHud(finalHud);
    this.cb.onGameOver(finalHud);
  };

  // --- 메인 업데이트 ---
  update = (rawDt: number): void => {
    if (!Number.isFinite(rawDt) || rawDt <= 0) return;
    if (this.paused || this.pendingScrollChoices) return;
    const dt = Math.min(rawDt, 0.033);
    this.timeSec += dt;

    // 배경 벚꽃잎 (상승 가속이 붙을수록 배경 꽃잎 유속도 빨라져 체감 속도감 극대화)
    const climbFlowBoost =
      this.started && !this.gameOver && this.playerVy < -60
        ? 1 + (this.getClimbSpeedMult() - 1) * 1.35 + (this.rushTimer > 0 ? 1.2 : 0)
        : 1;
    for (const p of this.ambientPetals) {
      p.y += p.spd * climbFlowBoost * dt;
      p.x += Math.sin(this.timeSec * 1.5 + p.phase) * 18 * dt;
      if (p.y > this.worldH + 10) {
        p.y = -10;
        p.x = Math.random() * WORLD_W;
      }
    }

    if (this.hitStop > 0) {
      this.hitStop = Math.max(0, this.hitStop - dt);
      return;
    }

    if (this.shake > 0) this.shake = Math.max(0, this.shake - dt * 38);
    if (this.aegisRushCooldown > 0) this.aegisRushCooldown = Math.max(0, this.aegisRushCooldown - dt);
    if (this.shieldInvulnTimer > 0) this.shieldInvulnTimer = Math.max(0, this.shieldInvulnTimer - dt);
    if (this.slashAnimTimer > 0) this.slashAnimTimer = Math.max(0, this.slashAnimTimer - dt);
    if (this.hurtAnimTimer > 0 && !this.gameOver) {
      this.hurtAnimTimer = Math.max(0, this.hurtAnimTimer - dt);
    }

    if (this.gameOver) {
      // 사망 직후 슬로우모션 반동 & 충격파·붉은 플래시 연출 재생
      if (this.deathImpactRing > 0) {
        this.deathImpactRing = Math.max(0, this.deathImpactRing - dt * 1.6);
      }
      if (this.deathFlash > 0) {
        this.deathFlash = Math.max(0, this.deathFlash - dt * 2.2);
      }
      if (this.deathReason === 'spike' || this.deathReason === 'arrow') {
        const recoilDt = dt * 0.48;
        this.playerVy += GRAVITY * recoilDt;
        this.playerX = clamp(this.playerX + this.playerVx * recoilDt, 22, WORLD_W - 22);
        this.playerY += this.playerVy * recoilDt;
        this.playerVx *= 0.96;
      }
      this.updateEffects(dt);
      return;
    }

    // 불릿타임 배율 계산 (초반 0~120m는 여유로운 조준, 고고도일수록 집중 소모가 지속 증가해 도장 수련이 필수 스펙이 됨!)
    let timeScale = 1;
    if (this.isAiming && this.started) {
      const focusDrainMult =
        this.getFocusDrainMult(this.heightMeters) * (this.hasScroll('iron_mind') ? 0.75 : 1);
      this.slowMoRemaining -= dt * focusDrainMult;
      if (this.slowMoRemaining > 0) {
        timeScale = this.getSlowMoTimeScale(this.heightMeters);
      } else {
        // 슬로우모션 시간 종료 시 자동 발사
        this.releaseSlash();
        if (this.gameOver || this.pendingScrollChoices) return;
      }
    } else if (this.started) {
      // 비조준 비행 중에는 집중 시간을 완만하게 회복
      const maxFocus = this.getEffectiveFocusDuration();
      if (this.slowMoRemaining < maxFocus) {
        this.slowMoRemaining = Math.min(maxFocus, this.slowMoRemaining + dt * 0.45);
      }
    }

    // 올라갈수록 & 연속 도약 기세가 붙을수록 전체 상승 템포가 점진 가속!
    const climbSpeedMult = this.getClimbSpeedMult();
    const momentumTempo =
      this.isAiming && this.started ? 1 : 1 + (climbSpeedMult - 1) * 0.58;
    const simDt = dt * timeScale * momentumTempo;
    const windSpd =
      this.rushTimer > 0 ? 1050 : 420 + (climbSpeedMult - 1) * 620;
    this.windScrollOffset = (this.windScrollOffset + windSpd * dt * timeScale) % (this.worldH + 120);

    if (this.rushTimer > 0) {
      // 무적 벚꽃 질주: 연속 발동 단계(rushChain)가 쌓일수록 상승 속도가 단계별로 크게 가속!
      this.rushTimer -= dt;
      this.ascentMomentum = Math.min(1, this.ascentMomentum + dt * 0.8);
      this.fever = Math.max(0, (this.rushTimer / this.rushDuration) * 100);
      const elapsedRatio = 1 - Math.max(0, this.rushTimer / Math.max(0.01, this.rushDuration));
      const stageThrust = 0.94 + elapsedRatio * 0.12;
      this.playerVy = Math.round(this.getRushUpwardVelocity() * stageThrust);
      this.playerY += this.playerVy * dt;
      this.playerX += (WORLD_W / 2 - this.playerX) * dt * 2.8;
      this.spawnPetals(this.playerX, this.playerY, INK_PALETTE.sakuraPink, 2);

      for (const t of this.targets) {
        if (!t.alive) continue;
        if (Math.hypot(t.x - this.playerX, t.y - this.playerY) <= t.radius + 54) {
          if (t.kind === 'boss') {
            if (t.hitFlash <= 0.1) {
              if (t.hp > 2) {
                t.hp -= 2;
                t.hitFlash = 1;
                this.rushTimer = Math.max(0.08, this.rushTimer - 0.45);
                slashAudio.playBossHit();
                haptics.heavy();
                this.spawnPetals(t.x, t.y, INK_PALETTE.bossPurple, 14);
                this.spawnCallout(
                  t.x,
                  t.y - 36,
                  `강타 ${t.hp}/${t.maxHp}`,
                  INK_PALETTE.sakuraPink,
                  1.12,
                );
                this.maybeEnrageBoss(t);
                this.emitHud();
              } else {
                this.killTarget(t, -Math.PI / 2, 2);
              }
            }
          } else {
            this.killTarget(t, -Math.PI / 2, 2);
          }
        }
      }

      if (this.pendingScrollChoices) {
        this.emitHud();
        return;
      }

      if (this.rushTimer <= 0) {
        this.fever = 0;
        this.rushChainKeepTimer = 7.2;
        this.shieldInvulnTimer = Math.max(this.shieldInvulnTimer, 0.45);
        this.playerVy = Math.round(-435 * (1 + (this.getClimbSpeedMult() - 1) * 0.68));
        if (this.hasSynergy('celestial_unleashed')) {
          this.dashesLeft = this.maxDashes + 1;
          this.ascentMomentum = Math.max(this.ascentMomentum, 0.75);
        } else {
          this.dashesLeft = this.maxDashes;
        }
        slashAudio.setBgmRush(false);
        this.emitHud();
      }
    } else if (this.started) {
      // 연속으로 올라가지 못하고 멈칫하거나 낙하하면 가속도 & 연속 질주 체인이 빠르게 식어 원래 속도로 복귀!
      if (this.rushChainKeepTimer > 0) {
        const drainRate = this.playerVy > 80 ? 2.8 : 1;
        this.rushChainKeepTimer = Math.max(0, this.rushChainKeepTimer - simDt * drainRate);
        if (this.rushChainKeepTimer <= 0) {
          this.rushChain = 0;
          this.ascentMomentum = 0;
        }
      }

      if (this.playerVy > 95) {
        this.ascentMomentum = Math.max(0, this.ascentMomentum - simDt * 2.2);
        if (this.playerVy > 235) {
          // 명확히 아래로 떨어지기 시작하면 연속 상승 실패 -> 가속 및 연속 질주 단계 즉시 초기화
          this.resetClimbAcceleration();
        }
      }

      // 초반(0~220m)에는 낙하 체공 시간을 부드럽게 보정해 첫판 유저도 안정적으로 조준 가능
      const altGravT = Math.min(1, this.heightMeters / 220);
      const gravScale =
        this.playerVy > 0 ? 0.86 + altGravT * 0.32 : 0.92 + altGravT * 0.13;
      this.playerVy += GRAVITY * gravScale * simDt;
      this.playerVy = Math.min(this.playerVy, 640);
      this.playerX += this.playerVx * simDt;
      this.playerY += this.playerVy * simDt;
      this.playerVx *= 0.985;

      // 좌우 벽 반사
      if (this.playerX < 22) {
        this.playerX = 22;
        this.playerVx = Math.abs(this.playerVx) * 0.6;
      } else if (this.playerX > WORLD_W - 22) {
        this.playerX = WORLD_W - 22;
        this.playerVx = -Math.abs(this.playerVx) * 0.6;
      }

      // 붉은 먹물 안개 상승 (500m 이후 상한 없이 점진 가속하여 1만 미터 무한 생존 원천 차단!)
      const bossOnScreen = this.targets.some(
        (t) =>
          t.alive &&
          t.kind === 'boss' &&
          t.y >= this.cameraY - 40 &&
          t.y <= this.cameraY + this.worldH + 40,
      );
      const baseMistSpeed = this.getBaseMistSpeed(this.heightMeters);
      const bossMistFactor =
        this.heightMeters >= 800 ? 0.58 : this.heightMeters >= 400 ? 0.52 : 0.45;
      const mistSpeed = bossOnScreen ? baseMistSpeed * bossMistFactor : baseMistSpeed;
      this.mistY -= mistSpeed * simDt;
      // 초반에는 하단 여유를 넉넉히(86px) 두고, 고도가 오를수록 바짝 붙어 실수 허용치를 줄임
      const lagPad = Math.max(8, 86 - this.heightMeters * 0.14);
      const maxMistLag = this.cameraY + this.worldH + lagPad;
      if (this.mistY > maxMistLag) {
        this.mistY = maxMistLag;
      }

      if (this.playerY + 14 >= this.mistY) {
        this.triggerGameOver('mist');
        return;
      }
    }

    // 표적 부유/좌우 이동, 궁수 화살 발사 및 피격 플래시 감쇠
    for (const t of this.targets) {
      if (!t.alive) continue;
      if (t.hitFlash > 0) {
        t.hitFlash = Math.max(0, t.hitFlash - dt * 5);
      }
      if (t.vx !== 0) {
        const margin = Math.max(34, t.radius + 10);
        t.x += t.vx * simDt;
        if (t.x < margin || t.x > WORLD_W - margin) {
          t.vx = -t.vx;
          t.x = clamp(t.x, margin, WORLD_W - margin);
        }
      }

      // 첫 조우 전술 가이드 (시야를 가리지 않는 상단 미니멀 배너로 노출)
      if (
        this.started &&
        t.y >= this.cameraY + 20 &&
        t.y <= this.cameraY + this.worldH - 40
      ) {
        if (t.kind === 'spike' && !this.seenMechanicHints.has('spike')) {
          this.seenMechanicHints.add('spike');
          this.showStageBanner('HAZARD', '가시 수리검  ·  스쳐 베면 간발의 차 +30', '#E11D48', 2.0);
        } else if (t.kind === 'archer' && !this.seenMechanicHints.has('archer')) {
          this.seenMechanicHints.add('archer');
          this.showStageBanner('PARRY', '청옥 궁수  ·  화살을 베어 반사', '#0F766E', 2.0);
        } else if (t.kind === 'shielded' && !this.seenMechanicHints.has('shielded')) {
          this.seenMechanicHints.add('shielded');
          this.showStageBanner('FLANK', '방패 무사  ·  후면 약점 공략', '#334155', 2.0);
        } else if (t.kind === 'phantom' && !this.seenMechanicHints.has('phantom')) {
          this.seenMechanicHints.add('phantom');
          this.showStageBanner('TIMING', '유령 여우  ·  실체화 순간 일섬', '#4F46E5', 2.0);
        } else if (t.kind === 'charger' && !this.seenMechanicHints.has('charger')) {
          this.seenMechanicHints.add('charger');
          this.showStageBanner('EVADE', '화염 오니  ·  예고선 이탈 후 요격', '#EA580C', 2.0);
        }
      }

      // 고고도 방패 무사 동적 방패 회전 (300m+부터 방패 각도가 좌우로 스윙해 정밀 사선 기동 요구!)
      if (this.started && t.kind === 'shielded' && this.heightMeters >= 300) {
        const rotSpd = 1.45 + Math.min(1.85, (this.heightMeters - 300) * 0.0022);
        const swingAmp = Math.min(0.95, 0.42 + (this.heightMeters - 300) * 0.0008);
        t.shieldAngle = Math.PI / 2 + Math.sin(this.timeSec * rotSpd + t.phase) * swingAmp;
      }

      // 유령 여우 은신 ↔ 실체화 사이클 (고고도일수록 실체화 빈틈이 짧아짐)
      if (this.started && t.kind === 'phantom') {
        const nextPhase = (t.phaseTimer ?? 1.8) - simDt;
        if (nextPhase <= 0) {
          t.isPhasedOut = !t.isPhasedOut;
          const highAlt = this.heightMeters >= 550;
          t.phaseTimer = t.isPhasedOut ? (highAlt ? 1.35 : 1.1) : (highAlt ? 1.4 : 1.85);
        } else {
          t.phaseTimer = nextPhase;
        }
      }

      // 화염 돌격 오니: 고고도일수록 예고 시간이 짧아지고 돌진 속도가 빨라짐!
      if (
        this.started &&
        t.kind === 'charger' &&
        t.y >= this.cameraY - 40 &&
        t.y <= this.cameraY + this.worldH + 40
      ) {
        const state = t.chargeState ?? 'idle';
        const timer = (t.chargeTimer ?? 1.2) - simDt;
        const telegraphDur =
          this.heightMeters >= 800 ? 0.58 : this.heightMeters >= 450 ? 0.68 : 0.85;
        if (state === 'idle') {
          t.chargeAngle = Math.atan2(this.playerY - t.y, this.playerX - t.x);
          if (timer <= 0) {
            t.chargeState = 'telegraph';
            t.chargeTimer = telegraphDur;
          } else {
            t.chargeTimer = timer;
          }
        } else if (state === 'telegraph') {
          // 발사 직전 0.28초는 예고선을 고정해 공정한 회피·요격 타이밍 제공
          if (timer > 0.28) {
            t.chargeAngle = Math.atan2(this.playerY - t.y, this.playerX - t.x);
          }
          if (timer <= 0) {
            t.chargeState = 'dashing';
            t.chargeTimer = 0.65;
            slashAudio.playArrowFire();
          } else {
            t.chargeTimer = timer;
          }
        } else if (state === 'dashing') {
          const a = t.chargeAngle ?? Math.PI / 2;
          const dashSpd = 320 + Math.min(140, Math.max(0, this.heightMeters - 240) * 0.16);
          t.x = clamp(t.x + Math.cos(a) * dashSpd * simDt, 24, WORLD_W - 24);
          t.y += Math.sin(a) * dashSpd * simDt;
          // 돌진 중 플레이어와 직접 충돌 시 피격
          if (Math.hypot(t.x - this.playerX, t.y - this.playerY) < t.radius + 12) {
            if (this.rushTimer > 0) {
              this.killTarget(t, -Math.PI / 2, 1);
            } else if (this.shieldInvulnTimer > 0) {
              // 무적 프레임 중에는 충돌 피격 무시
            } else if (this.shieldActive) {
              this.killTarget(t, a, 1);
              this.handleShieldBreak(t.x, t.y);
              this.emitHud();
            } else {
              this.deathImpactX = t.x;
              this.deathImpactY = t.y;
              this.deathImpactRing = 1;
              this.deathFlash = 0.85;
              this.hitStop = Math.max(this.hitStop, 0.085);
              this.shake = Math.max(this.shake, 14);
              this.spawnPetals(t.x, t.y, '#EA580C', 18);
              this.spawnCallout(t.x, t.y - 30, '돌격 피격', '#EA580C', 1.24);
              this.triggerGameOver('spike');
              return;
            }
          }
          if (timer <= 0) {
            t.chargeState = 'idle';
            t.chargeTimer = 1.7;
          } else {
            t.chargeTimer = timer;
          }
        }
      }

      // 보스 등장 연출 & 주기적 패링 가능 화살 일제 사격 (화면 안쪽 진입 시에만 발사)
      if (
        this.started &&
        t.kind === 'boss' &&
        t.y >= this.cameraY + 12 &&
        t.y <= this.cameraY + this.worldH - 12
      ) {
        if (!this.announcedBossIds.has(t.id)) {
          this.announcedBossIds.add(t.id);
          slashAudio.playBossAppear();
          haptics.heavy();
          this.shake = Math.max(this.shake, 5.5);
          const bossTitle =
            t.bossArchetype === 'shogun'
              ? '철갑 수호장군  ·  후면 공략'
              : t.bossArchetype === 'kitsune'
                ? '구미호 영주  ·  실체화 요격'
                : '거대 요괴 달마  ·  화살 반사 시 2배 타격';
          this.showStageBanner('BOSS GATE', bossTitle, INK_PALETTE.bossPurple, 2.2);
        }

        // 보스전 중 발판 등불이 모두 소진되면 반대편 측면에 발판 등불을 보충해 대시 잠김 방지
        const hasSupportLantern = this.targets.some(
          (other) =>
            other.alive &&
            other.kind !== 'boss' &&
            other.kind !== 'spike' &&
            other.y >= t.y - 40 &&
            other.y <= t.y + 120,
        );
        if (hasSupportLantern) {
          this.bossLanternRespawnTimer = 1.4;
        } else {
          this.bossLanternRespawnTimer -= simDt;
          if (this.bossLanternRespawnTimer <= 0) {
            const spawnX = this.playerX < WORLD_W / 2 ? WORLD_W - 76 : 76;
            const spawnY = t.y + 62;
            this.pushFormationTarget('lantern', spawnX, spawnY);
            this.spawnPetals(spawnX, spawnY, INK_PALETTE.lanternGold, 8);
            this.bossLanternRespawnTimer = 1.8;
          }
        }

        // 보스 고유 패턴: 철갑 수호장군 방패 회전 / 구미호 영주 은신 사이클
        if (t.bossArchetype === 'shogun') {
          const rotSpeed = t.bossEnraged ? 2.2 : 1.35;
          t.shieldAngle = Math.PI / 2 + Math.sin(this.timeSec * rotSpeed + t.phase) * 0.95;
        } else if (t.bossArchetype === 'kitsune') {
          const nextPhase = (t.phaseTimer ?? 2.2) - simDt;
          if (nextPhase <= 0) {
            t.isPhasedOut = !t.isPhasedOut;
            t.phaseTimer = t.isPhasedOut
              ? t.bossEnraged
                ? 0.55
                : 0.7
              : t.bossEnraged
                ? 1.5
                : 2.0;
          } else {
            t.phaseTimer = nextPhase;
          }
        }

        // 은신(무적) 중인 구미호는 탄막을 발사하지 않도록 공정성 확보
        if (!t.isPhasedOut) {
          const baseBossCooldown = Math.max(1.15, 2.0 - Math.min(0.85, this.heightMeters / 1300));
          const bossCooldown = t.bossEnraged ? baseBossCooldown * 0.78 : baseBossCooldown;
          const nextBossTimer = (t.fireTimer ?? bossCooldown) - simDt;
          if (nextBossTimer <= 0) {
            const unparriedCount = this.projectiles.reduce(
              (cnt, p) => cnt + (p.parried || p.life <= 0 ? 0 : 1),
              0,
            );
            if (unparriedCount < 14) {
              const baseAngle = Math.atan2(this.playerY - t.y, this.playerX - t.x);
              const volleySpeed = 215 + Math.min(145, this.heightMeters * 0.16);
              const spreads =
                this.heightMeters >= 850
                  ? [-0.54, -0.36, -0.18, 0, 0.18, 0.36, 0.54]
                  : this.heightMeters >= 380
                    ? [-0.44, -0.22, 0, 0.22, 0.44]
                    : [-0.26, 0, 0.26];
              let spawned = 0;
              for (const spread of spreads) {
                if (unparriedCount + spawned >= 14) break;
                const a = baseAngle + spread;
                this.projectiles.push({
                  id: this.nextId++,
                  x: t.x,
                  y: t.y,
                  vx: Math.cos(a) * volleySpeed,
                  vy: Math.sin(a) * volleySpeed,
                  radius: 9,
                  parried: false,
                  life: 4.5,
                });
                spawned += 1;
              }
              if (spawned > 0) slashAudio.playArrowFire();
            }
            t.fireTimer = bossCooldown;
          } else {
            t.fireTimer = nextBossTimer;
          }
        }
      }

      // 궁수 요괴 화살 발사 (화면 안쪽 + 근접 불가 거리 + 화면 탄막 상한 적용!)
      if (
        this.started &&
        t.kind === 'archer' &&
        t.y >= this.cameraY + 12 &&
        t.y <= this.cameraY + this.worldH - 12
      ) {
        const archerCooldown = Math.max(1.05, 3.0 - Math.min(1.95, this.heightMeters * 0.0024));
        const nextTimer = (t.fireTimer ?? archerCooldown) - simDt;
        if (nextTimer <= 0) {
          const dx = this.playerX - t.x;
          const dy = this.playerY - t.y;
          const dist = Math.hypot(dx, dy) || 1;
          const unparriedCount = this.projectiles.reduce(
            (cnt, p) => cnt + (p.parried || p.life <= 0 ? 0 : 1),
            0,
          );
          if (dist < 56 || unparriedCount >= 14) {
            t.fireTimer = 0.4;
          } else {
            const arrowSpeed =
              this.heightMeters < 180
                ? 155 + Math.max(0, this.heightMeters - 80) * 1.01
                : 210 + Math.min(185, this.heightMeters * 0.26);
            this.projectiles.push({
              id: this.nextId++,
              x: t.x,
              y: t.y,
              vx: (dx / dist) * arrowSpeed,
              vy: (dy / dist) * arrowSpeed,
              radius: 9,
              parried: false,
              life: 4.5,
            });
            slashAudio.playArrowFire();
            t.fireTimer = archerCooldown;
          }
        } else {
          t.fireTimer = nextTimer;
        }
      }
    }

    // 투사체 이동 및 충돌 처리
    if (!this.updateProjectiles(simDt)) {
      return;
    }

    this.updateHeightAndCamera();
    this.ensureTargetsAbove();
    this.cleanupBelow();
    this.updateEffects(dt);

    const nextBossKey = this.getBossHudKey(this.getActiveBossHud());
    const nextSlowMoBucket =
      this.isAiming && this.started ? Math.round(this.getSlowMoRatio() * 20) : this.lastSlowMoBucket;
    if (nextBossKey !== this.lastBossHudKey || nextSlowMoBucket !== this.lastSlowMoBucket) {
      this.emitHud();
    }
  };

  private updateHeightAndCamera = (): void => {
    const meters = Math.max(0, Math.floor((this.startY - this.playerY) / 14));
    if (meters > this.heightMeters) {
      this.score += (meters - this.heightMeters) * 5;
      this.heightMeters = meters;

      if (this.bestHeightTarget > 0 && !this.surpassedBest && meters > this.bestHeightTarget) {
        this.surpassedBest = true;
        slashAudio.playNewRecord();
        haptics.success();
        this.spawnPetals(this.playerX, this.playerY, INK_PALETTE.goldBag, 14);
        this.showStageBanner('NEW RECORD', `최고 기록 돌파  ·  ${meters}m`, INK_PALETTE.goldBag, 2.1);
      }

      if (
        this.cfg.enableScrollDraft &&
        this.nextScrollGateIndex < SCROLL_ALTITUDE_GATES.length &&
        meters >= SCROLL_ALTITUDE_GATES[this.nextScrollGateIndex]
      ) {
        this.nextScrollGateIndex += 1;
        this.openScrollDraft();
      }

      const nextZone = getAltitudeZone(this.heightMeters);
      if (nextZone.id !== this.currentZoneId) {
        this.currentZoneId = nextZone.id;
        this.showStageBanner(
          `STAGE 0${nextZone.index}`,
          nextZone.name,
          INK_PALETTE.inkDark,
          2.0,
        );
        slashAudio.playSliceHit(7, 2);
        haptics.success();
      }

      this.emitHud();
    }

    // 상승 가속이 붙을수록 전방 상단 시야를 더 넓게 열어주고(0.56 -> 0.62) 카메라 추적 속도를 높임
    const speedRatio = Math.min(1, (this.getClimbSpeedMult() - 1) / 0.85);
    const lookaheadAnchor = 0.56 + speedRatio * 0.06;
    const desiredCamY = this.playerY - this.worldH * lookaheadAnchor;
    if (desiredCamY < this.cameraY) {
      this.cameraY += (desiredCamY - this.cameraY) * (0.22 + speedRatio * 0.14);
    } else if (this.playerY - this.cameraY > this.worldH * 0.72) {
      this.cameraY += (this.playerY - this.worldH * 0.72 - this.cameraY) * 0.14;
    }
  };

  private pushFormationTarget = (
    kind: TargetKind,
    x: number,
    y: number,
    opts?: {
      vx?: number;
      hp?: number;
      shieldAngle?: number;
      fireTimer?: number;
      bossArchetype?: BossArchetype;
      phaseTimer?: number;
    },
  ): void => {
    const radius =
      kind === 'boss'
        ? 36
        : kind === 'spike'
          ? 16
          : kind === 'bomb'
            ? 24
            : 22;
    const hp = opts?.hp ?? 1;
    this.targets.push({
      id: this.nextId++,
      kind,
      x: clamp(x, 42, WORLD_W - 42),
      y,
      radius,
      vx: opts?.vx ?? 0,
      phase: Math.random() * Math.PI * 2,
      hp,
      maxHp: hp,
      hitFlash: 0,
      bossArchetype: opts?.bossArchetype,
      shieldAngle: opts?.shieldAngle,
      fireTimer: opts?.fireTimer,
      phaseTimer: opts?.phaseTimer,
      alive: true,
    });
  };

  private ensureTargetsAbove = (): void => {
    const targetTopY = Math.min(this.cameraY, this.playerY) - 460;
    while (this.highestSpawnedY > targetTopY) {
      const peekY = this.highestSpawnedY - 96;
      const altitude = Math.max(0, (this.startY - peekY) / 14);

      // 단계별 관문 보스 아레나 (120m → 260m → 420m → 600m → 800m → 1020m → 1250m...)
      if (altitude >= this.nextBossAltitude) {
        this.bossCountSpawned += 1;
        const stepMeters = Math.min(250, 120 + this.bossCountSpawned * 20);
        this.nextBossAltitude += stepMeters;
        const tier = this.bossCountSpawned;
        const bossArchetype: BossArchetype =
          tier % 3 === 1 ? 'daruma' : tier % 3 === 2 ? 'shogun' : 'kitsune';
        const bossHp = Math.min(15, 2 + tier + (tier >= 4 ? tier - 3 : 0)); // 1차:3, 2차:4, 3차:5, 4차:7, 5차:9, 6차:11, 7차+:13..15
        const bossY = this.highestSpawnedY - 140;
        const bossSpeed = 58 + Math.min(72, (tier - 1) * 14);
        const lanternMove = tier >= 3 ? 42 + Math.min(48, tier * 8) : 0;

        // 보스전 공중 대시 리셋용 양옆 발판 등불 2기 (3차 보스부터는 발판도 좌우 이동!)
        this.pushFormationTarget('lantern', 82, bossY + 64, { vx: lanternMove });
        this.pushFormationTarget('lantern', WORLD_W - 82, bossY + 64, { vx: -lanternMove });

        // 관문 보스 (달마 / 철갑 수호장군 / 구미호 영주 로테이션)
        this.pushFormationTarget('boss', WORLD_W / 2, bossY, {
          vx: bossSpeed,
          hp: bossHp,
          bossArchetype,
          shieldAngle: bossArchetype === 'shogun' ? Math.PI / 2 : undefined,
          phaseTimer: bossArchetype === 'kitsune' ? 2.2 : undefined,
          fireTimer: Math.max(1.25, 2.0 - tier * 0.1),
        });

        // 2차 보스(260m+)부터 상단 도주 차단 순찰 가시 배치
        if (tier >= 2) {
          this.pushFormationTarget('spike', WORLD_W / 2, bossY - 76, {
            vx: -(bossSpeed * 0.85),
          });
        }

        // 4차 보스(600m+)부터 측면 호위 궁수 합류 (화살 반사 패링 시 보스 2칸 치명타 공략 가능!)
        if (tier >= 4) {
          this.pushFormationTarget('archer', tier % 2 === 0 ? 58 : WORLD_W - 58, bossY - 22, {
            fireTimer: 1.7,
          });
        }

        this.highestSpawnedY = tier >= 2 ? bossY - 118 : bossY - 96;
        continue;
      }

      type FormationType =
        | 'diagonal_chain'
        | 'bomb_cluster'
        | 'sakura_staircase'
        | 'treasure_vault'
        | 'archer_snipe'
        | 'shield_flank'
        | 'spike_gauntlet'
        | 'phantom_ambush'
        | 'charger_rush'
        | 'celestial_trial'
        | 'abyss_crucible';

      const mod = this.cfg.challengeModifier;
      let pool: FormationType[];

      if (mod === 'bomb_fest') {
        // ~55% (5/9) bomb_cluster 비중으로 연쇄 폭발 쾌감 극대화
        pool =
          altitude < 110
            ? [
                'bomb_cluster',
                'diagonal_chain',
                'bomb_cluster',
                'sakura_staircase',
                'bomb_cluster',
                'bomb_cluster',
                'treasure_vault',
                'bomb_cluster',
                'diagonal_chain',
              ]
            : [
                'bomb_cluster',
                'spike_gauntlet',
                'bomb_cluster',
                'archer_snipe',
                'bomb_cluster',
                'bomb_cluster',
                'treasure_vault',
                'bomb_cluster',
                'shield_flank',
              ];
      } else if (mod === 'gold_rush') {
        // ~55%+ (5/9 이상) treasure_vault + 황금 대각선 연타 진형
        pool =
          altitude < 110
            ? [
                'treasure_vault',
                'diagonal_chain',
                'sakura_staircase',
                'treasure_vault',
                'bomb_cluster',
                'diagonal_chain',
                'treasure_vault',
                'diagonal_chain',
                'sakura_staircase',
              ]
            : [
                'treasure_vault',
                'spike_gauntlet',
                'archer_snipe',
                'treasure_vault',
                'bomb_cluster',
                'diagonal_chain',
                'treasure_vault',
                'diagonal_chain',
                'shield_flank',
              ];
      } else if (mod === 'archer_gauntlet') {
        // 25m부터 archer_snipe 진형 개방 (~45% 비중)
        pool =
          altitude < 25
            ? ['diagonal_chain', 'sakura_staircase', 'bomb_cluster', 'diagonal_chain']
            : altitude < 140
              ? [
                  'archer_snipe',
                  'diagonal_chain',
                  'archer_snipe',
                  'bomb_cluster',
                  'archer_snipe',
                  'sakura_staircase',
                  'archer_snipe',
                  'treasure_vault',
                  'diagonal_chain',
                ]
              : [
                  'archer_snipe',
                  'spike_gauntlet',
                  'archer_snipe',
                  'shield_flank',
                  'archer_snipe',
                  'bomb_cluster',
                  'archer_snipe',
                  'treasure_vault',
                  'spike_gauntlet',
                ];
      } else {
        pool =
          altitude < 60
            ? ['diagonal_chain', 'sakura_staircase', 'bomb_cluster', 'diagonal_chain']
            : altitude < 95
              ? ['diagonal_chain', 'treasure_vault', 'bomb_cluster', 'sakura_staircase']
              : altitude < 130
                ? [
                    'diagonal_chain',
                    'archer_snipe',
                    'treasure_vault',
                    'bomb_cluster',
                    'sakura_staircase',
                  ]
                : altitude < 160
                  ? [
                      'spike_gauntlet',
                      'shield_flank',
                      'archer_snipe',
                      'treasure_vault',
                      'diagonal_chain',
                      'bomb_cluster',
                      'sakura_staircase',
                    ]
                  : altitude < 240
                    ? [
                        'phantom_ambush',
                        'spike_gauntlet',
                        'shield_flank',
                        'archer_snipe',
                        'treasure_vault',
                        'phantom_ambush',
                        'bomb_cluster',
                      ]
                    : altitude < 380
                      ? [
                          'charger_rush',
                          'phantom_ambush',
                          'spike_gauntlet',
                          'archer_snipe',
                          'shield_flank',
                          'charger_rush',
                          'treasure_vault',
                        ]
                      : altitude < 720
                        ? [
                            'celestial_trial',
                            'charger_rush',
                            'spike_gauntlet',
                            'phantom_ambush',
                            'celestial_trial',
                            'archer_snipe',
                            'shield_flank',
                            'treasure_vault',
                          ]
                        : [
                            'abyss_crucible',
                            'celestial_trial',
                            'charger_rush',
                            'spike_gauntlet',
                            'abyss_crucible',
                            'phantom_ambush',
                            'celestial_trial',
                            'archer_snipe',
                          ];
      }

      const idx = this.formationIndex;
      this.formationIndex += 1;
      const formation = pool[idx % pool.length];
      // 고도 비례 이동 속도 (고고도일수록 최대 215px/s까지 매섭게 가속)
      const highSpeed = 54 + Math.min(160, altitude * 0.16);
      // 고도 비례 수직 간격 확장 (상위 명검의 +사거리 스펙이 실질적인 공략 가치를 갖도록 설계, 최대 1.38배로 100% 등반 가능성 보장)
      const gap = 1 + Math.min(0.38, Math.max(0, altitude - 90) * 0.00036);

      if (formation === 'diagonal_chain') {
        // 일섬 대각선 3연타 (고고도에서는 이동 표적 + 순찰 가시 추가!)
        const dir = idx % 2 === 0 ? 1 : -1;
        const dx = 46 + Math.random() * 10;
        const dy = (60 + Math.random() * 6) * gap;
        const startX =
          dir === 1
            ? 74 + Math.random() * 64
            : WORLD_W - 74 - Math.random() * 64;
        const baseY = this.highestSpawnedY - Math.round(82 * gap);
        const kinds: TargetKind[] =
          mod === 'gold_rush'
            ? ['gold', 'gold', 'gold']
            : ['lantern', 'lantern', Math.random() < 0.5 ? 'gold' : 'lantern'];
        const moveVx = altitude >= 150 ? (dir === 1 ? highSpeed * 0.68 : -highSpeed * 0.68) : 0;
        for (let i = 0; i < 3; i += 1) {
          this.pushFormationTarget(kinds[i], startX + dir * dx * i, baseY - dy * i, {
            vx: i === 1 ? moveVx : 0,
          });
        }
        if (altitude >= 190) {
          this.pushFormationTarget('spike', WORLD_W - startX, baseY - dy, {
            vx: dir === 1 ? -highSpeed * 0.8 : highSpeed * 0.8,
          });
        }
        this.highestSpawnedY = baseY - dy * 2 - Math.round(28 * gap);
      } else if (formation === 'bomb_cluster') {
        // 화약 연쇄 군락: 중앙 화약 달마 + 반경 ~66px 내 표적 연쇄 폭발!
        const cx = 112 + Math.random() * (WORLD_W - 224);
        const cy = this.highestSpawnedY - Math.round(118 * gap);
        this.pushFormationTarget('bomb', cx, cy);

        const baseAngle = Math.random() * Math.PI * 2;
        const clusterKinds: TargetKind[] =
          mod === 'bomb_fest'
            ? ['lantern', 'lantern', 'gold', 'lantern', 'lantern']
            : ['lantern', 'lantern', 'gold'];
        for (let i = 0; i < clusterKinds.length; i += 1) {
          const a = baseAngle + (i * Math.PI * 2) / clusterKinds.length;
          const dist = 62 + Math.random() * 8;
          this.pushFormationTarget(
            clusterKinds[i],
            cx + Math.cos(a) * dist,
            cy + Math.sin(a) * dist,
          );
        }
        if (altitude >= 220) {
          this.pushFormationTarget('spike', cx < WORLD_W / 2 ? WORLD_W - 64 : 64, cy, {
            vx: highSpeed * 0.75,
          });
        }
        this.highestSpawnedY = cy - Math.round(76 * gap);
      } else if (formation === 'sakura_staircase') {
        // 벚꽃 계단: 좌우 교차 지그재그 상승 + 최상단 벚꽃 피버 오브
        const flip = idx % 2 === 1;
        const leftX = 96 + Math.random() * 24;
        const rightX = WORLD_W - 96 - Math.random() * 24;
        const baseY = this.highestSpawnedY - Math.round(80 * gap);
        const stepY = Math.round(74 * gap);
        const stepMove = altitude >= 95 ? (flip ? -highSpeed * 0.75 : highSpeed * 0.75) : 0;

        this.pushFormationTarget('lantern', flip ? rightX : leftX, baseY);
        this.pushFormationTarget('lantern', flip ? leftX : rightX, baseY - stepY, {
          vx: stepMove,
        });
        this.pushFormationTarget(
          Math.random() < 0.45 ? 'gold' : 'lantern',
          flip ? rightX - 18 : leftX + 18,
          baseY - stepY * 2,
        );
        this.pushFormationTarget('sakura', WORLD_W / 2, baseY - stepY * 3);
        this.highestSpawnedY = baseY - stepY * 3 - 26;
      } else if (formation === 'treasure_vault') {
        // 위험·보상 보물고: 고도가 높을수록 가시 통로가 좁아지고 순찰 가시 추가!
        const cx = WORLD_W / 2 + (Math.random() - 0.5) * 40;
        const baseY = this.highestSpawnedY - Math.round(92 * gap);
        const spikeGap = Math.max(62, 100 - Math.min(38, altitude * 0.095));
        const spikeMove = altitude >= 160 ? highSpeed * 0.7 : 0;

        this.pushFormationTarget('gold', cx, baseY);
        this.pushFormationTarget(
          mod === 'gold_rush' ? 'gold' : Math.random() < 0.45 ? 'sakura' : 'gold',
          cx,
          baseY - Math.round(68 * gap),
        );
        if (mod === 'gold_rush') {
          this.pushFormationTarget('gold', cx, baseY - Math.round(126 * gap));
        }

        this.pushFormationTarget('spike', cx - spikeGap, baseY - Math.round(34 * gap), {
          vx: spikeMove,
        });
        if (altitude >= 115) {
          this.pushFormationTarget('spike', cx + spikeGap, baseY - Math.round(34 * gap), {
            vx: -spikeMove,
          });
        }
        if (altitude >= 280) {
          this.pushFormationTarget('spike', WORLD_W / 2, baseY - Math.round(116 * gap), {
            vx: highSpeed * 0.88,
          });
        }
        this.highestSpawnedY =
          mod === 'gold_rush' || altitude >= 280
            ? baseY - Math.round(152 * gap)
            : baseY - Math.round(98 * gap);
      } else if (formation === 'spike_gauntlet') {
        // 극한 가시 슬라럼 (120m+): 움직이는 가시 2~3기 사이를 정밀 일섬으로 돌파!
        const baseY = this.highestSpawnedY - Math.round(86 * gap);
        const step = Math.round(48 * gap);
        const dir = idx % 2 === 0 ? 1 : -1;
        const laneLeft = 84;
        const laneRight = WORLD_W - 84;

        this.pushFormationTarget('lantern', dir === 1 ? laneLeft : laneRight, baseY);
        this.pushFormationTarget('spike', WORLD_W / 2, baseY - step, {
          vx: dir * highSpeed * 0.92,
        });
        this.pushFormationTarget('lantern', dir === 1 ? laneRight : laneLeft, baseY - step * 2);
        this.pushFormationTarget('spike', WORLD_W / 2, baseY - step * 3, {
          vx: -dir * highSpeed,
        });
        this.pushFormationTarget('gold', WORLD_W / 2, baseY - step * 4);
        if (altitude >= 320) {
          this.pushFormationTarget('spike', dir === 1 ? laneLeft : laneRight, baseY - step * 4, {
            vx: dir * highSpeed * 0.85,
          });
        }
        this.highestSpawnedY = baseY - step * 4 - 28;
      } else if (formation === 'archer_snipe') {
        // 궁수 매복: 200m+부터 쌍궁수 교차 저격!
        const baseY = this.highestSpawnedY - Math.round(84 * gap);
        const onRight = idx % 2 === 0;
        const archerX = onRight ? WORLD_W - 74 : 74;
        const stepX = onRight ? 106 : WORLD_W - 106;

        this.pushFormationTarget('lantern', stepX, baseY);
        this.pushFormationTarget('lantern', WORLD_W / 2, baseY - Math.round(58 * gap));
        this.pushFormationTarget('archer', archerX, baseY - Math.round(108 * gap), {
          vx: altitude >= 140 ? (onRight ? -highSpeed * 0.68 : highSpeed * 0.68) : 0,
          fireTimer: (altitude < 150 ? 1.95 : 1.25) + Math.random() * 0.45,
        });
        if (altitude >= 200) {
          this.pushFormationTarget('archer', WORLD_W - archerX, baseY - Math.round(136 * gap), {
            vx: onRight ? highSpeed * 0.68 : -highSpeed * 0.68,
            fireTimer: 1.65 + Math.random() * 0.45,
          });
        }
        this.highestSpawnedY =
          altitude >= 200 ? baseY - Math.round(166 * gap) : baseY - Math.round(136 * gap);
      } else if (formation === 'phantom_ambush') {
        // 월야 신사 (160m+): 은신/실체화하는 유령 여우 2기 + 고고도 순찰 가시
        const baseY = this.highestSpawnedY - Math.round(86 * gap);
        const flip = idx % 2 === 0;
        this.pushFormationTarget('lantern', flip ? 90 : WORLD_W - 90, baseY);
        this.pushFormationTarget('phantom', WORLD_W / 2 - 58, baseY - Math.round(78 * gap), {
          vx: highSpeed * 0.6,
        });
        if (altitude >= 340) {
          this.pushFormationTarget('spike', WORLD_W / 2, baseY - Math.round(112 * gap), {
            vx: flip ? highSpeed * 0.8 : -highSpeed * 0.8,
          });
        }
        this.pushFormationTarget('phantom', WORLD_W / 2 + 58, baseY - Math.round(146 * gap), {
          vx: -highSpeed * 0.6,
        });
        this.pushFormationTarget('gold', flip ? WORLD_W - 88 : 88, baseY - Math.round(198 * gap));
        this.highestSpawnedY = baseY - Math.round(222 * gap);
      } else if (formation === 'charger_rush') {
        // 혈월 성채 (240m+): 고속 돌진하는 화염 오니 + 회피 발판 등불
        const baseY = this.highestSpawnedY - Math.round(88 * gap);
        const fromLeft = idx % 2 === 0;
        this.pushFormationTarget('lantern', fromLeft ? 88 : WORLD_W - 88, baseY);
        this.pushFormationTarget('charger', fromLeft ? WORLD_W - 74 : 74, baseY - Math.round(90 * gap));
        this.pushFormationTarget('lantern', WORLD_W / 2, baseY - Math.round(148 * gap), {
          vx: altitude >= 450 ? (fromLeft ? highSpeed * 0.55 : -highSpeed * 0.55) : 0,
        });
        if (altitude >= 320) {
          this.pushFormationTarget('charger', fromLeft ? 74 : WORLD_W - 74, baseY - Math.round(194 * gap));
        }
        this.highestSpawnedY =
          altitude >= 320 ? baseY - Math.round(222 * gap) : baseY - Math.round(176 * gap);
      } else if (formation === 'celestial_trial') {
        // 천상 복합 진형 (380m+): 회전 방패 무사가 앞을 막고 후방 궁수가 저격하는 합동 관문!
        const baseY = this.highestSpawnedY - Math.round(88 * gap);
        const leftSide = idx % 2 === 0;
        const entryX = leftSide ? 82 : WORLD_W - 82;
        const guardX = WORLD_W / 2 + (leftSide ? 28 : -28);
        const sniperX = leftSide ? WORLD_W - 72 : 72;

        this.pushFormationTarget('lantern', entryX, baseY);
        this.pushFormationTarget('shielded', guardX, baseY - Math.round(74 * gap), {
          shieldAngle: Math.PI / 2,
          vx: leftSide ? -highSpeed * 0.65 : highSpeed * 0.65,
        });
        this.pushFormationTarget('spike', leftSide ? WORLD_W - 62 : 62, baseY - Math.round(108 * gap), {
          vx: leftSide ? -highSpeed * 0.75 : highSpeed * 0.75,
        });
        this.pushFormationTarget('archer', sniperX, baseY - Math.round(146 * gap), {
          vx: leftSide ? highSpeed * 0.6 : -highSpeed * 0.6,
          fireTimer: 1.2,
        });
        this.pushFormationTarget('gold', leftSide ? 88 : WORLD_W - 88, baseY - Math.round(198 * gap));
        this.highestSpawnedY = baseY - Math.round(224 * gap);
      } else if (formation === 'abyss_crucible') {
        // 무간 월식 심연 처형장 (720m+): 유령 여우 + 화염 돌격 오니 + 교차 고속 가시 복합 시련!
        const baseY = this.highestSpawnedY - Math.round(90 * gap);
        const flip = idx % 2 === 0;

        this.pushFormationTarget('lantern', flip ? 84 : WORLD_W - 84, baseY, {
          vx: flip ? highSpeed * 0.55 : -highSpeed * 0.55,
        });
        this.pushFormationTarget('spike', WORLD_W / 2, baseY - Math.round(48 * gap), {
          vx: flip ? highSpeed * 0.95 : -highSpeed * 0.95,
        });
        this.pushFormationTarget('phantom', flip ? WORLD_W - 88 : 88, baseY - Math.round(94 * gap), {
          vx: flip ? -highSpeed * 0.65 : highSpeed * 0.65,
        });
        this.pushFormationTarget('charger', flip ? 76 : WORLD_W - 76, baseY - Math.round(148 * gap));
        this.pushFormationTarget('spike', WORLD_W / 2, baseY - Math.round(182 * gap), {
          vx: flip ? -highSpeed * 0.95 : highSpeed * 0.95,
        });
        this.pushFormationTarget('gold', WORLD_W / 2, baseY - Math.round(224 * gap));
        this.highestSpawnedY = baseY - Math.round(250 * gap);
      } else {
        // 방패 진형: 고고도에서는 이동·회전 방패 + 측면 가시 배치!
        const baseY = this.highestSpawnedY - Math.round(84 * gap);
        const flankLeft = idx % 2 === 0;
        const stepX = flankLeft ? 78 : WORLD_W - 78;
        const shieldX = WORLD_W / 2 + (flankLeft ? 34 : -34);

        this.pushFormationTarget('lantern', stepX, baseY);
        this.pushFormationTarget('shielded', shieldX, baseY - Math.round(76 * gap), {
          shieldAngle: Math.PI / 2,
          vx: altitude >= 160 ? (flankLeft ? -highSpeed * 0.65 : highSpeed * 0.65) : 0,
        });
        if (altitude >= 220) {
          this.pushFormationTarget('spike', flankLeft ? WORLD_W - 58 : 58, baseY - Math.round(112 * gap), {
            vx: altitude >= 360 ? (flankLeft ? -highSpeed * 0.7 : highSpeed * 0.7) : 0,
          });
        }
        this.pushFormationTarget('gold', WORLD_W / 2, baseY - Math.round(150 * gap));
        this.highestSpawnedY = baseY - Math.round(174 * gap);
      }
    }
  };

  private updateProjectiles = (simDt: number): boolean => {
    const aliveList: ProjectileEntity[] = [];
    let hudDirty = false;

    for (const p of this.projectiles) {
      p.life -= simDt;
      if (p.life <= 0) {
        this.parriedBossHits.delete(p.id);
        continue;
      }

      p.x += p.vx * simDt;
      p.y += p.vy * simDt;

      if (
        p.x < -80 ||
        p.x > WORLD_W + 80 ||
        p.y < this.cameraY - 420 ||
        p.y > this.cameraY + this.worldH + 220
      ) {
        this.parriedBossHits.delete(p.id);
        continue;
      }

      if (p.parried) {
        // 튕겨낸 화살은 가시 포함 모든 적 표적을 관통 처치!
        const arrowAngle = Math.atan2(p.vy, p.vx);
        for (const t of this.targets) {
          if (!t.alive) continue;
          if (Math.hypot(t.x - p.x, t.y - p.y) <= t.radius + p.radius + 4) {
            if (t.kind === 'boss') {
              let hitSet = this.parriedBossHits.get(p.id);
              if (!hitSet?.has(t.id)) {
                if (!hitSet) {
                  hitSet = new Set<number>();
                  this.parriedBossHits.set(p.id, hitSet);
                }
                hitSet.add(t.id);
                if (t.hp > 2) {
                  t.hp -= 2;
                  t.hitFlash = 1;
                  slashAudio.playBossHit();
                  haptics.heavy();
                  this.spawnPetals(t.x, t.y, INK_PALETTE.goldBag, 12);
                  this.spawnCallout(
                    t.x,
                    t.y - 34,
                    `반사 치명타 ${t.hp}/${t.maxHp}`,
                    '#D97706',
                    1.12,
                  );
                  this.maybeEnrageBoss(t);
                } else {
                  this.killTarget(t, arrowAngle, 2);
                }
                hudDirty = true;
              }
            } else {
              this.killTarget(t, arrowAngle, 2);
              if (t.kind === 'bomb') {
                this.triggerBombBlast(t.x, t.y);
              }
              hudDirty = true;
            }
          }
        }
        aliveList.push(p);
      } else {
        // 적 화살이 플레이어에 명중했는지 확인
        if (Math.hypot(p.x - this.playerX, p.y - this.playerY) < 18) {
          if (this.rushTimer > 0) {
            // 벚꽃 질주 중 자동 패링
            p.parried = true;
            p.vx = -p.vx * 2.1;
            p.vy = -p.vy * 2.1;
            p.life = Math.max(p.life, 2.5);
            slashAudio.playParry();
            this.spawnPetals(p.x, p.y, INK_PALETTE.goldBag, 8);
            aliveList.push(p);
          } else if (this.shieldInvulnTimer > 0) {
            // 무적 프레임 중 적 화살 흡수/무시
          } else if (this.shieldActive) {
            this.handleShieldBreak(p.x, p.y);
            this.emitHud();
          } else {
            this.playerVx = p.vx >= 0 ? 175 : -175;
            this.playerVy = -180;
            this.deathImpactX = p.x;
            this.deathImpactY = p.y;
            this.deathImpactRing = 1;
            this.deathFlash = 0.85;
            this.hitStop = Math.max(this.hitStop, 0.085);
            this.shake = Math.max(this.shake, 13);
            this.spawnPetals(p.x, p.y, INK_PALETTE.spikeRed, 16);
            this.spawnCallout(this.playerX, this.playerY - 32, '화살 피격', INK_PALETTE.spikeRed, 1.22);
            this.projectiles = aliveList;
            this.triggerGameOver('arrow');
            return false;
          }
        } else {
          aliveList.push(p);
        }
      }
    }

    this.projectiles = aliveList;
    if (hudDirty) {
      this.emitHud();
    }
    return true;
  };

  private cleanupBelow = (): void => {
    const cutoff = this.cameraY + this.worldH + 140;
    this.targets = this.targets.filter((t) => {
      const keep = t.alive && t.y < cutoff;
      if (!keep && t.kind === 'boss') {
        this.announcedBossIds.delete(t.id);
      }
      return keep;
    });
  };

  private spawnSparks = (
    x: number,
    y: number,
    color: string,
    count: number,
    isInk: boolean = false,
  ): void => {
    for (let i = 0; i < count; i += 1) {
      const a = Math.random() * Math.PI * 2;
      const spd = isInk ? 90 + Math.random() * 190 : 180 + Math.random() * 290;
      const life = isInk ? 0.3 + Math.random() * 0.2 : 0.2 + Math.random() * 0.16;
      this.sparkStreaks.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        len: isInk ? 4 + Math.random() * 4 : 11 + Math.random() * 14,
        color,
        life,
        maxLife: life,
        isInk,
      });
    }
    if (this.sparkStreaks.length > 180) {
      this.sparkStreaks.splice(0, this.sparkStreaks.length - 180);
    }
  };

  private spawnCoins = (x: number, y: number, count: number): void => {
    for (let i = 0; i < count; i += 1) {
      const a = -Math.PI / 2 + (Math.random() - 0.5) * 1.9;
      const spd = 120 + Math.random() * 165;
      const life = 0.55 + Math.random() * 0.25;
      this.coinBursts.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd - 65,
        rot: Math.random() * Math.PI,
        vRot: (Math.random() - 0.5) * 14,
        life,
        maxLife: life,
      });
    }
    if (this.coinBursts.length > 90) {
      this.coinBursts.splice(0, this.coinBursts.length - 90);
    }
  };

  private spawnPetals = (x: number, y: number, color: string, count: number): void => {
    for (let i = 0; i < count; i += 1) {
      const a = Math.random() * Math.PI * 2;
      const spd = 60 + Math.random() * 190;
      const life = 0.4 + Math.random() * 0.35;
      this.petals.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd - 40,
        size: 3.5 + Math.random() * 4,
        angle: Math.random() * Math.PI * 2,
        vAngle: (Math.random() - 0.5) * 8,
        color,
        life,
        maxLife: life,
      });
    }
    if (this.petals.length > 160) {
      this.petals.splice(0, this.petals.length - 160);
    }
  };

  private showStageBanner = (
    eyebrow: string,
    title: string,
    accent: string,
    durationSec: number = 2.0,
  ): void => {
    this.stageBanner = {
      eyebrow,
      title,
      accent,
      life: durationSec,
      maxLife: durationSec,
    };
  };

  private spawnCallout = (
    x: number,
    y: number,
    text: string,
    color: string,
    scale: number,
  ): void => {
    this.callouts.push({
      x: clamp(x, 76, WORLD_W - 76),
      y,
      vy: -48,
      text,
      color,
      scale,
      life: 0.76,
      maxLife: 0.76,
    });
    if (this.callouts.length > 24) {
      this.callouts.splice(0, this.callouts.length - 24);
    }
  };

  private updateEffects = (dt: number): void => {
    if (this.stageBanner) {
      this.stageBanner.life -= dt;
      if (this.stageBanner.life <= 0) {
        this.stageBanner = null;
      }
    }

    this.halves = this.halves.filter((h) => {
      h.life -= dt;
      if (h.life <= 0) return false;
      h.vy += 420 * dt;
      h.x += h.vx * dt;
      h.y += h.vy * dt;
      h.angle += h.vAngle * dt;
      return true;
    });

    this.trails = this.trails.filter((t) => {
      t.life -= dt;
      return t.life > 0;
    });

    this.petals = this.petals.filter((p) => {
      p.life -= dt;
      if (p.life <= 0) return false;
      p.vy += 260 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.angle += p.vAngle * dt;
      return true;
    });

    this.callouts = this.callouts.filter((c) => {
      c.life -= dt;
      if (c.life <= 0) return false;
      c.y += c.vy * dt;
      return true;
    });

    this.cutFlashes = this.cutFlashes.filter((f) => {
      f.life -= dt;
      return f.life > 0;
    });

    this.afterimages = this.afterimages.filter((a) => {
      a.alpha -= dt * 2.8;
      return a.alpha > 0;
    });

    this.lightningArcs = this.lightningArcs.filter((arc) => {
      arc.life -= dt;
      return arc.life > 0;
    });

    this.shockwaves = this.shockwaves.filter((sw) => {
      sw.life -= dt;
      return sw.life > 0;
    });

    if (this.impactFlash > 0) {
      this.impactFlash = Math.max(0, this.impactFlash - dt * 2.4);
    }
    if (this.rushBurstOverlay > 0) {
      this.rushBurstOverlay = Math.max(0, this.rushBurstOverlay - dt * 2.2);
    }

    this.sparkStreaks = this.sparkStreaks.filter((sp) => {
      sp.life -= dt;
      if (sp.life <= 0) return false;
      sp.x += sp.vx * dt;
      sp.y += sp.vy * dt;
      if (sp.isInk) {
        sp.vy += 320 * dt;
      } else {
        sp.vx *= 0.94;
        sp.vy *= 0.94;
      }
      return true;
    });

    this.coinBursts = this.coinBursts.filter((c) => {
      c.life -= dt;
      if (c.life <= 0) return false;
      c.vy += 420 * dt;
      c.x += c.vx * dt;
      c.y += c.vy * dt;
      c.rot += c.vRot * dt;
      return true;
    });

    this.slashBeams = this.slashBeams.filter((b) => {
      b.life -= dt;
      return b.life > 0;
    });
  };

  private getTargetColor = (kind: TargetKind): string => {
    if (kind === 'boss') return INK_PALETTE.bossPurple;
    if (kind === 'bomb') return INK_PALETTE.bombDark;
    if (kind === 'gold') return INK_PALETTE.goldBag;
    if (kind === 'sakura') return INK_PALETTE.sakuraPink;
    if (kind === 'spike') return INK_PALETTE.spikeRed;
    if (kind === 'archer') return INK_PALETTE.inkMid;
    if (kind === 'shielded') return '#475569';
    return INK_PALETTE.lanternRed;
  };

  // --- 한지 수묵-벚꽃 렌더링 ---
  render = (ctx: CanvasRenderingContext2D): void => {
    ctx.save();

    if (this.shake > 0.2) {
      ctx.translate((Math.random() - 0.5) * this.shake, (Math.random() - 0.5) * this.shake);
    }

    // 1. 한지 수묵 배경 + 패럴랙스 산수화
    drawInkBackground(
      ctx,
      this.cameraY,
      this.heightMeters,
      this.timeSec,
      this.rushTimer > 0,
      this.worldH,
    );

    // 2. 배경 구역별 꽃잎/낙엽/불티
    const ambientColor = getAltitudeZone(this.heightMeters).petalColor;
    for (const p of this.ambientPetals) {
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(this.timeSec + p.phase);
      ctx.fillStyle = ambientColor;
      ctx.beginPath();
      ctx.ellipse(0, 0, p.s, p.s * 0.55, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // === 월드 카메라 변환 ===
    ctx.save();
    ctx.translate(0, -this.cameraY);

    // 최고 기록 고도 수평선 마커 (배경 위, 표적/캐릭터 뒤)
    if (this.bestHeightTarget > 0) {
      const bestLineY = this.startY - this.bestHeightTarget * 14;
      if (bestLineY >= this.cameraY - 40 && bestLineY <= this.cameraY + this.worldH + 40) {
        drawBestHeightHorizon(ctx, bestLineY, this.bestHeightTarget, this.surpassedBest);
      }
    }

    // 첫 일섬 전 직접 조준 가이드 애니메이션
    if (!this.started && !this.isAiming) {
      const starter = this.targets.find((t) => t.alive && t.kind === 'lantern');
      const guideX = starter ? starter.x : this.playerX;
      const guideY = starter ? starter.y : this.playerY - 125;
      drawFirstRunAimGuide(
        ctx,
        this.playerX,
        this.playerY,
        guideX,
        guideY,
        this.timeSec,
        this.cfg.blade.trailPrimary,
      );
    }

    // 일섬 조준선 + Lock-On 과녁
    if (this.isAiming && this.dashesLeft > 0) {
      this.drawAimAndLockOn(ctx);
    }

    // 붓터치 테이퍼드 검기 궤적
    for (const tr of this.trails) {
      drawTaperedSlashTrail(ctx, tr);
    }

    // 표적들
    for (const t of this.targets) {
      if (!t.alive) continue;
      drawDetailedTarget(ctx, t, this.timeSec, this.playerX, this.playerY);
    }

    // 화살 투사체들
    for (const proj of this.projectiles) {
      drawProjectileArrow(ctx, proj);
    }

    // 화염 충격파 (이중 동심원) & 뇌전 연쇄 번개(분지형 아크) 이펙트
    for (const sw of this.shockwaves) {
      const ratio = Math.max(0, Math.min(1, sw.life / Math.max(0.001, sw.maxLife)));
      const r = Math.max(1, sw.maxRadius * (1 - ratio * 0.72));
      ctx.save();
      ctx.strokeStyle = sw.color;
      ctx.globalAlpha = ratio * 0.9;
      ctx.lineWidth = 5.5 * ratio;
      ctx.beginPath();
      ctx.arc(sw.x, sw.y, r, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = '#FFFFFF';
      ctx.globalAlpha = ratio * 0.75;
      ctx.lineWidth = 2.2 * ratio;
      ctx.beginPath();
      ctx.arc(sw.x, sw.y, Math.max(2, r * 0.78), 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    for (const arc of this.lightningArcs) {
      const ratio = Math.max(0, arc.life / arc.maxLife);
      const segs = 5;
      const pts: Array<[number, number]> = [[arc.x1, arc.y1]];
      for (let i = 1; i < segs; i += 1) {
        const t = i / segs;
        pts.push([
          arc.x1 + (arc.x2 - arc.x1) * t + (Math.random() - 0.5) * 20,
          arc.y1 + (arc.y2 - arc.y1) * t + (Math.random() - 0.5) * 20,
        ]);
      }
      pts.push([arc.x2, arc.y2]);

      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';

      // 외곽 글로우
      ctx.strokeStyle = arc.color;
      ctx.globalAlpha = ratio * 0.45;
      ctx.lineWidth = 9 * ratio + 2;
      ctx.beginPath();
      ctx.moveTo(pts[0][0], pts[0][1]);
      for (let i = 1; i < pts.length; i += 1) ctx.lineTo(pts[i][0], pts[i][1]);
      ctx.stroke();

      // 메인 볼트
      ctx.globalAlpha = ratio;
      ctx.lineWidth = 3.5 * ratio + 1;
      ctx.stroke();

      // 갈라지는 보조 번개 가지
      const branchIdx = 2;
      ctx.lineWidth = 2 * ratio;
      ctx.beginPath();
      ctx.moveTo(pts[branchIdx][0], pts[branchIdx][1]);
      ctx.lineTo(
        pts[branchIdx][0] + (Math.random() - 0.5) * 44,
        pts[branchIdx][1] + (Math.random() - 0.5) * 44,
      );
      ctx.stroke();

      // 순백 코어
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 1.6 * ratio;
      ctx.beginPath();
      ctx.moveTo(pts[0][0], pts[0][1]);
      for (let i = 1; i < pts.length; i += 1) ctx.lineTo(pts[i][0], pts[i][1]);
      ctx.stroke();
      ctx.restore();
    }

    // 드라마틱 크로스 일섬 빔
    for (const beam of this.slashBeams) {
      drawCrossSlashBeam(ctx, beam);
    }

    // 방향성 스파크 스트릭 & 수묵 잉크 비말
    for (const sp of this.sparkStreaks) {
      const ratio = Math.max(0, sp.life / sp.maxLife);
      ctx.save();
      ctx.globalAlpha = ratio;
      if (sp.isInk) {
        ctx.fillStyle = sp.color;
        ctx.beginPath();
        ctx.arc(sp.x, sp.y, sp.len * 0.5 * ratio + 1, 0, Math.PI * 2);
        ctx.fill();
      } else {
        const speed = Math.hypot(sp.vx, sp.vy) || 1;
        const dx = (sp.vx / speed) * sp.len * ratio;
        const dy = (sp.vy / speed) * sp.len * ratio;
        ctx.strokeStyle = sp.color;
        ctx.lineWidth = 2.6 * ratio + 0.6;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(sp.x, sp.y);
        ctx.lineTo(sp.x - dx, sp.y - dy);
        ctx.stroke();

        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 1.1 * ratio;
        ctx.stroke();
      }
      ctx.restore();
    }

    // 회전 황금 냥 코인 분수
    for (const coin of this.coinBursts) {
      const ratio = Math.max(0, coin.life / coin.maxLife);
      const sx = Math.max(0.22, Math.abs(Math.cos(coin.rot)));
      ctx.save();
      ctx.translate(coin.x, coin.y);
      ctx.globalAlpha = Math.min(1, ratio * 1.4);
      ctx.fillStyle = '#FACC15';
      ctx.strokeStyle = '#B45309';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.ellipse(0, 0, 5.5 * sx, 5.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#FEF9C3';
      ctx.beginPath();
      ctx.ellipse(0, 0, 2.2 * sx, 2.2, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 반으로 갈라진 실제 스프라이트 조각들
    for (const h of this.halves) {
      drawSlicedSpriteHalf(ctx, h);
    }

    // 처치 순간 날카로운 일섬 섬광 + 충격파 링
    for (const f of this.cutFlashes) {
      const ratio = Math.max(0, f.life / f.maxLife);
      const progress = 1 - ratio;
      ctx.save();
      ctx.translate(f.x, f.y);
      ctx.strokeStyle = f.color;
      ctx.globalAlpha = ratio * 0.65;
      ctx.lineWidth = 2.4 * ratio;
      ctx.beginPath();
      ctx.arc(0, 0, 12 + progress * 34, 0, Math.PI * 2);
      ctx.stroke();

      ctx.rotate(f.angle);
      ctx.globalAlpha = ratio;
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      const span = 28 + progress * 18;
      const thick = 3.5 * ratio;
      ctx.moveTo(-span, 0);
      ctx.quadraticCurveTo(0, -thick, span, 0);
      ctx.quadraticCurveTo(0, thick, -span, 0);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    // 검객 고양이 캐릭터 + 6단계 모션 상태(대기/조준/일섬/상승/하강/피격) & 잔상
    const heroAnimState =
      this.gameOver || this.hurtAnimTimer > 0
        ? 'hurt'
        : this.slashAnimTimer > 0
          ? 'slash'
          : this.isAiming && this.started
            ? 'aim'
            : !this.started
              ? 'idle'
              : this.playerVy < -75
                ? 'ascend'
                : 'fall';
    const aimAngle = Math.atan2(this.aimWorldY - this.playerY, this.aimWorldX - this.playerX);

    drawSamuraiCatHero(ctx, {
      x: this.playerX,
      y: this.playerY,
      vx: this.playerVx,
      vy: this.playerVy,
      facing: this.facing,
      dashesLeft: this.dashesLeft,
      maxDashes: this.maxDashes,
      blade: this.cfg.blade,
      skinId: this.cfg.skinId ?? 'classic',
      shieldActive: this.shieldActive,
      isRush: this.rushTimer > 0,
      isSlowMo: this.isAiming && this.slowMoRemaining > 0 && this.started,
      animState: heroAnimState,
      slashAnimProgress: this.slashAnimTimer > 0 ? 1 - this.slashAnimTimer / 0.28 : 0,
      slashAngle: this.slashAnimAngle,
      slashSwingDir: this.slashSwingDir,
      aimAngle,
      combo: this.combo,
      timeSec: this.timeSec,
      afterimages: this.afterimages,
    });

    // 파티클
    for (const p of this.petals) {
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.angle);
      ctx.globalAlpha = p.life / p.maxLife;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.ellipse(0, 0, p.size, p.size * 0.58, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 가시·화살 피격 충격파 링 (월드 좌표)
    if (this.deathImpactRing > 0) {
      const progress = 1 - this.deathImpactRing;
      ctx.save();
      ctx.strokeStyle = `rgba(225, 29, 72, ${this.deathImpactRing * 0.9})`;
      ctx.lineWidth = 4.5 * this.deathImpactRing;
      ctx.beginPath();
      ctx.arc(this.deathImpactX, this.deathImpactY, 18 + progress * 72, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // 간결하고 날렵한 타격 콜아웃 타이포그래피 (이모지 없는 스타일리시 액션 텍스트)
    for (const c of this.callouts) {
      const lifeRatio = Math.max(0, c.life / c.maxLife);
      const popScale = lifeRatio > 0.8 ? 1 + (1 - lifeRatio) * 0.75 : 1;
      ctx.save();
      ctx.translate(c.x, c.y);
      ctx.rotate(-0.045);
      ctx.scale(popScale, popScale);
      ctx.globalAlpha = Math.min(1, lifeRatio * 1.65);
      ctx.font = `900 ${Math.round(14 * c.scale)}px 'Apple SD Gothic Neo', 'Noto Sans KR', sans-serif`;
      ctx.textAlign = 'center';
      ctx.lineJoin = 'round';
      ctx.lineWidth = 3.2;
      ctx.strokeStyle = 'rgba(250, 247, 240, 0.94)';
      ctx.strokeText(c.text, 0, 0);
      ctx.fillStyle = c.color;
      ctx.fillText(c.text, 0, 0);
      ctx.restore();
    }

    // 하단 붉은 먹물 안개 파도
    drawInkMistWave(ctx, this.mistY, this.timeSec);

    ctx.restore();
    // === 카메라 변환 끝 ===

    // 상단 시네마틱 에디토리얼 배너 (구역 진입 / 보스 출현 / 전술 힌트 — 플레이 시야 비간섭)
    if (this.stageBanner) {
      const b = this.stageBanner;
      const elapsed = b.maxLife - b.life;
      const fadeIn = Math.min(1, elapsed / 0.18);
      const fadeOut = Math.min(1, b.life / 0.3);
      const alpha = Math.min(fadeIn, fadeOut);
      const slideY = (1 - fadeIn) * -8;
      const by = 110 + slideY;

      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.font = "700 12px 'Apple SD Gothic Neo', 'Noto Sans KR', sans-serif";
      const titleW = ctx.measureText(b.title).width;
      const pillW = Math.min(WORLD_W - 36, Math.max(156, titleW + 84));
      const pillH = 28;
      const pillX = (WORLD_W - pillW) / 2;

      ctx.fillStyle = 'rgba(24, 21, 19, 0.84)';
      ctx.beginPath();
      ctx.roundRect(pillX, by - pillH / 2, pillW, pillH, 6);
      ctx.fill();

      // 좌측 액센트 바
      ctx.fillStyle = b.accent;
      ctx.beginPath();
      ctx.roundRect(pillX, by - pillH / 2, 3.5, pillH, [6, 0, 0, 6]);
      ctx.fill();

      ctx.textBaseline = 'middle';
      ctx.font = "800 9.5px 'Apple SD Gothic Neo', sans-serif";
      ctx.fillStyle = 'rgba(253, 230, 138, 0.9)';
      ctx.textAlign = 'left';
      ctx.fillText(b.eyebrow, pillX + 12, by + 0.5);

      const eyebrowW = ctx.measureText(b.eyebrow).width;
      ctx.fillStyle = 'rgba(255, 255, 255, 0.22)';
      ctx.fillRect(pillX + 18 + eyebrowW, by - 6, 1, 12);

      ctx.font = "700 11.5px 'Apple SD Gothic Neo', 'Noto Sans KR', sans-serif";
      ctx.fillStyle = '#FAF7F2';
      ctx.fillText(b.title, pillX + 26 + eyebrowW, by + 0.5);
      ctx.restore();
    }

    // 상승 가속 기류선 (고도·연속 상승 가속도에 비례해 양쪽 가장자리에 수묵 스피드 라인이 점점 선명·길어짐)
    const climbBoost = this.getClimbSpeedMult() - 1;
    if (this.started && !this.gameOver && (climbBoost >= 0.14 || this.rushTimer > 0)) {
      const ratio = this.rushTimer > 0 ? 1 : Math.min(1, (climbBoost - 0.14) / 0.72);
      const intensity = this.rushTimer > 0 ? 0.44 : 0.1 + ratio * 0.28;
      ctx.save();
      ctx.strokeStyle =
        this.rushTimer > 0
          ? `rgba(214, 83, 124, ${intensity})`
          : `rgba(28, 25, 23, ${intensity * 0.72})`;
      ctx.lineWidth = 1.4 + ratio * 0.7;
      ctx.lineCap = 'round';
      const lineCount = this.rushTimer > 0 ? 10 : 6 + Math.round(ratio * 4);
      for (let i = 0; i < lineCount; i += 1) {
        const isLeft = i % 2 === 0;
        const lx = isLeft ? 8 + ((i * 9) % 30) : WORLD_W - 8 - ((i * 9) % 30);
        const ly =
          ((this.windScrollOffset * (0.85 + (i % 3) * 0.22) + i * 107) % (this.worldH + 110)) -
          55;
        const len = (22 + (i % 3) * 12) * (1 + ratio * 0.55);
        ctx.beginPath();
        ctx.moveTo(lx, ly);
        ctx.lineTo(lx, ly + len);
        ctx.stroke();
      }
      ctx.restore();
    }

    // 만화풍 방사형 집중선 (질주 / 5연쇄+ / 보스·연참·공명 각성 순간!)
    const speedLineIntensity =
      this.rushTimer > 0
        ? Math.max(0.7, this.rushBurstOverlay)
        : Math.max(this.rushBurstOverlay, this.combo >= 8 ? 0.45 : this.combo >= 5 ? 0.24 : 0);
    if (speedLineIntensity > 0.02 && !this.gameOver) {
      const lineColor =
        this.rushTimer > 0
          ? '#FDE047'
          : this.combo >= 8
            ? '#FACC15'
            : this.cfg.blade.trailPrimary;
      drawRadialSpeedLines(ctx, this.worldH, this.timeSec, speedLineIntensity, lineColor);
    }

    // 타격·연참·보스 격파·시너지 각성 순간 풀스크린 일섬 플래시
    if (this.impactFlash > 0.01) {
      ctx.save();
      ctx.fillStyle = this.impactFlashColor;
      ctx.globalAlpha = this.impactFlash * 0.48;
      ctx.fillRect(0, 0, WORLD_W, this.worldH);
      ctx.restore();
    }

    // 가시·화살 피격 붉은 충격 플래시 (스크린 좌표)
    if (this.deathFlash > 0) {
      ctx.save();
      ctx.fillStyle = `rgba(225, 29, 72, ${this.deathFlash * 0.28})`;
      ctx.fillRect(0, 0, WORLD_W, this.worldH);
      ctx.restore();
    }

    // 불릿타임 집중 시 눈부신 빨간 테두리 대신 은은한 먹빛 비네트
    if (this.isAiming && this.started) {
      ctx.save();
      ctx.fillStyle = 'rgba(38, 34, 30, 0.09)';
      ctx.fillRect(0, 0, WORLD_W, this.worldH);
      ctx.restore();
    }

    ctx.restore();
  };

  private getAimEndPoint = (): { ex: number; ey: number } => {
    const dx = this.aimWorldX - this.playerX;
    const dy = this.aimWorldY - this.playerY;
    const rawDist = Math.hypot(dx, dy);
    const angle = rawDist < 12 ? -Math.PI / 2 : Math.atan2(dy, dx);
    const range = this.getDashRange();
    return {
      ex: clamp(this.playerX + Math.cos(angle) * range, 24, WORLD_W - 24),
      ey: this.playerY + Math.sin(angle) * range,
    };
  };

  private countAimLockedTargets = (): number => {
    const { ex, ey } = this.getAimEndPoint();
    const hitPad = this.getSlashHitPadding();
    let count = 0;

    for (const t of this.targets) {
      if (!t.alive || t.kind === 'spike') continue;
      if (
        (t.kind === 'phantom' || (t.kind === 'boss' && t.bossArchetype === 'kitsune')) &&
        t.isPhasedOut &&
        this.rushTimer <= 0 &&
        this.cfg.blade.id !== 'phantom_violet'
      ) {
        continue;
      }
      const d = distToSegment(t.x, t.y, this.playerX, this.playerY, ex, ey);
      if (d <= t.radius + hitPad) {
        const isShieldBlocked =
          (t.kind === 'shielded' || (t.kind === 'boss' && t.bossArchetype === 'shogun')) &&
          this.rushTimer <= 0 &&
          !(this.cfg.blade.id === 'eclipse_blade' && this.combo >= 5) &&
          minimalAngleDiff(
            Math.atan2(this.playerY - t.y, this.playerX - t.x),
            t.shieldAngle ?? Math.PI / 2,
          ) < (t.kind === 'boss' ? 1.05 : 1.15);
        if (!isShieldBlocked) {
          count += 1;
        }
      }
    }
    return count;
  };

  private drawAimAndLockOn = (ctx: CanvasRenderingContext2D): void => {
    const { ex, ey } = this.getAimEndPoint();
    const slashAngle = Math.atan2(ey - this.playerY, ex - this.playerX);

    // 1. 1회 최대 도약 거리 원 (점선 가이드 링)
    const maxDashRange = this.getDashRange();
    ctx.save();
    ctx.strokeStyle = 'rgba(28, 25, 23, 0.16)';
    ctx.lineWidth = 1.4;
    ctx.setLineDash([6, 6]);
    ctx.beginPath();
    ctx.arc(this.playerX, this.playerY, maxDashRange, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();

    // 2. 슬로우모션 집중 게이지 (정교한 세선 아크)
    const maxSlowMo = Math.max(0.01, this.getEffectiveFocusDuration());
    const focusRatio = this.started ? clamp(this.slowMoRemaining / maxSlowMo, 0, 1) : 1;
    const isLowFocus = focusRatio < 0.3;
    const ringRadius = 33;

    ctx.save();
    ctx.lineCap = 'round';
    ctx.strokeStyle = 'rgba(38, 34, 30, 0.14)';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(this.playerX, this.playerY, ringRadius, 0, Math.PI * 2);
    ctx.stroke();

    const arcEnd = -Math.PI / 2 + Math.PI * 2 * focusRatio;
    ctx.strokeStyle = isLowFocus
      ? focusRatio < 0.15
        ? '#DC2626'
        : '#EA580C'
      : this.cfg.blade.trailPrimary;
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.arc(this.playerX, this.playerY, ringRadius, -Math.PI / 2, arcEnd);
    ctx.stroke();
    ctx.restore();

    // 2. 경로 상 표적 & 화살 패링 판정 및 택티컬 브래킷 Lock-On
    const hitPad = this.getSlashHitPadding();
    let lockCount = 0;

    const earlyAssist = this.getEarlyHitAssist();
    let willHitSpike = false;

    for (const t of this.targets) {
      if (!t.alive) continue;
      if (
        (t.kind === 'phantom' || (t.kind === 'boss' && t.bossArchetype === 'kitsune')) &&
        t.isPhasedOut &&
        this.rushTimer <= 0 &&
        this.cfg.blade.id !== 'phantom_violet'
      ) {
        continue;
      }
      const d = distToSegment(t.x, t.y, this.playerX, this.playerY, ex, ey);
      const isSpikeHit = t.kind === 'spike' && d <= t.radius + 9;
      const targetHitPad = t.kind === 'shielded' ? hitPad : hitPad + earlyAssist;
      if (isSpikeHit || (t.kind !== 'spike' && d <= t.radius + targetHitPad)) {
        ctx.save();
        const isShieldBlocked =
          (t.kind === 'shielded' || (t.kind === 'boss' && t.bossArchetype === 'shogun')) &&
          this.rushTimer <= 0 &&
          !(this.cfg.blade.id === 'eclipse_blade' && this.combo >= 5) &&
          minimalAngleDiff(
            Math.atan2(this.playerY - t.y, this.playerX - t.x),
            t.shieldAngle ?? Math.PI / 2,
          ) < (t.kind === 'boss' ? 1.05 : 1.15);

        if (isSpikeHit || isShieldBlocked) {
          if (isSpikeHit && this.rushTimer <= 0 && !this.shieldActive) {
            willHitSpike = true;
          }
          ctx.strokeStyle = isSpikeHit ? '#DC2626' : '#475569';
          ctx.lineWidth = isSpikeHit ? 2.8 : 2.2;
          ctx.lineCap = 'round';
          const s = t.radius + 6;
          ctx.beginPath();
          ctx.moveTo(t.x - s, t.y - s);
          ctx.lineTo(t.x + s, t.y + s);
          ctx.moveTo(t.x + s, t.y - s);
          ctx.lineTo(t.x - s, t.y + s);
          ctx.stroke();

          // 즉사 위험 / 방패 막힘 미니 태그
          const label = isSpikeHit ? (this.shieldActive ? '수호 방어' : '위험 ✕') : '방패 막힘';
          ctx.font = "800 10px 'Apple SD Gothic Neo', 'Noto Sans KR', sans-serif";
          const tw = ctx.measureText(label).width;
          const bw = tw + 12;
          const by = t.y - t.radius - 16;
          ctx.fillStyle = isSpikeHit
            ? this.shieldActive
              ? 'rgba(15, 118, 110, 0.92)'
              : 'rgba(220, 38, 38, 0.94)'
            : 'rgba(51, 65, 85, 0.92)';
          ctx.beginPath();
          ctx.roundRect(t.x - bw / 2, by - 8, bw, 16, 4);
          ctx.fill();
          ctx.fillStyle = '#FFFFFF';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(label, t.x, by + 0.5);
        } else {
          lockCount += 1;
          const b = t.radius + 6;
          const arm = 6.5;
          ctx.translate(t.x, t.y);

          // 4코너 전술 락온 브래킷 (⌜ ⌝ ⌞ ⌟)
          ctx.strokeStyle = this.cfg.blade.trailPrimary;
          ctx.lineWidth = 2;
          ctx.lineCap = 'square';
          ctx.beginPath();
          ctx.moveTo(-b, -b + arm);
          ctx.lineTo(-b, -b);
          ctx.lineTo(-b + arm, -b);
          ctx.moveTo(b - arm, -b);
          ctx.lineTo(b, -b);
          ctx.lineTo(b, -b + arm);
          ctx.moveTo(-b, b - arm);
          ctx.lineTo(-b, b);
          ctx.lineTo(-b + arm, b);
          ctx.moveTo(b - arm, b);
          ctx.lineTo(b, b);
          ctx.lineTo(b, b - arm);
          ctx.stroke();

          // 절단 각도 헤어라인 프리뷰
          ctx.rotate(slashAngle);
          ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.moveTo(-b * 0.8, 0);
          ctx.lineTo(b * 0.8, 0);
          ctx.stroke();
        }
        ctx.restore();
      }
    }

    let parryLockCount = 0;
    const parryPad = this.getParryPadding();
    for (const proj of this.projectiles) {
      if (proj.parried || proj.life <= 0) continue;
      const d = distToSegment(proj.x, proj.y, this.playerX, this.playerY, ex, ey);
      if (d <= proj.radius + parryPad) {
        parryLockCount += 1;
        ctx.save();
        ctx.translate(proj.x, proj.y);
        ctx.rotate(Math.PI / 4);
        ctx.strokeStyle = '#D97706';
        ctx.lineWidth = 2.2;
        const s = proj.radius + 5;
        ctx.strokeRect(-s, -s, s * 2, s * 2);
        ctx.restore();
      }
    }

    const willResetDash = !willHitSpike && (lockCount > 0 || parryLockCount > 0);

    // 3. 날렵한 카타나 조준 벡터 + 직관적 끝점 마커 (대시 리셋 가능: 채워진 다이아몬드 ◆ / 허공 소모: 빈 링 ○)
    ctx.save();
    ctx.lineCap = 'round';
    ctx.strokeStyle = willHitSpike ? 'rgba(220, 38, 38, 0.45)' : this.cfg.blade.trailSecondary;
    ctx.globalAlpha = willHitSpike ? 0.72 : willResetDash ? 0.55 : 0.26;
    ctx.lineWidth = willHitSpike ? 6 : willResetDash ? 5 : 3;
    ctx.beginPath();
    ctx.moveTo(this.playerX, this.playerY);
    ctx.lineTo(ex, ey);
    ctx.stroke();

    ctx.globalAlpha = willHitSpike ? 0.96 : willResetDash ? 0.92 : 0.48;
    ctx.strokeStyle = willHitSpike
      ? '#DC2626'
      : willResetDash
        ? this.cfg.blade.trailPrimary
        : INK_PALETTE.inkMid;
    ctx.lineWidth = willHitSpike ? 2.5 : willResetDash ? 2 : 1.5;
    ctx.setLineDash([7, 5]);
    ctx.lineDashOffset = -this.timeSec * 44;
    ctx.beginPath();
    ctx.moveTo(this.playerX, this.playerY);
    ctx.lineTo(ex, ey);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.globalAlpha = 1;
    if (willHitSpike) {
      ctx.save();
      ctx.translate(ex, ey);
      ctx.strokeStyle = '#DC2626';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(-6, -6);
      ctx.lineTo(6, 6);
      ctx.moveTo(6, -6);
      ctx.lineTo(-6, 6);
      ctx.stroke();
      ctx.restore();
    } else if (willResetDash) {
      const r = 6.2;
      ctx.save();
      ctx.translate(ex, ey);
      ctx.fillStyle = this.cfg.blade.trailPrimary;
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(0, -r);
      ctx.lineTo(r, 0);
      ctx.lineTo(0, r);
      ctx.lineTo(-r, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    } else {
      ctx.strokeStyle = 'rgba(38, 34, 30, 0.45)';
      ctx.fillStyle = 'rgba(255, 255, 255, 0.65)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(ex, ey, 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();

    // 4. 다중 참격 / 패링 시 미니멀 잉크 태그 (이모지 제거)
    if (lockCount >= 2 || parryLockCount >= 1) {
      const previewX = clamp(this.playerX, 64, WORLD_W - 64);
      const previewY = this.playerY - 48;
      const label =
        parryLockCount >= 1 && lockCount >= 1
          ? `${lockCount}연참 · 반사`
          : parryLockCount >= 1
            ? '화살 반사'
            : `${lockCount}연참`;
      ctx.save();
      ctx.font = "800 11px 'Apple SD Gothic Neo', 'Noto Sans KR', sans-serif";
      const textW = ctx.measureText(label).width;
      const pillW = textW + 16;
      const pillH = 20;
      ctx.fillStyle = 'rgba(24, 21, 19, 0.88)';
      ctx.beginPath();
      ctx.roundRect(previewX - pillW / 2, previewY - pillH / 2, pillW, pillH, 5);
      ctx.fill();
      ctx.fillStyle = '#FAF7F2';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, previewX, previewY + 0.5);
      ctx.restore();
    }
  };
}
