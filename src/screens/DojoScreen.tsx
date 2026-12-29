import { ArrowLeft, Coins } from 'lucide-react';
import {
  BLADE_LIST,
  getTrainingCost,
  getZoneCombatAdvisory,
  TRAINING_META,
} from '@/constants/gameData';
import { isAdMobEnabled } from '@/services/monetization/adAdapter';
import { useKiriStore } from '@/stores/useKiriStore';
import type { BladeId, TrainingKey } from '@/types';

const TRAINING_KEYS: TrainingKey[] = ['slashWidth', 'focusTime', 'goldBonus'];

export const DojoScreen = () => {
  const {
    save,
    trialBladeId,
    goTo,
    upgradeTraining,
    buyOrEquipBlade,
    grantTrialBlade,
    canUseDailyTrialBlade,
    claimDailyTrialBlade,
    requestRewardAd,
  } = useKiriStore();

  const adEnabled = isAdMobEnabled();
  const canFreeTrialToday = canUseDailyTrialBlade();
  const nextGoalHeight = Math.max(100, save.bestHeight + 40);
  const dojoAdvisory = getZoneCombatAdvisory(
    nextGoalHeight,
    save.equippedBlade,
    save.training,
  );

  const handleTrialBlade = (id: BladeId, name: string) => {
    if (!adEnabled) {
      claimDailyTrialBlade(id);
      return;
    }
    requestRewardAd(
      `${name} 1판 체험`,
      `짧은 광고를 시청하고 다음 출격에서 ${name}을 무료로 체험합니다.`,
      () => grantTrialBlade(id),
      false,
      'trial_blade',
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
        <h1 className="screen-title">도장 수련</h1>
        <div className="gold-pill">
          <Coins size={16} className="gold-icon" />
          <span>{save.gold.toLocaleString()}냥</span>
        </div>
      </header>

      <main className="page-scroll">
        {dojoAdvisory && (
          <div className="row-card featured" role="region" aria-label="다음 돌파 구간 권장 수련">
            <div>
              <span className="offer-badge">{dojoAdvisory.spec.zoneLabel} 대비 권장 스펙</span>
              <div className="card-name">
                권장 명검: {dojoAdvisory.recommendedBladeName} · 집중 Lv.{dojoAdvisory.spec.minFocusLevel}+
              </div>
              <div className="card-desc">{dojoAdvisory.spec.hazardNote}</div>
            </div>
          </div>
        )}

        <h2 className="sec-title">검술 수련</h2>
        {TRAINING_KEYS.map((key) => {
          const meta = TRAINING_META[key];
          const lv = save.training[key];
          const isMax = lv >= meta.maxLevel;
          const cost = getTrainingCost(key, lv);
          const notEnoughGold = !isMax && save.gold < cost;

          return (
            <div key={key} className="row-card">
              <div>
                <div className="card-name">
                  {meta.name} Lv.{lv} ({meta.formatValue(lv)})
                </div>
                <div className="card-desc">{meta.desc}</div>
              </div>
              <button
                type="button"
                className={`small-stamp-btn ${notEnoughGold ? 'locked' : ''}`}
                disabled={isMax}
                onClick={() => {
                  if (notEnoughGold) {
                    goTo('shop');
                  } else {
                    upgradeTraining(key);
                  }
                }}
              >
                {isMax ? 'MAX' : notEnoughGold ? '냥 부족 · 상점' : `${cost}냥`}
              </button>
            </div>
          );
        })}

        <h2 className="sec-title">명검 도감</h2>
        <section className="blade-grid">
          {BLADE_LIST.map((blade) => {
            const owned = save.ownedBlades.includes(blade.id);
            const equipped = save.equippedBlade === blade.id;
            const isTrialArmed = trialBladeId === blade.id;
            const notEnoughGold = !owned && save.gold < blade.cost;

            return (
              <div key={blade.id} className={`ink-card ${equipped ? 'equipped' : ''}`}>
                <div className={`blade-ribbon b-${blade.id}`} aria-hidden="true" />
                <div className="card-name">{blade.name}</div>
                <div className="card-perk">{blade.perkLabel}</div>
                <div className="card-desc">{blade.tagline}</div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', marginTop: 'auto' }}>
                  <button
                    type="button"
                    className={`small-stamp-btn ${notEnoughGold ? 'locked' : ''}`}
                    disabled={equipped}
                    onClick={() => {
                      if (notEnoughGold) {
                        goTo('shop');
                      } else {
                        buyOrEquipBlade(blade.id);
                      }
                    }}
                  >
                    {equipped
                      ? '장착 중'
                      : owned
                        ? '장착하기'
                        : notEnoughGold
                          ? '냥 부족 · 상점'
                          : `${blade.cost}냥`}
                  </button>

                  {!owned && (
                    <button
                      type="button"
                      className="small-stamp-btn"
                      disabled={isTrialArmed || (!adEnabled && !canFreeTrialToday)}
                      onClick={() => handleTrialBlade(blade.id, blade.name)}
                      style={
                        isTrialArmed || (!adEnabled && !canFreeTrialToday)
                          ? undefined
                          : {
                              background: '#FFF5F8',
                              borderColor: 'var(--sakura)',
                              color: 'var(--sakura-dark)',
                              boxShadow: '0 2px 0 var(--sakura)',
                              fontSize: '12px',
                              padding: '6px 10px',
                            }
                      }
                    >
                      {isTrialArmed
                        ? '체험 장착 중'
                        : adEnabled
                          ? '🎬 1판 체험'
                          : canFreeTrialToday
                            ? '⚔️ 무료 1판 체험'
                            : '오늘 체험 완료'}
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
