import { describe, expect, it, vi } from 'vitest';
import { BLADES, computeRelicBonuses, WORLD_H } from '@/constants/gameData';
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

  it('applies signature blade passives: eclipse_blade 4 dashes & shield break, phantom_violet pierce, jade_ink 2x parry gold', () => {
    // 1. eclipse_blade starts with 4 air dashes and breaks frontal shield at combo >= 5
    const eclipse = makeEngine({ blade: BLADES.eclipse_blade });
    expect(eclipse.engine.getHud().maxDashes).toBe(4);
    expect(eclipse.engine.getHud().dashesLeft).toBe(4);

    // Build combo >= 5 using stacked lanterns
    const p0 = eclipse.engine.getPlayerPosition();
    for (let i = 1; i <= 5; i += 1) {
      eclipse.engine.spawnTarget({
        kind: 'lantern',
        x: p0.x + i * 35,
        y: p0.y,
        radius: 22,
        vx: 0,
        phase: 0,
        hp: 1,
        maxHp: 1,
        hitFlash: 0,
        alive: true,
      });
    }
    expect(eclipse.engine.executeSlash(0)).toBe(true);
    expect(eclipse.engine.getHud().combo).toBeGreaterThanOrEqual(5);

    const p1 = eclipse.engine.getPlayerPosition();
    const shielded = eclipse.engine.spawnTarget({
      kind: 'shielded',
      x: p1.x,
      y: p1.y - 80,
      radius: 22,
      vx: 0,
      phase: 0,
      hp: 1,
      maxHp: 1,
      hitFlash: 0,
      shieldAngle: Math.PI / 2,
      alive: true,
    });
    expect(eclipse.engine.executeSlash(-Math.PI / 2)).toBe(true);
    expect(shielded.alive).toBe(false);

    // 2. phantom_violet pierces phased-out phantom
    const violet = makeEngine({ blade: BLADES.phantom_violet });
    const vp = violet.engine.getPlayerPosition();
    const phantom = violet.engine.spawnTarget({
      kind: 'phantom',
      x: vp.x + 80,
      y: vp.y,
      radius: 22,
      vx: 0,
      phase: 0,
      hp: 1,
      maxHp: 1,
      hitFlash: 0,
      isPhasedOut: true,
      alive: true,
    });
    expect(violet.engine.executeSlash(0)).toBe(true);
    expect(phantom.alive).toBe(false);

    // 3. jade_ink grants 2x parry gold compared to base calculation
    const jade = makeEngine({ blade: BLADES.jade_ink });
    const jp = jade.engine.getPlayerPosition();
    jade.engine.spawnProjectile({
      x: jp.x + 90,
      y: jp.y,
      vx: -240,
      vy: 0,
      radius: 9,
      parried: false,
      life: 4,
    });
    jade.engine.executeSlash(0);
    // 5 * 1.15 = 5.75 -> round 6, * 2 = 12
    expect(jade.engine.getHud().goldEarned).toBeGreaterThanOrEqual(12);
  });

  it('opens 3-choice scroll draft on boss defeat, pauses physics, supports 1 reroll, and applies scroll & relic bonuses', () => {
    const relicBonuses = computeRelicBonuses(
      {
        phoenix_feather: { level: 1, shards: 0 },
        celestial_seal: { level: 2, shards: 0 },
      },
      ['phoenix_feather', 'celestial_seal'],
    );
    const { engine } = makeEngine({
      enableScrollDraft: true,
      relicBonuses,
    });

    // phoenix_feather grants auto-shield; celestial_seal adds bossBonusDamage (+1 -> 2 total dmg)
    expect(engine.getHud().shieldActive).toBe(true);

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

    // 1st hit deals 2 dmg (1 base + 1 celestial_seal)
    expect(engine.executeSlash(0)).toBe(true);
    expect(boss.hp).toBe(1);
    expect(boss.alive).toBe(true);

    // 2nd hit defeats boss and opens scroll draft
    expect(engine.executeSlash(Math.PI)).toBe(true);
    expect(boss.alive).toBe(false);

    const choices = engine.getHud().pendingScrollChoices;
    expect(choices).toBeTruthy();
    expect(choices?.length).toBe(3);
    expect(engine.getHud().scrollRerollAvailable).toBe(true);

    // Slashing is blocked while draft modal is open
    expect(engine.executeSlash(-Math.PI / 2)).toBe(false);

    // Reroll works once
    expect(engine.rerollScrollChoices()).toBe(true);
    expect(engine.getHud().scrollRerollAvailable).toBe(false);
    expect(engine.rerollScrollChoices()).toBe(false);

    // Selecting a scroll resumes game and records it
    const picked = engine.getHud().pendingScrollChoices![0];
    expect(engine.selectScroll(picked)).toBe(true);
    expect(engine.getHud().pendingScrollChoices).toBeNull();
    expect(engine.getHud().activeScrolls).toContain(picked);
  });

  it('activates scroll synergies, applies collection mastery bonuses, and awards 10-combo milestone gold', () => {
    // 1. collectionBonus increases dash range & gold multiplier additively
    const baseEng = makeEngine().engine;
    const masteryEng = makeEngine({
      collectionBonus: { bonusRangePx: 12, bonusGoldPct: 20, bonusFocusSec: 0.3 },
    }).engine;
    expect(masteryEng.getDifficultyMetrics(0).dashRange - baseEng.getDifficultyMetrics(0).dashRange).toBe(12);
    expect(masteryEng.getDifficultyMetrics(0).focusDrainMult).toBe(baseEng.getDifficultyMetrics(0).focusDrainMult);

    // 2. Helper to inject a specific scroll through engine's public draft flow isn't random-safe,
    //    so verify golden_execution (boss_slayer + gold_magnet) and absolute_aegis (iron_mind + guardian_spirit)
    //    via deterministic private draft setup via cast
    const eng = makeEngine({ enableScrollDraft: true }).engine;
    const internal = eng as unknown as {
      activeScrolls: string[];
      pendingScrollChoices: string[] | null;
      selectScroll: (id: string) => boolean;
      killTarget: (t: unknown, a: number, m: number, c?: boolean) => void;
    };

    // golden_execution synergy
    internal.activeScrolls = ['gold_magnet'];
    internal.pendingScrollChoices = ['boss_slayer', 'iron_mind', 'four_dashes'];
    expect(internal.selectScroll('boss_slayer')).toBe(true);
    expect(eng.getHud().activeSynergies).toContain('golden_execution');

    const p = eng.getPlayerPosition();
    const boss = eng.spawnTarget({
      kind: 'boss',
      x: p.x + 80,
      y: p.y,
      radius: 36,
      vx: 0,
      phase: 0,
      hp: 4,
      maxHp: 4,
      hitFlash: 0,
      alive: true,
    });
    const goldBefore = eng.getHud().goldEarned;
    // boss_slayer deals 2 dmg; golden_execution grants +15 instant drop on boss hit
    expect(eng.executeSlash(0)).toBe(true);
    expect(boss.hp).toBe(2);
    expect(eng.getHud().goldEarned).toBeGreaterThanOrEqual(goldBefore + 15);

    // 3. absolute_aegis synergy cleanses nearby target & launches rush on shield break
    const aegis = makeEngine({ enableScrollDraft: true }).engine;
    const aegisInt = aegis as unknown as {
      activeScrolls: string[];
      pendingScrollChoices: string[] | null;
      selectScroll: (id: string) => boolean;
    };
    aegisInt.activeScrolls = ['iron_mind'];
    aegisInt.pendingScrollChoices = ['guardian_spirit', 'gold_magnet', 'flame_burst'];
    expect(aegisInt.selectScroll('guardian_spirit')).toBe(true);
    expect(aegis.getHud().shieldActive).toBe(true);
    expect(aegis.getHud().activeSynergies).toContain('absolute_aegis');

    const ap = aegis.getPlayerPosition();
    const spike = aegis.spawnTarget({
      kind: 'spike',
      x: ap.x + 60,
      y: ap.y,
      radius: 16,
      vx: 0,
      phase: 0,
      hp: 1,
      maxHp: 1,
      hitFlash: 0,
      alive: true,
    });
    const nearbyLantern = aegis.spawnTarget({
      kind: 'lantern',
      x: ap.x + 90,
      y: ap.y + 40,
      radius: 22,
      vx: 0,
      phase: 0,
      hp: 1,
      maxHp: 1,
      hitFlash: 0,
      alive: true,
    });
    expect(aegis.executeSlash(0)).toBe(true);
    expect(spike.alive).toBe(false);
    expect(nearbyLantern.alive).toBe(false);
    expect(aegis.getHud().isSakuraRush).toBe(true);

    // 4. storm_inferno synergy expands shockwave & chains lightning without infinite recursion
    const storm = makeEngine({ enableScrollDraft: true }).engine;
    const stormInt = storm as unknown as {
      activeScrolls: string[];
      pendingScrollChoices: string[] | null;
      selectScroll: (id: string) => boolean;
    };
    stormInt.activeScrolls = ['lightning_chain'];
    stormInt.pendingScrollChoices = ['flame_burst', 'iron_mind', 'four_dashes'];
    expect(stormInt.selectScroll('flame_burst')).toBe(true);
    expect(storm.getHud().activeSynergies).toContain('storm_inferno');

    const sp = storm.getPlayerPosition();
    for (let i = 1; i <= 2; i += 1) {
      storm.spawnTarget({
        kind: 'lantern',
        x: sp.x + i * 30,
        y: sp.y,
        radius: 22,
        vx: 0,
        phase: 0,
        hp: 1,
        maxHp: 1,
        hitFlash: 0,
        alive: true,
      });
    }
    const farTarget = storm.spawnTarget({
      kind: 'lantern',
      x: sp.x + 200,
      y: sp.y + 110,
      radius: 22,
      vx: 0,
      phase: 0,
      hp: 1,
      maxHp: 1,
      hitFlash: 0,
      alive: true,
    });
    expect(storm.executeSlash(0)).toBe(true);
    expect(farTarget.alive).toBe(false);

    // 5. celestial_unleashed synergy grants maxDashes + 1 after rush ends
    const cel = makeEngine({ hasHeadStart: true, enableScrollDraft: true }).engine;
    const celInt = cel as unknown as {
      activeScrolls: string[];
      pendingScrollChoices: string[] | null;
      selectScroll: (id: string) => boolean;
    };
    celInt.activeScrolls = ['four_dashes'];
    celInt.pendingScrollChoices = ['sakura_bloom', 'iron_mind', 'gold_magnet'];
    expect(celInt.selectScroll('sakura_bloom')).toBe(true);
    expect(cel.getHud().activeSynergies).toContain('celestial_unleashed');
    cel.executeSlash(-Math.PI / 2);
    for (let i = 0; i < 200 && cel.getHud().isSakuraRush; i += 1) {
      const pending = cel.getHud().pendingScrollChoices;
      if (pending && pending.length > 0) {
        cel.selectScroll(pending[0]);
      }
      cel.update(0.03);
    }
    expect(cel.getHud().isSakuraRush).toBe(false);
    expect(cel.getHud().dashesLeft).toBe(cel.getHud().maxDashes + 1);

    // 6. 10-combo milestone bonus gold (+15)
    const comboEng = makeEngine({ blade: BLADES.sakura }).engine;
    const cp = comboEng.getPlayerPosition();
    for (let i = 1; i <= 10; i += 1) {
      comboEng.spawnTarget({
        kind: 'lantern',
        x: cp.x + i * 14,
        y: cp.y,
        radius: 22,
        vx: 0,
        phase: 0,
        hp: 1,
        maxHp: 1,
        hitFlash: 0,
        alive: true,
      });
    }
    expect(comboEng.executeSlash(0)).toBe(true);
    expect(comboEng.getHud().combo).toBeGreaterThanOrEqual(10);
    // 10 lanterns * >=2 gold + 15 milestone bonus
    expect(comboEng.getHud().goldEarned).toBeGreaterThanOrEqual(35);
  });

  it('renders full v1.3.0 VFX stack (beams, ink splatters, sparks, coins, lightning, shockwaves, speedlines) without throwing', () => {
    const gradientStub = { addColorStop: vi.fn() };
    const ctxStub = new Proxy(
      {
        save: vi.fn(),
        restore: vi.fn(),
        translate: vi.fn(),
        rotate: vi.fn(),
        scale: vi.fn(),
        beginPath: vi.fn(),
        closePath: vi.fn(),
        moveTo: vi.fn(),
        lineTo: vi.fn(),
        quadraticCurveTo: vi.fn(),
        bezierCurveTo: vi.fn(),
        arc: vi.fn(),
        ellipse: vi.fn(),
        rect: vi.fn(),
        roundRect: vi.fn(),
        clip: vi.fn(),
        fill: vi.fn(),
        stroke: vi.fn(),
        fillRect: vi.fn(),
        strokeRect: vi.fn(),
        clearRect: vi.fn(),
        fillText: vi.fn(),
        strokeText: vi.fn(),
        setLineDash: vi.fn(),
        drawImage: vi.fn(),
        measureText: vi.fn(() => ({ width: 40 })),
        createLinearGradient: vi.fn(() => gradientStub),
        createRadialGradient: vi.fn(() => gradientStub),
        globalAlpha: 1,
        lineWidth: 1,
        lineCap: 'round',
        lineJoin: 'round',
        lineDashOffset: 0,
        fillStyle: '#000',
        strokeStyle: '#000',
        font: '12px sans-serif',
        textAlign: 'center',
        textBaseline: 'middle',
      },
      {
        get: (target, prop) => (prop in target ? target[prop as keyof typeof target] : vi.fn()),
      },
    ) as unknown as CanvasRenderingContext2D;

    const { engine } = makeEngine({
      blade: BLADES.crimson,
      hasHeadStart: false,
      enableScrollDraft: true,
    });
    const internal = engine as unknown as {
      activeScrolls: string[];
      pendingScrollChoices: string[] | null;
      selectScroll: (id: string) => boolean;
    };
    internal.activeScrolls = ['lightning_chain'];
    internal.pendingScrollChoices = ['flame_burst', 'iron_mind', 'gold_magnet'];
    internal.selectScroll('flame_burst');

    const p = engine.getPlayerPosition();
    for (let i = 1; i <= 3; i += 1) {
      engine.spawnTarget({
        kind: i === 2 ? 'gold' : 'lantern',
        x: p.x + i * 26,
        y: p.y,
        radius: 22,
        vx: 0,
        phase: 0,
        hp: 1,
        maxHp: 1,
        hitFlash: 0,
        alive: true,
      });
    }
    engine.spawnTarget({
      kind: 'bomb',
      x: p.x + 110,
      y: p.y,
      radius: 24,
      vx: 0,
      phase: 0,
      hp: 1,
      maxHp: 1,
      hitFlash: 0,
      alive: true,
    });

    expect(() => {
      engine.executeSlash(0);
      engine.update(0.016);
      engine.render(ctxStub);
      engine.beginAim(p.x + 60, p.y - 60);
      engine.render(ctxStub);
    }).not.toThrow();
  });

  it('exposes activeBoss HUD details for archetype, hp, enrage, and clears on defeat', () => {
    const { engine } = makeEngine();
    expect(engine.getHud().activeBoss).toBeNull();

    const pos = engine.getPlayerPosition();
    const boss = engine.spawnTarget({
      kind: 'boss',
      bossArchetype: 'shogun',
      x: pos.x + 70,
      y: pos.y - 40,
      radius: 36,
      vx: 0,
      phase: 0,
      hp: 4,
      maxHp: 4,
      hitFlash: 0,
      alive: true,
    });

    const hud1 = engine.getHud();
    expect(hud1.activeBoss).toEqual({
      name: '강철 장군',
      hint: '방패 뒤 약점 공략',
      archetype: 'shogun',
      hp: 4,
      maxHp: 4,
      enraged: false,
    });

    boss.bossEnraged = true;
    boss.hp = 2;
    expect(engine.getHud().activeBoss?.enraged).toBe(true);
    expect(engine.getHud().activeBoss?.hp).toBe(2);

    boss.alive = false;
    expect(engine.getHud().activeBoss).toBeNull();
  });

  it('tracks slowMoRatio accurately while aiming and drains focus time', () => {
    const { engine } = makeEngine({ focusDurationSec: 2.0 });
    engine.executeSlash(-Math.PI / 2);

    expect(engine.getHud().slowMoRatio).toBeCloseTo(1, 2);
    engine.beginAim(240, 220);
    expect(engine.getHud().isSlowMo).toBe(true);

    for (let i = 0; i < 20; i += 1) {
      engine.update(0.05);
    }
    const ratio = engine.getHud().slowMoRatio ?? 1;
    expect(ratio).toBeLessThan(1);
    expect(ratio).toBeGreaterThanOrEqual(0);
  });

  it('caps bomb blast damage on bosses at 2 and triggers enrage instead of 1-shot killing', () => {
    const { engine } = makeEngine();
    const pos = engine.getPlayerPosition();
    const boss = engine.spawnTarget({
      kind: 'boss',
      bossArchetype: 'daruma',
      x: pos.x + 110,
      y: pos.y,
      radius: 36,
      vx: 50,
      phase: 0,
      hp: 6,
      maxHp: 6,
      hitFlash: 0,
      alive: true,
    });
    engine.spawnTarget({
      kind: 'bomb',
      x: pos.x + 60,
      y: pos.y,
      radius: 24,
      vx: 0,
      phase: 0,
      hp: 1,
      maxHp: 1,
      hitFlash: 0,
      alive: true,
    });

    // Slash through bomb then boss: 1 (slash) + 2 (bomb blast) = 3 total dmg -> HP 3, enraged
    expect(engine.executeSlash(0)).toBe(true);
    expect(boss.alive).toBe(true);
    expect(boss.hp).toBe(3);
    expect(boss.bossEnraged).toBe(true);
  });

  it('restores full focus on jade_ink arrow parry and boosts elite rewards with boss_slayer + iron_mind hit padding', () => {
    // 1. jade_ink restores full slow-mo focus on arrow parry
    const { engine: jadeEng } = makeEngine({ blade: BLADES.jade_ink, focusDurationSec: 2.4 });
    jadeEng.executeSlash(-Math.PI / 2);
    jadeEng.beginAim(240, 220);
    for (let i = 0; i < 25; i += 1) jadeEng.update(0.05);
    expect(jadeEng.getHud().slowMoRatio ?? 1).toBeLessThan(0.8);

    const jp = jadeEng.getPlayerPosition();
    jadeEng.spawnProjectile({
      x: jp.x + 90,
      y: jp.y,
      vx: -240,
      vy: 0,
      radius: 9,
      parried: false,
      life: 4,
    });
    jadeEng.executeSlash(0);
    expect(jadeEng.getHud().slowMoRatio).toBeCloseTo(1, 2);

    // 2. iron_mind expands slash hit padding (+12px) and boss_slayer awards +4 gold & +10 fever on elites
    const { engine: scrollEng } = makeEngine({ enableScrollDraft: true });
    const internal = scrollEng as unknown as {
      activeScrolls: string[];
      pendingScrollChoices: string[] | null;
      selectScroll: (id: string) => boolean;
      getSlashHitPadding: () => number;
    };
    const basePad = internal.getSlashHitPadding();
    internal.activeScrolls = [];
    internal.pendingScrollChoices = ['iron_mind', 'boss_slayer', 'gold_magnet'];
    internal.selectScroll('iron_mind');
    expect(internal.getSlashHitPadding()).toBe(basePad + 12);

    internal.pendingScrollChoices = ['boss_slayer', 'gold_magnet', 'four_dashes'];
    internal.selectScroll('boss_slayer');

    const sp = scrollEng.getPlayerPosition();
    scrollEng.spawnTarget({
      kind: 'phantom',
      x: sp.x + 90,
      y: sp.y,
      radius: 22,
      vx: 0,
      phase: 0,
      hp: 1,
      maxHp: 1,
      hitFlash: 0,
      alive: true,
    });
    const goldBefore = scrollEng.getHud().goldEarned;
    const feverBefore = scrollEng.getHud().fever;
    scrollEng.executeSlash(0);
    expect(scrollEng.getHud().goldEarned - goldBefore).toBeGreaterThanOrEqual(14); // 10 base + 4 boss_slayer
    expect(scrollEng.getHud().fever - feverBefore).toBeGreaterThanOrEqual(20);
  });

  it('increases fever gain with sakura_hairpin relic and caps high-altitude parry rush duration', () => {
    const baseEng = makeEngine().engine;
    const pinEng = makeEngine({
      relicBonuses: computeRelicBonuses({ sakura_hairpin: { level: 3, shards: 0 } }, ['sakura_hairpin']),
    }).engine;
    const baseStartFever = baseEng.getHud().fever;
    const pinStartFever = pinEng.getHud().fever;
    expect(pinStartFever - baseStartFever).toBe(36); // lv3 * 12

    // High-altitude rush duration scaling at 750m+ is capped at 1.75s
    const rushEng = makeEngine().engine;
    const internal = rushEng as unknown as {
      heightMeters: number;
      getScaledRushDuration: () => number;
    };
    internal.heightMeters = 800;
    expect(internal.getScaledRushDuration()).toBe(1.75);
    internal.heightMeters = 300;
    expect(internal.getScaledRushDuration()).toBe(2.15);
    internal.heightMeters = 50;
    expect(internal.getScaledRushDuration()).toBe(2.55);
  });

  it('grants brief i-frames and clears nearby arrows on shield break and clears enemy arrows on revive', () => {
    const { engine, onGameOver } = makeEngine({ hasShield: true });
    engine.executeSlash(-Math.PI / 2);
    // Drain hitStop from opening multi-slash
    for (let i = 0; i < 6; i += 1) engine.update(0.02);

    const pos = engine.getPlayerPosition();
    // 2 unparried arrows arriving together
    const a1 = engine.spawnProjectile({
      x: pos.x,
      y: pos.y,
      vx: -10,
      vy: 0,
      radius: 9,
      parried: false,
      life: 4,
    });
    const a2 = engine.spawnProjectile({
      x: pos.x + 12,
      y: pos.y,
      vx: -10,
      vy: 0,
      radius: 9,
      parried: false,
      life: 4,
    });

    engine.update(0.016);
    expect(engine.getHud().shieldActive).toBe(false);
    expect(engine.getHud().gameOver).toBe(false);
    expect(onGameOver).not.toHaveBeenCalled();
    expect(a1.life).toBeLessThanOrEqual(4);
    expect(a2.life).toBeLessThanOrEqual(0);

    // Force game over and spawn a stray enemy arrow -> revive clears it
    const internal = engine as unknown as {
      triggerGameOver: (r: 'mist' | 'spike' | 'arrow') => void;
      projectiles: Array<{ parried: boolean }>;
    };
    engine.spawnProjectile({
      x: pos.x + 100,
      y: pos.y - 50,
      vx: -150,
      vy: 0,
      radius: 9,
      parried: false,
      life: 4,
    });
    internal.triggerGameOver('arrow');
    expect(engine.revive()).toBe(true);
    expect(internal.projectiles.filter((p) => !p.parried)).toHaveLength(0);
  });

  it('triggers boss enrage on Sakura Rush hit and locks Flame Oni chargeAngle during final 0.28s of telegraph', () => {
    const { engine } = makeEngine({ hasHeadStart: true });
    engine.executeSlash(-Math.PI / 2);
    // Drain hitStop so Sakura Rush physics ticks cleanly
    for (let i = 0; i < 6; i += 1) engine.update(0.02);

    const pos = engine.getPlayerPosition();
    const boss = engine.spawnTarget({
      kind: 'boss',
      bossArchetype: 'daruma',
      x: pos.x,
      y: pos.y - 24,
      radius: 36,
      vx: 50,
      phase: 0,
      hp: 5,
      maxHp: 5,
      hitFlash: 0,
      alive: true,
    });
    engine.update(0.02);
    expect(boss.hp).toBe(3);
    expect(boss.bossEnraged).toBe(true);

    // Flame Oni lock test
    const { engine: oniEng } = makeEngine();
    oniEng.executeSlash(-Math.PI / 2);
    for (let i = 0; i < 6; i += 1) oniEng.update(0.02);
    const op = oniEng.getPlayerPosition();
    const oni = oniEng.spawnTarget({
      kind: 'charger',
      x: op.x + 120,
      y: op.y - 80,
      radius: 22,
      vx: 0,
      phase: 0,
      hp: 1,
      maxHp: 1,
      hitFlash: 0,
      chargeState: 'telegraph',
      chargeTimer: 0.2, // inside final 0.28s lock window
      chargeAngle: 1.23,
      alive: true,
    });
    oniEng.update(0.016);
    expect(oni.chargeAngle).toBeCloseTo(1.23, 2);
  });

  it('prevents death from a spike behind a blocking shield and caps multi-arrow parry fever at 45', () => {
    const { engine, onGameOver } = makeEngine();
    engine.executeSlash(-Math.PI / 2);
    for (let i = 0; i < 6; i += 1) engine.update(0.02);

    const pos = engine.getPlayerPosition();
    engine.spawnTarget({
      kind: 'shielded',
      x: pos.x + 80,
      y: pos.y,
      radius: 22,
      vx: 0,
      phase: 0,
      hp: 1,
      maxHp: 1,
      hitFlash: 0,
      shieldAngle: Math.PI, // blocks slash coming from left
      alive: true,
    });
    const spikeBehind = engine.spawnTarget({
      kind: 'spike',
      x: pos.x + 150,
      y: pos.y,
      radius: 16,
      vx: 0,
      phase: 0,
      hp: 1,
      maxHp: 1,
      hitFlash: 0,
      alive: true,
    });

    expect(engine.executeSlash(0)).toBe(true);
    expect(engine.getHud().gameOver).toBe(false);
    expect(onGameOver).not.toHaveBeenCalled();
    expect(spikeBehind.alive).toBe(true);

    // Multi-arrow parry diminishing returns: 4 arrows in one slash <= 45 fever total
    const { engine: parryEng } = makeEngine();
    const pp = parryEng.getPlayerPosition();
    for (let i = 1; i <= 4; i += 1) {
      parryEng.spawnProjectile({
        x: pp.x + 40 + i * 24,
        y: pp.y,
        vx: -200,
        vy: 0,
        radius: 9,
        parried: false,
        life: 4,
      });
    }
    const feverBefore = parryEng.getHud().fever;
    parryEng.executeSlash(0);
    // 25 + 12 + 6 + 2(capped) = 45 max from arrows (plus opening targets cleared along slash if any)
    expect(parryEng.getHud().fever - feverBefore).toBeLessThanOrEqual(45 + 15);
  });

  it('prevents infinite focus reset on missed empty-air aim spam and scales phoenix_feather shieldInvulnBonusSec', () => {
    const { engine } = makeEngine({ focusDurationSec: 2.0 });
    engine.executeSlash(-Math.PI / 2);
    for (let i = 0; i < 6; i += 1) engine.update(0.02);

    engine.beginAim(200, 120);
    for (let i = 0; i < 30; i += 1) engine.update(0.05);
    const drainedRatio = engine.getHud().slowMoRatio ?? 1;
    expect(drainedRatio).toBeLessThan(0.75);

    // Release into empty air (aim far down where no target exists) then immediately re-aim -> must NOT snap back to 1.0
    const internal = engine as unknown as { targets: Array<{ alive: boolean }> };
    for (const t of internal.targets) t.alive = false;
    engine.updateAim(200, 120);
    engine.releaseSlash();
    engine.beginAim(200, 120);
    expect(engine.getHud().slowMoRatio ?? 1).toBeLessThan(0.85);

    // phoenix_feather Lv.3 grants +0.45s shield invuln bonus
    const bonuses = computeRelicBonuses({ phoenix_feather: { level: 3, shards: 0 } }, ['phoenix_feather']);
    expect(bonuses.autoShield).toBe(true);
    expect(bonuses.shieldInvulnBonusSec).toBe(0.45);
  });

  it('prevents phased-out kitsune boss from firing, blocks offscreen/point-blank archer shots, and caps unparried arrows at 14', () => {
    const { engine } = makeEngine();
    engine.executeSlash(-Math.PI / 2);
    for (let i = 0; i < 6; i += 1) engine.update(0.02);

    const internal = engine as unknown as {
      cameraY: number;
      projectiles: Array<{ parried: boolean; life: number }>;
      targets: Array<{ alive: boolean; kind: string; y: number; fireTimer?: number }>;
    };
    const pos = engine.getPlayerPosition();

    // Clear existing targets for deterministic check
    for (const t of internal.targets) t.alive = false;
    internal.projectiles = [];

    // 1. Phased-out kitsune boss must NOT fire even with fireTimer = 0
    engine.spawnTarget({
      kind: 'boss',
      bossArchetype: 'kitsune',
      x: 195,
      y: internal.cameraY + 180,
      radius: 36,
      vx: 0,
      phase: 0,
      hp: 5,
      maxHp: 5,
      hitFlash: 0,
      isPhasedOut: true,
      phaseTimer: 1.5,
      fireTimer: 0,
      alive: true,
    });
    engine.update(0.02);
    expect(internal.projectiles).toHaveLength(0);

    // 2. Off-screen archer above cameraY must NOT fire
    engine.spawnTarget({
      kind: 'archer',
      x: 100,
      y: internal.cameraY - 10,
      radius: 22,
      vx: 0,
      phase: 0,
      hp: 1,
      maxHp: 1,
      hitFlash: 0,
      fireTimer: 0,
      alive: true,
    });
    // 3. Point-blank archer (<56px from player) must NOT fire
    engine.spawnTarget({
      kind: 'archer',
      x: pos.x + 20,
      y: pos.y - 10,
      radius: 22,
      vx: 0,
      phase: 0,
      hp: 1,
      maxHp: 1,
      hitFlash: 0,
      fireTimer: 0,
      alive: true,
    });
    engine.update(0.02);
    expect(internal.projectiles).toHaveLength(0);

    // 4. Support lantern respawns in an empty boss arena after timer drains (deterministic isolated arena)
    const arenaInternal = engine as unknown as {
      mistY: number;
      playerY: number;
      playerVy: number;
      targets: Array<{ alive: boolean; kind: string; y: number; fireTimer?: number }>;
    };
    for (const t of arenaInternal.targets) {
      if (t.kind !== 'boss') t.alive = false;
      else t.fireTimer = 99;
    }
    internal.projectiles = [];
    arenaInternal.mistY = arenaInternal.playerY + 2000;
    for (let i = 0; i < 120; i += 1) {
      arenaInternal.playerVy = 0;
      arenaInternal.mistY = arenaInternal.playerY + 2000;
      engine.update(0.02);
    }
    const supportLanterns = internal.targets.filter((t) => t.alive && t.kind === 'lantern');
    expect(supportLanterns.length).toBeGreaterThanOrEqual(1);
  });

  it('safely handles cancelAim, invalid dt/angle inputs, and clears pending scroll draft on game over', () => {
    const { engine } = makeEngine({ enableScrollDraft: true });
    engine.executeSlash(-Math.PI / 2);
    const beforeDashes = engine.getHud().dashesLeft;
    const beforePos = engine.getPlayerPosition();

    // cancelAim exits slow-mo without firing or consuming dashes
    engine.beginAim(220, 180);
    expect(engine.getHud().isSlowMo).toBe(true);
    engine.cancelAim();
    expect(engine.getHud().isSlowMo).toBe(false);
    expect(engine.getHud().dashesLeft).toBe(beforeDashes);

    // Invalid dt and NaN angles are ignored cleanly
    engine.update(-0.5);
    engine.update(Number.NaN);
    expect(engine.executeSlash(Number.NaN)).toBe(false);
    expect(Number.isFinite(engine.getPlayerPosition().x)).toBe(true);
    expect(engine.getPlayerPosition().x).toBe(beforePos.x);

    // Game over clears pending scroll choices and blocks selectScroll
    const internal = engine as unknown as {
      pendingScrollChoices: string[] | null;
      triggerGameOver: (r: 'mist' | 'spike' | 'arrow') => void;
    };
    internal.pendingScrollChoices = ['iron_mind', 'boss_slayer', 'gold_magnet'];
    internal.triggerGameOver('mist');
    expect(engine.getHud().pendingScrollChoices).toBeNull();
    expect(engine.selectScroll('iron_mind')).toBe(false);
  });

  it('parried arrow deals exactly 2 damage to a 4-HP boss without double-hitting on consecutive frames and emits HUD', () => {
    const { engine, onHud } = makeEngine();
    const pos = engine.getPlayerPosition();
    const boss = engine.spawnTarget({
      kind: 'boss',
      bossArchetype: 'daruma',
      x: 210,
      y: pos.y - 120,
      radius: 42,
      vx: 0,
      phase: 0,
      hp: 4,
      maxHp: 6,
      hitFlash: 0,
      alive: true,
    });
    engine.spawnProjectile({
      x: 210,
      y: pos.y - 120,
      vx: 0,
      vy: -80,
      radius: 8,
      parried: true,
      life: 2,
    });

    onHud.mockClear();
    for (let i = 0; i < 10; i += 1) {
      engine.update(0.016);
    }

    expect(boss.alive).toBe(true);
    expect(boss.hp).toBe(2);
    expect(onHud).toHaveBeenCalled();
    const latestHud = onHud.mock.calls[onHud.mock.calls.length - 1][0];
    expect(latestHud.activeBoss?.hp).toBe(2);
  });

  it('slow-mo auto-fire into a spike near mist triggers game over once with spike reason', () => {
    const { engine, onGameOver } = makeEngine({ focusDurationSec: 0.1 });
    engine.executeSlash(-Math.PI / 2);
    const pos = engine.getPlayerPosition();

    const internal = engine as unknown as {
      targets: Array<{ alive: boolean }>;
      mistY: number;
    };
    for (const t of internal.targets) {
      t.alive = false;
    }
    engine.spawnTarget({
      kind: 'spike',
      x: pos.x,
      y: pos.y - 60,
      radius: 18,
      vx: 0,
      phase: 0,
      hp: 1,
      maxHp: 1,
      hitFlash: 0,
      alive: true,
    });
    internal.mistY = pos.y + 20;

    onGameOver.mockClear();
    engine.beginAim(pos.x, pos.y - 80);
    for (let i = 0; i < 15 && !engine.getHud().gameOver; i += 1) {
      engine.update(0.03);
    }

    expect(engine.getHud().gameOver).toBe(true);
    expect(onGameOver).toHaveBeenCalledTimes(1);
    expect(engine.getHud().deathReason).toBe('spike');
  });
});
