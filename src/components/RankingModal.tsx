import { useState } from 'react';
import { Share2, Trophy } from 'lucide-react';
import { getLeagueForHeight, LEAGUE_TIERS, RIVAL_LEADERBOARD } from '@/constants/gameData';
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

export const RankingModal = () => {
  const { save, rankingOpen, setRankingOpen, setNickname, showToast } = useKiriStore();
  const [draftName, setDraftName] = useState(save.nickname ?? '나의 검객');

  if (!rankingOpen) return null;

  const myName = (save.nickname ?? '나의 검객').trim() || '나의 검객';
  const myLeague = getLeagueForHeight(save.bestHeight);
  const nextLeague = LEAGUE_TIERS.find((t) => save.bestHeight < t.minMeters);

  const combined = [
    ...RIVAL_LEADERBOARD.map((r) => ({ ...r, isMe: false })),
    {
      id: 'me',
      name: myName,
      title: save.equippedTitle ?? '🐾 수련생 냥',
      bestHeight: save.bestHeight,
      bestScore: save.bestScore,
      isMe: true,
    },
  ].sort((a, b) => b.bestHeight - a.bestHeight || b.bestScore - a.bestScore);

  const myRank = combined.findIndex((entry) => entry.isMe) + 1;
  const nextRival = myRank > 1 ? combined[myRank - 2] : null;
  const metersToNextRival = nextRival ? Math.max(1, nextRival.bestHeight - save.bestHeight) : 0;

  const handleSaveName = () => {
    const trimmed = draftName.trim().slice(0, 10);
    if (!trimmed) return;
    setNickname(trimmed);
  };

  const handleShare = () => {
    const text = buildChallengeShareText(myName, save.bestHeight, save.bestScore);
    void shareChallengeRecord(text, showToast);
  };

  return (
    <div className="overlay-bg" role="dialog" aria-modal="true" aria-label="도장 랭킹">
      <div className="scroll-modal ranking-modal">
        <div className="modal-heading" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px' }}>
          <Trophy size={20} color="var(--gold-dark)" />
          <span>도장 랭킹</span>
        </div>

        <div className="league-card">
          <div>
            <div className="league-badge" style={{ color: myLeague.color }}>
              {myLeague.badge} · 현재 {myRank}위
            </div>
            <div className="card-desc">
              {nextRival
                ? `${myRank - 1}위 ${nextRival.name}까지 ${metersToNextRival}m!`
                : '도장 최정상 1위 달성!'}
              {nextLeague ? ` · ${nextLeague.name} (${nextLeague.minMeters}m)` : ''}
            </div>
          </div>
        </div>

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
          {combined.map((entry, idx) => (
            <div key={entry.id} className={`rank-row ${entry.isMe ? 'me' : ''}`}>
              <span className="rank-num">#{idx + 1}</span>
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
          ))}
        </div>

        <button type="button" className="stamp-btn vermilion compact" onClick={handleShare}>
          <Share2 size={16} />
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
  );
};
