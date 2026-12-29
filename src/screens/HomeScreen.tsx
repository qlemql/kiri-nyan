import {
  Award,
  Coins,
  Flame,
  HelpCircle,
  Settings,
  Shield,
  Sparkles,
  Store,
  Sword,
  Swords,
  Trophy,
} from 'lucide-react';
import { SamuraiCatPortrait } from '@/components/SamuraiCatPortrait';
import {
  BLADES,
  CAT_SKINS,
  getLeagueForHeight,
  getTodayDailyChallenge,
  IDLE_MIN_GOLD,
  PRE_RUN_BOOSTERS,
} from '@/constants/gameData';
import { isAdMobEnabled } from '@/services/monetization/adAdapter';
import { STARTER_OFFER_WINDOW_MS, useKiriStore } from '@/stores/useKiriStore';
import type { PreRunBoosterId } from '@/types';

const getTodayKey = (): string => {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
};

const formatRemainingHours = (remainingMs: number): string => {
  const totalMinutes = Math.max(0, Math.floor(remainingMs / 60_000));
  const hours = Math.floor(totalMinutes / 60);
  const mins = totalMinutes % 60;
  if (hours > 0) {
    return `${hours}시간 ${String(mins).padStart(2, '0')}분`;
  }
  return `${mins}분`;
};

const AMBIENT_PETALS = [
  { left: '10%', delay: '0s', duration: '9s', size: 10 },
  { left: '26%', delay: '-3s', duration: '11s', size: 8 },
  { left: '44%', delay: '-6s', duration: '10s', size: 11 },
  { left: '68%', delay: '-1.5s', duration: '12s', size: 9 },
  { left: '84%', delay: '-4.5s', duration: '9.5s', size: 10 },
  { left: '92%', delay: '-7.5s', duration: '11.5s', size: 7 },
] as const;

