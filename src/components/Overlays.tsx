import { useEffect, useState } from 'react';
import {
  BookOpen,
  Check,
  CheckCircle2,
  Coins,
  Crown,
  Gift,
  Music,
  Play,
  ShieldCheck,
  Sparkles,
  Swords,
  Vibrate,
  VibrateOff,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { RankingModal } from '@/components/RankingModal';
import { TutorialModal } from '@/components/TutorialModal';
import { BLADES, CAT_SKINS, PIGGY_BANK_UNLOCK_MIN } from '@/constants/gameData';
import { APP_VERSION } from '@/services/analytics/analytics';
import { isAdMobEnabled } from '@/services/monetization/adAdapter';
import { findStoreOffer, resolveOfferDisplayPrice } from '@/services/monetization/iapAdapter';
import { useKiriStore } from '@/stores/useKiriStore';

export const Overlays = () => {
  const {
    save,
    adOverlay,
    completeRewardAd,
    cancelRewardAd,
    offerModal,
    openOffer,
    closeOffer,
    confirmOffer,
    iapPrices,
    iapPricesLoaded,
    iapPricesLoading,
    iapBusy,
    loadStorePrices,
    canBreakPiggyBankToday,
    settingsOpen,
    setSettingsOpen,
    setTutorialOpen,
    toggleSound,
    toggleBgm,
    toggleHaptics,
    toast,
    clearToast,
  } = useKiriStore();

  const [sec, setSec] = useState(3);
  const bgmOn = save.bgmOn ?? true;
  const removeAdsOffer = findStoreOffer('remove_ads');
  const removeAdsDisplay = removeAdsOffer
    ? resolveOfferDisplayPrice(removeAdsOffer, iapPrices, iapPricesLoaded)
    : null;

  useEffect(() => {
    if (!adOverlay.open) return;
    setSec(3);
    const id = window.setInterval(() => {
      setSec((prev) => {
        if (prev <= 1) {
          window.clearInterval(id);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [adOverlay.open]);

  useEffect(() => {
    if (!toast) return;
    const id = window.setTimeout(() => clearToast(), 2200);
    return () => window.clearTimeout(id);
  }, [toast, clearToast]);

  useEffect(() => {
    if (!settingsOpen && !offerModal) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (settingsOpen) {
        setSettingsOpen(false);
      } else if (offerModal && !iapBusy) {
        closeOffer();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [settingsOpen, offerModal, iapBusy, setSettingsOpen, closeOffer]);

  const handleRemoveAdsUpsell = () => {
    cancelRewardAd();
    openOffer('remove_ads');
  };

  return (
    <>
      {toast && (
        <div className="toast-msg" role="status" aria-live="polite">
          {toast}
        </div>
      )}

      {adOverlay.open && (
        <div
          className="overlay-bg"
          role="dialog"
          aria-modal="true"
          aria-label={adOverlay.isInterstitial ? '전면 광고' : '보상형 광고'}
        >
          <div className="scroll-modal">
            <div className="modal-heading">{adOverlay.title}</div>
            <p className="card-desc">
              {adOverlay.isInterstitial ? '잠시 후 게임을 이어갑니다' : adOverlay.desc}
            </p>

            <div className="countdown-circle">
              {sec > 0 ? sec : <CheckCircle2 size={32} />}
            </div>

            {sec === 0 ? (
              <button type="button" className="stamp-btn gold" onClick={completeRewardAd}>
                {adOverlay.isInterstitial ? <Play size={19} /> : <Gift size={19} />}
                <span>{adOverlay.isInterstitial ? '계속하기' : '보상 바로 받기'}</span>
              </button>
            ) : (
              <button type="button" className="stamp-btn paper" onClick={cancelRewardAd}>
                그만 보기
              </button>
            )}

            {adOverlay.isInterstitial && !save.adsRemoved && (
              <button
                type="button"
                className="stamp-btn sakura"
                onClick={handleRemoveAdsUpsell}
                style={{ fontSize: '16px', padding: '12px 14px' }}
              >
                <Sparkles size={16} />
                <span>
                  {removeAdsDisplay?.purchasable
                    ? `광고 영구 제거 · ${removeAdsDisplay.label}`
                    : '광고 영구 제거'}
                </span>
              </button>
            )}
          </div>
        </div>
      )}

      {offerModal && (
        <div
          className="overlay-bg"
          role="dialog"
          aria-modal="true"
          aria-label="상점 결제"
          onClick={(e) => {
            if (e.target === e.currentTarget && !iapBusy) closeOffer();
          }}
        >
          <div className="scroll-modal">
            <button
              type="button"
              className="modal-close-x"
              disabled={iapBusy}
              onClick={closeOffer}
              aria-label="결제 창 닫기"
            >
              <X size={16} />
            </button>
            <div
              className={`offer-hero-emblem tier-${offerModal.id}`}
              aria-hidden="true"
            >
              {offerModal.id === 'starter_ronin' && <Swords size={28} />}
              {offerModal.id === 'climb_pass_vip' && <Crown size={28} />}
              {offerModal.id === 'remove_ads' && <Sparkles size={28} />}
              {offerModal.id === 'master_bundle' && <Crown size={28} />}
              {offerModal.id === 'gold_small' && <Coins size={28} />}
              {offerModal.id === 'gold_big' && <Gift size={28} />}
            </div>
            {offerModal.badge && (
              <div>
                <span className="offer-badge" style={{ marginBottom: 0 }}>
                  {offerModal.badge}
                </span>
              </div>
            )}
            <div className="modal-heading">{offerModal.name}</div>
            <p className="card-desc">{offerModal.description}</p>

            {(offerModal.unlockBlade ||
              offerModal.unlockSkin ||
              offerModal.gold ||
              offerModal.reviveTickets ||
              offerModal.grantsDoubleGold ||
              offerModal.removesAds ||
              offerModal.unlocksPassVip) && (
              <div className="offer-perks-box">
                {offerModal.unlockBlade && (
                  <div className="offer-perk-row">
                    <Check size={14} className="offer-perk-check" />
                    <span>⚔️ {BLADES[offerModal.unlockBlade].name}</span>
                  </div>
                )}
                {offerModal.unlockSkin && (
                  <div className="offer-perk-row">
                    <Check size={14} className="offer-perk-check" />
                    <span>🐾 {CAT_SKINS[offerModal.unlockSkin].name}</span>
                  </div>
                )}
                {offerModal.gold && (
                  <div className="offer-perk-row">
                    <Check size={14} className="offer-perk-check" />
                    <span>💰 +{offerModal.gold.toLocaleString()}냥</span>
                  </div>
                )}
                {offerModal.id === 'gold_small' &&
                  canBreakPiggyBankToday() &&
                  (save.piggyBankGold ?? 0) >= PIGGY_BANK_UNLOCK_MIN && (
                    <div className="offer-perk-row highlight">
                      <Sparkles size={14} className="offer-perk-check" />
                      <span>
                        🐷 황금 저금통 보너스 +{(save.piggyBankGold ?? 0).toLocaleString()}냥
                      </span>
                    </div>
                  )}
                {offerModal.id === 'gold_big' && !save.goldBigFirstBought && (
                  <div className="offer-perk-row highlight">
                    <Sparkles size={14} className="offer-perk-check" />
                    <span>✨ 첫 구매 2배 보너스 +15,000냥 (총 30,000냥)</span>
                  </div>
                )}
                {offerModal.reviveTickets && (
                  <div className="offer-perk-row">
                    <Check size={14} className="offer-perk-check" />
                    <span>🎟️ 부활권 +{offerModal.reviveTickets}장</span>
                  </div>
                )}
                {offerModal.grantsDoubleGold && (
                  <div className="offer-perk-row highlight">
                    <Sparkles size={14} className="offer-perk-check" />
                    <span>✨ 모든 냥 영구 2배</span>
                  </div>
                )}
                {isAdMobEnabled() && offerModal.removesAds && (
                  <div className="offer-perk-row">
                    <Check size={14} className="offer-perk-check" />
                    <span>🚫 전면 광고 영구 제거</span>
                  </div>
                )}
                {offerModal.unlocksPassVip && (
                  <div className="offer-perk-row highlight">
                    <Crown size={14} className="offer-perk-check" />
                    <span>👑 VIP 패스 + 매일 무료 부활 +1회</span>
                  </div>
                )}
              </div>
            )}

            {(() => {
              const display = resolveOfferDisplayPrice(
                offerModal,
                iapPrices,
                iapPricesLoaded && !iapPricesLoading,
              );
              return (
                <>
                  <div className="stat-box">
                    <span className="stat-box-label">스토어 결제 금액</span>
                    <span className="stat-box-val">{display.label}</span>
                  </div>

                  {!display.purchasable && !iapPricesLoading ? (
                    <button
                      type="button"
                      className="stamp-btn paper"
                      disabled={iapBusy}
                      onClick={() => void loadStorePrices()}
                    >
                      <span>스토어 가격 다시 불러오기</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      className="stamp-btn gold"
                      disabled={iapBusy || !display.purchasable}
                      onClick={() => void confirmOffer()}
                    >
                      <ShieldCheck size={19} />
                      <span>
                        {iapBusy
                          ? '결제 진행 중...'
                          : display.purchasable
                            ? `${display.label} 구매하기`
                            : display.label}
                      </span>
                    </button>
                  )}

                  <button
                    type="button"
                    className="stamp-btn paper"
                    disabled={iapBusy}
                    onClick={closeOffer}
                  >
                    취소
                  </button>
                </>
              );
            })()}
          </div>
        </div>
      )}

      {settingsOpen && (
        <div
          className="overlay-bg"
          role="dialog"
          aria-modal="true"
          aria-label="설정"
          onClick={(e) => {
            if (e.target === e.currentTarget) setSettingsOpen(false);
          }}
        >
          <div className="scroll-modal">
            <button
              type="button"
              className="modal-close-x"
              onClick={() => setSettingsOpen(false)}
              aria-label="설정 창 닫기"
            >
              <X size={16} />
            </button>
            <div className="modal-heading">설정</div>

            <div className="settings-toggle-list">
              <button
                type="button"
                className="settings-toggle-row"
                onClick={toggleSound}
                aria-pressed={save.soundOn}
              >
                <span className="settings-row-label">
                  {save.soundOn ? <Volume2 size={17} /> : <VolumeX size={17} />}
                  <span>효과음 (SFX)</span>
                </span>
                <span className={`toggle-switch ${save.soundOn ? 'on' : ''}`} aria-hidden="true">
                  <span className="toggle-switch-knob" />
                </span>
              </button>

              <button
                type="button"
                className="settings-toggle-row"
                onClick={toggleBgm}
                aria-pressed={bgmOn}
              >
                <span className="settings-row-label">
                  <Music size={17} />
                  <span>배경음 (BGM)</span>
                </span>
                <span className={`toggle-switch ${bgmOn ? 'on' : ''}`} aria-hidden="true">
                  <span className="toggle-switch-knob" />
                </span>
              </button>

              <button
                type="button"
                className="settings-toggle-row"
                onClick={toggleHaptics}
                aria-pressed={save.hapticsOn}
              >
                <span className="settings-row-label">
                  {save.hapticsOn ? <Vibrate size={17} /> : <VibrateOff size={17} />}
                  <span>진동 (Haptics)</span>
                </span>
                <span className={`toggle-switch ${save.hapticsOn ? 'on' : ''}`} aria-hidden="true">
                  <span className="toggle-switch-knob" />
                </span>
              </button>
            </div>

            <div className="settings-guide-box">
              <div className="settings-guide-title">조작법 요약</div>
              <p className="settings-guide-text">
                화면을 꾹 눌러 슬로우모션 조준 → 손을 떼면 직선 일섬!
                <br />
                화살을 베면 반사 패링!
              </p>
            </div>

            <div className="settings-footer-meta">
              <span>v{APP_VERSION}</span>
              <span aria-hidden="true">·</span>
              <a
                href="https://qlemql.github.io/kiri-nyan/privacy.html"
                target="_blank"
                rel="noopener noreferrer"
                className="settings-link"
              >
                개인정보처리방침
              </a>
              <span aria-hidden="true">·</span>
              <a
                href="https://qlemql.github.io/kiri-nyan/terms.html"
                target="_blank"
                rel="noopener noreferrer"
                className="settings-link"
              >
                이용약관
              </a>
            </div>

            <button
              type="button"
              className="stamp-btn paper"
              onClick={() => {
                setSettingsOpen(false);
                setTutorialOpen(true);
              }}
            >
              <BookOpen size={16} />
              <span>도감 · 튜토리얼 보기</span>
            </button>

            <button
              type="button"
              className="stamp-btn paper"
              onClick={() => setSettingsOpen(false)}
            >
              닫기
            </button>
          </div>
        </div>
      )}

      <TutorialModal />
      <RankingModal />
    </>
  );
};
