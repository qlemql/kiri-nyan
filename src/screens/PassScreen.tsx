import { useState } from 'react';
import { ArrowLeft, Award, Check, ChevronDown, ChevronUp, Crown, Flame, Gift, Lock, Swords } from 'lucide-react';
import { GoldPill } from '@/components/GoldPill';
import { SubScreenNav } from '@/components/SubScreenNav';
import {
  ACHIEVEMENTS,
  CLIMB_PASS_TIERS,
  DAILY_CHECKIN_REWARDS,
  getTodayDailyChallenge,
  NEWCOMER_GRAND_REWARD_GOLD,
  NEWCOMER_JOURNEY_STEPS,
} from '@/constants/gameData';
import { isAdMobEnabled } from '@/services/monetization/adAdapter';
import { slashAudio } from '@/services/audio/slashAudio';
import { useKiriStore } from '@/stores/useKiriStore';

type PassTab = 'daily' | 'pass' | 'achievements';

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
    getNewcomerStepProgress,
    claimNewcomerStep,
    claimAllReadyNewcomerSteps,
    claimNewcomerGrandPrize,
    claimAllReadyPassTiers,
    claimAllReadyAchievements,
    equipTitle,
    openOffer,
    requestRewardAd,
  } = useKiriStore();

  const [activeTab, setActiveTab] = useState<PassTab>('daily');
  const [roadmapOpen, setRoadmapOpen] = useState(true);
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
  const claimedNewcomer = save.claimedNewcomerSteps ?? [];
  const newcomerDoneCount = NEWCOMER_JOURNEY_STEPS.filter((s) =>
    claimedNewcomer.includes(s.id),
  ).length;
  const newcomerAllClaimed = newcomerDoneCount === NEWCOMER_JOURNEY_STEPS.length;
  const showNewcomerCard = !save.newcomerGrandClaimed;

  const readyNewcomerSteps = NEWCOMER_JOURNEY_STEPS.filter(
    (s) => !claimedNewcomer.includes(s.id) && getNewcomerStepProgress(s) >= s.target,
  );
  const readyNewcomerCount = readyNewcomerSteps.length;

  const dailyClaimableCount =
    (canClaimToday ? 1 : 0) +
    (dailyCleared && !dailyClaimed ? 1 : 0) +
    save.bounties.filter((b) => !b.claimed && b.progress >= b.target).length +
    readyNewcomerCount +
    (showNewcomerCard && newcomerAllClaimed ? 1 : 0);

  const passClaimableGold = CLIMB_PASS_TIERS.reduce((sum, t) => {
    if (save.bestHeight < t.requiredMeters) return sum;
    return (
      sum +
      (save.claimedFreePassTiers.includes(t.tier) ? 0 : t.freeGold) +
      (save.passVipActive && !save.claimedVipPassTiers.includes(t.tier) ? t.vipGold : 0)
    );
  }, 0);

  const passClaimableCount = CLIMB_PASS_TIERS.reduce((sum, t) => {
    if (save.bestHeight < t.requiredMeters) return sum;
    return (
      sum +
      (save.claimedFreePassTiers.includes(t.tier) ? 0 : 1) +
      (save.passVipActive && !save.claimedVipPassTiers.includes(t.tier) ? 1 : 0)
    );
  }, 0);

  const readyAchievements = ACHIEVEMENTS.filter(
    (ach) => !claimedAchievements.includes(ach.id) && getAchievementProgress(ach) >= ach.target,
  );
  const achClaimableCount = readyAchievements.length;
  const achClaimableGold = readyAchievements.reduce((s, a) => s + a.rewardGold, 0);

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
        <GoldPill gold={save.gold} />
      </header>

      <div className="segmented-tabs" role="tablist" aria-label="임무 및 패스 메뉴">
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'daily'}
          className={`segmented-tab ${activeTab === 'daily' ? 'active' : ''}`}
          onClick={() => {
            slashAudio.playUiTap();
            setActiveTab('daily');
          }}
        >
          <span>일일·출정</span>
          {dailyClaimableCount > 0 && (
            <span className="tab-count-pill" aria-hidden="true">
              {dailyClaimableCount > 9 ? '9+' : dailyClaimableCount}
            </span>
          )}
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'pass'}
          className={`segmented-tab ${activeTab === 'pass' ? 'active' : ''}`}
          onClick={() => {
            slashAudio.playUiTap();
            setActiveTab('pass');
          }}
        >
          <span>등반 패스</span>
          {passClaimableCount > 0 && (
            <span className="tab-count-pill" aria-hidden="true">
              {passClaimableCount}
            </span>
          )}
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'achievements'}
          className={`segmented-tab ${activeTab === 'achievements' ? 'active' : ''}`}
          onClick={() => {
            slashAudio.playUiTap();
            setActiveTab('achievements');
          }}
        >
          <span>업적·칭호</span>
          {achClaimableCount > 0 && (
            <span className="tab-count-pill" aria-hidden="true">
              {achClaimableCount}
            </span>
          )}
        </button>
      </div>

      <main className="page-scroll page-enter">
        {activeTab === 'daily' && showNewcomerCard && (
          <section className="newcomer-card" aria-label="신입 검객 7단계 출정 로드맵">
            <div className="bounty-top">
              <span className="offer-badge" style={{ marginBottom: 0 }}>
                신입 출정 로드맵 ({newcomerDoneCount}/{NEWCOMER_JOURNEY_STEPS.length})
              </span>
              <button
                type="button"
                className="roadmap-toggle-btn"
                onClick={() => setRoadmapOpen((o) => !o)}
              >
                <span>{roadmapOpen ? '접기' : '펼치기'}</span>
                {roadmapOpen ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
              </button>
            </div>
            <div className="card-perk" style={{ textAlign: 'left' }}>
              완주 보상: 🪶 불사조 깃털 + {NEWCOMER_GRAND_REWARD_GOLD.toLocaleString()}냥
            </div>
            <div className="pity-track">
              <div
                className="pity-fill piggy"
                style={{ width: `${Math.round((newcomerDoneCount / NEWCOMER_JOURNEY_STEPS.length) * 100)}%` }}
              />
            </div>
            {readyNewcomerCount >= 2 && (
              <button
                type="button"
                className="claim-all-btn"
                onClick={() => claimAllReadyNewcomerSteps()}
              >
                ✨ 완료한 단계 모두 받기 ({readyNewcomerCount}건)
              </button>
            )}
            {roadmapOpen && (
              <div className="newcomer-step-list">
                {NEWCOMER_JOURNEY_STEPS.map((step) => {
                  const rawProg = getNewcomerStepProgress(step);
                  const prog = Math.min(rawProg, step.target);
                  const claimed = claimedNewcomer.includes(step.id);
                  const ready = rawProg >= step.target && !claimed;
                  return (
                    <div key={step.id} className={`newcomer-step-row ${claimed ? 'done' : ''} ${ready ? 'ready' : ''}`}>
                      <div>
                        <div className="newcomer-step-title">
                          {step.step}. {step.title} ({prog}/{step.target})
                        </div>
                        <div className="newcomer-step-desc">
                          {step.desc}
                          {step.rewardShields ? ` · 수호부적 ${step.rewardShields}` : ''}
                          {step.rewardRevives ? ` · 부활권 ${step.rewardRevives}` : ''}
                        </div>
                      </div>
                      <button
                        type="button"
                        className={`small-stamp-btn ${ready ? 'accent-vermilion' : !claimed ? 'locked' : ''}`}
                        disabled={claimed || !ready}
                        onClick={() => claimNewcomerStep(step.id)}
                      >
                        {claimed ? '완료' : ready ? `+${step.rewardGold}냥` : `${step.rewardGold}냥`}
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
            <button
              type="button"
              className={`stamp-btn ${newcomerAllClaimed ? 'gold' : 'paper'} compact`}
              disabled={!newcomerAllClaimed}
              onClick={() => claimNewcomerGrandPrize()}
            >
              {newcomerAllClaimed
                ? `최종 완주 보상 받기 (불사조 깃털 + ${NEWCOMER_GRAND_REWARD_GOLD.toLocaleString()}냥)`
                : `7단계 모두 완료 시 전설 불사조 깃털 지급 (${newcomerDoneCount}/7)`}
            </button>
          </section>
        )}

        {activeTab === 'daily' && (
          <>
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
          <div
            className="ink-progress-track"
            role="progressbar"
            aria-label="오늘의 시련 진행도"
            aria-valuenow={Math.min(dailyBest, challenge.targetMeters)}
            aria-valuemin={0}
            aria-valuemax={challenge.targetMeters}
          >
            <div
              className="ink-progress-fill"
              style={{
                width: `${Math.min(100, Math.round((dailyBest / challenge.targetMeters) * 100))}%`,
              }}
            />
          </div>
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
                    className="small-stamp-btn accent-vermilion"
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
              className={`small-stamp-btn ${canClaimToday ? 'accent-vermilion' : ''}`}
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
              <div
                className="ink-progress-track"
                role="progressbar"
                aria-label={`${b.title} 진행도`}
                aria-valuenow={Math.min(b.progress, b.target)}
                aria-valuemin={0}
                aria-valuemax={b.target}
              >
                <div
                  className="ink-progress-fill"
                  style={{
                    width: `${Math.min(100, Math.round((b.progress / Math.max(1, b.target)) * 100))}%`,
                  }}
                />
              </div>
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
                    className={`small-stamp-btn ${ready ? 'accent-vermilion' : ''}`}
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
          </>
        )}

        {activeTab === 'pass' && (
          <>
        <div className="bounty-top">
          <h2 className="sec-title">천상 등반 패스 (최고 {save.bestHeight}m)</h2>
          {!save.passVipActive && unclaimedVipGold <= 0 && (
            <button
              type="button"
              className="small-stamp-btn accent-gold"
              onClick={() => openOffer('climb_pass_vip')}
            >
              <Crown size={13} /> VIP 해금
            </button>
          )}
        </div>

        {passClaimableGold > 0 && (
          <button
            type="button"
            className="claim-all-btn"
            onClick={() => claimAllReadyPassTiers()}
          >
            ✨ 달성 패스 보상 모두 받기 (+{passClaimableGold.toLocaleString()}냥)
          </button>
        )}

        {(() => {
          const maxMeters = CLIMB_PASS_TIERS[CLIMB_PASS_TIERS.length - 1].requiredMeters;
          const nextTier = CLIMB_PASS_TIERS.find((t) => save.bestHeight < t.requiredMeters);
          const pct = Math.min(100, Math.round((save.bestHeight / maxMeters) * 100));
          return (
            <div className="pass-summary-card" role="region" aria-label="등반 패스 전체 진행도">
              <div className="bounty-top">
                <span className="card-name">
                  {nextTier
                    ? `다음 ${nextTier.requiredMeters.toLocaleString()}m 보상까지 ${(nextTier.requiredMeters - save.bestHeight).toLocaleString()}m`
                    : '🏆 전 구간 달성 완료!'}
                </span>
                <span className="card-perk">{pct}%</span>
              </div>
              <div className="ink-progress-track">
                <div className={`ink-progress-fill ${nextTier ? '' : 'done'}`} style={{ width: `${pct}%` }} />
              </div>
            </div>
          );
        })()}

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
              className="small-stamp-btn accent-gold"
              onClick={() => openOffer('climb_pass_vip')}
            >
              <Crown size={13} /> 해금
            </button>
          </div>
        )}

        <div className="pass-track-header" aria-hidden="true">
          <span>고도</span>
          <span>무료 트랙</span>
          <span>👑 VIP 트랙</span>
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
                  className={`pass-reward-btn ${freeClaimed ? 'claimed' : reached ? 'claimable' : ''}`}
                  disabled={!reached || freeClaimed}
                  onClick={() => claimPassTier(item.tier, 'free')}
                >
                  <span>{freeClaimed ? '무료' : reached ? '받기' : '무료'}</span>
                  <strong>{freeClaimed ? '완료' : `${item.freeGold.toLocaleString()}냥`}</strong>
                </button>

                <button
                  type="button"
                  className={`pass-reward-btn vip ${vipClaimed ? 'claimed' : reached && save.passVipActive ? 'claimable-vip' : ''}`}
                  disabled={vipClaimed || (!reached && save.passVipActive)}
                  onClick={() => claimPassTier(item.tier, 'vip')}
                >
                  <span>
                    {!save.passVipActive && <Lock size={11} />} {vipClaimed ? 'VIP' : reached && save.passVipActive ? 'VIP 받기' : 'VIP'}
                  </span>
                  <strong>{vipClaimed ? '완료' : item.vipLabel}</strong>
                </button>
              </div>
            );
          })}
        </section>
          </>
        )}

        {activeTab === 'achievements' && (
          <>
        <div className="bounty-top">
          <h2 className="sec-title">업적 &amp; 검객 칭호</h2>
          <span className="title-badge-chip current">
            <Award size={12} /> {equippedTitle}
          </span>
        </div>

        {achClaimableCount >= 2 && (
          <button
            type="button"
            className="claim-all-btn"
            onClick={() => claimAllReadyAchievements()}
          >
            ✨ 달성 업적 모두 받기 ({achClaimableCount}건 · +{achClaimableGold.toLocaleString()}냥)
          </button>
        )}

        <section className="achievement-list" aria-label="업적 및 검객 칭호 목록">
          {[...ACHIEVEMENTS]
            .sort((a, b) => {
              const rank = (ach: (typeof ACHIEVEMENTS)[number]) => {
                const claimed = claimedAchievements.includes(ach.id);
                if (claimed) return 2;
                return getAchievementProgress(ach) >= ach.target ? 0 : 1;
              };
              return rank(a) - rank(b);
            })
            .map((ach) => {
              const rawProgress = getAchievementProgress(ach);
              const progress = Math.min(rawProgress, ach.target);
              const claimed = claimedAchievements.includes(ach.id);
              const ready = rawProgress >= ach.target && !claimed;
              const isEquipped = equippedTitle === ach.badgeTitle;
              const pct = Math.min(100, Math.round((progress / Math.max(1, ach.target)) * 100));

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
                  <div
                    className="ink-progress-track"
                    role="progressbar"
                    aria-label={`${ach.title} 진행도`}
                    aria-valuenow={progress}
                    aria-valuemin={0}
                    aria-valuemax={ach.target}
                  >
                    <div
                      className={`ink-progress-fill ${ready ? 'ready' : claimed ? 'done' : ''}`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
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
                        className={`small-stamp-btn ${ready ? 'accent-vermilion' : ''}`}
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
          </>
        )}
      </main>

      <SubScreenNav active="pass" />
    </>
  );
};
