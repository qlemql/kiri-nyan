import { ArrowLeft, Coins } from 'lucide-react';
import {
  BLADE_LIST,
  getTrainingCost,
  TRAINING_META,
} from '@/constants/gameData';
import { useKiriStore } from '@/stores/useKiriStore';
import type { TrainingKey } from '@/types';

const TRAINING_KEYS: TrainingKey[] = ['slashWidth', 'focusTime', 'goldBonus'];

export const DojoScreen = () => {
  const { save, goTo, upgradeTraining, buyOrEquipBlade } = useKiriStore();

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
        <h2 className="sec-title">검술 수련</h2>
        {TRAINING_KEYS.map((key) => {
          const meta = TRAINING_META[key];
          const lv = save.training[key];
          const isMax = lv >= meta.maxLevel;
          const cost = getTrainingCost(key, lv);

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
                className="small-stamp-btn"
                disabled={isMax || save.gold < cost}
                onClick={() => upgradeTraining(key)}
              >
                {isMax ? 'MAX' : `${cost}냥`}
              </button>
            </div>
          );
        })}

        <h2 className="sec-title">명검 도감</h2>
        <section className="blade-grid">
          {BLADE_LIST.map((blade) => {
            const owned = save.ownedBlades.includes(blade.id);
            const equipped = save.equippedBlade === blade.id;

            return (
              <div key={blade.id} className={`ink-card ${equipped ? 'equipped' : ''}`}>
                <div className={`blade-ribbon b-${blade.id}`} aria-hidden="true" />
                <div className="card-name">{blade.name}</div>
                <div className="card-perk">{blade.perkLabel}</div>
                <div className="card-desc">{blade.tagline}</div>

                <button
                  type="button"
                  className={`small-stamp-btn ${!owned && save.gold < blade.cost ? 'locked' : ''}`}
                  disabled={equipped}
                  onClick={() => buyOrEquipBlade(blade.id)}
                >
                  {equipped ? '장착 중' : owned ? '장착하기' : `${blade.cost}냥`}
                </button>
              </div>
            );
          })}
        </section>
      </main>
    </>
  );
};