export const HomeScreen = () => {
  const {
    save,
    trialBladeId,
    starterOfferFirstSeenAt,
    goTo,
    openOffer,
    setSettingsOpen,
    setTutorialOpen,
    setRankingOpen,
    togglePreRunBooster,
    grantPreRunBoosterFree,
    requestRewardAd,
    getPendingIdleGold,
    claimIdleGold,
    startDailyChallenge,
    claimDailyChallenge,
    getUnclaimedPassAndAchievementCount,
  } = useKiriStore();

  const skin = CAT_SKINS[save.equippedSkin ?? 'classic'];
  const shieldTickets = save.consumables?.shield ?? 0;
  const headStartTickets = save.consumables?.headStart ?? 0;
  const equippedTitle = save.equippedTitle ?? '🐾 수련생 냥';

  const todayKey = getTodayKey();
  const dailyChallenge = getTodayDailyChallenge(todayKey);
  const dailyBestMeters =
    save.dailyChallengeDate === todayKey ? (save.dailyChallengeBestMeters ?? 0) : 0;
  const dailyChallengeCleared = dailyBestMeters >= dailyChallenge.targetMeters;
  const dailyChallengeClaimed =
    save.dailyChallengeDate === todayKey && Boolean(save.dailyChallengeClaimed);

  const pendingIdle = getPendingIdleGold();
  const showIdleReward = pendingIdle.gold >= IDLE_MIN_GOLD;

  const unclaimedPassCount = getUnclaimedPassAndAchievementCount();
  const league = getLeagueForHeight(save.bestHeight);

  const starterRemainingMs =
    starterOfferFirstSeenAt !== null
      ? starterOfferFirstSeenAt + STARTER_OFFER_WINDOW_MS - Date.now()
      : STARTER_OFFER_WINDOW_MS;
  const showStarterBanner =
    save.totalRuns >= 2 && !save.starterBought && starterRemainingMs > 0;

  const adEnabled = isAdMobEnabled();
  const handleDoubleIdleGold = () => {
    if (!showIdleReward) return;
    if (!adEnabled) {
      openOffer('remove_ads');
      return;
    }
    requestRewardAd(
      '도장 수련 2배 보너스',
      `짧은 광고를 시청하고 오프라인 수련 보따리 +${(pendingIdle.gold * 2).toLocaleString()}냥을 수령해요!`,
      () => claimIdleGold(true),
      false,
      'daily_bounty_bonus',
    );
  };

  const requestFreeBoosterAd = (id: PreRunBoosterId) => {
    if (!adEnabled) {
      goTo('shop');
      return;
    }
    const meta = PRE_RUN_BOOSTERS[id];
    const placement = id === 'shield' ? 'booster_shield' : 'booster_head_start';
    requestRewardAd(
      `무료 ${meta.name} 장착`,
      `짧은 광고를 시청하고 ${meta.name}을 무료 장착해요!`,
      () => grantPreRunBoosterFree(id),
      false,
      placement,
    );
  };

  const handleBoosterClick = (id: PreRunBoosterId) => {
    const ok = togglePreRunBooster(id);
    if (!ok) {
      if (adEnabled) {
        requestFreeBoosterAd(id);
      } else {
        goTo('shop');
      }
    }
  };

  return (
    <div className="home-scene">
      {/* 살아 숨 쉬는 수묵 산수화 & 벚꽃잎 배경 */}
      <div className="home-backdrop" aria-hidden="true">
        <div className="home-sun-halo" />
        <svg className="home-mountains" viewBox="0 0 420 220" preserveAspectRatio="none">
          <path
            d="M0 220 L0 120 Q105 42 225 112 Q325 56 420 104 L420 220 Z"
            fill="rgba(74, 67, 60, 0.055)"
          />
          <path
            d="M0 220 L0 156 Q130 92 260 148 Q350 108 420 142 L420 220 Z"
            fill="rgba(74, 67, 60, 0.085)"
          />
        </svg>
        {AMBIENT_PETALS.map((p, idx) => (
          <span
            key={idx}
            className="home-petal"
            style={{
              left: p.left,
              width: `${p.size}px`,
              height: `${Math.round(p.size * 0.6)}px`,
              animationDelay: p.delay,
              animationDuration: p.duration,
            }}
          />
        ))}
      </div>

      <header className="top-header home-header">
        <button
          type="button"
          className="gold-pill glass"
          onClick={() => goTo('shop')}
          aria-label="상점으로 이동"
        >
          <Coins size={16} className="gold-icon" />
          <span>{save.gold.toLocaleString()}냥</span>
        </button>

        <div className="header-btns">
          <button
            type="button"
            className="ink-icon-btn glass-circle"
            onClick={() => setRankingOpen(true)}
            aria-label="랭킹"
          >
            <Trophy size={16} />
          </button>
          <button
            type="button"
            className="ink-icon-btn glass-circle"
            onClick={() => setTutorialOpen(true)}
            aria-label="게임 가이드"
          >
            <HelpCircle size={16} />
          </button>
          <button
            type="button"
            className="ink-icon-btn glass-circle"
            onClick={() => setSettingsOpen(true)}
            aria-label="설정"
          >
            <Settings size={16} />
          </button>
        </div>
      </header>

      <main className="home-main">
        <section className="home-hero-block">
          <div className="hero-medallion-wrap">
            <div className="hero-medallion">
              <SamuraiCatPortrait
                skinId={save.equippedSkin ?? 'classic'}
                bladeId={trialBladeId ?? save.equippedBlade}
                size={104}
                animated
              />
            </div>
            {skin.id !== 'classic' && (
              <span className="hero-skin-tag">{skin.name}</span>
            )}
          </div>

          <button
            type="button"
            className="title-stamp-pill"
            onClick={() => goTo('pass')}
            aria-label={`장착 중인 칭호 ${equippedTitle}, 업적 및 칭호 보기로 이동`}
          >
            <span>{equippedTitle}</span>
            <span className="title-stamp-arrow" aria-hidden="true">›</span>
          </button>

          <h1 className="hero-title">일섬! 벚꽃 냥</h1>
          <p className="hero-sub">꾹 눌러 슬로우 조준 · 손 떼면 공중 연쇄 일섬</p>

          <button
            type="button"
            className="hero-record-bar"
            onClick={() => setRankingOpen(true)}
            aria-label="리그 랭킹 열기"
          >
            <span className="hero-record-league">{league.badge}</span>
            <span className="hero-record-sep" aria-hidden="true" />
            <span>{save.bestHeight}m</span>
            <span className="hero-record-sep" aria-hidden="true" />
            <span className="hero-record-score">{save.bestScore.toLocaleString()}점</span>
            <span className="title-stamp-arrow" aria-hidden="true">›</span>
          </button>

          {trialBladeId && (
            <div className="hero-trial-chip">
              1판 체험 장착: {BLADES[trialBladeId].name}
            </div>
          )}
        </section>

        <section className="home-feed-stack">
          {showIdleReward && (
            <div className="lobby-card accent-gold" role="region" aria-label="오프라인 도장 수련 보따리">
              <div className="lobby-card-copy">
                <div className="lobby-card-title">
                  도장 수련 보따리{save.adsRemoved ? ' · ✨ 2배 축복' : ''}
                </div>
                <div className="lobby-card-sub">
                  +{(save.adsRemoved ? pendingIdle.gold * 2 : pendingIdle.gold).toLocaleString()}냥 수령 가능
                </div>
              </div>
              <div className="idle-reward-actions">
                <button
                  type="button"
                  className="mini-pill-btn gold"
                  onClick={() => claimIdleGold(false)}
                >
                  {save.adsRemoved ? '2배 받기' : '받기'}
                </button>
                {!save.adsRemoved && (
                  <button
                    type="button"
                    className="mini-pill-btn sakura"
                    onClick={handleDoubleIdleGold}
                  >
                    {adEnabled ? '2배' : '✨ 2배 축복'}
                  </button>
                )}
              </div>
            </div>
          )}

          <div className="lobby-card accent-vermilion" role="region" aria-label="오늘의 시련">
            <div className="lobby-card-copy">
              <div className="lobby-card-title">
                <Flame size={13} color="var(--vermilion)" />
                <span>오늘의 시련 · {dailyChallenge.name}</span>
              </div>
              <div className="lobby-card-sub">
                {dailyChallenge.targetMeters}m 돌파 → {dailyChallenge.rewardGold}냥 + 수호부적
              </div>
            </div>
            {dailyChallengeClaimed ? (
              <span className="mini-pill-btn done">완료 ✓</span>
            ) : dailyChallengeCleared ? (
              <button
                type="button"
                className="mini-pill-btn gold"
                onClick={() => claimDailyChallenge(false)}
              >
                보상 받기
              </button>
            ) : (
              <button
                type="button"
                className="mini-pill-btn vermilion"
                onClick={() => startDailyChallenge()}
              >
                도전
              </button>
            )}
          </div>

          {showStarterBanner && (
            <button
              type="button"
              className="lobby-card accent-sakura clickable-card"
              onClick={() => openOffer('starter_ronin')}
            >
              <div className="lobby-card-copy">
                <div className="lobby-card-title">초심자 낭인 패키지 · 80% 할인</div>
                <div className="lobby-card-sub">황금 천룡도 + 2,500냥 + 부활권 3장</div>
              </div>
              <span className="lobby-timer-pill">{formatRemainingHours(starterRemainingMs)}</span>
            </button>
          )}
        </section>

        <section className="home-bottom-dock-wrap">
          <div className="booster-toggle-row" aria-label="출격 전 축복 선택">
            <div className={`booster-pill-card ${save.activeBoosters.shield ? 'active' : ''}`}>
              <button
                type="button"
                className="booster-main-tap"
                onClick={() => handleBoosterClick('shield')}
              >
                <Shield size={15} />
                <span className="booster-label-col">
                  <span className="booster-name">
                    {save.activeBoosters.shield ? '수호 부적 ON' : '수호 부적'}
                  </span>
                  <span className="booster-cost">
                    {save.activeBoosters.shield
                      ? '장착됨'
                      : shieldTickets > 0
                        ? `보유 ${shieldTickets}장`
                        : `${PRE_RUN_BOOSTERS.shield.goldCost}냥`}
                  </span>
                </span>
              </button>
              {adEnabled && !save.activeBoosters.shield && (
                <button
                  type="button"
                  className="booster-free-chip"
                  onClick={() => requestFreeBoosterAd('shield')}
                >
                  무료
                </button>
              )}
            </div>

            <div className={`booster-pill-card ${save.activeBoosters.headStart ? 'active' : ''}`}>
              <button
                type="button"
                className="booster-main-tap"
                onClick={() => handleBoosterClick('headStart')}
              >
                <Sparkles size={15} />
                <span className="booster-label-col">
                  <span className="booster-name">
                    {save.activeBoosters.headStart ? '천상 출발 ON' : '천상 출발'}
                  </span>
                  <span className="booster-cost">
                    {save.activeBoosters.headStart
                      ? '장착됨'
                      : headStartTickets > 0
                        ? `보유 ${headStartTickets}장`
                        : `${PRE_RUN_BOOSTERS.headStart.goldCost}냥`}
                  </span>
                </span>
              </button>
              {adEnabled && !save.activeBoosters.headStart && (
                <button
                  type="button"
                  className="booster-free-chip"
                  onClick={() => requestFreeBoosterAd('headStart')}
                >
                  무료
                </button>
              )}
            </div>
          </div>

          <button
            type="button"
            className="stamp-btn vermilion hero-play-btn"
            onClick={() => goTo('play')}
          >
            <Swords size={21} />
            <span>바로 출격</span>
          </button>

          <nav className="bottom-glass-dock" aria-label="하단 메뉴">
            <button
              type="button"
              className="dock-tab-btn"
              onClick={() => goTo('dojo')}
            >
              <Sword size={18} />
              <span>도장</span>
            </button>

            <button
              type="button"
              className="dock-tab-btn has-badge"
              onClick={() => goTo('pass')}
            >
              <Award size={18} />
              <span>임무·패스</span>
              {unclaimedPassCount > 0 && (
                <span
                  className="alert-count-badge dock-badge"
                  aria-label={`미수령 보상 ${unclaimedPassCount}개`}
                >
                  {unclaimedPassCount > 9 ? '9+' : unclaimedPassCount}
                </span>
              )}
            </button>

            <button
              type="button"
              className="dock-tab-btn"
              onClick={() => goTo('shop')}
            >
              <Store size={18} />
              <span>상점</span>
            </button>
          </nav>
        </section>
      </main>
    </div>
  );
};
