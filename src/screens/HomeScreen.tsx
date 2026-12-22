import {
  Award,
  Coins,
  Shield,
  Sparkles,
  Store,
  Sword,
  Swords,
  Vibrate,
  VibrateOff,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { BLADES, CLIMB_PASS_TIERS, PRE_RUN_BOOSTERS } from '@/constants/gameData';
import { useKiriStore } from '@/stores/useKiriStore';
import type { PreRunBoosterId } from '@/types';

const getTodayKey = (): string => {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
};

export const HomeScreen = () => {
  const {
    save,
    goTo,
    toggleSound,
    toggleHaptics,
    togglePreRunBooster,
    grantPreRunBoosterFree,
    requestRewardAd,
  } = useKiriStore();
  const blade = BLADES[save.equippedBlade];

  const hasPassAlert =
    save.lastCheckInDate !== getTodayKey() ||
    save.bounties.some((b) => !b.claimed && b.progress >= b.target) ||
    CLIMB_PASS_TIERS.some(
      (t) => save.bestHeight >= t.requiredMeters && !save.claimedFreePassTiers.includes(t.tier),
    );

  const handleBoosterClick = (id: PreRunBoosterId) => {
    const ok = togglePreRunBooster(id);
    if (!ok) {
      const meta = PRE_RUN_BOOSTERS[id];
      requestRewardAd(
        `무료 ${meta.name} 장착`,
        `금화가 부족할 땐 짧은 광고로 ${meta.name}을 무료 장착해요!`,
        () => grantPreRunBoosterFree(id),
      );
    }
  };

  return (
    <>
      <header className="top-header">
        <button
          type="button"
          className="gold-pill"
          onClick={() => goTo('shop')}
          aria-label="상점으로 이동"
        >
          <Coins size={17} className="gold-icon" />
          <span>{save.gold.toLocaleString()}냥</span>
        </button>

        <div className="header-btns">
          <button
            type="button"
            className={`ink-icon-btn ${save.soundOn ? '' : 'muted'}`}
            onClick={toggleSound}
            aria-label={save.soundOn ? '소리 끄기' : '소리 켜기'}
          >
            {save.soundOn ? <Volume2 size={18} /> : <VolumeX size={18} />}
          </button>
          <button
            type="button"
            className={`ink-icon-btn ${save.hapticsOn ? '' : 'muted'}`}
            onClick={toggleHaptics}
            aria-label={save.hapticsOn ? '진동 끄기' : '진동 켜기'}
          >
            {save.hapticsOn ? <Vibrate size={18} /> : <VibrateOff size={18} />}
          </button>
        </div>
      </header>

      <main className="home-main">
        <section className="home-emblem">
          <div className="sun-crest" aria-hidden="true">
            <svg width="86" height="86" viewBox="0 0 100 100">
              <path
                d="M22 44 L18 16 L42 32 M78 44 L82 16 L58 32"
                fill="#FFFFFF"
                stroke="#1E1B18"
                strokeWidth="5"
                strokeLinejoin="round"
              />
              <circle cx="50" cy="54" r="30" fill="#FFFFFF" stroke="#1E1B18" strokeWidth="5" />
              <rect x="22" y="34" width="56" height="9" rx="3" fill={blade.scarfColor} />
              <circle cx="39" cy="55" r="4.2" fill="#1E1B18" />
              <circle cx="61" cy="55" r="4.2" fill="#1E1B18" />
              <path
                d="M44 65 Q50 71 56 65"
                fill="none"
                stroke="#1E1B18"
                strokeWidth="3.5"
                strokeLinecap="round"
              />
            </svg>
          </div>

          <h1 className="hero-title">일섬! 벚꽃 냥</h1>
          <p className="hero-sub">꾹 눌러 슬로우 조준 · 손 떼면 공중 연쇄 일섬!</p>

          <div className="record-strip">
            <span className="record-chip">최고 고도 {save.bestHeight}m</span>
            <span className="record-chip">최고 {save.bestScore.toLocaleString()}점</span>
          </div>
        </section>

        <section className="home-cta-group">
          <div className="booster-toggle-row" aria-label="출격 전 축복 선택">
            <button
              type="button"
              className={`pre-booster-chip ${save.activeBoosters.shield ? 'active' : ''}`}
              onClick={() => handleBoosterClick('shield')}
            >
              <Shield size={15} />
              <span>
                {save.activeBoosters.shield
                  ? '수호 부적 ON'
                  : `수호 부적 ${PRE_RUN_BOOSTERS.shield.goldCost}냥`}
              </span>
            </button>

            <button
              type="button"
              className={`pre-booster-chip ${save.activeBoosters.headStart ? 'active' : ''}`}
              onClick={() => handleBoosterClick('headStart')}
            >
              <Sparkles size={15} />
              <span>
                {save.activeBoosters.headStart
                  ? '천상 출발 ON'
                  : `천상 출발 ${PRE_RUN_BOOSTERS.headStart.goldCost}냥`}
              </span>
            </button>
          </div>

          <button
            type="button"
            className="stamp-btn vermilion"
            onClick={() => goTo('play')}
          >
            <Swords size={22} />
            <span>바로 출격</span>
          </button>

          <div className="three-col-row">
            <button
              type="button"
              className="stamp-btn paper compact"
              onClick={() => goTo('dojo')}
            >
              <Sword size={17} />
              <span>도장</span>
            </button>

            <button
              type="button"
              className="stamp-btn paper compact has-badge"
              onClick={() => goTo('pass')}
            >
              <Award size={17} />
              <span>임무·패스</span>
              {hasPassAlert && <span className="alert-dot" />}
            </button>

            <button
              type="button"
              className="stamp-btn paper compact"
              onClick={() => goTo('shop')}
            >
              <Store size={17} />
              <span>상점</span>
            </button>
          </div>
        </section>
      </main>
    </>
  );
};
