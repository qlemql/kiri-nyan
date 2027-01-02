import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, Coins, Crown, Gift, Heart, RotateCcw, Shield, Sparkles, Swords } from 'lucide-react';
import { GoldPill } from '@/components/GoldPill';
import { SamuraiCatPortrait } from '@/components/SamuraiCatPortrait';
import { SubScreenNav } from '@/components/SubScreenNav';
import {
  CAT_SKIN_LIST,
  CONSUMABLE_BUNDLES,
  LUCKY_POUCH_COST,
  MAX_LUCKY_POUCH_PER_DAY,
  PIGGY_BANK_MAX,
  PIGGY_BANK_UNLOCK_MIN,
} from '@/constants/gameData';
import {
  isAdMobEnabled,
  isNativeStorePlatform,
  MAX_SHOP_FREE_GOLD_PER_DAY,
} from '@/services/monetization/adAdapter';
import {
  findStoreOffer,
  getStoreOffers,
  resolveOfferDisplayPrice,
} from '@/services/monetization/iapAdapter';
import { slashAudio } from '@/services/audio/slashAudio';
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
    iapPricesLoading,
    iapBusy,
    loadStorePrices,
    canBreakPiggyBankToday,
  } = useKiriStore();

  const offers = getStoreOffers();
  const autoFetchedRef = useRef(false);

  useEffect(() => {
    if (autoFetchedRef.current) return;
    const missingAny = offers.some((o) => !iapPrices[o.id]?.available);
    if ((!iapPricesLoaded || missingAny) && !iapPricesLoading) {
      autoFetchedRef.current = true;
      void loadStorePrices();
    }
  }, [iapPricesLoaded, iapPricesLoading, iapPrices, loadStorePrices, offers]);

  const [activeTab, setActiveTab] = useState<ShopTab>('all');
  const [lastPouchDrop, setLastPouchDrop] = useState<string | null>(null);

  const adEnabled = isAdMobEnabled();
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
  const piggyBankGold = save.piggyBankGold ?? 0;
  const piggyCanBreakToday = canBreakPiggyBankToday();
  const piggyReady = piggyBankGold >= PIGGY_BANK_UNLOCK_MIN && piggyCanBreakToday;
  const piggyPct = Math.min(100, Math.round((piggyBankGold / PIGGY_BANK_MAX) * 100));
  const goldSmallOffer = findStoreOffer('gold_small');
  const piggyPriceDisplay = goldSmallOffer
    ? resolveOfferDisplayPrice(goldSmallOffer, iapPrices, iapPricesLoaded)
    : null;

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
        <GoldPill gold={save.gold} />
      </header>

      <div className="segmented-tabs" role="tablist" aria-label="상점 카테고리">
        {SHOP_TABS.map((tab) => {
          const isSelected = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={isSelected}
              className={`segmented-tab ${isSelected ? 'active' : ''}`}
              onClick={() => {
                slashAudio.playUiTap();
                setActiveTab(tab.id);
              }}
            >
              <span>{tab.label}</span>
              {tab.id === 'iap' && piggyReady && <span className="tab-dot" aria-hidden="true" />}
            </button>
          );
        })}
      </div>

      <main className="page-scroll page-enter">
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
                    <div className="shop-skin-top">
                      <div
                        className="shop-skin-portrait-ring"
                        style={{
                          borderColor: `${skin.accentColor}66`,
                          background: `radial-gradient(circle at 45% 35%, #FFFFFF 0%, ${skin.accentColor}1C 100%)`,
                        }}
                      >
                        <SamuraiCatPortrait
                          skinId={skin.id}
                          bladeId={save.equippedBlade}
                          size={50}
                        />
                      </div>

                      <span className="shop-skin-perk">
                        {skin.perkLabel}
                      </span>
                    </div>

                    <div className="card-name">{skin.name}</div>
                    <div className="card-desc">{skin.tagline}</div>

                    <button
                      type="button"
                      className={`small-stamp-btn ${
                        !isOwned && !canAfford ? 'locked' : !isEquipped ? 'accent-vermilion' : ''
                      }`}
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

            <div className="row-card featured lucky-pouch-card" style={{ flexDirection: 'column', alignItems: 'stretch' }}>
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '10px',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0 }}>
                  <div className="shop-item-icon-box tier-pouch" aria-hidden="true">
                    <Sparkles size={19} />
                  </div>
                  <div style={{ minWidth: 0 }}>
                    <span className="offer-badge">일일 한정</span>
                    <div className="card-name">
                      일일 행운 주머니 · {LUCKY_POUCH_COST}냥
                    </div>
                    <div className="card-desc">
                      부적·천상 출발 2장 + 150냥, 또는 최대 2,000냥 초대박!
                    </div>
                    <div
                      className="card-desc"
                      style={{ marginTop: '3px', fontWeight: 800, color: 'var(--ink)' }}
                    >
                      오늘 남은 횟수: {remainingLuckyPouch}/{MAX_LUCKY_POUCH_PER_DAY}
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  className={`small-stamp-btn ${
                    remainingLuckyPouch > 0 && save.gold < LUCKY_POUCH_COST
                      ? 'locked'
                      : remainingLuckyPouch > 0
                        ? 'accent-gold'
                        : ''
                  }`}
                  disabled={remainingLuckyPouch <= 0}
                  onClick={handleOpenLuckyPouch}
                >
                  {remainingLuckyPouch > 0 ? `${LUCKY_POUCH_COST}냥 열기` : '내일 다시'}
                </button>
              </div>

              {lastPouchDrop && (
                <div className="lucky-pouch-drop">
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
                <div key={bundle.id} className="row-card shop-bundle-row">
                  <div className="shop-row-lead">
                    <div className={`shop-item-icon-box tier-${bundle.boosterId}`} aria-hidden="true">
                      {bundle.boosterId === 'shield' && <Shield size={18} />}
                      {bundle.boosterId === 'headStart' && <Sparkles size={18} />}
                      {bundle.boosterId === 'revive' && <Heart size={18} />}
                    </div>
                    <div style={{ minWidth: 0 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '3px' }}>
                        {bundle.badge && <span className="offer-badge" style={{ marginBottom: 0 }}>{bundle.badge}</span>}
                        <span className="shop-owned-pill">
                          보유 {ownedCount}장
                        </span>
                      </div>
                      <div className="card-name">{bundle.name}</div>
                      <div className="card-desc">{bundle.desc}</div>
                    </div>
                  </div>

                  <button
                    type="button"
                    className={`small-stamp-btn ${canAfford ? 'accent-vermilion' : 'locked'}`}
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
            <div className={`piggy-card ${piggyReady ? 'ready' : ''}`}>
              <div className="piggy-card-head">
                <div>
                  <span className="offer-badge" style={{ marginBottom: 4 }}>
                    {piggyReady ? '개봉 가능!' : '매 판 +30% 적립'}
                  </span>
                  <div className="card-name">🐷 황금 저금통</div>
                </div>
                <div className="piggy-amount">
                  {piggyBankGold.toLocaleString()}
                  <span> / {PIGGY_BANK_MAX.toLocaleString()}냥</span>
                </div>
              </div>
              <div className="pity-track">
                <div className="pity-fill piggy" style={{ width: `${piggyPct}%` }} />
              </div>
              <div className="card-desc">
                {piggyPriceDisplay?.purchasable
                  ? `출격마다 획득 냥의 30%가 무료로 추가 적립됩니다. 2,500냥 이상이면 ${piggyPriceDisplay.label}에 기본 2,500냥 + 저금통 전액을 수령합니다!`
                  : '출격마다 획득 냥의 30%가 무료로 추가 적립됩니다. 2,500냥 이상이면 소형 냥 주머니 구매 시 기본 2,500냥 + 저금통 전액을 수령합니다!'}
              </div>
              <button
                type="button"
                className={`stamp-btn ${piggyReady ? 'gold' : 'paper'} compact`}
                disabled={!piggyReady || iapBusy}
                onClick={() => openOffer('gold_small')}
              >
                {piggyReady
                  ? `지금 깨기 · 총 ${(2500 + piggyBankGold).toLocaleString()}냥${piggyPriceDisplay?.purchasable ? ` (${piggyPriceDisplay.label})` : ''}`
                  : !piggyCanBreakToday
                    ? '오늘 개봉 완료 · 내일 다시 개봉 가능'
                    : `2,500냥 달성 시 개봉 가능 (${Math.max(0, PIGGY_BANK_UNLOCK_MIN - piggyBankGold).toLocaleString()}냥 남음)`}
              </button>
            </div>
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

              const isGoldBigFirst =
                offer.id === 'gold_big' && !save.goldBigFirstBought;
              const display = resolveOfferDisplayPrice(offer, iapPrices, iapPricesLoaded);
              const badgeText = isGoldBigFirst
                ? '첫 구매 2배 · 30,000냥!'
                : offer.id === 'gold_big'
                  ? '최고 혜택'
                  : offer.badge;

              const isFlagship =
                offer.id === 'starter_ronin' || offer.id === 'master_bundle';
              const isGoldTier =
                isGoldBigFirst || offer.id === 'climb_pass_vip';
              const btnAccentClass = isFlagship
                ? 'accent-vermilion'
                : isGoldTier
                  ? 'accent-gold'
                  : '';

              return (
                <div
                  key={offer.id}
                  className={`row-card shop-offer-row ${isFeatured ? 'featured' : ''} ${
                    isFlagship ? 'tier-flagship' : isGoldTier ? 'tier-gold' : ''
                  }`}
                >
                  <div className="shop-row-lead">
                    <div className={`shop-offer-emblem tier-${offer.id}`} aria-hidden="true">
                      {offer.id === 'starter_ronin' && <Swords size={18} />}
                      {offer.id === 'climb_pass_vip' && <Crown size={18} />}
                      {offer.id === 'remove_ads' && <Sparkles size={18} />}
                      {offer.id === 'master_bundle' && <Crown size={18} />}
                      {offer.id === 'gold_small' && <Coins size={18} />}
                      {offer.id === 'gold_big' && <Gift size={18} />}
                    </div>
                    <div style={{ minWidth: 0 }}>
                      {badgeText && <span className="offer-badge">{badgeText}</span>}
                      <div className="card-name">{offer.name}</div>
                      <div className="card-desc">{offer.description}</div>
                    </div>
                  </div>

                  <button
                    type="button"
                    className={`small-stamp-btn ${btnAccentClass} ${!isOwned && !display.purchasable ? 'locked' : ''}`}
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

      <SubScreenNav active="shop" />
    </>
  );
};
