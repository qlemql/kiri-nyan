import { ArrowLeft, Check, Coins, Crown, Gift, Lock } from 'lucide-react';
import { CLIMB_PASS_TIERS, DAILY_CHECKIN_REWARDS } from '@/constants/gameData';
import { useKiriStore } from '@/stores/useKiriStore';

const getTodayKey = (): string => {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
};

const getCycleClaimed = (streak: number, canClaimToday: boolean): number => {
  if (canClaimToday) return streak % DAILY_CHECKIN_REWARDS.length;
  if (streak === 0) return 0;
  return ((streak - 1) % DAILY_CHECKIN_REWARDS.length) + 1;
};

export const PassScreen = () => {
  const { save, goTo, claimDailyCheckIn, claimBounty, claimPassTier, openOffer } = useKiriStore();

  const canClaimToday = save.lastCheckInDate !== getTodayKey();
  const cycleClaimed = getCycleClaimed(save.dailyStreak, canClaimToday);
  const nextReward = DAILY_CHECKIN_REWARDS[save.dailyStreak % DAILY_CHECKIN_REWARDS.length];

  return (
    <>
      <header className="top-header">
        <button
          type="button"
          className="ink-icon-btn"
          onClick={() => goTo('home')}
          aria-label="뒤로 가기"
        >
          <ArrowLeft size={18} />
        </button>
        <h1 className="screen-title">임무 · 패스</h1>
        <div className="gold-pill">
          <Coins size={16} className="gold-icon" />
          <span>{save.gold.toLocaleString()}냥</span>
        </div>
      </header>

      <main className="page-scroll">
        <section className="row-card featured">
          <div>
            <span className="offer-badge">7일 출석 도장판</span>
            <div className="card-name">누적 {save.dailyStreak}일 출석</div>
            <div className="card-desc">
              {canClaimToday ? `오늘 보상: +${nextReward}냥` : '오늘 출석 보상을 수령했습니다.'}
            </div>
          </div>
          <button
            type="button"
            className="small-stamp-btn"
            disabled={!canClaimToday}
            onClick={() => claimDailyCheckIn()}
          >
            {canClaimToday ? '출석 받기' : '완료'}
          </button>
        </section>

        <div className="stamp-days-grid" aria-label="7일 출석 현황">
          {DAILY_CHECKIN_REWARDS.map((gold, idx) => {
            const done = idx < cycleClaimed;
            const next = canClaimToday && idx === cycleClaimed;
            return (
              <div
                key={idx + 1}
                className={`day-stamp ${done ? 'done' : ''} ${next ? 'next' : ''}`}
              >
                <span>{idx + 1}일</span>
                {done ? <Check size={14} /> : <Gift size={14} />}
                <span>{gold}</span>
              </div>
            );
          })}
        </div>

        <h2 className="sec-title">일일 현상금</h2>
        {save.bounties.map((b) => {
          const ready = b.progress >= b.target && !b.claimed;
          return (
            <div key={b.id} className="bounty-card">
              <div className="bounty-top">
                <span className="card-name">{b.title}</span>
                <span className="card-perk">
                  {b.progress} / {b.target}
                </span>
              </div>
              <progress className="rush-meter" value={b.progress} max={b.target} />
              <div className="bounty-top">
                <span className="card-desc">보상: {b.rewardGold}냥</span>
                <button
                  type="button"
                  className="small-stamp-btn"
                  disabled={!ready}
                  onClick={() => claimBounty(b.id)}
                >
                  {b.claimed ? '수령 완료' : ready ? '보상 받기' : '진행 중'}
                </button>
              </div>
            </div>
          );
        })}

        <div className="bounty-top">
          <h2 className="sec-title">천상 등반 패스 (최고 {save.bestHeight}m)</h2>
          {!save.passVipActive && (
            <button
              type="button"
              className="small-stamp-btn"
              onClick={() => openOffer('climb_pass_vip')}
            >
              <Crown size={13} /> VIP 해금
            </button>
          )}
        </div>

        <section className="pass-list" aria-label="천상 등반 패스 보상 목록">
          {CLIMB_PASS_TIERS.map((item) => {
            const reached = save.bestHeight >= item.requiredMeters;
            const freeClaimed = save.claimedFreePassTiers.includes(item.tier);
            const vipClaimed = save.claimedVipPassTiers.includes(item.tier);

            return (
              <div key={item.tier} className={`pass-row ${reached ? 'reached' : ''}`}>
                <div className="pass-meter-badge">{item.requiredMeters}m</div>

                <button
                  type="button"
                  className={`pass-reward-btn ${freeClaimed ? 'claimed' : ''}`}
                  disabled={!reached || freeClaimed}
                  onClick={() => claimPassTier(item.tier, 'free')}
                >
                  <span>무료</span>
                  <strong>{freeClaimed ? '완료' : `${item.freeGold}냥`}</strong>
                </button>

                <button
                  type="button"
                  className={`pass-reward-btn vip ${vipClaimed ? 'claimed' : ''}`}
                  disabled={vipClaimed || (!reached && save.passVipActive)}
                  onClick={() => claimPassTier(item.tier, 'vip')}
                >
                  <span>
                    {!save.passVipActive && <Lock size={11} />} VIP
                  </span>
                  <strong>{vipClaimed ? '완료' : item.vipLabel}</strong>
                </button>
              </div>
            );
          })}
        </section>
      </main>
    </>
  );
};
