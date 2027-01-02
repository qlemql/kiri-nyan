import { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, Swords } from 'lucide-react';
import { YokaiTargetIcon } from '@/components/SamuraiCatPortrait';
import { useKiriStore } from '@/stores/useKiriStore';

const TOTAL_STEPS = 4;

export const TutorialModal = () => {
  const { tutorialOpen, completeTutorial } = useKiriStore();
  const [step, setStep] = useState(0);

  useEffect(() => {
    if (!tutorialOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setStep(0);
        completeTutorial(true);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [tutorialOpen, completeTutorial]);

  if (!tutorialOpen) return null;

  const handleClose = () => {
    setStep(0);
    completeTutorial(false);
  };

  const handleSkip = () => {
    setStep(0);
    completeTutorial(true);
  };

  return (
    <div
      className="overlay-bg"
      role="dialog"
      aria-modal="true"
      aria-label="게임 가이드"
      onClick={(e) => {
        if (e.target === e.currentTarget) handleSkip();
      }}
    >
      <div className="scroll-modal tutorial-modal">
        <div className="tutorial-top-row">
          <span className="tutorial-step-pill">
            {step + 1} / {TOTAL_STEPS}
          </span>
          <button type="button" className="tutorial-skip-btn" onClick={handleSkip}>
            건너뛰기
          </button>
        </div>

        {step === 0 && (
          <div className="tutorial-body">
            <h2 className="modal-heading">기본 조작 · 벽 반사</h2>
            <p className="card-desc">한 손으로 슬로우 조준하고 공중 연쇄 일섬으로 오르세요.</p>

            <div className="tutorial-diagram" aria-hidden="true">
              <svg viewBox="0 0 280 128" width="100%" height="128">
                {/* 좌우 벽 */}
                <rect x="8" y="8" width="6" height="112" rx="3" fill="#D6CEC2" />
                <rect x="266" y="8" width="6" height="112" rx="3" fill="#D6CEC2" />
                {/* 벽 반사 경로 */}
                <path
                  d="M 140 104 L 260 66 L 178 28"
                  fill="none"
                  stroke="#DF4B3F"
                  strokeWidth="3"
                  strokeDasharray="6 5"
                  strokeLinecap="round"
                />
                {/* 벽 반사 스파크 */}
                <circle cx="262" cy="66" r="8" fill="rgba(223,75,63,0.18)" />
                <circle cx="262" cy="66" r="3.5" fill="#DF4B3F" />
                <text x="208" y="88" fontSize="10" fontWeight="800" fill="#DF4B3F">
                  벽 반사!
                </text>
                {/* 등불 표적 */}
                <rect x="167" y="14" width="22" height="28" rx="10" fill="#DF4B3F" />
                <rect x="172" y="11" width="12" height="4" rx="1.5" fill="#292524" />
                <rect x="173" y="41" width="10" height="3.5" rx="1.5" fill="#292524" />
                <circle cx="178" cy="28" r="19" fill="none" stroke="#E2A925" strokeWidth="2" strokeDasharray="4 3" />
                {/* 고양이 영웅 */}
                <circle cx="140" cy="104" r="13" fill="#27272A" />
                <rect x="128" y="96" width="24" height="4" rx="2" fill="#DF4B3F" />
                <circle cx="136" cy="104" r="2" fill="#FACC15" />
                <circle cx="144" cy="104" r="2" fill="#FACC15" />
                {/* 대시 점 3개 */}
                <circle cx="132" cy="122" r="2.6" fill="#DF4B3F" />
                <circle cx="140" cy="122" r="2.6" fill="#DF4B3F" />
                <circle cx="148" cy="122" r="2.6" fill="#DF4B3F" />
              </svg>
            </div>

            <div className="tutorial-tips-list">
              <div className="tutorial-tip-row">
                <span className="tutorial-tip-badge">조준</span>
                <span>화면을 <strong>꾹 누르면 슬로우모션</strong>, 손을 떼면 직선 일섬!</span>
              </div>
              <div className="tutorial-tip-row">
                <span className="tutorial-tip-badge">리셋</span>
                <span>공중 대시는 최대 3회 · 표적을 베면 <strong>3회 즉시 초기화</strong></span>
              </div>
              <div className="tutorial-tip-row">
                <span className="tutorial-tip-badge">벽 반사</span>
                <span>좌우 벽에 부딪히면 <strong>반대쪽으로 튕겨</strong> 각도를 만들 수 있어요</span>
              </div>
            </div>
          </div>
        )}

        {step === 1 && (
          <div className="tutorial-body">
            <h2 className="modal-heading">오브젝트 · 위험 수당</h2>
            <p className="card-desc">고도가 높아질수록 구역 위험 수당(최대 냥 ×2.25)이 붙어요!</p>

            <div className="tutorial-grid">
              <div className="tutorial-item">
                <YokaiTargetIcon kind="lantern" size={44} className="tutorial-icon" />
                <div className="tutorial-item-name">등불</div>
                <div className="tutorial-item-desc">기본 표적 · 대시 3회 즉시 충전 발판</div>
              </div>

              <div className="tutorial-item">
                <YokaiTargetIcon kind="bomb" size={44} className="tutorial-icon" />
                <div className="tutorial-item-name">화약 폭탄</div>
                <div className="tutorial-item-desc">베면 광역 폭발로 주변 적 연쇄 처치</div>
              </div>

              <div className="tutorial-item">
                <YokaiTargetIcon kind="gold" size={44} className="tutorial-icon" />
                <div className="tutorial-item-name">황금 냥</div>
                <div className="tutorial-item-desc">복고양이 금화 · 대량 골드 (+12냥+)</div>
              </div>

              <div className="tutorial-item">
                <YokaiTargetIcon kind="sakura" size={44} className="tutorial-icon" />
                <div className="tutorial-item-name">벚꽃 정령</div>
                <div className="tutorial-item-desc">기운 충전 · 100% 시 무적 질주 도약</div>
              </div>
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="tutorial-body">
            <h2 className="modal-heading">위협 · 특수 적 · 관문 보스</h2>
            <p className="card-desc">고고도일수록 슬로우 소모가 빨라지고 복합 진형이 등장해요.</p>

            <div className="tutorial-grid">
              <div className="tutorial-item danger">
                <YokaiTargetIcon kind="spike" size={44} className="tutorial-icon" />
                <div className="tutorial-item-name">가시 수리검</div>
                <div className="tutorial-item-desc">닿으면 치명상 · 스쳐 베면 간발의 차 +30</div>
              </div>

              <div className="tutorial-item">
                <YokaiTargetIcon kind="archer" size={44} className="tutorial-icon" />
                <div className="tutorial-item-name">청옥 궁수</div>
                <div className="tutorial-item-desc">화살을 베면 적에게 반사 패링 + 대시 충전</div>
              </div>

              <div className="tutorial-item">
                <YokaiTargetIcon kind="shielded" size={44} className="tutorial-icon" />
                <div className="tutorial-item-name">방패 무사</div>
                <div className="tutorial-item-desc">정면 튕김(300m+ 회전) · 후면 분홍 약점 공략</div>
              </div>

              <div className="tutorial-item">
                <YokaiTargetIcon kind="phantom" size={44} className="tutorial-icon" />
                <div className="tutorial-item-name">유령 여우</div>
                <div className="tutorial-item-desc">반투명 은신 중 회피 · 실체화될 때 일섬!</div>
              </div>

              <div className="tutorial-item">
                <YokaiTargetIcon kind="charger" size={44} className="tutorial-icon" />
                <div className="tutorial-item-name">화염 오니</div>
                <div className="tutorial-item-desc">붉은 예고선 후 초고속 돌진 · 사선으로 요격</div>
              </div>

              <div className="tutorial-item">
                <YokaiTargetIcon kind="boss" size={44} className="tutorial-icon" />
                <div className="tutorial-item-name">관문 보스 3종</div>
                <div className="tutorial-item-desc">120m~ 달마·장군·구미호 · HP 50% 광폭화 · 화살 반사 2타!</div>
              </div>
            </div>
          </div>
        )}

        {step === 3 && (
          <div className="tutorial-body">
            <h2 className="modal-heading">비급 공명 · 유물 · 명검</h2>
            <p className="card-desc">매 판 새로운 빌드를 완성하고 계정을 영구 강화하세요!</p>

            <div className="tutorial-tips-list">
              <div className="tutorial-tip-row">
                <span className="tutorial-tip-badge">비급</span>
                <span>고도 구간·보스 격파 시 <strong>비급 3택 1</strong>으로 즉시 강화</span>
              </div>
              <div className="tutorial-tip-row">
                <span className="tutorial-tip-badge">공명</span>
                <span>짝이 맞는 비급 2개를 모으면 <strong>뇌화 폭풍 · 황금 참수</strong> 등 공명 각성!</span>
              </div>
              <div className="tutorial-tip-row">
                <span className="tutorial-tip-badge">유물</span>
                <span>도장 <strong>신사 유물</strong> 소환(30회 천장) · 최대 3슬롯 장착</span>
              </div>
              <div className="tutorial-tip-row">
                <span className="tutorial-tip-badge">명검</span>
                <span>6자루 모든 명검에 <strong>고유 패시브</strong>(4회 대시·방패 파쇄·낙뢰 등) 탑재</span>
              </div>
            </div>
          </div>
        )}

        <div className="tutorial-dots" aria-hidden="true">
          {Array.from({ length: TOTAL_STEPS }, (_, idx) => (
            <span key={idx} className={`tutorial-dot ${idx === step ? 'active' : ''}`} />
          ))}
        </div>

        <div className="tutorial-actions">
          {step > 0 ? (
            <button
              type="button"
              className="stamp-btn paper compact"
              onClick={() => setStep((s) => Math.max(0, s - 1))}
            >
              <ChevronLeft size={16} />
              <span>이전</span>
            </button>
          ) : (
            <div />
          )}

          {step < TOTAL_STEPS - 1 ? (
            <button
              type="button"
              className="stamp-btn vermilion compact"
              onClick={() => setStep((s) => Math.min(TOTAL_STEPS - 1, s + 1))}
            >
              <span>다음</span>
              <ChevronRight size={16} />
            </button>
          ) : (
            <button type="button" className="stamp-btn vermilion compact" onClick={handleClose}>
              <Swords size={16} />
              <span>출격 시작!</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
