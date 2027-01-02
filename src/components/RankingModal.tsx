import { useEffect, useState } from 'react';
import { Gift, Share2, Trophy, X } from 'lucide-react';
import {
  computeCombatPower,
  getCurrentWeekKey,
  getLeagueForHeight,
  getWeeklyLeagueReward,
  getWeeklyResetRemainingMs,
  getWeeklyRivals,
  LEAGUE_TIERS,
} from '@/constants/gameData';
import { useKiriStore } from '@/stores/useKiriStore';

export const buildChallengeShareText = (
  nickname: string,
  bestHeight: number,
  bestScore: number,
): string => {
  const league = getLeagueForHeight(bestHeight);
  return `🌸 일섬! 벚꽃 냥 [${league.name}]\n${nickname}의 최고 기록: ${bestHeight}m · ${bestScore.toLocaleString()}점!\n이 기록 깰 수 있어? ⚔️`;
};

export const shareChallengeRecord = async (
  text: string,
  onFeedback: (msg: string) => void,
): Promise<void> => {
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      await navigator.share({ title: '일섬! 벚꽃 냥 기록 도전장', text });
      onFeedback('도전장을 공유했습니다!');
      return;
    }
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      onFeedback('도전장 문구를 복사했습니다! 친구에게 붙여넣기 하세요.');
      return;
    }
  } catch {
    // 사용자가 공유 시트를 닫은 경우 조용히 무시
  }
  onFeedback('도전장이 준비되었습니다!');
};

const formatCountdown = (ms: number): string => {
  const totalHours = Math.max(0, Math.floor(ms / 3_600_000));
  const days = Math.floor(totalHours / 24);
  const hours = totalHours % 24;
  return `${days}일 ${hours}시간`;
};

