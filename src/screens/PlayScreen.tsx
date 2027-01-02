import { useCallback, useEffect, useRef, useState } from 'react';
import {
  BookOpen,
  Coins,
  Flame,
  Home,
  Music,
  Pause,
  Play,
  RotateCcw,
  Share2,
  Shield,
  Sparkles,
  Sword,
  Swords,
  Trophy,
  Vibrate,
  VibrateOff,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  buildChallengeShareText,
  shareChallengeRecord,
} from '@/components/RankingModal';
import {
  BLADE_LIST,
  BLADES,
  CAT_SKINS,
  CLIMB_PASS_TIERS,
  computeCollectionMastery,
  computeRelicBonuses,
  findCompletableSynergy,
  getAltitudeGoldMultiplier,
  getLeagueForHeight,
  getTodayDailyChallenge,
  getZoneCombatAdvisory,
  PIGGY_BANK_MAX,
  PIGGY_BANK_UNLOCK_MIN,
  REVIVE_GOLD_COST,
  RIVAL_LEADERBOARD,
  RUN_SCROLLS,
  SCROLL_SYNERGIES,
  WORLD_H,
  WORLD_W,
} from '@/constants/gameData';
import { getAltitudeZone } from '@/engine/inkArtRenderer';
import { KiriSlashEngine } from '@/engine/KiriSlashEngine';
import { trackReviveUsed, trackRunStart } from '@/services/analytics/analytics';
import { slashAudio } from '@/services/audio/slashAudio';
import { isAdMobEnabled, shouldTriggerInterstitial } from '@/services/monetization/adAdapter';
import { findStoreOffer, resolveOfferDisplayPrice } from '@/services/monetization/iapAdapter';
import { useKiriStore } from '@/stores/useKiriStore';
import type { BladeId, PlayHudState } from '@/types';

const INIT_HUD: PlayHudState = {
  heightMeters: 0,
  score: 0,
  goldEarned: 0,
  combo: 0,
  maxCombo: 0,
  slicedCount: 0,
  bossesDefeated: 0,
  dashesLeft: 3,
  maxDashes: 3,
  fever: 0,
  isSakuraRush: false,
  rushChain: 0,
  isSlowMo: false,
  shieldActive: false,
  started: false,
  canRevive: true,
  gameOver: false,
  deathReason: null,
  activeScrolls: [],
  activeSynergies: [],
  pendingScrollChoices: null,
  scrollRerollAvailable: false,
  activeBoss: null,
  slowMoRatio: 1,
};

