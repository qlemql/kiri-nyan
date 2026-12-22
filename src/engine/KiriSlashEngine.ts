import {
  BASE_DASH_DIST,
  GRAVITY,
  INK_PALETTE,
  WORLD_H,
  WORLD_W,
} from '@/constants/gameData';
import {
  drawDetailedTarget,
  drawInkBackground,
  drawInkMistWave,
  drawProjectileArrow,
  drawSamuraiCatHero,
  drawSlicedSpriteHalf,
  drawTaperedSlashTrail,
} from '@/engine/inkArtRenderer';
import { slashAudio } from '@/services/audio/slashAudio';
import { haptics } from '@/services/haptics/haptics';
import type {
  AfterimageEntity,
  BladeDef,
  CalloutText,
  PetalParticle,
  PlayHudState,
  ProjectileEntity,
  SlashTrail,
  SlicedHalf,
  TargetEntity,
  TargetKind,
} from '@/types';

export interface KiriEngineConfig {
  blade: BladeDef;
  slashWidthBonus: number;
  focusDurationSec: number;
  goldBonusPct: number;
  hasShield?: boolean;
  hasHeadStart?: boolean;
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
  private ambientPetals: Array<{ x: number; y: number; s: number; spd: number; phase: number }> = [];

  private nextId = 1;
  private timeSec = 0;
  private hitStop = 0;
  private shake = 0;

  private started = false;
  private gameOver = false;
  private reviveUsed = false;
  private deathReason: 'mist' | 'spike' | null = null;

  private score = 0;
  private goldEarned = 0;
  private heightMeters = 0;
  private combo = 0;
  private maxCombo = 0;
  private slicedCount = 0;
  private bossesDefeated = 0;
  private shieldActive = false;
  private nextBossAltitude = 150;

  private maxDashes = 3;
  private dashesLeft = 3;

  private fever = 0;
  private rushTimer = 0;
  private rushDuration = 3.2;

  private isAiming = false;
  private aimWorldX = WORLD_W / 2;
  private aimWorldY = WORLD_H - 280;
  private slowMoRemaining = 1.8;

