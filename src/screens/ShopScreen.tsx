import { useEffect, useState } from 'react';
import { ArrowLeft, Coins, Gift, Package, RotateCcw, Sparkles } from 'lucide-react';
import { SamuraiCatPortrait } from '@/components/SamuraiCatPortrait';
import {
  CAT_SKIN_LIST,
  CONSUMABLE_BUNDLES,
  LUCKY_POUCH_COST,
  MAX_LUCKY_POUCH_PER_DAY,
} from '@/constants/gameData';
import {
  isAdMobEnabled,
  isNativeStorePlatform,
  MAX_SHOP_FREE_GOLD_PER_DAY,
} from '@/services/monetization/adAdapter';
import {
  getStoreOffers,
  resolveOfferDisplayPrice,
} from '@/services/monetization/iapAdapter';
import { SHOP_FREE_GOLD_REWARD, useKiriStore } from '@/stores/useKiriStore';

type ShopTab = 'all' | 'skins' | 'consumables' | 'iap';

const SHOP_TABS: { id: ShopTab; label: string }[] = [
  { id: 'all', label: '전체' },
  { id: 'skins', label: '고양이 복장' },
  { id: 'consumables', label: '비급·행운' },
  { id: 'iap', label: '보급품(결제)' },
];

export const ShopScreen = () => {
  const {
    save,
    goTo,
    openOffer,
    requestRewardAd,
    canClaimShopFreeGold,
    getRemainingShopFreeGoldClaims,
    claimShopFreeGold,
    buyOrEquipSkin,
    buyConsumableBundle,
    getRemainingLuckyPouchClaims,
    openLuckyPouch,
    runRestorePurchases,
    iapPrices,
    iapPricesLoaded,
    iapBusy,
    loadStorePrices,
  } = useKiriStore();

  useEffect(() => {
    if (!iapPricesLoaded) {
      void loadStorePrices();
    }
  }, [iapPricesLoaded, loadStorePrices]);

  const [activeTab, setActiveTab] = useState<ShopTab>('all');
  const [lastPouchDrop, setLastPouchDrop] = useState<string | null>(null);

  const adEnabled = isAdMobEnabled();
  const offers = getStoreOffers();
  const remainingFreeGold = getRemainingShopFreeGoldClaims();
  const canClaimFreeGold = canClaimShopFreeGold();
  const remainingLuckyPouch = getRemainingLuckyPouchClaims();
  const isMockStore = !isNativeStorePlatform();

  const ownedSkins = save.ownedSkins ?? ['classic'];
  const equippedSkin = save.equippedSkin ?? 'classic';
  const consumables = save.consumables ?? { shield: 0, headStart: 0 };
  const reviveTickets = save.reviveTickets ?? 0;

  const showSkins = activeTab === 'all' || activeTab === 'skins';
  const showConsumables = activeTab === 'all' || activeTab === 'consumables';
  const showIap = activeTab === 'all' || activeTab === 'iap';

  const handleFreeGold = () => {
    if (!canClaimFreeGold) return;
    if (!adEnabled) {
      claimShopFreeGold();
      return;
    }
    requestRewardAd(
      `무료 ${SHOP_FREE_GOLD_REWARD}냥`,
      `짧은 광고를 시청하고 ${SHOP_FREE_GOLD_REWARD}냥을 즉시 수령합니다.`,
      () => {
        claimShopFreeGold();
      },
      false,
      'shop_free_gold',
    );
  };

  const handleOpenLuckyPouch = () => {
    const result = openLuckyPouch();
    if (result) {
      setLastPouchDrop(result.label);
    }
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

      <div
        role="tablist"
        aria-label="상점 카테고리"
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(4, 1fr)',
          gap: '6px',
          padding: '0 16px 10px',
          flexShrink: 0,
        }}
      >
        {SHOP_TABS.map((tab) => {
          const isSelected = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={isSelected}
              onClick={() => setActiveTab(tab.id)}
              style={{
                padding: '8px 4px',
                borderRadius: '12px',
                border: `2px solid ${isSelected ? 'var(--vermilion)' : 'var(--ink)'}`,
                background: isSelected ? 'var(--vermilion)' : 'var(--paper-card)',
                color: isSelected ? '#FFFFFF' : 'var(--ink)',
                fontFamily: 'var(--font-display)',
                fontSize: '12px',
                cursor: 'pointer',
                whiteSpace: 'nowrap',
                boxShadow: isSelected ? '0 3px 0 var(--ink)' : '0 2px 0 var(--border-paper)',
              }}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      <main className="page-scroll">
        {showSkins && (
          <>
            <h2 className="sec-title">고양이 복장</h2>
            <div className="blade-grid">
              {CAT_SKIN_LIST.map((skin) => {
                const isOwned = ownedSkins.includes(skin.id);
                const isEquipped = equippedSkin === skin.id;
                const canAfford = save.gold >= skin.cost;

                return (
                  <div
                    key={skin.id}
                    className={`ink-card ${isEquipped ? 'equipped' : ''}`}
                  >
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: '8px',
                      }}
                    >
                      <SamuraiCatPortrait
                        skinId={skin.id}
                        bladeId={save.equippedBlade}
                        size={54}
                      />

                      <span
                        className="card-perk"
                        style={{
                          padding: '2px 7px',
                          borderRadius: '999px',
                          background: '#FFF3F0',
                          border: '1px solid var(--vermilion)',
                        }}
                      >
                        {skin.perkLabel}
                      </span>
                    </div>

                    <div className="card-name">{skin.name}</div>
                    <div className="card-desc">{skin.tagline}</div>

                    <button
                      type="button"
                      className={`small-stamp-btn ${!isOwned && !canAfford ? 'locked' : ''}`}
                      disabled={isEquipped}
                      onClick={() => buyOrEquipSkin(skin.id)}
                    >
                      {isEquipped
                        ? '장착 중'
                        : isOwned
                          ? '장착'
                          : `${skin.cost.toLocaleString()}냥 구매`}
                    </button>
                  </div>
                );
              })}
            </div>
          </>
        )}

        {showConsumables && (
          <>
            <h2 className="sec-title">비급 · 행운 주머니</h2>

            <div className="row-card featured" style={{ flexDirection: 'column', alignItems: 'stretch' }}>
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '10px',
                }}
              >
                <div>
                  <span className="offer-badge">일일 한정</span>
                  <div className="card-name" style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <Sparkles size={16} color="var(--vermilion)" />
                    <span>일일 행운 주머니 · {LUCKY_POUCH_COST}냥</span>
                  </div>
                  <div className="card-desc">
                    부적·천상 출발 2장 + 250냥, 또는 최대 2,000냥 초대박!
                  </div>
                  <div
                    className="card-desc"
                    style={{ marginTop: '3px', fontWeight: 800, color: 'var(--ink)' }}
                  >
                    오늘 남은 횟수: {remainingLuckyPouch}/{MAX_LUCKY_POUCH_PER_DAY}
                  </div>
                </div>

                <button
                  type="button"
                  className={`small-stamp-btn ${
                    remainingLuckyPouch > 0 && save.gold < LUCKY_POUCH_COST ? 'locked' : ''
                  }`}
                  disabled={remainingLuckyPouch <= 0}
                  onClick={handleOpenLuckyPouch}
                >
                  {remainingLuckyPouch > 0 ? `${LUCKY_POUCH_COST}냥 열기` : '내일 다시'}
                </button>
              </div>

              {lastPouchDrop && (
                <div
                  style={{
                    marginTop: '4px',
                    padding: '6px 10px',
                    borderRadius: '10px',
                    background: '#FFF3CD',
                    border: '1.5px solid var(--gold-dark)',
                    fontSize: '12px',
                    fontWeight: 800,
                    color: 'var(--ink)',
                    textAlign: 'center',
                  }}
                >
                  🎉 최근 획득: {lastPouchDrop}
                </div>
              )}
            </div>

            {CONSUMABLE_BUNDLES.map((bundle) => {
              const ownedCount =
                bundle.boosterId === 'revive'
                  ? reviveTickets
                  : (consumables[bundle.boosterId] ?? 0);
              const canAfford = save.gold >= bundle.cost;

              return (
                <div key={bundle.id} className="row-card">
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '3px' }}>
                      {bundle.badge && <span className="offer-badge" style={{ marginBottom: 0 }}>{bundle.badge}</span>}
                      <span
                        style={{
                          padding: '2px 8px',
                          borderRadius: '999px',
                          background: '#E6F7F8',
                          border: '1px solid var(--jade)',
                          color: 'var(--jade)',
                          fontSize: '11px',
                          fontWeight: 800,
                        }}
                      >
                        보유 {ownedCount}장
                      </span>
                    </div>
                    <div className="card-name" style={{ display: 'flex', alignItems: 'center', gap: '5px' }}>
                      <Package size={15} />
                      <span>{bundle.name}</span>
                    </div>
                    <div className="card-desc">{bundle.desc}</div>
                  </div>

                  <button
                    type="button"
                    className={`small-stamp-btn ${!canAfford ? 'locked' : ''}`}
                    onClick={() => buyConsumableBundle(bundle.id)}
                  >
                    {bundle.cost.toLocaleString()}냥
                  </button>
                </div>
              );
            })}

            <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
              <button
                type="button"
                className="stamp-btn sakura"
                disabled={!canClaimFreeGold}
                onClick={handleFreeGold}
              >
                <Gift size={18} />
                <span>
                  {canClaimFreeGold
                    ? adEnabled
                      ? `광고 시청 · 무료 ${SHOP_FREE_GOLD_REWARD}냥`
                      : `도장 무료 지원금 +${SHOP_FREE_GOLD_REWARD}냥`
                    : '오늘 무료 냥 수령 완료'}
                </span>
              </button>
              <div
                className="card-desc"
                style={{ textAlign: 'center', fontWeight: 700 }}
              >
                오늘 남은 횟수: {remainingFreeGold}/{MAX_SHOP_FREE_GOLD_PER_DAY}
              </div>
            </div>
          </>
        )}

        {showIap && (
          <>
            <h2 className="sec-title">검객 보급품</h2>
            {offers.map((offer) => {
              const isOwned =
                (offer.id === 'remove_ads' && save.adsRemoved) ||
                (offer.id === 'starter_ronin' && save.starterBought) ||
                (offer.id === 'climb_pass_vip' && save.passVipActive) ||
                (offer.id === 'master_bundle' && Boolean(save.masterBundleBought));

              const isFeatured =
                offer.id === 'starter_ronin' ||
                offer.id === 'climb_pass_vip' ||
                offer.id === 'master_bundle';

              const display = resolveOfferDisplayPrice(offer, iapPrices, iapPricesLoaded);

              return (
                <div key={offer.id} className={`row-card ${isFeatured ? 'featured' : ''}`}>
                  <div>
                    {offer.badge && <span className="offer-badge">{offer.badge}</span>}
                    <div className="card-name">{offer.name}</div>
                    <div className="card-desc">{offer.description}</div>
                  </div>

                  <button
                    type="button"
                    className={`small-stamp-btn ${!isOwned && !display.purchasable ? 'locked' : ''}`}
                    disabled={isOwned || !display.purchasable || iapBusy}
                    onClick={() => openOffer(offer.id)}
                  >
                    {isOwned ? '보유 중' : display.label}
                  </button>
                </div>
              );
            })}
            {!isMockStore &&
              iapPricesLoaded &&
              offers.some((o) => !iapPrices[o.id]?.available) && (
                <button
                  type="button"
                  className="stamp-btn paper"
                  disabled={iapBusy}
                  onClick={() => void loadStorePrices()}
                >
                  <RotateCcw size={15} />
                  <span>스토어 가격 다시 불러오기</span>
                </button>
              )}
          </>
        )}

        <button
          type="button"
          className="stamp-btn paper"
          disabled={iapBusy}
          onClick={() => void runRestorePurchases()}
        >
          <RotateCcw size={15} />
          <span>{iapBusy ? '처리 중...' : '구매 복원'}</span>
        </button>

        <footer
          style={{
            marginTop: '4px',
            paddingTop: '10px',
            borderTop: '1.5px solid var(--border-paper)',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: '6px',
            textAlign: 'center',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px', fontSize: '12px' }}>
            <a
              href="https://qlemql.github.io/kiri-nyan/privacy.html"
              target="_blank"
              rel="noopener noreferrer"
              style={{ color: 'var(--ink-mid)', fontWeight: 700, textDecoration: 'underline' }}
            >
              개인정보처리방침
            </a>
            <span style={{ color: 'var(--border-paper)' }}>·</span>
            <a
              href="https://qlemql.github.io/kiri-nyan/terms.html"
              target="_blank"
              rel="noopener noreferrer"
              style={{ color: 'var(--ink-mid)', fontWeight: 700, textDecoration: 'underline' }}
            >
              이용약관
            </a>
          </div>
          {isMockStore && (
            <p style={{ fontSize: '11px', color: 'var(--ink-muted)', lineHeight: 1.4 }}>
              웹 프리뷰(테스트 모드)에서는 실제 스토어 결제가 청구되지 않으며,
              iOS App Store / Google Play 빌드에서 StoreKit 및 인앱 결제가 연동됩니다.
            </p>
          )}
        </footer>
      </main>
    </>
  );
};
