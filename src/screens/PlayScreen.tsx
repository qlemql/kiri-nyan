import { useCallback, useEffect, useRef, useState } from 'react';
import {
  BookOpen,
  Coins,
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
  getAltitudeGoldMultiplier,
  getLeagueForHeight,
  getTodayDailyChallenge,
  getZoneCombatAdvisory,
  REVIVE_GOLD_COST,
  RIVAL_LEADERBOARD,
  WORLD_H,
  WORLD_W,
} from '@/constants/gameData';
import { getAltitudeZone } from '@/engine/inkArtRenderer';
import { KiriSlashEngine } from '@/engine/KiriSlashEngine';
import { trackReviveUsed, trackRunStart } from '@/services/analytics/analytics';
import { slashAudio } from '@/services/audio/slashAudio';
import { isAdMobEnabled, shouldTriggerInterstitial } from '@/services/monetization/adAdapter';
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

    if (runBoostersRef.current === null) {
      runBoostersRef.current = consumeActiveBoosters();
    }
    if (runBladeRef.current === null) {
      const trial = consumeTrialBlade();
      runBladeRef.current = trial ?? save.equippedBlade;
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

    const skinId = save.equippedSkin ?? 'classic';
    const skinBonusGoldPct = CAT_SKINS[skinId]?.bonusGoldPct ?? 0;
    const latestSave = useKiriStore.getState().save;
    const currentBestHeight = latestSave.bestHeight;
    const isChallengeRun = useKiriStore.getState().activeDailyChallenge;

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
        slashWidthBonus: save.training.slashWidth * 4,
        focusDurationSec: 2.4 + save.training.focusTime * 0.3,
        goldBonusPct: save.training.goldBonus * 15 + skinBonusGoldPct,
        hasShield: boosters.shield,
        hasHeadStart: boosters.headStart,
        worldHeight: initialWorldH,
        bestHeight: currentBestHeight,
        challengeModifier: isChallengeRun ? getTodayDailyChallenge().modifier : undefined,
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
  }, [
    save.equippedBlade,
    save.equippedSkin,
    save.training.focusTime,
    save.training.goldBonus,
    save.training.slashWidth,
    activeDailyChallenge,
    consumeActiveBoosters,
    consumeTrialBlade,
  ]);

  const pauseGame = useCallback(() => {
    activePointerIdRef.current = null;
    setPaused(true);
    engineRef.current?.setPaused(true);
    slashAudio.stopBgm();
  }, []);

  const resumeGame = useCallback(() => {
    setPaused(false);
    engineRef.current?.setPaused(false);
    const latest = useKiriStore.getState().save;
    if (latest.soundOn && (latest.bgmOn ?? true) && !hudRef.current.gameOver) {
      slashAudio.startBgm();
    }
  }, []);

  useEffect(() => {
    const handleBackground = () => {
      if (hudRef.current.started && !hudRef.current.gameOver) {
        pauseGame();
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
    const shouldPlayBgm = save.soundOn && (save.bgmOn ?? true) && !paused && !hud.gameOver;
    if (shouldPlayBgm) {
      slashAudio.startBgm();
    } else {
      slashAudio.stopBgm();
    }
  }, [save.soundOn, save.bgmOn, paused, hud.gameOver, seed]);

  useEffect(() => {
    slashAudio.setBgmRush(hud.isSakuraRush);
  }, [hud.isSakuraRush]);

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
    return {
      x: ((clientX - rect.left) / rect.width) * WORLD_W,
      y: ((clientY - rect.top) / rect.height) * worldH,
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (paused || activePointerIdRef.current !== null) return;
    activePointerIdRef.current = e.pointerId;
    e.currentTarget.setPointerCapture(e.pointerId);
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
    commitRunIfNeeded();
    requestRewardAd(
      '냥 2배 보너스',
      `이번 출격에서 획득한 ${doubleGoldAmount}냥을 한 번 더 지급합니다.`,
      () => {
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
  const isNewRecord = hud.heightMeters > 0 && hud.heightMeters >= save.bestHeight;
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

  const projectedGold = recordedRef.current ? save.gold : save.gold + doubleGoldAmount;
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

  return (
    <div className="play-stage">
      <header className="play-hud">
        <div className="hud-bar-row">
          <button
            type="button"
            className="hud-pause-btn"
            onClick={pauseGame}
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
        </div>

        {(hud.isSakuraRush || hud.combo >= 2) && (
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
          </div>
        )}
      </header>

      <canvas
        ref={canvasRef}
        className="slash-canvas"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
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
        <div className="overlay-bg" role="dialog" aria-modal="true" aria-label="일시정지">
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

      {hud.gameOver && showGameOverModal && (
        <div className="overlay-bg" role="dialog" aria-modal="true" aria-label="출격 결과">
          <div className="scroll-modal result-modal">
            <div className="result-hero-banner">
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
                <span className="stat-box-label">점수</span>
                <span className="result-metric-val">{hud.score.toLocaleString()}</span>
              </div>
              <div className="result-metric-cell">
                <span className="stat-box-label">최대 연쇄</span>
                <span className="result-metric-val">{hud.maxCombo}연</span>
              </div>
              <div className="result-metric-cell">
                <span className="stat-box-label">
                  획득 냥{save.adsRemoved ? ' ×2' : ''}
                </span>
                <span className="result-metric-val gold">
                  +{(doubled ? baseGoldWithPerks + doubleGoldAmount : baseGoldWithPerks).toLocaleString()}
                </span>
              </div>
            </div>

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

            {hud.canRevive && (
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
