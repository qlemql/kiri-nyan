import { Award, Home, Store, Sword } from 'lucide-react';
import { getTrainingCost, PIGGY_BANK_UNLOCK_MIN, TRAINING_META } from '@/constants/gameData';
import { slashAudio } from '@/services/audio/slashAudio';
import { useKiriStore } from '@/stores/useKiriStore';
import type { TrainingKey } from '@/types';

const TRAINING_KEYS: TrainingKey[] = ['slashWidth', 'focusTime', 'goldBonus'];

interface SubScreenNavProps {
  active: 'dojo' | 'pass' | 'shop';
}

export const SubScreenNav = ({ active }: SubScreenNavProps) => {
  const {
    save,
    goTo,
    canUseDailyFreeShrine,
    canBreakPiggyBankToday,
    getUnclaimedPassAndAchievementCount,
  } = useKiriStore();

  const canFreeShrine = canUseDailyFreeShrine();
  const canAffordTraining = TRAINING_KEYS.some((key) => {
    const lv = save.training[key];
    return lv < TRAINING_META[key].maxLevel && save.gold >= getTrainingCost(key, lv);
  });
  const dojoNeedsAttention = canFreeShrine || canAffordTraining;
  const unclaimedPass = getUnclaimedPassAndAchievementCount();
  const piggyReady =
    (save.piggyBankGold ?? 0) >= PIGGY_BANK_UNLOCK_MIN && canBreakPiggyBankToday();

  const navTo = (target: 'home' | 'dojo' | 'pass' | 'shop') => {
    if (target === active) return;
    slashAudio.playUiTap();
    goTo(target);
  };

  return (
    <nav className="sub-bottom-nav" aria-label="빠른 이동 메뉴">
      <button
        type="button"
        className="sub-nav-btn"
        onClick={() => navTo('home')}
      >
        <Home size={17} />
        <span>홈</span>
      </button>

      <button
        type="button"
        className={`sub-nav-btn has-badge ${active === 'dojo' ? 'active' : ''}`}
        aria-current={active === 'dojo' ? 'page' : undefined}
        onClick={() => navTo('dojo')}
      >
        <Sword size={17} />
        <span>도장</span>
        {active !== 'dojo' && dojoNeedsAttention && <span className="alert-dot" aria-hidden="true" />}
      </button>

      <button
        type="button"
        className={`sub-nav-btn has-badge ${active === 'pass' ? 'active' : ''}`}
        aria-current={active === 'pass' ? 'page' : undefined}
        onClick={() => navTo('pass')}
      >
        <Award size={17} />
        <span>임무·패스</span>
        {active !== 'pass' && unclaimedPass > 0 && (
          <span className="alert-count-badge dock-badge" aria-hidden="true">
            {unclaimedPass > 9 ? '9+' : unclaimedPass}
          </span>
        )}
      </button>

      <button
        type="button"
        className={`sub-nav-btn has-badge ${active === 'shop' ? 'active' : ''}`}
        aria-current={active === 'shop' ? 'page' : undefined}
        onClick={() => navTo('shop')}
      >
        <Store size={17} />
        <span>상점</span>
        {active !== 'shop' && piggyReady && <span className="alert-dot" aria-hidden="true" />}
      </button>
    </nav>
  );
};