  constructor(cfg: KiriEngineConfig, cb: KiriEngineCallbacks) {
    this.cfg = cfg;
    this.cb = cb;
    this.shieldActive = Boolean(cfg.hasShield);
    this.bossesDefeated = 0;

    for (let i = 0; i < 16; i += 1) {
      this.ambientPetals.push({
        x: Math.random() * WORLD_W,
        y: Math.random() * WORLD_H,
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
    isSlowMo: this.isAiming && this.slowMoRemaining > 0 && this.started,
    shieldActive: this.shieldActive,
    started: this.started,
    canRevive: !this.reviveUsed,
    gameOver: this.gameOver,
    deathReason: this.deathReason,
  });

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

  private emitHud = (): void => {
    this.cb.onHud(this.getHud());
  };

  private getDashRange = (): number => BASE_DASH_DIST + this.cfg.blade.bonusRange;

  private getSlashHitPadding = (): number => 26 + this.cfg.slashWidthBonus;

  private getGoldMultiplier = (): number =>
    1 + (this.cfg.goldBonusPct + this.cfg.blade.bonusGoldPct) / 100;

  // --- 사용자 원터치 조준 & 일섬 ---
  beginAim = (screenX: number, screenY: number): void => {
    if (this.gameOver || this.rushTimer > 0) return;
    if (this.dashesLeft <= 0) return;

    slashAudio.unlock();
    this.isAiming = true;
    this.slowMoRemaining = this.cfg.focusDurationSec;
    this.updateAim(screenX, screenY);
    this.emitHud();
  };

  updateAim = (screenX: number, screenY: number): void => {
    if (!this.isAiming) return;
    this.aimWorldX = screenX;
    this.aimWorldY = screenY + this.cameraY;
  };

  releaseSlash = (): boolean => {
    if (!this.isAiming || this.gameOver) return false;
    this.isAiming = false;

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
    if (this.gameOver || this.dashesLeft <= 0) return false;

    const isFirstSlash = !this.started;
    this.started = true;
    this.dashesLeft -= 1;

    const range = this.getDashRange();
    const startX = this.playerX;
    const startY = this.playerY;
    const endX = clamp(startX + Math.cos(angle) * range, 24, WORLD_W - 24);
    const endY = startY + Math.sin(angle) * range;

    this.facing = endX >= startX ? 1 : -1;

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
    let parriedCount = 0;
    for (const proj of this.projectiles) {
      if (proj.parried || proj.life <= 0) continue;
      const d = distToSegment(proj.x, proj.y, startX, startY, endX, endY);
      if (d <= proj.radius + hitPad + 8) {
        proj.parried = true;
        proj.vx = -proj.vx * 2.1;
        proj.vy = -proj.vy * 2.1;
        proj.life = Math.max(proj.life, 2.5);
        parriedCount += 1;

        this.score += 150;
        this.goldEarned += Math.max(5, Math.round(5 * this.getGoldMultiplier()));
        this.spawnPetals(proj.x, proj.y, INK_PALETTE.goldBag, 10);
        if (this.rushTimer <= 0) {
          this.fever = Math.min(100, this.fever + 25);
        }
      }
    }

    // 경로 상의 표적 충돌 및 근접 스침(Graze) 판정
    const hitTargets: TargetEntity[] = [];
    const blockedShields: TargetEntity[] = [];
    const grazedSpikes: TargetEntity[] = [];
    let hitSpike: TargetEntity | null = null;

    for (const target of this.targets) {
      if (!target.alive) continue;
      const d = distToSegment(target.x, target.y, startX, startY, endX, endY);
      if (target.kind === 'spike') {
        // 가시는 정밀 판정(억울한 스침 피격 방지) + 스치면 아슬아슬 보너스!
        if (d <= target.radius + 6) {
          hitSpike = target;
        } else if (d <= target.radius + 38) {
          grazedSpikes.push(target);
        }
        continue;
      }

      if (d <= target.radius + hitPad) {
        if (target.kind === 'shielded' && this.rushTimer <= 0) {
          const attackFromAngle = Math.atan2(startY - target.y, startX - target.x);
          const shieldAngle = target.shieldAngle ?? Math.PI / 2;
          const angleDiff = minimalAngleDiff(attackFromAngle, shieldAngle);
          if (angleDiff < 1.15) {
            blockedShields.push(target);
          } else {
            hitTargets.push(target);
          }
        } else {
          hitTargets.push(target);
        }
      }
    }

    // 이동 적용
    this.playerX = endX;
    this.playerY = endY;
    this.playerVx = Math.cos(angle) * 95;
    this.playerVy = Math.min(-240, Math.sin(angle) * 260);

    // 가시 충돌 처리: 수호 부적 보유 시 방어 + 가시 파괴 + 상향 반동
    if (hitSpike && this.rushTimer <= 0) {
      if (this.shieldActive) {
        this.shieldActive = false;
        hitSpike.alive = false;
        this.dashesLeft = this.maxDashes;
        this.playerVy = -340;
        this.shake = Math.max(this.shake, 9);
        slashAudio.playShieldBreak();
        haptics.heavy();
        this.spawnPetals(hitSpike.x, hitSpike.y, INK_PALETTE.shieldJade, 14);
        this.spawnPetals(hitSpike.x, hitSpike.y, INK_PALETTE.spikeRed, 10);
        this.spawnCallout(this.playerX, this.playerY - 40, '수호 부적 발동!', INK_PALETTE.shieldJade, 1.32);
      } else {
        this.spawnPetals(hitSpike.x, hitSpike.y, INK_PALETTE.spikeRed, 16);
        this.triggerGameOver('spike');
        return true;
      }
    }

    // 화살 패링 성공 보상 & 연출
    if (parriedCount > 0) {
      this.dashesLeft = this.maxDashes;
      this.playerVy = -330;
      this.hitStop = Math.max(this.hitStop, 0.04);
      this.shake = Math.max(this.shake, 7);
      slashAudio.playParry();
      haptics.heavy();
      this.spawnCallout(this.playerX, this.playerY - 42, '⚡ 튕겨내기! PARRY!', INK_PALETTE.goldBag, 1.35);
      if (this.rushTimer <= 0 && this.fever >= 100) {
        this.activateSakuraRush(3.2);
      }
    }

    // 철방패 정면 막힘 처리
    if (blockedShields.length > 0) {
      for (const shielded of blockedShields) {
        shielded.hitFlash = 1;
        this.spawnPetals(shielded.x, shielded.y, '#CBD5E1', 10);
        this.spawnPetals(shielded.x, shielded.y, INK_PALETTE.goldBag, 5);
        this.spawnCallout(shielded.x, shielded.y - 26, '깡! 방패 막힘!', '#64748B', 1.18);
      }
      slashAudio.playShieldClank();
      haptics.heavy();
      this.shake = Math.max(this.shake, 5.5);
      if (hitTargets.length === 0 && parriedCount === 0) {
        this.playerVx = -Math.cos(angle) * 150;
        this.playerVy = Math.max(-120, -Math.sin(angle) * 140);
      }
    }

    if (hitTargets.length > 0) {
      this.resolveSlicedTargets(hitTargets, angle);
    } else if (!hitSpike && parriedCount === 0) {
      this.combo = 0;
    }

    // 가시 아슬아슬 근접 회피 보너스
    if (grazedSpikes.length > 0) {
      for (const spike of grazedSpikes) {
        this.score += 30;
        this.spawnCallout(spike.x, spike.y - 22, '아슬아슬! +30', INK_PALETTE.goldBag, 1.12);
      }
    }

    // 천상 출발 부스터: 첫 일섬 즉시 2.2초 벚꽃 무적 질주 발동!
    if (isFirstSlash && this.cfg.hasHeadStart) {
      this.activateSakuraRush(Math.max(this.rushTimer, 2.2));
    }

    this.updateHeightAndCamera();
    this.emitHud();
    return true;
  };

  revive = (): boolean => {
    if (!this.gameOver || this.reviveUsed) return false;
    this.reviveUsed = true;
    this.gameOver = false;
    this.deathReason = null;

    // 무적 벚꽃 질주로 즉시 부활 + 안개 아래로 밀어냄
    this.mistY = this.playerY + 260;
    this.dashesLeft = this.maxDashes;
    this.activateSakuraRush(2.8);
    this.spawnCallout(this.playerX, this.playerY - 40, '천상 도약 부활!', INK_PALETTE.sakuraPink, 1.35);
    this.emitHud();
    return true;
  };

  private resolveSlicedTargets = (hits: TargetEntity[], slashAngle: number): void => {
    // 베기 성공 시 공중 대시 풀 충전 + 탄성 부양!
    this.dashesLeft = this.maxDashes;
    this.playerVy = -330;

    const multi = hits.length;
    this.combo += multi;
    if (this.combo > this.maxCombo) this.maxCombo = this.combo;

    if (multi >= 2) {
      this.hitStop = 0.025;
      this.shake = Math.min(4, 1.5 + multi * 0.8);
    } else {
      this.hitStop = 0;
      this.shake = 0;
    }

    const hasNonBoss = hits.some((t) => t.kind !== 'boss');
    if (hasNonBoss) {
      slashAudio.playSliceHit(this.combo, multi);
    }
    haptics.slash();

    let bombHit: TargetEntity | null = null;
    let sakuraHit = false;

    for (const target of hits) {
      if (target.kind === 'boss' && target.hp > 1) {
        target.hp -= 1;
        target.hitFlash = 1;
        this.hitStop = Math.max(this.hitStop, 0.04);
        this.shake = Math.max(this.shake, 7);
        slashAudio.playBossHit();
        haptics.heavy();
        this.spawnPetals(target.x, target.y, INK_PALETTE.bossPurple, 10);
        this.spawnCallout(
          target.x,
          target.y - 36,
          `요괴 달마 일격! (${target.hp}/${target.maxHp})`,
          INK_PALETTE.bossPurple,
          1.15,
        );
      } else {
        this.killTarget(target, slashAngle, multi);
        if (target.kind === 'bomb') bombHit = target;
        if (target.kind === 'sakura') sakuraHit = true;
      }
    }

    if (multi >= 2) {
      const label =
        multi >= 4 ? `🔥 ${multi}연 천상일섬!!` : multi === 3 ? '⚡ 3연 일섬!!' : '✨ 2연 일섬!';
      this.spawnCallout(this.playerX, this.playerY - 38, label, INK_PALETTE.sunRed, 1.3 + multi * 0.08);
    }

    if (bombHit) {
      this.triggerBombBlast(bombHit.x, bombHit.y);
    }

    if (sakuraHit) {
      this.activateSakuraRush(3.2);
    }
  };

  private killTarget = (target: TargetEntity, slashAngle: number, multi: number): void => {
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

    if (target.kind === 'boss') {
      this.bossesDefeated += 1;
      const gainedGold = Math.max(1, Math.round(60 * this.getGoldMultiplier()));
      this.score += 600;
      this.goldEarned += gainedGold;
      this.hitStop = Math.max(this.hitStop, 0.035);
      this.shake = 5;
      slashAudio.playBossDefeat();
      haptics.success();
      this.spawnPetals(target.x, target.y, INK_PALETTE.bossPurple, 24);
      this.spawnPetals(target.x, target.y, INK_PALETTE.goldBag, 14);
      this.spawnCallout(
        target.x,
        target.y - 34,
        `🔥 요괴 달마 격파! +${gainedGold}냥`,
        INK_PALETTE.goldBag,
        1.38,
      );
      if (this.rushTimer <= 0) {
        this.fever = Math.min(100, this.fever + 35);
        if (this.fever >= 100) {
          this.activateSakuraRush(3.2);
        }
      }
      return;
    }

    this.spawnPetals(target.x, target.y, color, 8);

    // 점수 & 금화
    const baseScore =
      target.kind === 'shielded'
        ? 180
        : target.kind === 'gold'
          ? 120
          : target.kind === 'archer'
            ? 100
            : target.kind === 'bomb'
              ? 90
              : 50;
    const gainedScore = Math.round(baseScore * (1 + (multi - 1) * 0.5) * (1 + this.combo * 0.06));
    const baseGold =
      target.kind === 'gold'
        ? 14
        : target.kind === 'shielded'
          ? 8
          : target.kind === 'sakura'
            ? 6
            : target.kind === 'archer'
              ? 5
              : 3;
    const gainedGold = Math.max(1, Math.round(baseGold * this.getGoldMultiplier()));

    this.score += gainedScore;
    this.goldEarned += gainedGold;

    if (target.kind === 'shielded') {
      this.spawnCallout(target.x, target.y - 24, '💥 약점 일섬!', INK_PALETTE.sunRed, 1.28);
    } else if (target.kind === 'gold') {
      this.spawnCallout(target.x, target.y - 16, `+${gainedGold}냥!`, INK_PALETTE.goldBag, 1.2);
    }

    // 피버 게이지 충전
    if (this.rushTimer <= 0) {
      this.fever = Math.min(100, this.fever + (target.kind === 'sakura' ? 100 : 12 + multi * 5));
      if (this.fever >= 100) {
        this.activateSakuraRush(3.2);
      }
    }
  };

  private triggerBombBlast = (bx: number, by: number): void => {
    const blastRadius = 165;
    slashAudio.playBomb();
    haptics.heavy();
    this.shake = 4.5;
    this.spawnPetals(bx, by, INK_PALETTE.bombFuse, 22);
    this.spawnCallout(bx, by - 26, '화약 대폭발!', INK_PALETTE.bombFuse, 1.38);

    for (const t of this.targets) {
      if (!t.alive) continue;
      if (Math.hypot(t.x - bx, t.y - by) <= blastRadius) {
        this.killTarget(t, 0, 2);
      }
    }
  };

  private activateSakuraRush = (duration: number): void => {
    this.rushTimer = duration;
    this.rushDuration = duration;
    this.fever = 100;
    this.isAiming = false;
    this.dashesLeft = this.maxDashes;
    slashAudio.playSakuraRush();
    haptics.success();
    this.spawnCallout(this.playerX, this.playerY - 46, '🌸 벚꽃 무적 질주!', INK_PALETTE.sakuraPink, 1.45);
  };

  private triggerGameOver = (reason: 'mist' | 'spike'): void => {
    this.gameOver = true;
    this.isAiming = false;
    this.deathReason = reason;
    slashAudio.playFail();
    haptics.heavy();
    const finalHud = this.getHud();
    this.cb.onHud(finalHud);
    this.cb.onGameOver(finalHud);
  };

  // --- 메인 업데이트 ---
  update = (rawDt: number): void => {
    const dt = Math.min(rawDt, 0.033);
    this.timeSec += dt;

    if (this.shake > 0) this.shake = Math.max(0, this.shake - dt * 38);

    // 배경 벚꽃잎
    for (const p of this.ambientPetals) {
      p.y += p.spd * dt;
      p.x += Math.sin(this.timeSec * 1.5 + p.phase) * 18 * dt;
      if (p.y > WORLD_H + 10) {
        p.y = -10;
        p.x = Math.random() * WORLD_W;
      }
    }

    if (this.hitStop > 0) {
      this.hitStop = Math.max(0, this.hitStop - dt);
      return;
    }

    if (this.gameOver) {
      this.updateEffects(dt);
      return;
    }

    // 불릿타임 배율 계산
    let timeScale = 1;
    if (this.isAiming && this.started) {
      this.slowMoRemaining -= dt;
      if (this.slowMoRemaining > 0) {
        timeScale = 0.16;
      } else {
        // 슬로우모션 시간 종료 시 자동 발사
        this.releaseSlash();
      }
    }

    const simDt = dt * timeScale;

    if (this.rushTimer > 0) {
      // 무적 벚꽃 질주: 초고속 자동 상승 + 닿는 모든 표적 자동 베기!
      this.rushTimer -= dt;
      this.fever = Math.max(0, (this.rushTimer / this.rushDuration) * 100);
      this.playerVy = -620;
      this.playerY += this.playerVy * dt;
      this.playerX += (WORLD_W / 2 - this.playerX) * dt * 2.5;
      this.spawnPetals(this.playerX, this.playerY, INK_PALETTE.sakuraPink, 2);

      for (const t of this.targets) {
        if (!t.alive) continue;
        if (Math.hypot(t.x - this.playerX, t.y - this.playerY) <= t.radius + 54) {
          this.killTarget(t, -Math.PI / 2, 2);
        }
      }

      if (this.rushTimer <= 0) {
        this.fever = 0;
        this.playerVy = -320;
        this.dashesLeft = this.maxDashes;
        this.emitHud();
      }
    } else if (this.started) {
      // 일반 중력 물리
      this.playerVy += GRAVITY * simDt;
      this.playerVy = Math.min(this.playerVy, 560);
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

      // 붉은 먹물 안개 상승 (여유롭고 쾌적한 도파민 페이스)
      const mistSpeed = 22 + Math.min(34, this.heightMeters * 0.18);
      this.mistY -= mistSpeed * simDt;
      // 너무 멀리 떨어져 있으면 카메라 하단 바로 아래로 당겨 긴장감 유지
      const maxMistLag = this.cameraY + WORLD_H + 85;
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

      // 궁수 요괴 화살 발사 (화면 안에 있을 때만 카운트다운)
      if (
        this.started &&
        t.kind === 'archer' &&
        t.y >= this.cameraY - 20 &&
        t.y <= this.cameraY + WORLD_H + 20
      ) {
        const nextTimer = (t.fireTimer ?? 3.8) - simDt;
        if (nextTimer <= 0) {
          const dx = this.playerX - t.x;
          const dy = this.playerY - t.y;
          const dist = Math.hypot(dx, dy) || 1;
          const arrowSpeed = 165;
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
          t.fireTimer = 4.4;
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
  };

  private updateHeightAndCamera = (): void => {
    const meters = Math.max(0, Math.floor((this.startY - this.playerY) / 14));
    if (meters > this.heightMeters) {
      this.score += (meters - this.heightMeters) * 5;
      this.heightMeters = meters;
      this.emitHud();
    }

    const desiredCamY = this.playerY - WORLD_H * 0.56;
    if (desiredCamY < this.cameraY) {
      this.cameraY += (desiredCamY - this.cameraY) * 0.12;
    } else if (this.playerY - this.cameraY > WORLD_H * 0.72) {
      this.cameraY += (this.playerY - WORLD_H * 0.72 - this.cameraY) * 0.1;
    }
  };

  private ensureTargetsAbove = (): void => {
    const targetTopY = this.cameraY - 420;
    while (this.highestSpawnedY > targetTopY) {
      this.highestSpawnedY -= 86 + Math.random() * 28;
      const y = this.highestSpawnedY;
      const altitude = Math.max(0, (this.startY - y) / 14);

      // 150m 고도마다 거대 요괴 달마 보스 1기 출현 (150m, 300m, 450m...)
      if (altitude >= this.nextBossAltitude) {
        this.nextBossAltitude += 150;
        this.targets.push({
          id: this.nextId++,
          kind: 'boss',
          x: WORLD_W / 2,
          y,
          radius: 36,
          vx: 42,
          phase: 0,
          hp: 3,
          maxHp: 3,
          hitFlash: 0,
          alive: true,
        });
        continue;
      }

      // 한 층에 1~2개의 표적을 넉넉하게 생성해 2~3연 일섬이 시원하게 터지도록!
      const count = Math.random() < 0.72 ? 2 : 1;
      let spawnedSpikeInRow = false;
      for (let i = 0; i < count; i += 1) {
        const x =
          count === 2
            ? i === 0
              ? 58 + Math.random() * 115
              : 215 + Math.random() * 115
            : 54 + Math.random() * (WORLD_W - 108);

        const roll = Math.random();
        let kind: TargetKind = 'lantern';
        const spikeChance = altitude < 80 ? 0 : altitude < 160 ? 0.06 : 0.1;
        const archerChance = altitude < 110 ? 0 : altitude < 200 ? 0.08 : 0.11;
        const shieldedChance = altitude < 160 ? 0 : 0.09;

        if (roll < 0.11) {
          kind = 'bomb';
        } else if (roll < 0.22) {
          kind = 'gold';
        } else if (roll < 0.28) {
          kind = 'sakura';
        } else if (roll < 0.28 + archerChance) {
          kind = 'archer';
        } else if (roll < 0.28 + archerChance + shieldedChance) {
          kind = 'shielded';
        } else if (!spawnedSpikeInRow && roll > 1 - spikeChance) {
          kind = 'spike';
          spawnedSpikeInRow = true;
        }

        const radius =
          kind === 'spike' ? 16 : kind === 'bomb' ? 24 : kind === 'shielded' ? 22 : 22;
        const moveChance = altitude < 35 ? 0 : altitude < 60 ? 0.26 : altitude < 120 ? 0.44 : 0.58;
        const canMove = kind !== 'bomb' && (kind !== 'spike' || altitude >= 60);
        const moving = canMove && Math.random() < moveChance;
        const moveSpeed = altitude >= 120 ? 72 : 56;

        const shieldAngles = [Math.PI / 2, Math.PI / 2 - 0.5, Math.PI / 2 + 0.5] as const;
        const shieldAngle =
          kind === 'shielded'
            ? shieldAngles[Math.floor(Math.random() * shieldAngles.length)]
            : undefined;
        const fireTimer = kind === 'archer' ? 1.8 + Math.random() * 0.8 : undefined;

        this.targets.push({
          id: this.nextId++,
          kind,
          x,
          y: y + (Math.random() - 0.5) * 26,
          radius,
          vx: moving ? (Math.random() < 0.5 ? -moveSpeed : moveSpeed) : 0,
          phase: Math.random() * Math.PI * 2,
          hp: 1,
          maxHp: 1,
          hitFlash: 0,
          shieldAngle,
          fireTimer,
          alive: true,
        });
      }
    }
  };

  private updateProjectiles = (simDt: number): boolean => {
    const aliveList: ProjectileEntity[] = [];

    for (const p of this.projectiles) {
      p.life -= simDt;
      if (p.life <= 0) continue;

      p.x += p.vx * simDt;
      p.y += p.vy * simDt;

      if (
        p.x < -80 ||
        p.x > WORLD_W + 80 ||
        p.y < this.cameraY - 420 ||
        p.y > this.cameraY + WORLD_H + 220
      ) {
        continue;
      }

      if (p.parried) {
        // 튕겨낸 화살은 가시 포함 모든 적 표적을 관통 처치!
        const arrowAngle = Math.atan2(p.vy, p.vx);
        for (const t of this.targets) {
          if (!t.alive) continue;
          if (Math.hypot(t.x - p.x, t.y - p.y) <= t.radius + p.radius + 4) {
            if (t.kind === 'boss' && t.hp > 1) {
              if (t.hitFlash <= 0.4) {
                t.hp -= 1;
                t.hitFlash = 1;
                slashAudio.playBossHit();
                haptics.heavy();
                this.spawnPetals(t.x, t.y, INK_PALETTE.bossPurple, 10);
                this.spawnCallout(
                  t.x,
                  t.y - 36,
                  `요괴 달마 일격! (${t.hp}/${t.maxHp})`,
                  INK_PALETTE.bossPurple,
                  1.15,
                );
              }
            } else {
              this.killTarget(t, arrowAngle, 2);
              if (t.kind === 'bomb') {
                this.triggerBombBlast(t.x, t.y);
              }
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
          } else if (this.shieldActive) {
            this.shieldActive = false;
            this.shake = Math.max(this.shake, 9);
            slashAudio.playShieldBreak();
            haptics.heavy();
            this.spawnPetals(p.x, p.y, INK_PALETTE.shieldJade, 14);
            this.spawnCallout(this.playerX, this.playerY - 40, '수호 부적 발동!', INK_PALETTE.shieldJade, 1.32);
            this.emitHud();
          } else {
            this.spawnPetals(p.x, p.y, INK_PALETTE.spikeRed, 14);
            this.projectiles = aliveList;
            this.triggerGameOver('spike');
            return false;
          }
        } else {
          aliveList.push(p);
        }
      }
    }

    this.projectiles = aliveList;
    return true;
  };

  private cleanupBelow = (): void => {
    const cutoff = this.cameraY + WORLD_H + 140;
    this.targets = this.targets.filter((t) => t.alive && t.y < cutoff);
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
  };

  private spawnCallout = (
    x: number,
    y: number,
    text: string,
    color: string,
    scale: number,
  ): void => {
    this.callouts.push({
      x: clamp(x, 82, WORLD_W - 82),
      y,
      vy: -54,
      text,
      color,
      scale,
      life: 0.9,
      maxLife: 0.9,
    });
  };

  private updateEffects = (dt: number): void => {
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

    this.afterimages = this.afterimages.filter((a) => {
      a.alpha -= dt * 2.8;
      return a.alpha > 0;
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
    drawInkBackground(ctx, this.cameraY, this.heightMeters, this.timeSec, this.rushTimer > 0);

    // 2. 배경 벚꽃잎
    for (const p of this.ambientPetals) {
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(this.timeSec + p.phase);
      ctx.fillStyle = 'rgba(255, 126, 165, 0.45)';
      ctx.beginPath();
      ctx.ellipse(0, 0, p.s, p.s * 0.55, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // === 월드 카메라 변환 ===
    ctx.save();
    ctx.translate(0, -this.cameraY);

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

    // 반으로 갈라진 실제 스프라이트 조각들
    for (const h of this.halves) {
      drawSlicedSpriteHalf(ctx, h);
    }

    // 검객 고양이 캐릭터 + 잔상
    drawSamuraiCatHero(ctx, {
      x: this.playerX,
      y: this.playerY,
      facing: this.facing,
      dashesLeft: this.dashesLeft,
      maxDashes: this.maxDashes,
      blade: this.cfg.blade,
      shieldActive: this.shieldActive,
      isRush: this.rushTimer > 0,
      isSlowMo: this.isAiming && this.slowMoRemaining > 0 && this.started,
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

    // 콜아웃 텍스트
    for (const c of this.callouts) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, (c.life / c.maxLife) * 1.4);
      ctx.font = `400 ${Math.round(20 * c.scale)}px 'Black Han Sans', sans-serif`;
      ctx.textAlign = 'center';
      ctx.lineWidth = 4;
      ctx.strokeStyle = '#FFFFFF';
      ctx.strokeText(c.text, c.x, c.y);
      ctx.fillStyle = c.color;
      ctx.fillText(c.text, c.x, c.y);
      ctx.restore();
    }

    // 하단 붉은 먹물 안개 파도
    drawInkMistWave(ctx, this.mistY, this.timeSec);

    ctx.restore();
    // === 카메라 변환 끝 ===

    // 불릿타임 집중 시 눈부신 빨간 테두리 대신 은은한 먹빛 비네트
    if (this.isAiming && this.started) {
      ctx.save();
      ctx.fillStyle = 'rgba(38, 34, 30, 0.09)';
      ctx.fillRect(0, 0, WORLD_W, WORLD_H);
      ctx.restore();
    }

    ctx.restore();
  };

  private drawAimAndLockOn = (ctx: CanvasRenderingContext2D): void => {
    const dx = this.aimWorldX - this.playerX;
    const dy = this.aimWorldY - this.playerY;
    const rawDist = Math.hypot(dx, dy);
    const angle = rawDist < 12 ? -Math.PI / 2 : Math.atan2(dy, dx);
    const range = this.getDashRange();
    const ex = clamp(this.playerX + Math.cos(angle) * range, 24, WORLD_W - 24);
    const ey = this.playerY + Math.sin(angle) * range;

    // 예상 일섬 궤적 점선
    ctx.save();
    ctx.strokeStyle = this.cfg.blade.trailPrimary;
    ctx.lineWidth = 3.5;
    ctx.setLineDash([9, 7]);
    ctx.beginPath();
    ctx.moveTo(this.playerX, this.playerY);
    ctx.lineTo(ex, ey);
    ctx.stroke();

    // 끝점 마커
    ctx.setLineDash([]);
    ctx.fillStyle = this.cfg.blade.trailPrimary;
    ctx.beginPath();
    ctx.arc(ex, ey, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // 경로에 걸린 적에게 Lock-On 과녁 (가시/방패 정면은 경고 표시)
    const hitPad = this.getSlashHitPadding();
    for (const t of this.targets) {
      if (!t.alive) continue;
      const d = distToSegment(t.x, t.y, this.playerX, this.playerY, ex, ey);
      if (d <= t.radius + hitPad) {
        ctx.save();
        const isShieldBlocked =
          t.kind === 'shielded' &&
          this.rushTimer <= 0 &&
          minimalAngleDiff(
            Math.atan2(this.playerY - t.y, this.playerX - t.x),
            t.shieldAngle ?? Math.PI / 2,
          ) < 1.15;

        if (t.kind === 'spike' || isShieldBlocked) {
          ctx.strokeStyle = t.kind === 'spike' ? INK_PALETTE.spikeRed : '#64748B';
          ctx.lineWidth = 4;
          const s = t.radius + 6;
          ctx.beginPath();
          ctx.moveTo(t.x - s, t.y - s);
          ctx.lineTo(t.x + s, t.y + s);
          ctx.moveTo(t.x + s, t.y - s);
          ctx.lineTo(t.x - s, t.y + s);
          ctx.stroke();
        } else {
          ctx.strokeStyle = INK_PALETTE.sunRed;
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.arc(t.x, t.y, t.radius + 7, 0, Math.PI * 2);
          ctx.stroke();

          ctx.beginPath();
          ctx.moveTo(t.x - t.radius - 11, t.y);
          ctx.lineTo(t.x + t.radius + 11, t.y);
          ctx.stroke();
        }
        ctx.restore();
      }
    }

    // 경로에 걸린 적 화살에게 황금 패링 Lock-On 링 표시
    for (const proj of this.projectiles) {
      if (proj.parried || proj.life <= 0) continue;
      const d = distToSegment(proj.x, proj.y, this.playerX, this.playerY, ex, ey);
      if (d <= proj.radius + hitPad + 8) {
        ctx.save();
        ctx.strokeStyle = INK_PALETTE.goldBag;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(proj.x, proj.y, proj.radius + 9, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
    }
  };
}
