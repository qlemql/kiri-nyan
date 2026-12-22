import { describe, expect, it, vi } from 'vitest';
import { BLADES } from '@/constants/gameData';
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

    // Frontal slash from below -> BLOCKED, alive remains true, dash NOT reset
    expect(engine.executeSlash(-Math.PI / 2)).toBe(true);
    expect(shielded.alive).toBe(true);
    expect(engine.getHud().dashesLeft).toBe(engine.getHud().maxDashes - 1);

    // Player is now above the shielded yokai; slash downward into its exposed back -> WEAK SPOT KILL
    const beforeKillHud = engine.getHud();
    expect(engine.executeSlash(Math.PI / 2)).toBe(true);
    expect(shielded.alive).toBe(false);

    const afterKillHud = engine.getHud();
    expect(afterKillHud.dashesLeft).toBe(afterKillHud.maxDashes);
    expect(afterKillHud.score).toBeGreaterThanOrEqual(beforeKillHud.score + 180);
    expect(afterKillHud.goldEarned).toBeGreaterThanOrEqual(beforeKillHud.goldEarned + 8);
  });
});