export const PlayScreen = () => {
  const {
    save,
    activeDailyChallenge,
    clearDailyChallenge,
    tutorialOpen,
    setTutorialOpen,
    goTo,
    openOffer,
    recordRun,
    addGold,
    consumeActiveBoosters,
    consumeTrialBlade,
    getDailyFreeRevivesRemaining,
    consumeRevive,
    requestRewardAd,
    showToast,
    toggleSound,
    toggleBgm,
    toggleHaptics,
    canBreakPiggyBankToday,
    iapPrices,
    iapPricesLoaded,
  } = useKiriStore();

  const todayChallenge = getTodayDailyChallenge();

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<KiriSlashEngine | null>(null);
  const recordedRef = useRef(false);
  const pendingFinalHudRef = useRef<PlayHudState | null>(null);
  const activePointerIdRef = useRef<number | null>(null);
  const runBoostersRef = useRef<{ shield: boolean; headStart: boolean } | null>(null);
  const runBladeRef = useRef<BladeId | null>(null);
  const hudRef = useRef<PlayHudState>(INIT_HUD);
  const prevBestHeightRef = useRef<number>(save.bestHeight);

  const [hud, setHud] = useState<PlayHudState>(INIT_HUD);
  const [seed, setSeed] = useState(0);
  const [paused, setPaused] = useState(false);
  const [doubled, setDoubled] = useState(false);
  const [showGameOverModal, setShowGameOverModal] = useState(false);

  const commitRunIfNeeded = useCallback(() => {
    if (!recordedRef.current && pendingFinalHudRef.current) {
      recordedRef.current = true;
      recordRun(pendingFinalHudRef.current);
      pendingFinalHudRef.current = null;
    }
  }, [recordRun]);

  const createEngine = useCallback(() => {
    recordedRef.current = false;
    pendingFinalHudRef.current = null;
    hudRef.current = INIT_HUD;
    setPaused(false);
    setDoubled(false);
    setShowGameOverModal(false);

    const latestSave = useKiriStore.getState().save;
    if (runBoostersRef.current === null) {
      runBoostersRef.current = consumeActiveBoosters();
    }
    if (runBladeRef.current === null) {
      const trial = consumeTrialBlade();
      runBladeRef.current = trial ?? latestSave.equippedBlade;
    }
    const boosters = runBoostersRef.current;
    const bladeId = runBladeRef.current;

    const canvas = canvasRef.current;
    let initialWorldH = WORLD_H;
    if (canvas) {
      const rect = canvas.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        initialWorldH = Math.max(540, Math.min(1000, Math.round(WORLD_W * (rect.height / rect.width))));
      }
    }

    const skinId = latestSave.equippedSkin ?? 'classic';
    const skinBonusGoldPct = CAT_SKINS[skinId]?.bonusGoldPct ?? 0;
    const currentBestHeight = latestSave.bestHeight;
    prevBestHeightRef.current = currentBestHeight;
    const isChallengeRun = useKiriStore.getState().activeDailyChallenge;
    const relicBonuses = computeRelicBonuses(latestSave.relics, latestSave.equippedRelics);
    const collectionBonus = computeCollectionMastery(latestSave);

    trackRunStart({
      runNumber: latestSave.totalRuns + 1,
      bladeId,
      skinId,
      hasShield: boosters.shield,
      hasHeadStart: boosters.headStart,
      isDailyChallenge: isChallengeRun,
    });

    return new KiriSlashEngine(
      {
        blade: BLADES[bladeId],
        skinId,
        slashWidthBonus: latestSave.training.slashWidth * 4,
        focusDurationSec: 2.4 + latestSave.training.focusTime * 0.3,
        goldBonusPct: latestSave.training.goldBonus * 15 + skinBonusGoldPct,
        hasShield: boosters.shield,
        hasHeadStart: boosters.headStart,
        worldHeight: initialWorldH,
        bestHeight: currentBestHeight,
        challengeModifier: isChallengeRun ? getTodayDailyChallenge().modifier : undefined,
        relicBonuses,
        collectionBonus,
        enableScrollDraft: true,
      },
      {
        onHud: (next) => {
          hudRef.current = next;
          setHud(next);
        },
        onGameOver: (finalHud) => {
          pendingFinalHudRef.current = finalHud;
        },
      },
    );
  }, [consumeActiveBoosters, consumeTrialBlade]);

  const pauseGame = useCallback((silent = false) => {
    if (!silent) slashAudio.playUiTap();
    activePointerIdRef.current = null;
    setPaused(true);
    engineRef.current?.setPaused(true);
    slashAudio.stopBgm();
  }, []);

  const resumeGame = useCallback(() => {
    slashAudio.playUiTap();
    setPaused(false);
    engineRef.current?.setPaused(false);
    const latest = useKiriStore.getState().save;
    if ((latest.bgmOn ?? true) && !hudRef.current.gameOver) {
      slashAudio.startBgm();
    }
  }, []);

  useEffect(() => {
    if (!paused || hud.gameOver || tutorialOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') resumeGame();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [paused, hud.gameOver, tutorialOpen, resumeGame]);

  useEffect(() => {
    const handleBackground = () => {
      if (hudRef.current.started && !hudRef.current.gameOver) {
        pauseGame(true);
      }
    };
    const handleVisibilityChange = () => {
      if (document.hidden) {
        handleBackground();
      }
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('blur', handleBackground);
    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('blur', handleBackground);
    };
  }, [pauseGame]);

  useEffect(() => {
    const shouldPlayBgm = (save.bgmOn ?? true) && !paused && !hud.gameOver;
    if (shouldPlayBgm) {
      slashAudio.setBgmMode('play');
      slashAudio.startBgm();
    } else {
      slashAudio.stopBgm();
    }
  }, [save.bgmOn, paused, hud.gameOver, seed]);

  useEffect(() => {
    slashAudio.setBgmRush(hud.isSakuraRush);
  }, [hud.isSakuraRush]);

  useEffect(() => {
    slashAudio.setBgmCombo(hud.combo);
  }, [hud.combo]);

  useEffect(() => {
    return () => {
      slashAudio.stopBgm();
    };
  }, []);

  useEffect(() => {
    if (!save.tutorialSeen) {
      setTutorialOpen(true);
    }
  }, [save.tutorialSeen, setTutorialOpen]);

  useEffect(() => {
    if (tutorialOpen) {
      engineRef.current?.setPaused(true);
    } else if (!paused) {
      engineRef.current?.setPaused(false);
    }
  }, [tutorialOpen, paused]);

  useEffect(() => {
    if (!hud.gameOver) {
      setShowGameOverModal(false);
      return;
    }
    const delayMs = hud.deathReason === 'spike' || hud.deathReason === 'arrow' ? 820 : 420;
    const timer = window.setTimeout(() => {
      setShowGameOverModal(true);
    }, delayMs);
    return () => window.clearTimeout(timer);
  }, [hud.gameOver, hud.deathReason]);

  useEffect(() => {
    const engine = createEngine();
    engineRef.current = engine;

    let rafId = 0;
    let lastTs = performance.now();

    const tick = (now: number) => {
      const dt = (now - lastTs) / 1000;
      lastTs = now;

      const canvas = canvasRef.current;
      if (canvas) {
        const rect = canvas.getBoundingClientRect();
        if (rect.width > 0 && rect.height > 0) {
          const targetWorldH = Math.max(
            540,
            Math.min(1000, Math.round(WORLD_W * (rect.height / rect.width))),
          );
          if (Math.abs(engine.getWorldHeight() - targetWorldH) > 2) {
            engine.setWorldHeight(targetWorldH);
          }
        }
      }

      engine.update(dt);

      if (canvas) {
        const ctx = canvas.getContext('2d');
        if (ctx) {
          const dpr = Math.min(window.devicePixelRatio || 1, 3);
          const worldH = engine.getWorldHeight();
          const w = Math.round(WORLD_W * dpr);
          const h = Math.round(worldH * dpr);
          if (canvas.width !== w || canvas.height !== h) {
            canvas.width = w;
            canvas.height = h;
          }
          ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
          engine.render(ctx);
        }
      }

      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => {
      window.cancelAnimationFrame(rafId);
      commitRunIfNeeded();
    };
  }, [createEngine, commitRunIfNeeded, seed]);

  const toCanvasPoint = (clientX: number, clientY: number): { x: number; y: number } => {
    const canvas = canvasRef.current;
    const worldH = engineRef.current?.getWorldHeight() ?? WORLD_H;
    if (!canvas) return { x: WORLD_W / 2, y: worldH / 2 };
    const rect = canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return { x: WORLD_W / 2, y: worldH / 2 };
    return {
      x: ((clientX - rect.left) / rect.width) * WORLD_W,
      y: ((clientY - rect.top) / rect.height) * worldH,
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (paused || activePointerIdRef.current !== null) return;
    activePointerIdRef.current = e.pointerId;
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // ignore synthetic or detached pointer capture errors
    }
    const pt = toCanvasPoint(e.clientX, e.clientY);
    engineRef.current?.beginAim(pt.x, pt.y);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (paused || activePointerIdRef.current !== e.pointerId) return;
    const pt = toCanvasPoint(e.clientX, e.clientY);
    engineRef.current?.updateAim(pt.x, pt.y);
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (activePointerIdRef.current !== e.pointerId) return;
    activePointerIdRef.current = null;
    if (paused) return;
    engineRef.current?.releaseSlash();
  };

  const handlePointerCancel = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (activePointerIdRef.current !== e.pointerId) return;
    activePointerIdRef.current = null;
    engineRef.current?.cancelAim();
  };

  const handleNavigate = (route: 'home' | 'dojo' | 'shop') => {
    setPaused(false);
    slashAudio.stopBgm();
    commitRunIfNeeded();
    clearDailyChallenge();
    runBoostersRef.current = null;
    runBladeRef.current = null;
    goTo(route);
  };

  const handleRestart = () => {
    setPaused(false);
    commitRunIfNeeded();
    runBoostersRef.current = null;
    runBladeRef.current = null;
    const state = useKiriStore.getState();
    const latest = state.save;
    if (
      isAdMobEnabled() &&
      shouldTriggerInterstitial({
        adsRemoved: latest.adsRemoved,
        totalRuns: latest.totalRuns,
        runsSinceInterstitial: latest.runsSinceInterstitial,
        lastInterstitialAt: state.lastInterstitialAt,
        watchedRewardedThisRun: state.watchedRewardedThisRun,
      })
    ) {
      requestRewardAd(
        '잠시 휴식',
        '황금 2배 영구 축복 상품으로 전면 광고를 영구 제외할 수 있습니다.',
        () => setSeed((s) => s + 1),
        true,
      );
    } else {
      setSeed((s) => s + 1);
    }
  };

  const adEnabled = isAdMobEnabled();
  const freeRevivesLeft = getDailyFreeRevivesRemaining();
  const reviveTickets = save.reviveTickets ?? 0;

  const handleRevive = () => {
    if (adEnabled) {
      requestRewardAd(
        '천상 도약 부활',
        '3초간 무적 상태의 벚꽃 질주로 즉시 복귀합니다.',
        () => {
          trackReviveUsed('ad', hudRef.current.heightMeters);
          recordedRef.current = false;
          setDoubled(false);
          pendingFinalHudRef.current = null;
          setShowGameOverModal(false);
          engineRef.current?.revive();
        },
        false,
        'revive',
      );
      return;
    }

    const method = consumeRevive();
    if (method) {
      trackReviveUsed(method, hudRef.current.heightMeters);
      recordedRef.current = false;
      setDoubled(false);
      pendingFinalHudRef.current = null;
      setShowGameOverModal(false);
      engineRef.current?.revive();
    } else {
      openOffer('gold_small');
    }
  };

  const baseGoldWithPerks = Math.round(
    hud.goldEarned * (save.passVipActive ? 1.2 : 1) * (save.adsRemoved ? 2 : 1),
  );
  const doubleGoldAmount = save.passVipActive
    ? Math.round(hud.goldEarned * 1.2)
    : hud.goldEarned;

  const handleDoubleGold = () => {
    if (!adEnabled) {
      openOffer('remove_ads');
      return;
    }
    if (doubled || doubleGoldAmount <= 0) return;
    requestRewardAd(
      '냥 2배 보너스',
      `이번 출격에서 획득한 ${doubleGoldAmount}냥을 한 번 더 지급합니다.`,
      () => {
        commitRunIfNeeded();
        addGold(doubleGoldAmount);
        setDoubled(true);
        showToast(`보너스 +${doubleGoldAmount}냥 추가 지급`);
      },
      false,
      'double_gold',
    );
  };

  const deathTitle =
    hud.deathReason === 'arrow'
      ? '청옥 화살 피격'
      : hud.deathReason === 'spike'
        ? '가시 수리검 피격'
        : '붉은 먹물 안개 잠식';

  const metersToBest =
    save.bestHeight > 0 && hud.heightMeters < save.bestHeight
      ? save.bestHeight - hud.heightMeters
      : 0;

  const zone = getAltitudeZone(hud.heightMeters);
  const hazardMult = getAltitudeGoldMultiplier(hud.heightMeters);
  const combatAdvisory = getZoneCombatAdvisory(
    hud.heightMeters,
    runBladeRef.current ?? save.equippedBlade,
    save.training,
  );
  const bgmOn = save.bgmOn ?? true;
  const runLeague = getLeagueForHeight(hud.heightMeters);
  const isNewRecord = hud.heightMeters > 0 && hud.heightMeters > prevBestHeightRef.current;
  const comboTier = hud.combo >= 10 ? 'god' : hud.combo >= 5 ? 'heaven' : 'normal';
  const comboLabel =
    hud.combo >= 10
      ? `신검 ${hud.combo}연`
      : hud.combo >= 5
        ? `천상 ${hud.combo}연`
        : `${hud.combo}연`;

  const effectiveBestHeight = Math.max(save.bestHeight, hud.heightMeters);
  const nextPassTier = CLIMB_PASS_TIERS.find((t) => effectiveBestHeight < t.requiredMeters);
  const metersToNextPass = nextPassTier ? nextPassTier.requiredMeters - effectiveBestHeight : 0;
  const nextRival = [...RIVAL_LEADERBOARD]
    .sort((a, b) => a.bestHeight - b.bestHeight)
    .find((r) => r.bestHeight > effectiveBestHeight);
  const metersToNextRival = nextRival ? nextRival.bestHeight - effectiveBestHeight : 0;

  const projectedGold = recordedRef.current ? save.gold : save.gold + baseGoldWithPerks;
  const nextUnownedBlade = BLADE_LIST.find((b) => !save.ownedBlades.includes(b.id));
  const goldToNextBlade = nextUnownedBlade ? nextUnownedBlade.cost - projectedGold : 0;
  const showBladeNearMiss =
    Boolean(nextUnownedBlade) && goldToNextBlade > 0 && goldToNextBlade <= 350;

  const unclaimedVipGold = CLIMB_PASS_TIERS.reduce((sum, item) => {
    if (
      effectiveBestHeight >= item.requiredMeters &&
      !save.claimedVipPassTiers.includes(item.tier)
    ) {
      return sum + item.vipGold;
    }
    return sum;
  }, 0);

  const showStarterUpsell = !save.starterBought && effectiveBestHeight >= 60;
  const showVipUpsell = !showStarterUpsell && !save.passVipActive && unclaimedVipGold >= 350;
  const piggyBankGold = save.piggyBankGold ?? 0;
  const piggyCanBreakToday = canBreakPiggyBankToday();
  const piggyReady = piggyBankGold >= PIGGY_BANK_UNLOCK_MIN && piggyCanBreakToday;
  const goldSmallOffer = findStoreOffer('gold_small');
  const piggyPriceDisplay = goldSmallOffer
    ? resolveOfferDisplayPrice(goldSmallOffer, iapPrices, iapPricesLoaded)
    : null;
  const activeScrolls = hud.activeScrolls ?? [];
  const activeSynergies = hud.activeSynergies ?? [];
  const pendingScrollChoices = hud.pendingScrollChoices ?? null;

  const handleRerollScrolls = () => {
    if (!hud.scrollRerollAvailable) return;
    if (!adEnabled) {
      engineRef.current?.rerollScrollChoices();
      return;
    }
    requestRewardAd(
      '비급 다시 뽑기',
      '짧은 광고를 시청하고 비급 3종을 새로 뽑습니다.',
      () => {
        engineRef.current?.rerollScrollChoices();
      },
      false,
      'scroll_reroll',
    );
  };

  return (
    <div className="play-stage">
      <header className="play-hud">
        <div className="hud-bar-row">
          <button
            type="button"
            className="hud-pause-btn"
            onClick={() => pauseGame(false)}
            aria-label="일시정지"
          >
            <Pause size={15} strokeWidth={2.4} />
          </button>

          <div className="hud-center-metric">
            <div className="hud-height-main">
              <span className="hud-height-num">{hud.heightMeters}</span>
              <span className="hud-height-unit">m</span>
            </div>
            <div className="hud-sub-meta" aria-label={`현재 구역 ${zone.name}`}>
              <span className="hud-zone-dot" style={{ background: zone.petalColor }} />
              <span>
                {activeDailyChallenge
                  ? `시련 ${hud.heightMeters}/${todayChallenge.targetMeters}m`
                  : zone.name}
              </span>
              <span className="hud-meta-sep" aria-hidden="true" />
              <span>{hud.score.toLocaleString()}</span>
              {hazardMult > 1 && <span className="hud-hazard-pill">×{hazardMult}</span>}
            </div>
          </div>

          <div className="hud-right-stack">
            {hud.shieldActive && (
              <span className="hud-status-chip shield">
                <Shield size={11} />
                <span>수호</span>
              </span>
            )}
            <div className="hud-tag">
              <Coins size={13} className="gold-icon" />
              <span>{hud.goldEarned}</span>
            </div>
          </div>
        </div>

        <div className="rush-bar-row">
          <div
            className={`fever-track ${hud.isSakuraRush ? 'rushing' : hud.fever >= 75 ? 'hot' : ''}`}
            role="progressbar"
            aria-label="벚꽃 기운"
            aria-valuenow={Math.round(hud.fever)}
            aria-valuemin={0}
            aria-valuemax={100}
          >
            <div
              className="fever-fill"
              style={{ width: `${Math.max(0, Math.min(100, hud.fever))}%` }}
            />
          </div>
          <div
            className="hud-dash-pips"
            role="group"
            aria-label={`남은 공중 일섬 ${hud.dashesLeft}/${hud.maxDashes}`}
          >
            {Array.from({ length: hud.maxDashes }, (_, idx) => (
              <span
                key={idx}
                className={`hud-dash-pip ${idx < hud.dashesLeft ? 'filled' : ''} ${
                  hud.isSakuraRush ? 'rush' : ''
                }`}
                aria-hidden="true"
              />
            ))}
          </div>
        </div>

        {hud.isSlowMo && !hud.gameOver && (
          <div
            className="hud-focus-bar"
            role="progressbar"
            aria-label="슬로우 집중 게이지"
            aria-valuenow={Math.round((hud.slowMoRatio ?? 1) * 100)}
            aria-valuemin={0}
            aria-valuemax={100}
          >
            <div
              className={`hud-focus-fill ${(hud.slowMoRatio ?? 1) <= 0.25 ? 'low' : ''}`}
              style={{
                width: `${Math.max(0, Math.min(100, (hud.slowMoRatio ?? 1) * 100))}%`,
              }}
            />
          </div>
        )}

        {hud.activeBoss && !hud.gameOver && (
          <div
            className={`hud-boss-bar ${hud.activeBoss.enraged ? 'enraged' : ''}`}
            role="status"
            aria-label="관문 보스 체력"
          >
            <div className="hud-boss-top">
              <div className="hud-boss-title">
                <span className="hud-boss-name">{hud.activeBoss.name}</span>
                <span className="hud-boss-hint">{hud.activeBoss.hint}</span>
                {hud.activeBoss.enraged && (
                  <span className="hud-boss-enrage-tag">광폭화</span>
                )}
              </div>
              <span className="hud-boss-hp-text">
                {hud.activeBoss.hp} / {hud.activeBoss.maxHp}
              </span>
            </div>
            <div className="hud-boss-hp-track">
              <div
                className={`hud-boss-hp-fill ${hud.activeBoss.enraged ? 'enraged' : ''}`}
                style={{
                  width: `${
                    hud.activeBoss.maxHp > 0
                      ? Math.max(0, Math.min(100, (hud.activeBoss.hp / hud.activeBoss.maxHp) * 100))
                      : 0
                  }%`,
                }}
              />
            </div>
          </div>
        )}

        {!hud.isSakuraRush && hud.fever >= 75 && (
          <div className="hud-fever-hint">🌸 기운 충만 · 곧 무적 질주!</div>
        )}

        {(hud.isSakuraRush || hud.combo >= 2 || (metersToBest > 0 && metersToBest <= 25 && hud.started && !hud.gameOver)) && (
          <div className="hud-status-row">
            {hud.isSakuraRush && (
              <span className="hud-kinetic-tag rush">
                {(hud.rushChain ?? 1) >= 2 ? `무적 질주 ×${hud.rushChain}` : '무적 질주'}
              </span>
            )}
            {hud.combo >= 2 && (
              <span key={hud.combo} className={`hud-kinetic-tag combo tier-${comboTier}`}>
                {comboLabel}
              </span>
            )}
            {metersToBest > 0 && metersToBest <= 25 && hud.started && !hud.gameOver && (
              <span className="hud-kinetic-tag record-chase">
                🏆 최고 기록까지 {metersToBest}m
              </span>
            )}
          </div>
        )}

        {(activeScrolls.length > 0 || activeSynergies.length > 0) && (
          <div className="hud-scroll-strip" aria-label="습득 비급">
            {activeSynergies.map((synId) => {
              const syn = SCROLL_SYNERGIES[synId];
              return (
                <span
                  key={synId}
                  className="hud-synergy-chip"
                  style={{ borderColor: syn.color, color: syn.color }}
                >
                  {syn.badge}
                </span>
              );
            })}
            {activeScrolls.map((sid) => {
              const s = RUN_SCROLLS[sid];
              return (
                <span
                  key={sid}
                  className="hud-scroll-chip"
                  style={{ borderColor: s.color, color: s.color }}
                >
                  {s.badge}
                </span>
              );
            })}
          </div>
        )}
      </header>

      <canvas
        ref={canvasRef}
        className="slash-canvas"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerCancel}
        aria-label="일섬 벚꽃 냥 게임 캔버스"
      />

      {!hud.started && !hud.gameOver && !paused && (
        <div className="play-gesture-cue">
          <span className="play-gesture-line" aria-hidden="true" />
          <span>당겼다 놓아 일섬</span>
          <span className="play-gesture-line" aria-hidden="true" />
        </div>
      )}

      {paused && !hud.gameOver && (
        <div
          className="overlay-bg"
          role="dialog"
          aria-modal="true"
          aria-label="일시정지"
          onClick={(e) => {
            if (e.target === e.currentTarget) resumeGame();
          }}
        >
          <div className="scroll-modal pause-modal">
            <div className="pause-header-group">
              <span className="pause-eyebrow">{zone.name}</span>
              <div className="modal-heading">일시정지</div>
              <div className="pause-run-meta">
                {hud.heightMeters}m · {hud.score.toLocaleString()}점
              </div>
            </div>

            <div className="pause-toggle-grid">
              <button
                type="button"
                className={`pause-toggle-btn ${save.soundOn ? 'on' : ''}`}
                onClick={toggleSound}
                aria-pressed={save.soundOn}
              >
                {save.soundOn ? <Volume2 size={17} /> : <VolumeX size={17} />}
                <span>효과음</span>
                <span className="pause-toggle-state">{save.soundOn ? 'ON' : 'OFF'}</span>
              </button>

              <button
                type="button"
                className={`pause-toggle-btn ${bgmOn ? 'on' : ''}`}
                onClick={toggleBgm}
                aria-pressed={bgmOn}
              >
                <Music size={17} />
                <span>배경음</span>
                <span className="pause-toggle-state">{bgmOn ? 'ON' : 'OFF'}</span>
              </button>

              <button
                type="button"
                className={`pause-toggle-btn ${save.hapticsOn ? 'on' : ''}`}
                onClick={toggleHaptics}
                aria-pressed={save.hapticsOn}
              >
                {save.hapticsOn ? <Vibrate size={17} /> : <VibrateOff size={17} />}
                <span>진동</span>
                <span className="pause-toggle-state">{save.hapticsOn ? 'ON' : 'OFF'}</span>
              </button>
            </div>

            <button
              type="button"
              className="stamp-btn vermilion hero-play-btn"
              onClick={resumeGame}
            >
              <Play size={18} />
              <span>계속하기</span>
            </button>

            <div className="result-utility-grid">
              <button type="button" className="utility-tile-btn" onClick={handleRestart}>
                <RotateCcw size={15} />
                <span>다시 출격</span>
              </button>

              <button
                type="button"
                className="utility-tile-btn"
                onClick={() => setTutorialOpen(true)}
              >
                <BookOpen size={15} />
                <span>전술 도감</span>
              </button>

              <button
                type="button"
                className="utility-tile-btn"
                onClick={() => handleNavigate('home')}
              >
                <Home size={15} />
                <span>홈으로</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {pendingScrollChoices && pendingScrollChoices.length > 0 && !hud.gameOver && !paused && (
        <div className="overlay-bg" role="dialog" aria-modal="true" aria-label="비급 선택">
          <div className="scroll-modal scroll-draft-modal">
            <div className="pause-header-group">
              <span className="pause-eyebrow">
                SECRET SCROLL{activeScrolls.length > 0 ? ` · 보유 비급 ${activeScrolls.length}개` : ''}
              </span>
              <div className="modal-heading">비급 선택 (3택 1)</div>
              <div className="pause-run-meta">이번 출격 동안 즉시 전투력이 강화됩니다</div>
            </div>

            {activeScrolls.length > 0 && (
              <div className="draft-owned-strip" aria-label="보유 중인 비급">
                {activeScrolls.map((sid) => {
                  const s = RUN_SCROLLS[sid];
                  return (
                    <span
                      key={sid}
                      className="hud-scroll-chip"
                      style={{ borderColor: s.color, color: s.color }}
                    >
                      {s.badge}
                    </span>
                  );
                })}
              </div>
            )}

            <div className="scroll-choice-list">
              {pendingScrollChoices.map((sid, idx) => {
                const sc = RUN_SCROLLS[sid];
                const synergy = findCompletableSynergy(activeScrolls, sid);
                return (
                  <button
                    key={sid}
                    type="button"
                    className={`scroll-choice-card ${synergy ? 'synergy-ready' : ''}`}
                    style={{
                      borderColor: synergy ? synergy.color : sc.color,
                      animationDelay: `${idx * 0.06}s`,
                    }}
                    onClick={() => engineRef.current?.selectScroll(sid)}
                  >
                    <span
                      className="scroll-choice-badge"
                      style={{ background: `${sc.color}1A`, color: sc.color }}
                    >
                      {sc.badge}
                    </span>
                    <div className="scroll-choice-body">
                      <div className="scroll-choice-name">{sc.name}</div>
                      <div className="scroll-choice-desc">{sc.shortDesc}</div>
                      {synergy && (
                        <div
                          className="scroll-synergy-hint"
                          style={{ color: synergy.color }}
                        >
                          ✨ 공명 각성: {synergy.name} ({synergy.desc})
                        </div>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>

            {hud.scrollRerollAvailable && (
              <button
                type="button"
                className="stamp-btn paper compact"
                onClick={handleRerollScrolls}
              >
                <RotateCcw size={15} />
                <span>{adEnabled ? '광고 시청 · 비급 다시 뽑기' : '비급 다시 뽑기 (1회)'}</span>
              </button>
            )}
          </div>
        </div>
      )}

      {hud.gameOver && showGameOverModal && (
        <div className="overlay-bg" role="dialog" aria-modal="true" aria-label="출격 결과">
          <div className="scroll-modal result-modal">
            <button
              type="button"
              className="modal-close-x"
              onClick={() => handleNavigate('home')}
              aria-label="홈으로 이동"
            >
              <Home size={15} />
            </button>
            <div className={`result-hero-banner ${isNewRecord ? 'new-record' : ''}`}>
              <div className="result-badges-row">
                <span className="result-league-chip" style={{ borderColor: runLeague.color, color: runLeague.color }}>
                  {runLeague.name}
                </span>
                {isNewRecord && <span className="result-new-best">NEW RECORD</span>}
              </div>
              <div className="result-altitude-big">
                <span>{hud.heightMeters}</span>
                <span className="result-altitude-unit">m</span>
              </div>
              <div className="result-death-sub">
                {deathTitle} · {hud.slicedCount}참
                {hud.bossesDefeated > 0 ? ` · 보스 ${hud.bossesDefeated}` : ''}
                {metersToBest > 0 && metersToBest <= 35 ? ` · 최고 기록까지 ${metersToBest}m` : ''}
              </div>
            </div>

            <div className="result-metrics-trio">
              <div className="result-metric-cell">
                <span className="stat-box-label result-metric-head">
                  <Trophy size={11} aria-hidden="true" />
                  <span>점수</span>
                </span>
                <span className="result-metric-val">{hud.score.toLocaleString()}</span>
              </div>
              <div className="result-metric-cell">
                <span className="stat-box-label result-metric-head">
                  <Flame size={11} aria-hidden="true" />
                  <span>최대 연쇄</span>
                </span>
                <span className="result-metric-val">{hud.maxCombo}연</span>
              </div>
              <div className="result-metric-cell">
                <span className="stat-box-label result-metric-head">
                  <Coins size={11} aria-hidden="true" />
                  <span>획득 냥{save.adsRemoved ? ' ×2' : ''}</span>
                </span>
                <span className="result-metric-val gold">
                  +{(doubled ? baseGoldWithPerks + doubleGoldAmount : baseGoldWithPerks).toLocaleString()}
                </span>
              </div>
            </div>

            {activeSynergies.length > 0 && (
              <div className="result-synergy-row" aria-label="각성한 공명 시너지">
                {activeSynergies.map((synId) => {
                  const syn = SCROLL_SYNERGIES[synId];
                  return (
                    <span
                      key={synId}
                      className="hud-synergy-chip"
                      style={{ borderColor: syn.color, color: syn.color }}
                    >
                      {syn.badge}
                    </span>
                  );
                })}
              </div>
            )}

            {(nextPassTier || nextRival || combatAdvisory || (showBladeNearMiss && nextUnownedBlade)) && (
              <div className="result-insight-card" role="region" aria-label="다음 목표까지 진행도">
                {nextPassTier ? (
                  <div className="insight-progress-group">
                    <div className="insight-progress-top">
                      <span>등반 패스 {nextPassTier.requiredMeters}m 보상까지 {metersToNextPass}m</span>
                      <span className="insight-progress-num">
                        {effectiveBestHeight} / {nextPassTier.requiredMeters}m
                      </span>
                    </div>
                    <div className="insight-track">
                      <div
                        className="insight-fill"
                        style={{
                          width: `${Math.min(100, Math.round((effectiveBestHeight / nextPassTier.requiredMeters) * 100))}%`,
                        }}
                      />
                    </div>
                  </div>
                ) : nextRival ? (
                  <div className="insight-sub-row">
                    <span>다음 경쟁자 {nextRival.name} ({nextRival.bestHeight}m)</span>
                    <strong>-{metersToNextRival}m</strong>
                  </div>
                ) : null}

                {combatAdvisory ? (
                  <div className="insight-advisory-row">
                    <span className="insight-tag">권장 스펙</span>
                    <span>
                      {combatAdvisory.recommendedBladeName} · 집중 Lv.{combatAdvisory.spec.minFocusLevel}+
                    </span>
                  </div>
                ) : showBladeNearMiss && nextUnownedBlade ? (
                  <div className="insight-advisory-row">
                    <span className="insight-tag">명검 해금</span>
                    <span>
                      {nextUnownedBlade.name}까지 {goldToNextBlade.toLocaleString()}냥
                    </span>
                  </div>
                ) : null}
              </div>
            )}

            <button
              type="button"
              className={`piggy-mini-bar ${piggyReady ? 'ready' : ''}`}
              onClick={() => (piggyReady ? openOffer('gold_small') : handleNavigate('shop'))}
            >
              <div className="piggy-mini-top">
                <span>🐷 황금 저금통 적립 중</span>
                <strong>
                  {piggyBankGold.toLocaleString()} / {PIGGY_BANK_MAX.toLocaleString()}냥
                </strong>
              </div>
              <div className="insight-track">
                <div
                  className="insight-fill piggy"
                  style={{ width: `${Math.min(100, Math.round((piggyBankGold / PIGGY_BANK_MAX) * 100))}%` }}
                />
              </div>
              <span className="piggy-mini-sub">
                {piggyReady
                  ? `지금 깨면 총 ${(2500 + piggyBankGold).toLocaleString()}냥 즉시 수령!`
                  : !piggyCanBreakToday
                    ? '오늘 개봉 완료 · 내일 다시 개봉 가능'
                    : piggyPriceDisplay?.purchasable
                      ? `2,500냥 이상 시 ${piggyPriceDisplay.label}에 개봉 가능`
                      : '2,500냥 이상 시 저금통 개봉 가능'}
              </span>
            </button>

            {hud.canRevive && !doubled && (
              <button type="button" className="result-revive-btn" onClick={handleRevive}>
                <span className="result-revive-left">
                  <RotateCcw size={16} />
                  <span>천상 도약 부활</span>
                </span>
                <span className="result-revive-cost">
                  {adEnabled
                    ? '광고 시청'
                    : freeRevivesLeft > 0
                      ? `무료 ${freeRevivesLeft}회`
                      : reviveTickets > 0
                        ? `부활권 ${reviveTickets}장`
                        : save.gold >= REVIVE_GOLD_COST
                          ? `${REVIVE_GOLD_COST}냥`
                          : '보급팩'}
                </span>
              </button>
            )}

            <button
              type="button"
              className="stamp-btn vermilion hero-play-btn"
              onClick={handleRestart}
            >
              <Swords size={18} />
              <span>다시 출격</span>
            </button>

            <div className="result-utility-grid">
              <button
                type="button"
                className="utility-tile-btn"
                onClick={() => handleNavigate('dojo')}
              >
                <Sword size={15} />
                <span>도장 수련</span>
              </button>

              {adEnabled && !doubled && doubleGoldAmount > 0 ? (
                <button
                  type="button"
                  className="utility-tile-btn accent"
                  onClick={handleDoubleGold}
                >
                  <Coins size={15} />
                  <span>보상 2배</span>
                </button>
              ) : !adEnabled && !save.adsRemoved && doubleGoldAmount > 0 ? (
                <button
                  type="button"
                  className="utility-tile-btn accent"
                  onClick={handleDoubleGold}
                >
                  <Sparkles size={15} />
                  <span>2배 축복</span>
                </button>
              ) : showStarterUpsell ? (
                <button
                  type="button"
                  className="utility-tile-btn accent"
                  onClick={() => openOffer('starter_ronin')}
                >
                  <Sparkles size={15} />
                  <span>스타터 팩</span>
                </button>
              ) : showVipUpsell ? (
                <button
                  type="button"
                  className="utility-tile-btn accent"
                  onClick={() => openOffer('climb_pass_vip')}
                >
                  <Sparkles size={15} />
                  <span>VIP +{unclaimedVipGold.toLocaleString()}</span>
                </button>
              ) : (
                <button
                  type="button"
                  className="utility-tile-btn"
                  onClick={() => handleNavigate('shop')}
                >
                  <Coins size={15} />
                  <span>상점</span>
                </button>
              )}

              <button
                type="button"
                className="utility-tile-btn"
                onClick={() => {
                  const name = save.nickname ?? '나의 검객';
                  const text = buildChallengeShareText(
                    name,
                    Math.max(save.bestHeight, hud.heightMeters),
                    Math.max(save.bestScore, hud.score),
                  );
                  void shareChallengeRecord(text, showToast);
                }}
              >
                <Share2 size={15} />
                <span>기록 공유</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