export const RankingModal = () => {
  const {
    save,
    rankingOpen,
    setRankingOpen,
    setNickname,
    claimWeeklyLeagueReward,
    showToast,
  } = useKiriStore();
  const [draftName, setDraftName] = useState(save.nickname ?? '나의 검객');

  useEffect(() => {
    if (!rankingOpen) return;
    setDraftName(save.nickname ?? '나의 검객');
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setRankingOpen(false);
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [rankingOpen, save.nickname, setRankingOpen]);

  if (!rankingOpen) return null;

  const weekKey = getCurrentWeekKey();
  const myWeeklyHeight = save.weeklyKey === weekKey ? (save.weeklyBestHeight ?? 0) : 0;
  const resetText = formatCountdown(getWeeklyResetRemainingMs());
  const weeklyClaimed = save.weeklyClaimedKey === weekKey;

  const myName = (save.nickname ?? '나의 검객').trim() || '나의 검객';
  const myLeague = getLeagueForHeight(myWeeklyHeight || save.bestHeight);
  const myCombatPower = computeCombatPower(save);
  const nextLeague = LEAGUE_TIERS.find((t) => myWeeklyHeight < t.minMeters);

  const weeklyRivals = getWeeklyRivals(weekKey);
  const combined = [
    ...weeklyRivals.map((r) => ({ ...r, isMe: false })),
    {
      id: 'me',
      name: myName,
      title: save.equippedTitle ?? '🐾 수련생 냥',
      bestHeight: myWeeklyHeight,
      bestScore: save.bestScore,
      isMe: true,
    },
  ].sort(
    (a, b) =>
      b.bestHeight - a.bestHeight ||
      b.bestScore - a.bestScore ||
      (a.isMe ? -1 : b.isMe ? 1 : 0),
  );

  const myRank = combined.findIndex((entry) => entry.isMe) + 1;
  const nextRival = myRank > 1 ? combined[myRank - 2] : null;
  const metersToNextRival = nextRival ? Math.max(1, nextRival.bestHeight - myWeeklyHeight) : 0;
  const weeklyReward = getWeeklyLeagueReward(myRank, myWeeklyHeight);
  const canClaimWeekly = !weeklyClaimed && weeklyReward.gold > 0;

  const handleSaveName = () => {
    const trimmed = draftName.trim().slice(0, 10);
    if (!trimmed) return;
    setNickname(trimmed);
  };

  const handleShare = () => {
    const text = buildChallengeShareText(myName, Math.max(save.bestHeight, myWeeklyHeight), save.bestScore);
    void shareChallengeRecord(text, showToast);
  };

  return (
    <div
      className="overlay-bg"
      role="dialog"
      aria-modal="true"
      aria-label="주간 천상 리그"
      onClick={(e) => {
        if (e.target === e.currentTarget) setRankingOpen(false);
      }}
    >
      <div className="scroll-modal ranking-modal">
        <button
          type="button"
          className="modal-close-x"
          onClick={() => setRankingOpen(false)}
          aria-label="랭킹 창 닫기"
        >
          <X size={16} />
        </button>
        <div
          className="modal-heading"
          style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px' }}
        >
          <Trophy size={20} color="var(--gold-dark)" />
          <span>주간 천상 리그</span>
        </div>

        <div className="weekly-season-banner">
          <span className="weekly-season-tag">시즌 {weekKey}</span>
          <span className="weekly-reset-text">초기화까지 {resetText}</span>
        </div>

        <div className="league-card">
          <div>
            <div className="league-badge" style={{ color: myLeague.color }}>
              {myLeague.badge} · 주간 {myRank}위 ({myWeeklyHeight}m) · 전투력 {myCombatPower.toLocaleString()}
            </div>
            <div className="card-desc">
              {nextRival
                ? `${myRank - 1}위 ${nextRival.name}까지 ${metersToNextRival}m!`
                : '이번 주 최정상 1위 달성!'}
              {nextLeague ? ` · 다음 등급 ${nextLeague.minMeters}m` : ''}
            </div>
          </div>
        </div>

        <button
          type="button"
          className={`stamp-btn ${canClaimWeekly ? 'gold' : 'paper'} compact`}
          disabled={!canClaimWeekly}
          onClick={() => claimWeeklyLeagueReward()}
        >
          <Gift size={15} />
          <span>
            {weeklyClaimed
              ? '이번 주 시즌 보상 수령 완료'
              : canClaimWeekly
                ? `${weeklyReward.tierLabel} 보상 +${weeklyReward.gold.toLocaleString()}냥`
                : '주간 기록 50m 달성 시 보상 오픈'}
          </span>
        </button>

        <div className="nickname-row">
          <input
            type="text"
            className="nickname-input"
            value={draftName}
            maxLength={10}
            onChange={(e) => setDraftName(e.target.value)}
            aria-label="검객 닉네임"
            placeholder="닉네임 (최대 10자)"
          />
          <button type="button" className="mini-pill-btn vermilion" onClick={handleSaveName}>
            저장
          </button>
        </div>

        <div className="rank-list">
          {combined.map((entry, idx) => {
            const rank = idx + 1;
            const isPodium = rank <= 3;
            const medal = rank === 1 ? '🥇' : rank === 2 ? '🥈' : rank === 3 ? '🥉' : `#${rank}`;
            return (
              <div
                key={entry.id}
                className={`rank-row ${isPodium ? `podium-${rank}` : ''} ${entry.isMe ? 'me' : ''}`}
              >
                <span className={`rank-num ${isPodium ? 'podium' : ''}`}>{medal}</span>
                <div className="rank-info">
                  <div className="rank-name">
                    {entry.name}
                    {entry.isMe && <span className="rank-me-tag">나</span>}
                  </div>
                  <div className="rank-title">{entry.title}</div>
                </div>
                <div className="rank-metric">
                  <div className="rank-height">{entry.bestHeight}m</div>
                  <div className="rank-score">{entry.bestScore.toLocaleString()}</div>
                </div>
              </div>
            );
          })}
        </div>

        {myRank > 5 && (
          <div className="rank-pinned-me" aria-label="내 현재 순위">
            <span>내 순위 #{myRank}</span>
            <strong>{myWeeklyHeight}m</strong>
          </div>
        )}

        <div className="ranking-footer-row">
          <button type="button" className="stamp-btn vermilion compact" onClick={handleShare}>
            <Share2 size={15} />
            <span>친구에게 기록 도전장 보내기</span>
          </button>

          <button
            type="button"
            className="stamp-btn paper compact"
            onClick={() => setRankingOpen(false)}
          >
            닫기
          </button>
        </div>
      </div>
    </div>
  );
};
