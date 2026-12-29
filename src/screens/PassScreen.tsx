import { ArrowLeft, Award, Check, Coins, Crown, Flame, Gift, Lock, Swords } from 'lucide-react';
import {
  ACHIEVEMENTS,
  CLIMB_PASS_TIERS,
  DAILY_CHECKIN_REWARDS,
  getTodayDailyChallenge,
} from '@/constants/gameData';
import { isAdMobEnabled } from '@/services/monetization/adAdapter';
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
  const {
    save,
    goTo,
    claimDailyCheckIn,
    claimBounty,
    claimPassTier,
    startDailyChallenge,
    claimDailyChallenge,
    getAchievementProgress,
    claimAchievement,
    equipTitle,
    openOffer,
    requestRewardAd,
  } = useKiriStore();

  const adEnabled = isAdMobEnabled();
  const todayKey = getTodayKey();
  const canClaimToday = save.lastCheckInDate !== todayKey;
  const cycleClaimed = getCycleClaimed(save.dailyStreak, canClaimToday);
  const nextReward = DAILY_CHECKIN_REWARDS[save.dailyStreak % DAILY_CHECKIN_REWARDS.length];

  const challenge = getTodayDailyChallenge(todayKey);
  const dailyBest =
    save.dailyChallengeDate === todayKey ? (save.dailyChallengeBestMeters ?? 0) : 0;
  const dailyCleared = dailyBest >= challenge.targetMeters;
  const dailyClaimed =
    save.dailyChallengeDate === todayKey && Boolean(save.dailyChallengeClaimed);
  const equippedTitle = save.equippedTitle ?? '🐾 수련생 냥';
  const claimedAchievements = save.claimedAchievements ?? [];

  const unclaimedVipGold = CLIMB_PASS_TIERS.reduce((sum, item) => {
    if (
      save.bestHeight >= item.requiredMeters &&
      !save.claimedVipPassTiers.includes(item.tier)
    ) {
      return sum + item.vipGold;
    }
    return sum;
  }, 0);

  const handleDoubleChallenge = () => {
    if (!dailyCleared || dailyClaimed) return;
    requestRewardAd(
      '오늘의 시련 보상 2배',
      `짧은 광고를 시청하고 시련 보상 ${(challenge.rewardGold * 2).toLocaleString()}냥 + 수호 부적 ${challenge.rewardShieldTickets}장을 수령합니다.`,
      () => claimDailyChallenge(true),
      false,
      'daily_bounty_bonus',
    );
  };

  const handleDoubleCheckIn = () => {
    if (!canClaimToday) return;
    requestRewardAd(
      '출석 보상 2배',
      `짧은 광고를 시청하고 오늘의 출석 보상 ${(nextReward * 2).toLocaleString()}냥을 수령합니다.`,
      () => claimDailyCheckIn(true),
      false,
      'daily_bounty_bonus',
    );
  };

  const handleDoubleBounty = (id: string, title: string, rewardGold: number) => {
    requestRewardAd(
      '현상금 2배 수령',
      `짧은 광고를 시청하고 "${title}" 보상을 2배(${(rewardGold * 2).toLocaleString()}냥)로 받습니다.`,
      () => claimBounty(id, true),
      false,
      'daily_bounty_bonus',
    );
  };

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
        <section className="bounty-card featured-card" aria-label="오늘의 시련">
          <div className="bounty-top">
            <span className="offer-badge" style={{ marginBottom: 0 }}>
              <Flame size={11} style={{ verticalAlign: '-1px', marginRight: 3 }} />
              오늘의 시련
            </span>
            <span className="card-perk">
              {dailyBest} / {challenge.targetMeters}m
            </span>
          </div>
          <div>
            <div className="card-name">{challenge.name}</div>
            <div className="card-desc">{challenge.desc}</div>
          </div>
          <progress
            className="rush-meter"
            value={Math.min(dailyBest, challenge.targetMeters)}
            max={challenge.targetMeters}
          />
          <div className="bounty-top">
            <span className="card-desc">
              보상: {challenge.rewardGold}냥 + 수호 부적 {challenge.rewardShieldTickets}장
            </span>
            <div style={{ display: 'flex', gap: '6px' }}>
              {dailyClaimed ? (
                <button type="button" className="small-stamp-btn" disabled>
                  오늘 완료 ✓
                </button>
              ) : dailyCleared ? (
                <>
                  {adEnabled && (
                    <button
                      type="button"
                      className="small-stamp-btn"
                      onClick={handleDoubleChallenge}
                      style={{
                        background: 'var(--sakura)',
                        color: '#FFFFFF',
                        fontSize: '12px',
                        padding: '6px 10px',
                      }}
                    >
                      🎬 2배 받기
                    </button>
                  )}
                  <button
                    type="button"
                    className="small-stamp-btn"
                    onClick={() => claimDailyChallenge(false)}
                  >
                    보상 받기
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  className="small-stamp-btn vermilion-mini"
                  onClick={() => startDailyChallenge()}
                >
                  <Swords size={13} style={{ verticalAlign: '-2px', marginRight: 3 }} />
                  시련 도전
                </button>
              )}
            </div>
          </div>
        </section>

        <section className="row-card featured">
          <div>
            <span className="offer-badge">7일 출석 도장판</span>
            <div className="card-name">누적 {save.dailyStreak}일 출석</div>
            <div className="card-desc">
              {canClaimToday ? `오늘 보상: +${nextReward}냥` : '오늘 출석 보상을 수령했습니다.'}
            </div>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', alignItems: 'flex-end' }}>
            <button
              type="button"
              className="small-stamp-btn"
              disabled={!canClaimToday}
              onClick={() => claimDailyCheckIn()}
            >
              {canClaimToday ? '출석 받기' : '완료'}
            </button>
            {adEnabled && canClaimToday && (
              <button
                type="button"
                className="small-stamp-btn"
                onClick={handleDoubleCheckIn}
                style={{
                  background: 'var(--sakura)',
                  color: '#FFFFFF',
                  fontSize: '12px',
                  padding: '6px 10px',
                }}
              >
                🎬 2배 받기
              </button>
            )}
          </div>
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
                <div style={{ display: 'flex', gap: '6px' }}>
                  {adEnabled && ready && (
                    <button
                      type="button"
                      className="small-stamp-btn"
                      onClick={() => handleDoubleBounty(b.id, b.title, b.rewardGold)}
                      style={{
                        background: 'var(--sakura)',
                        color: '#FFFFFF',
                        fontSize: '12px',
                        padding: '6px 10px',
                      }}
                    >
                      🎬 2배 받기
                    </button>
                  )}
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

        {!save.passVipActive && unclaimedVipGold > 0 && (
          <div className="row-card featured" role="region" aria-label="VIP 패스 즉시 수령 안내">
            <div>
              <span className="offer-badge">VIP 즉시 수령</span>
              <div className="card-name">
                지금 VIP 패스 해금 시 +{unclaimedVipGold.toLocaleString()}냥 즉시 수령!
              </div>
              <div className="card-desc">달성한 모든 구간의 VIP 보상을 바로 받을 수 있습니다.</div>
            </div>
            <button
              type="button"
              className="small-stamp-btn"
              onClick={() => openOffer('climb_pass_vip')}
            >
              <Crown size={13} /> 해금
            </button>
          </div>
        )}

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

        <div className="bounty-top">
          <h2 className="sec-title">업적 &amp; 검객 칭호</h2>
          <span className="title-badge-chip current">
            <Award size={12} /> {equippedTitle}
          </span>
        </div>

        <section className="achievement-list" aria-label="업적 및 검객 칭호 목록">
          {ACHIEVEMENTS.map((ach) => {
            const rawProgress = getAchievementProgress(ach);
            const progress = Math.min(rawProgress, ach.target);
            const claimed = claimedAchievements.includes(ach.id);
            const ready = rawProgress >= ach.target && !claimed;
            const isEquipped = equippedTitle === ach.badgeTitle;

            return (
              <div
                key={ach.id}
                className={`bounty-card achievement-card ${ready ? 'ready' : ''} ${
                  claimed && isEquipped ? 'equipped' : ''
                }`}
              >
                <div className="bounty-top">
                  <span className="card-name">{ach.title}</span>
                  <span className="title-badge-chip">{ach.badgeTitle}</span>
                </div>
                <div className="card-desc">{ach.desc}</div>
                <progress className="rush-meter" value={progress} max={ach.target} />
                <div className="bounty-top">
                  <span className="card-perk">
                    {progress.toLocaleString()} / {ach.target.toLocaleString()}
                  </span>
                  {claimed ? (
                    <button
                      type="button"
                      className={`small-stamp-btn ${isEquipped ? 'equipped-title' : ''}`}
                      disabled={isEquipped}
                      onClick={() => equipTitle(ach.badgeTitle)}
                    >
                      {isEquipped ? '장착 중' : '칭호 장착'}
                    </button>
                  ) : (
                    <button
                      type="button"
                      className="small-stamp-btn"
                      disabled={!ready}
                      onClick={() => claimAchievement(ach.id)}
                    >
                      {ready ? `보상 받기 (+${ach.rewardGold}냥)` : `+${ach.rewardGold}냥`}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </section>
      </main>
    </>
  );
};
