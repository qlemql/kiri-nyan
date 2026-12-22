import { useEffect, useState } from 'react';
import { CheckCircle2, Gift, ShieldCheck } from 'lucide-react';
import { useKiriStore } from '@/stores/useKiriStore';

export const Overlays = () => {
  const {
    adOverlay,
    completeRewardAd,
    cancelRewardAd,
    offerModal,
    closeOffer,
    confirmOffer,
    toast,
    clearToast,
  } = useKiriStore();

  const [sec, setSec] = useState(3);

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

  return (
    <>
      {toast && (
        <div className="toast-msg" role="status" aria-live="polite">
          {toast}
        </div>
      )}

      {adOverlay.open && (
        <div className="overlay-bg" role="dialog" aria-modal="true" aria-label="보상형 광고">
          <div className="scroll-modal">
            <div className="modal-heading">{adOverlay.title}</div>
            <p className="card-desc">{adOverlay.desc}</p>

            <div className="countdown-circle">
              {sec > 0 ? sec : <CheckCircle2 size={32} />}
            </div>

            {sec === 0 ? (
              <button type="button" className="stamp-btn gold" onClick={completeRewardAd}>
                <Gift size={19} />
                <span>보상 바로 받기</span>
              </button>
            ) : (
              <button type="button" className="stamp-btn paper" onClick={cancelRewardAd}>
                그만 보기
              </button>
            )}
          </div>
        </div>
      )}

      {offerModal && (
        <div className="overlay-bg" role="dialog" aria-modal="true" aria-label="상점 결제">
          <div className="scroll-modal">
            <div className="modal-heading">{offerModal.name}</div>
            <p className="card-desc">{offerModal.description}</p>

            <div className="stat-box">
              <span className="stat-box-label">스토어 결제 금액</span>
              <span className="stat-box-val">{offerModal.priceLabel}</span>
            </div>

            <button type="button" className="stamp-btn gold" onClick={confirmOffer}>
              <ShieldCheck size={19} />
              <span>{offerModal.priceLabel} 구매하기</span>
            </button>

            <button type="button" className="stamp-btn paper" onClick={closeOffer}>
              취소
            </button>
          </div>
        </div>
      )}
    </>
  );
};
