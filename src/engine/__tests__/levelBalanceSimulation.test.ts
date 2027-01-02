import { describe, expect, it } from 'vitest';
import {
  BASE_DASH_DIST,
  BLADE_LIST,
  BLADES,
  CAT_SKIN_LIST,
  CLIMB_PASS_TIERS,
  computeRelicBonuses,
  getAltitudeGoldMultiplier,
  getTrainingCost,
  getZoneCombatAdvisory,
  SCROLL_ALTITUDE_GATES,
  STORE_OFFERS,
  TRAINING_META,
} from '@/constants/gameData';
import { getAltitudeZone } from '@/engine/inkArtRenderer';
import { KiriSlashEngine } from '@/engine/KiriSlashEngine';
import type { TrainingKey } from '@/types';

describe('Hardcore Level Design, Progression Coupling & Economy Balance', () => {
  it('scales mist speed, focus drain, gap scale, and hazard pay monotonically into 1,500m+ endgame', () => {
    const engine = new KiriSlashEngine(
      {
        blade: BLADES.sakura,
        slashWidthBonus: 0,
        focusDurationSec: 2.4,
        goldBonusPct: 0,
      },
      { onHud: () => {}, onGameOver: () => {} },
    );

    const checkpoints = [0, 120, 260, 500, 850, 1500];
    const snapshots = checkpoints.map((m) => engine.getDifficultyMetrics(m));

    for (let i = 1; i < snapshots.length; i += 1) {
      // Mist speed never plateaus (even past 500m -> 1500m)
      expect(snapshots[i].mistSpeed).toBeGreaterThan(snapshots[i - 1].mistSpeed);
      // Bullet-time focus drain continues tightening all the way to 1,500m
      expect(snapshots[i].focusDrainMult).toBeGreaterThan(snapshots[i - 1].focusDrainMult);
      expect(snapshots[i].effectiveFocusSec).toBeLessThan(snapshots[i - 1].effectiveFocusSec);
    }

    // 6th Abyss zone activates at 750m+
    expect(getAltitudeZone(749).id).toBe('celestial_clouds');
    expect(getAltitudeZone(750).id).toBe('abyss_eclipse');

    // Hazard pay rewards deep climbs
    expect(getAltitudeGoldMultiplier(50)).toBe(1.0);
    expect(getAltitudeGoldMultiplier(450)).toBeGreaterThan(1.5);
    expect(getAltitudeGoldMultiplier(1200)).toBe(2.25);
  });

  it('keeps the 0-120m first-run curve approachable for un-upgraded Lv.0 players', () => {
    const starter = new KiriSlashEngine(
      {
        blade: BLADES.sakura,
        slashWidthBonus: 0,
        focusDurationSec: 2.4,
        goldBonusPct: 0,
      },
      { onHud: () => {}, onGameOver: () => {} },
    );

    const at0 = starter.getDifficultyMetrics(0);
    const at120 = starter.getDifficultyMetrics(120);
    const at500 = starter.getDifficultyMetrics(500);

    // Gentle mist pressure & generous slow-mo window on Run 1 (0-120m)
    expect(at0.mistSpeed).toBeLessThanOrEqual(28);
    expect(at120.mistSpeed).toBeLessThanOrEqual(70);
    expect(at0.slowMoTimeScale).toBeLessThanOrEqual(0.14);
    expect(at120.effectiveFocusSec).toBeGreaterThanOrEqual(2.0);
    // Endgame 500m ramp remains unchanged
    expect(at500.mistSpeed).toBe(268);
  });

  it('couples Dojo Focus Time and Blade Range upgrades to high-altitude survival windows', () => {
    const starter = new KiriSlashEngine(
      {
        blade: BLADES.sakura,
        slashWidthBonus: 0,
        focusDurationSec: 2.4, // Lv.0
        goldBonusPct: 0,
      },
      { onHud: () => {}, onGameOver: () => {} },
    );

    const veteran = new KiriSlashEngine(
      {
        blade: BLADES.phantom_violet, // +76px range
        slashWidthBonus: 32, // Lv.8
        focusDurationSec: 2.4 + 8 * 0.3, // Lv.8 = 4.8s
        goldBonusPct: 120,
      },
      { onHud: () => {}, onGameOver: () => {} },
    );

    const starterAt800 = starter.getDifficultyMetrics(800);
    const veteranAt800 = veteran.getDifficultyMetrics(800);

    // Starter gets squeezed under 0.7s aim window at 800m; veteran retains ~1.3s+
    expect(starterAt800.effectiveFocusSec).toBeLessThan(0.7);
    expect(veteranAt800.effectiveFocusSec).toBeGreaterThan(1.25);
    expect(veteranAt800.dashRange - starterAt800.dashRange).toBe(BLADES.phantom_violet.bonusRange);

    // Tactical advisory flags under-geared starter at 400m, clears for geared player
    const starterAdvisory = getZoneCombatAdvisory(400, 'sakura', {
      slashWidth: 0,
      focusTime: 0,
      goldBonus: 0,
    });
    expect(starterAdvisory).not.toBeNull();
    expect(starterAdvisory?.spec.recommendedBladeId).toBe('gold_dragon');

    const gearedAdvisory = getZoneCombatAdvisory(400, 'gold_dragon', {
      slashWidth: 4,
      focusTime: 5,
      goldBonus: 4,
    });
    expect(gearedAdvisory).toBeNull();
  });

  it('prevents Sakura Rush from 1-shot insta-killing high-HP bosses', () => {
    const engine = new KiriSlashEngine(
      {
        blade: BLADES.sakura,
        slashWidthBonus: 0,
        focusDurationSec: 2.4,
        goldBonusPct: 0,
        hasHeadStart: true,
      },
      { onHud: () => {}, onGameOver: () => {} },
    );

    // Trigger HeadStart Sakura Rush
    engine.executeSlash(-Math.PI / 2);
    for (let i = 0; i < 4; i += 1) engine.update(0.02);
    expect(engine.getHud().isSakuraRush).toBe(true);

    const pos = engine.getPlayerPosition();
    const boss = engine.spawnTarget({
      kind: 'boss',
      x: pos.x,
      y: pos.y - 30,
      radius: 36,
      vx: 0,
      phase: 0,
      hp: 6,
      maxHp: 6,
      hitFlash: 0,
      alive: true,
    });

    engine.update(0.02);
    // Boss takes 2 damage from rush impact, NOT instant death!
    expect(boss.alive).toBe(true);
    expect(boss.hp).toBe(4);
  });

  it('guarantees 100% physical vertical traversability and boss HP escalation from 0m to 2,000m', () => {
    const engine = new KiriSlashEngine(
      {
        blade: BLADES.sakura,
        slashWidthBonus: 0,
        focusDurationSec: 2.4,
        goldBonusPct: 0,
        hasHeadStart: true,
      },
      { onHud: () => {}, onGameOver: () => {} },
    );

    // Collect every spawned non-spike target as we climb past 2,000m (28,000px)
    const seenById = new Map<number, { y: number; kind: string; maxHp: number }>();

    engine.executeSlash(-Math.PI / 2);
    // March upward using target-to-target slashes + periodic updates up to 2,050m
    for (let step = 0; step < 320 && engine.getHud().heightMeters < 2050; step += 1) {
      for (const t of engine.getTargets()) {
        if (t.kind !== 'spike' && !seenById.has(t.id)) {
          seenById.set(t.id, { y: t.y, kind: t.kind, maxHp: t.maxHp });
        }
      }

      const pos = engine.getPlayerPosition();
      // Pick the nearest reachable non-spike target above the player
      const candidates = engine
        .getTargets()
        .filter((t) => t.alive && t.kind !== 'spike' && t.y < pos.y - 10)
        .sort((a, b) => b.y - a.y); // closest above (largest y < pos.y)

      const next = candidates[0];
      expect(next).toBeDefined();
      const verticalGap = pos.y - next.y;
      // Must always be reachable within starter dash envelope
      expect(verticalGap).toBeLessThan(BASE_DASH_DIST);

      // Clear any phaser/shield state for traversal test & slash directly to it
      (next as { isPhasedOut?: boolean }).isPhasedOut = false;
      if (next.kind === 'shielded' || next.kind === 'boss') {
        (next as { shieldAngle?: number }).shieldAngle = -Math.PI / 2;
      }
      const angle = Math.atan2(next.y - pos.y, next.x - pos.x);
      engine.executeSlash(angle);
      engine.update(0.016);
    }

    expect(engine.getHud().heightMeters).toBeGreaterThanOrEqual(2000);

    // Verify consecutive non-spike targets along the entire 2,000m tower never leave an impossible vertical gap
    const allSliceables = [...seenById.values()].sort((a, b) => b.y - a.y);
    expect(allSliceables.length).toBeGreaterThan(250);
    for (let i = 1; i < allSliceables.length; i += 1) {
      const dy = allSliceables[i - 1].y - allSliceables[i].y;
      expect(dy).toBeLessThan(BASE_DASH_DIST - 35);
    }

    // Verify bosses spawned along 0 -> 2,000m escalate from HP 3 up to HP 9
    const bosses = allSliceables.filter((t) => t.kind === 'boss');
    expect(bosses.length).toBeGreaterThanOrEqual(6);
    expect(bosses[0].maxHp).toBe(3);
    expect(bosses[bosses.length - 1].maxHp).toBeGreaterThanOrEqual(8);
  });

  it('maintains healthy long-term gold sink vs. IAP package value ratios', () => {
    const keys: TrainingKey[] = ['slashWidth', 'focusTime', 'goldBonus'];
    const totalDojoSink = keys.reduce((sum, key) => {
      const maxLv = TRAINING_META[key].maxLevel;
      let sub = 0;
      for (let lv = 0; lv < maxLv; lv += 1) {
        sub += getTrainingCost(key, lv);
      }
      return sum + sub;
    }, 0);

    const totalBladeSink = BLADE_LIST.reduce((s, b) => s + b.cost, 0);
    const totalSkinSink = CAT_SKIN_LIST.reduce((s, sk) => s + sk.cost, 0);
    const grandTotalSink = totalDojoSink + totalBladeSink + totalSkinSink;

    // Total progression sink exceeds 180,000 gold (multi-week retention + strong IAP demand)
    expect(totalDojoSink).toBeGreaterThan(55_000);
    expect(totalBladeSink).toBeGreaterThan(60_000);
    expect(totalSkinSink).toBeGreaterThan(65_000);
    expect(grandTotalSink).toBeGreaterThan(185_000);

    // VIP Climb Pass total reward (24,000 gold) + Starter Pack (8,500 blade + 2,500 gold = 11,000 value)
    // accelerate mid-game meaningfully (~18% of total sink) without trivializing the entire game!
    const totalVipPassGold = CLIMB_PASS_TIERS.reduce((s, t) => s + t.vipGold, 0);
    expect(totalVipPassGold).toBe(24_000);

    const starterOffer = STORE_OFFERS.find((o) => o.id === 'starter_ronin')!;
    const starterEffectiveValue = (starterOffer.gold ?? 0) + BLADES.gold_dragon.cost;
    expect(starterEffectiveValue).toBe(11_000);
    expect((totalVipPassGold + starterEffectiveValue) / grandTotalSink).toBeLessThan(0.25);
  });

  it('rotates 3 boss archetypes (daruma/shogun/kitsune), scales endgame boss HP to 11+, triggers HP 50% enrage, caps slash damage at 3, and opens 1st scroll at 45m', () => {
    expect(SCROLL_ALTITUDE_GATES[0]).toBe(45);

    const engine = new KiriSlashEngine(
      {
        blade: BLADES.sakura,
        slashWidthBonus: 0,
        focusDurationSec: 2.4,
        goldBonusPct: 0,
        hasHeadStart: true,
      },
      { onHud: () => {}, onGameOver: () => {} },
    );

    const seenBosses = new Map<number, { archetype?: string; maxHp: number }>();
    engine.executeSlash(-Math.PI / 2);
    for (let step = 0; step < 320 && engine.getHud().heightMeters < 2050; step += 1) {
      for (const t of engine.getTargets()) {
        if (t.kind === 'boss' && !seenBosses.has(t.id)) {
          seenBosses.set(t.id, { archetype: t.bossArchetype, maxHp: t.maxHp });
        }
      }
      const pos = engine.getPlayerPosition();
      const next = engine
        .getTargets()
        .filter((t) => t.alive && t.kind !== 'spike' && t.y < pos.y - 10)
        .sort((a, b) => b.y - a.y)[0];
      if (!next) break;
      (next as { isPhasedOut?: boolean }).isPhasedOut = false;
      if (next.kind === 'shielded' || next.kind === 'boss') {
        (next as { shieldAngle?: number }).shieldAngle = -Math.PI / 2;
      }
      engine.executeSlash(Math.atan2(next.y - pos.y, next.x - pos.x));
      engine.update(0.016);
    }

    const archetypes = new Set([...seenBosses.values()].map((b) => b.archetype));
    expect(archetypes.has('daruma')).toBe(true);
    expect(archetypes.has('shogun')).toBe(true);
    expect(archetypes.has('kitsune')).toBe(true);
    const maxBossHp = Math.max(...[...seenBosses.values()].map((b) => b.maxHp));
    expect(maxBossHp).toBeGreaterThanOrEqual(11);

    // Verify HP 50% enrage & single-slash damage cap (3 max even with stacked boss_slayer + celestial_seal)
    const testEng = new KiriSlashEngine(
      {
        blade: BLADES.sakura,
        slashWidthBonus: 0,
        focusDurationSec: 2.4,
        goldBonusPct: 0,
        enableScrollDraft: true,
        relicBonuses: computeRelicBonuses({ celestial_seal: { level: 5, shards: 0 } }, ['celestial_seal']),
      },
      { onHud: () => {}, onGameOver: () => {} },
    );
    const internal = testEng as unknown as {
      activeScrolls: string[];
      pendingScrollChoices: string[] | null;
      selectScroll: (id: string) => boolean;
    };
    internal.activeScrolls = [];
    internal.pendingScrollChoices = ['boss_slayer', 'iron_mind', 'four_dashes'];
    internal.selectScroll('boss_slayer');

    const p = testEng.getPlayerPosition();
    const boss = testEng.spawnTarget({
      kind: 'boss',
      bossArchetype: 'daruma',
      x: p.x + 80,
      y: p.y,
      radius: 36,
      vx: 60,
      phase: 0,
      hp: 6,
      maxHp: 6,
      hitFlash: 0,
      alive: true,
    });
    expect(testEng.executeSlash(0)).toBe(true);
    expect(boss.hp).toBe(3); // 1 base + 1 boss_slayer + 1 celestial_seal = 3 max
    expect(boss.bossEnraged).toBe(true);
    expect(boss.vx).toBeGreaterThan(60);
  });
});
