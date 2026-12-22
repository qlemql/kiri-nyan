import { useCallback, useEffect, useRef, useState } from 'react';
import { Coins, Flame, Home, RotateCcw, Shield, Sword, Swords } from 'lucide-react';
import { BLADES, WORLD_H, WORLD_W } from '@/constants/gameData';
import { KiriSlashEngine } from '@/engine/KiriSlashEngine';
import { shouldTriggerInterstitial } from '@/services/monetization/adAdapter';
import { useKiriStore } from '@/stores/useKiriStore';
import type { PlayHudState } from '@/types';

const INIT_HUD: PlayHudState = {
  heightMeters: 0,
  score: 0,
  goldEarned: 0,
  combo: 0,
  maxCombo: 0,
  slicedCount: 0,
  bossesDefeated: 0,
  dashesLeft: 2,
  maxDashes: 2,
  fever: 0,
  isSakuraRush: false,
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
    goTo,
    recordRun,
    addGold,
    consumeActiveBoosters,
    requestRewardAd,
    showToast,
  } = useKiriStore();

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<KiriSlashEngine | null>(null);
  const recordedRef = useRef(false);
  const runBoostersRef = useRef<{ shield: boolean; headStart: boolean } | null>(null);

  const [hud, setHud] = useState<PlayHudState>(INIT_HUD);
  const [seed, setSeed] = useState(0);
  const [doubled, setDoubled] = useState(false);

  const createEngine = useCallback(() => {
    recordedRef.current = false;
    setDoubled(false);
    if (runBoostersRef.current === null) {
      runBoostersRef.current = consumeActiveBoosters();
    }
    const boosters = runBoostersRef.current;

    return new KiriSlashEngine(
      {
        blade: BLADES[save.equippedBlade],
        slashWidthBonus: save.training.slashWidth * 4,
        focusDurationSec: 2.4 + save.training.focusTime * 0.3,
        goldBonusPct: save.training.goldBonus * 15,
        hasShield: boosters.shield,
        hasHeadStart: boosters.headStart,
      },
      {
        onHud: (next) => setHud(next),
        onGameOver: (finalHud) => {
          if (!recordedRef.current) {
            recordedRef.current = true;
            recordRun(finalHud);
          }
        },
      },
    );
  }, [
    save.equippedBlade,
    save.training.focusTime,
    save.training.goldBonus,
    save.training.slashWidth,
    consumeActiveBoosters,
    recordRun,
  ]);

  useEffect(() => {
    const engine = createEngine();
    engineRef.current = engine;

    let rafId = 0;
    let lastTs = performance.now();

    const tick = (now: number) => {
      const dt = (now - lastTs) / 1000;
      lastTs = now;

      engine.update(dt);

      const canvas = canvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext('2d');
        if (ctx) {
          const dpr = Math.min(window.devicePixelRatio || 1, 2);
          const w = Math.round(WORLD_W * dpr);
          const h = Math.round(WORLD_H * dpr);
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
    return () => window.cancelAnimationFrame(rafId);
  }, [createEngine, seed]);

  const toCanvasPoint = (clientX: number, clientY: number): { x: number; y: number } => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: WORLD_W / 2, y: WORLD_H / 2 };
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((clientX - rect.left) / rect.width) * WORLD_W,
      y: ((clientY - rect.top) / rect.height) * WORLD_H,
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    const pt = toCanvasPoint(e.clientX, e.clientY);
    engineRef.current?.beginAim(pt.x, pt.y);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const pt = toCanvasPoint(e.clientX, e.clientY);
    engineRef.current?.updateAim(pt.x, pt.y);
  };

  const handlePointerUp = () => {
    engineRef.current?.releaseSlash();
  };

  const handleRestart = () => {
    runBoostersRef.current = null;
    const latest = useKiriStore.getState().save;
    if (
      shouldTriggerInterstitial(
        latest.adsRemoved,
        latest.totalRuns,
        latest.runsSinceInterstitial,
      )
    ) {
      requestRewardAd(
        '잠시 휴식',
        '광고 완전 제거 상품으로 전면 광고를 영구 제외할 수 있습니다.',
        () => setSeed((s) => s + 1),
        true,
      );
    } else {
      setSeed((s) => s + 1);
    }
  };

  const handleRevive = () => {
    requestRewardAd(
      '천상 도약 부활',
      '3초간 무적 상태의 벚꽃 질주로 즉시 복귀합니다.',
      () => {
        recordedRef.current = false;
        engineRef.current?.revive();
      },
    );
  };

  const handleDoubleGold = () => {
    if (doubled || hud.goldEarned <= 0) return;
    requestRewardAd(
      '냥 2배 보너스',
      `이번 출격에서 획득한 ${hud.goldEarned}냥을 한 번 더 지급합니다.`,
      () => {
        addGold(hud.goldEarned);
        setDoubled(true);
        showToast(`보너스 +${hud.goldEarned}냥 추가 지급`);
      },
    );
  };

  return (
    <div className="play-stage">
      <header className="play-hud">
        <div className="hud-bar-row">
          <button
            type="button"
            className="ink-icon-btn"
            onClick={() => goTo('home')}
            aria-label="홈으로 돌아가기"
          >
            <Home size={18} />
          </button>

          <div className="hud-tag">{hud.heightMeters}m</div>
          <div className="hud-tag">{hud.score.toLocaleString()}</div>
          <div className="hud-tag">
            <Coins size={15} className="gold-icon" />
            <span>{hud.goldEarned}</span>
          </div>
        </div>

        <div className="rush-bar-row">
          <span className="rush-label">{hud.isSakuraRush ? '🌸 무적 질주!' : '🌸 벚꽃 기운'}</span>
          <progress className="rush-meter" value={hud.fever} max={100} aria-label="벚꽃 기운" />
          {hud.shieldActive && (
            <span className="hud-tag shield">
              <Shield size={13} />
              <span>수호</span>
            </span>
          )}
          {hud.combo >= 2 && (
            <span className="hud-tag combo">
              <Flame size={14} />
              <span>{hud.combo}연</span>
            </span>
          )}
        </div>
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

      {!hud.started && !hud.gameOver && (
        <div className="guide-bubble">등불 쪽으로 꾹 눌렀다 떼면 싹둑!</div>
      )}

      {hud.gameOver && (
        <div className="overlay-bg" role="dialog" aria-modal="true" aria-label="출격 결과">
          <div className="scroll-modal">
            <div className="modal-heading">
              {hud.deathReason === 'spike' ? '가시에 부딪혔어요!' : '붉은 안개에 닿았어요!'}
            </div>
            <p className="card-desc">
              최고 {hud.heightMeters}m 도달 · {hud.slicedCount}회 일섬
              {hud.bossesDefeated > 0 ? ` · 요괴 달마 ${hud.bossesDefeated}격파` : ''}
            </p>

            <div className="stat-pair">
              <div className="stat-box">
                <span className="stat-box-label">점수</span>
                <span className="stat-box-val">{hud.score.toLocaleString()}</span>
              </div>
              <div className="stat-box">
                <span className="stat-box-label">획득 냥</span>
                <span className="stat-box-val">
                  +{(doubled ? hud.goldEarned * 2 : hud.goldEarned).toLocaleString()}냥
                </span>
              </div>
            </div>

            {hud.canRevive && (
              <button type="button" className="stamp-btn sakura" onClick={handleRevive}>
                <RotateCcw size={17} />
                <span>천상 도약 부활 (무료)</span>
              </button>
            )}

            {!doubled && hud.goldEarned > 0 && (
              <button type="button" className="stamp-btn gold" onClick={handleDoubleGold}>
                <Coins size={17} />
                <span>냥 2배 수령 (+{hud.goldEarned}냥)</span>
              </button>
            )}

            <button
              type="button"
              className="stamp-btn vermilion"
              onClick={handleRestart}
            >
              <Swords size={19} />
              <span>다시 출격</span>
            </button>

            <button type="button" className="stamp-btn paper" onClick={() => goTo('dojo')}>
              <Sword size={16} />
              <span>도장 수련</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
