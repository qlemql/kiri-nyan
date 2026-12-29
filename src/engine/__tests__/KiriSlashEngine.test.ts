import { describe, expect, it, vi } from 'vitest';
import { BLADES, WORLD_H } from '@/constants/gameData';
import { getAltitudeZone } from '@/engine/inkArtRenderer';
import { KiriSlashEngine, type KiriEngineConfig } from '@/engine/KiriSlashEngine';

const makeEngine = (overrides: Partial<KiriEngineConfig> = {}) => {
  const onHud = vi.fn();
  const onGameOver = vi.fn();
  const engine = new KiriSlashEngine(
    {
      blade: BLADES.sakura,
      slashWidthBonus: 0,
      focusDurationSec: 1.8,
      goldBonusPct: 0,
      ...overrides,
    },
    { onHud, onGameOver },
  );
  return { engine, onHud, onGameOver };
};

describe('KiriSlashEngine', () => {
  it('slices initial stacked lanterns in one upward dash and resets air dashes', () => {
    const { engine } = makeEngine();
    expect(engine.getHud().started).toBe(false);

    const ok = engine.executeSlash(-Math.PI / 2);
    expect(ok).toBe(true);

    const hud = engine.getHud();
    expect(hud.started).toBe(true);
    expect(hud.slicedCount).toBeGreaterThanOrEqual(2);
    expect(hud.combo).toBeGreaterThanOrEqual(2);
    expect(hud.dashesLeft).toBe(hud.maxDashes);
    expect(hud.score).toBeGreaterThan(0);
    expect(hud.heightMeters).toBeGreaterThan(0);
  });

  it('triggers slow-mo during aim after run starts and executes slash on release', () => {
    const { engine } = makeEngine();
    engine.executeSlash(-Math.PI / 2);

    engine.beginAim(240, 220);
    expect(engine.getHud().isSlowMo).toBe(true);

    const released = engine.releaseSlash();
    expect(released).toBe(true);
    expect(engine.getHud().isSlowMo).toBe(false);
  });

  it('defeats Giant Yokai Daruma boss in 3 hits and awards boss rewards', () => {
    const { engine } = makeEngine({ goldBonusPct: 50 });

    const pos = engine.getPlayerPosition();
    const boss = engine.spawnTarget({
      kind: 'boss',
      x: pos.x + 80,
      y: pos.y,
      radius: 36,
      vx: 0,
      phase: 0,
      hp: 3,
      maxHp: 3,
      hitFlash: 0,
      alive: true,
    });

    // 1st hit: rightwards through boss
    expect(engine.executeSlash(0)).toBe(true);
    expect(boss.alive).toBe(true);
    expect(boss.hp).toBe(2);
    expect(boss.hitFlash).toBe(1);
    expect(engine.getHud().dashesLeft).toBe(engine.getHud().maxDashes);
    expect(engine.getHud().bossesDefeated).toBe(0);

    // 2nd hit: leftwards back through boss
    expect(engine.executeSlash(Math.PI)).toBe(true);
    expect(boss.alive).toBe(true);
    expect(boss.hp).toBe(1);
    expect(boss.hitFlash).toBe(1);
    expect(engine.getHud().dashesLeft).toBe(engine.getHud().maxDashes);
    expect(engine.getHud().bossesDefeated).toBe(0);

    const scoreBeforeKill = engine.getHud().score;
    const goldBeforeKill = engine.getHud().goldEarned;

    // 3rd hit: rightwards finishing blow
    expect(engine.executeSlash(0)).toBe(true);
    expect(boss.alive).toBe(false);
    expect(boss.hp).toBe(0);

    const hudAfterKill = engine.getHud();
    expect(hudAfterKill.bossesDefeated).toBe(1);
    expect(hudAfterKill.score).toBeGreaterThanOrEqual(scoreBeforeKill + 600);
    // 60 base gold * 1.5 gold multiplier = 90
    expect(hudAfterKill.goldEarned).toBeGreaterThanOrEqual(goldBeforeKill + 90);
  });

  it('consumes Shield Talisman to survive a spike collision and destroy the spike', () => {
    const { engine, onGameOver } = makeEngine({ hasShield: true });
    expect(engine.getHud().shieldActive).toBe(true);

    const pos = engine.getPlayerPosition();
    const spike = engine.spawnTarget({
      kind: 'spike',
      x: pos.x + 90,
      y: pos.y,
      radius: 19,
      vx: 0,
      phase: 0,
      hp: 1,
      maxHp: 1,
      hitFlash: 0,
      alive: true,
    });

    expect(engine.executeSlash(0)).toBe(true);

    const hud = engine.getHud();
    expect(hud.shieldActive).toBe(false);
    expect(hud.gameOver).toBe(false);
    expect(hud.deathReason).toBeNull();
    expect(spike.alive).toBe(false);
    expect(onGameOver).not.toHaveBeenCalled();
  });

  it('activates Sakura Rush immediately on the first slash when hasHeadStart is enabled', () => {
    const { engine } = makeEngine({ hasHeadStart: true });
    expect(engine.getHud().isSakuraRush).toBe(false);

    expect(engine.executeSlash(-Math.PI / 2)).toBe(true);
    expect(engine.getHud().isSakuraRush).toBe(true);
    expect(engine.getHud().started).toBe(true);
  });

  it('awards +30 graze bonus when slashing near a spike without hitting it', () => {
    const { engine, onGameOver } = makeEngine();
    const pos = engine.getPlayerPosition();

    // hitPad = 16, spike.radius = 19 -> hit threshold = 35, graze threshold = 57
    const spike = engine.spawnTarget({
      kind: 'spike',
      x: pos.x + 100,
      y: pos.y - 45,
      radius: 19,
      vx: 0,
      phase: 0,
      hp: 1,
      maxHp: 1,
      hitFlash: 0,
      alive: true,
    });

    const beforeScore = engine.getHud().score;
    expect(engine.executeSlash(0)).toBe(true);

    expect(spike.alive).toBe(true);
    expect(engine.getHud().gameOver).toBe(false);
    expect(onGameOver).not.toHaveBeenCalled();
    expect(engine.getHud().score).toBe(beforeScore + 30);
  });

  it('parries an incoming enemy arrow, awards score/fever/gold bonus, and resets air dashes', () => {
    const { engine } = makeEngine();
    const pos = engine.getPlayerPosition();

    const arrow = engine.spawnProjectile({
      x: pos.x + 100,
      y: pos.y,
      vx: -270,
      vy: 0,
      radius: 9,
      parried: false,
      life: 4.5,
    });

    const beforeHud = engine.getHud();
    expect(engine.executeSlash(0)).toBe(true);

    expect(arrow.parried).toBe(true);
    expect(arrow.vx).toBeGreaterThan(500);

    const afterHud = engine.getHud();
    expect(afterHud.dashesLeft).toBe(afterHud.maxDashes);
    expect(afterHud.score).toBeGreaterThanOrEqual(beforeHud.score + 150);
    expect(afterHud.fever).toBeGreaterThanOrEqual(beforeHud.fever + 25);
    expect(afterHud.goldEarned).toBeGreaterThanOrEqual(beforeHud.goldEarned + 5);
  });

  it('blocks a frontal slash into a shielded yokai from below and kills it on a flank/back slash from above', () => {
    const { engine } = makeEngine();
    const startPos = engine.getPlayerPosition();

    // Move right onto a clear column away from the center tutorial lanterns, restoring dashes via a lantern
    engine.spawnTarget({
      kind: 'lantern',
      x: startPos.x + 120,
      y: startPos.y,
      radius: 22,
      vx: 0,
      phase: 0,
      hp: 1,
      maxHp: 1,
      hitFlash: 0,
      alive: true,
    });
    expect(engine.executeSlash(0)).toBe(true);

    const clearPos = engine.getPlayerPosition();
    expect(engine.getHud().dashesLeft).toBe(engine.getHud().maxDashes);

    // Shield faces downward (Math.PI / 2)
    const shielded = engine.spawnTarget({
      kind: 'shielded',
      x: clearPos.x,
      y: clearPos.y - 90,
      radius: 22,
      vx: 0,
      phase: 0,
      hp: 1,
      maxHp: 1,
      hitFlash: 0,
      shieldAngle: Math.PI / 2,
      alive: true,
    });

    // Frontal slash from below -> BLOCKED & BOUNCED BACK (does not phase through shield)
    expect(engine.executeSlash(-Math.PI / 2)).toBe(true);
    expect(shielded.alive).toBe(true);
    expect(engine.getHud().dashesLeft).toBe(engine.getHud().maxDashes - 1);
    expect(engine.getPlayerPosition().y).toBeGreaterThan(shielded.y);

    // Dash horizontally left (clear of the shield), then up-right above the shield's exposed back
    const afterBouncePos = engine.getPlayerPosition();
    engine.spawnTarget({
      kind: 'lantern',
      x: afterBouncePos.x - 140,
      y: afterBouncePos.y,
      radius: 22,
      vx: 0,
      phase: 0,
      hp: 1,
      maxHp: 1,
      hitFlash: 0,
      alive: true,
    });
    expect(engine.executeSlash(Math.PI)).toBe(true);

    const leftPos = engine.getPlayerPosition();
    engine.spawnTarget({
      kind: 'lantern',
      x: leftPos.x + 120,
      y: leftPos.y - 120,
      radius: 22,
      vx: 0,
      phase: 0,
      hp: 1,
      maxHp: 1,
      hitFlash: 0,
      alive: true,
    });
    expect(engine.executeSlash(-Math.PI / 4)).toBe(true);

    const flankPos = engine.getPlayerPosition();
    const backstabAngle = Math.atan2(shielded.y - flankPos.y, shielded.x - flankPos.x);
    const beforeKillHud = engine.getHud();
    expect(engine.executeSlash(backstabAngle)).toBe(true);
    expect(shielded.alive).toBe(false);

    const afterKillHud = engine.getHud();
    expect(afterKillHud.dashesLeft).toBe(afterKillHud.maxDashes);
    expect(afterKillHud.score).toBeGreaterThanOrEqual(beforeKillHud.score + 180);
    expect(afterKillHud.goldEarned).toBeGreaterThanOrEqual(beforeKillHud.goldEarned + 8);
  });

  it('updates dynamic worldHeight and shifts pre-start hero and tutorial targets cleanly', () => {
    const { engine } = makeEngine();
    expect(engine.getWorldHeight()).toBe(WORLD_H);
    const initialPos = engine.getPlayerPosition();

    const targetHeight = 820;
    const delta = targetHeight - WORLD_H;
    engine.setWorldHeight(targetHeight);

    expect(engine.getWorldHeight()).toBe(targetHeight);
    expect(engine.getPlayerPosition().y).toBe(initialPos.y + delta);

    // Tutorial lanterns shifted with the hero, so an upward slash still slices them
    expect(engine.executeSlash(-Math.PI / 2)).toBe(true);
    expect(engine.getHud().slicedCount).toBeGreaterThanOrEqual(2);
  });

  it('freezes physics and blocks aiming when paused, and resumes cleanly when unpaused', () => {
    const { engine } = makeEngine();
    engine.executeSlash(-Math.PI / 2);

    // Clear initial multi-slice hit-stop so physics are actively running
    for (let i = 0; i < 4; i += 1) {
      engine.update(0.03);
    }

    const posBeforePause = engine.getPlayerPosition();
    engine.setPaused(true);
    expect(engine.isPaused()).toBe(true);

    // Physics frozen while paused
    for (let i = 0; i < 10; i += 1) {
      engine.update(0.03);
    }
    expect(engine.getPlayerPosition()).toEqual(posBeforePause);

    // Aiming blocked while paused
    engine.beginAim(240, 220);
    expect(engine.getHud().isSlowMo).toBe(false);
    expect(engine.releaseSlash()).toBe(false);

    // Resume cleanly
    engine.setPaused(false);
    expect(engine.isPaused()).toBe(false);

    engine.update(0.03);
    expect(engine.getPlayerPosition().y).not.toBe(posBeforePause.y);

    engine.beginAim(240, 220);
    expect(engine.getHud().isSlowMo).toBe(true);
    expect(engine.releaseSlash()).toBe(true);
    expect(engine.getHud().isSlowMo).toBe(false);
  });

  it('handles unparried enemy arrow collisions for normal death, shield absorption, and Sakura Rush auto-parry', () => {
    const clearHitStop = (eng: KiriSlashEngine) => {
      for (let i = 0; i < 4; i += 1) {
        eng.update(0.03);
      }
    };

    // 1. Without shield -> gameOver with deathReason 'arrow'
    const normal = makeEngine();
    normal.engine.executeSlash(-Math.PI / 2);
    clearHitStop(normal.engine);
    const pos1 = normal.engine.getPlayerPosition();
    normal.engine.spawnProjectile({
      x: pos1.x,
      y: pos1.y,
      vx: 0,
      vy: 0,
      radius: 9,
      parried: false,
      life: 4.5,
    });
    normal.engine.update(0.016);

    expect(normal.engine.getHud().gameOver).toBe(true);
    expect(normal.engine.getHud().deathReason).toBe('arrow');
    expect(normal.onGameOver).toHaveBeenCalledTimes(1);

    // 2. With shield -> absorbs arrow hit, survives
    const shielded = makeEngine({ hasShield: true });
    shielded.engine.executeSlash(-Math.PI / 2);
    clearHitStop(shielded.engine);
    expect(shielded.engine.getHud().shieldActive).toBe(true);
    const pos2 = shielded.engine.getPlayerPosition();
    shielded.engine.spawnProjectile({
      x: pos2.x,
      y: pos2.y,
      vx: 0,
      vy: 0,
      radius: 9,
      parried: false,
      life: 4.5,
    });
    shielded.engine.update(0.016);

    expect(shielded.engine.getHud().shieldActive).toBe(false);
    expect(shielded.engine.getHud().gameOver).toBe(false);
    expect(shielded.engine.getHud().deathReason).toBeNull();
    expect(shielded.onGameOver).not.toHaveBeenCalled();

    // 3. During Sakura Rush -> auto-parries incoming arrow
    const rush = makeEngine({ hasHeadStart: true });
    rush.engine.executeSlash(-Math.PI / 2);
    clearHitStop(rush.engine);
    expect(rush.engine.getHud().isSakuraRush).toBe(true);
    const pos3 = rush.engine.getPlayerPosition();
    const arrow = rush.engine.spawnProjectile({
      x: pos3.x,
      y: pos3.y - 10,
      vx: -120,
      vy: 0,
      radius: 9,
      parried: false,
      life: 4.5,
    });
    rush.engine.update(0.016);

    expect(arrow.parried).toBe(true);
    expect(arrow.vx).toBeGreaterThan(200);
    expect(rush.engine.getHud().gameOver).toBe(false);
    expect(rush.onGameOver).not.toHaveBeenCalled();
  });

  it('maps all 5 altitude biome thresholds via getAltitudeZone', () => {
    expect(getAltitudeZone(0).id).toBe('sakura_village');
    expect(getAltitudeZone(80).id).toBe('sunset_bamboo');
    expect(getAltitudeZone(160).id).toBe('moonlit_shrine');
    expect(getAltitudeZone(260).id).toBe('blood_citadel');
    expect(getAltitudeZone(380).id).toBe('celestial_clouds');
  });

  it('crosses bestHeight horizon cleanly without throwing when ascending past 10m', () => {
    const { engine } = makeEngine({ bestHeight: 10, hasHeadStart: true });
    expect(() => {
      engine.executeSlash(-Math.PI / 2);
      for (let i = 0; i < 40; i += 1) {
        engine.update(0.03);
      }
    }).not.toThrow();

    expect(engine.getHud().heightMeters).toBeGreaterThan(10);
    expect(engine.getHud().gameOver).toBe(false);
  });

  it('accelerates upward velocity across consecutive gauge-fill Sakura Rushes and resets speed back to 1.0x when consecutive climbing fails', () => {
    const { engine } = makeEngine({ hasHeadStart: true });

    // 1st gauge-fill Rush (rushChain = 1)
    expect(engine.executeSlash(-Math.PI / 2)).toBe(true);
    expect(engine.getHud().isSakuraRush).toBe(true);
    expect(engine.getRushChain()).toBe(1);
    const stage1RushVel = Math.abs(engine.getRushUpwardVelocity());

    // Advance until 1st Rush finishes, then keep climbing consecutively and refill gauge -> 2nd consecutive Rush (faster!)
    for (let i = 0; i < 120 && engine.getHud().isSakuraRush; i += 1) {
      engine.update(0.03);
    }
    expect(engine.getHud().isSakuraRush).toBe(false);
    expect(engine.getClimbSpeedMult()).toBeGreaterThan(1.2);

    const posAfterRush1 = engine.getPlayerPosition();
    engine.spawnTarget({
      kind: 'sakura',
      x: posAfterRush1.x,
      y: posAfterRush1.y - 90,
      radius: 22,
      vx: 0,
      phase: 0,
      hp: 1,
      maxHp: 1,
      hitFlash: 0,
      alive: true,
    });
    expect(engine.executeSlash(-Math.PI / 2)).toBe(true);
    expect(engine.getHud().isSakuraRush).toBe(true);
    expect(engine.getRushChain()).toBe(2);
    const stage2RushVel = Math.abs(engine.getRushUpwardVelocity());
    expect(stage2RushVel).toBeGreaterThan(stage1RushVel);

    // Advance until 2nd Rush finishes, then refill gauge consecutively again -> 3rd consecutive Rush (even faster!)
    for (let i = 0; i < 120 && engine.getHud().isSakuraRush; i += 1) {
      engine.update(0.03);
    }
    expect(engine.getHud().isSakuraRush).toBe(false);

    const posAfterRush2 = engine.getPlayerPosition();
    engine.spawnTarget({
      kind: 'sakura',
      x: posAfterRush2.x,
      y: posAfterRush2.y - 90,
      radius: 22,
      vx: 0,
      phase: 0,
      hp: 1,
      maxHp: 1,
      hitFlash: 0,
      alive: true,
    });
    expect(engine.executeSlash(-Math.PI / 2)).toBe(true);
    expect(engine.getHud().isSakuraRush).toBe(true);
    expect(engine.getRushChain()).toBe(3);
    const stage3RushVel = Math.abs(engine.getRushUpwardVelocity());
    expect(stage3RushVel).toBeGreaterThan(stage2RushVel);

    // Let 3rd Rush finish, then FAIL to keep climbing consecutively (empty-air missed slash) -> speed & chain reset right back to base (1.0x)!
    for (let i = 0; i < 120 && engine.getHud().isSakuraRush; i += 1) {
      engine.update(0.03);
    }
    const posBeforeMiss = engine.getPlayerPosition();
    for (const t of engine.getTargets()) {
      if (t.y < posBeforeMiss.y && t.y > posBeforeMiss.y - 340) {
        t.alive = false;
      }
    }
    expect(engine.executeSlash(-Math.PI / 2)).toBe(true);
    expect(engine.getHud().combo).toBe(0);
    expect(engine.getRushChain()).toBe(0);
    expect(engine.getAscentMomentum()).toBe(0);
    expect(engine.getClimbSpeedMult()).toBe(1);
    expect(Math.abs(engine.getRushUpwardVelocity())).toBe(stage1RushVel);
  });
});
