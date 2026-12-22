import { ArrowLeft, Coins, Gift, RotateCcw } from 'lucide-react';
import { getStoreOffers } from '@/services/monetization/iapAdapter';
import { useKiriStore } from '@/stores/useKiriStore';

export const ShopScreen = () => {
  const {
    save,
    goTo,
    openOffer,
    requestRewardAd,
    addGold,
    showToast,
    runRestorePurchases,
  } = useKiriStore();

  const offers = getStoreOffers();

  const handleFreeGold = () => {
    requestRewardAd('무료 150냥', '짧은 광고를 시청하고 150냥을 즉시 수령합니다.', () => {
      addGold(150);
      showToast('150냥 지급 완료');
    });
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
        <h1 className="screen-title">상점</h1>
        <div className="gold-pill">
          <Coins size={16} className="gold-icon" />
          <span>{save.gold.toLocaleString()}냥</span>
        </div>
      </header>

      <main className="page-scroll">
        <button type="button" className="stamp-btn sakura" onClick={handleFreeGold}>
          <Gift size={18} />
          <span>광고 시청 · 무료 150냥</span>
        </button>

        <h2 className="sec-title">검객 보급품</h2>
        {offers.map((offer) => {
          const isOwned =
            (offer.id === 'remove_ads' && save.adsRemoved) ||
            (offer.id === 'starter_ronin' && save.starterBought) ||
            (offer.id === 'climb_pass_vip' && save.passVipActive);

          const isFeatured =
            offer.id === 'starter_ronin' || offer.id === 'climb_pass_vip';

          return (
            <div key={offer.id} className={`row-card ${isFeatured ? 'featured' : ''}`}>
              <div>
                {offer.badge && <span className="offer-badge">{offer.badge}</span>}
                <div className="card-name">{offer.name}</div>
                <div className="card-desc">{offer.description}</div>
              </div>

              <button
                type="button"
                className="small-stamp-btn"
                disabled={isOwned}
                onClick={() => openOffer(offer.id)}
              >
                {isOwned ? '보유 중' : offer.priceLabel}
              </button>
            </div>
          );
        })}

        <button
          type="button"
          className="stamp-btn paper"
          onClick={() => void runRestorePurchases()}
        >
          <RotateCcw size={15} />
          <span>구매 복원</span>
        </button>
      </main>
    </>
  );
};
