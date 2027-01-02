import { useEffect, useState } from 'react';
import { ArrowLeft, Clock, Coins, Sparkles, Swords, X } from 'lucide-react';
import { GoldPill } from '@/components/GoldPill';
import { SamuraiCatPortrait } from '@/components/SamuraiCatPortrait';
import { SubScreenNav } from '@/components/SubScreenNav';
import {
  BLADE_LIST,
  BLADES,
  CAT_SKIN_LIST,
  computeCollectionMastery,
  computeCombatPower,
  computeRelicBonuses,
  getTrainingCost,
  getZoneCombatAdvisory,
  MAX_EQUIPPED_RELICS,
  MAX_RELIC_LEVEL,
  RELIC_LIST,
  RELIC_RARITY_META,
  RELIC_SHARDS_PER_LEVEL,
  RELICS,
  SHRINE_LEGENDARY_PITY,
  SHRINE_MULTI_COST,
  SHRINE_SUMMON_COST,
  TRAINING_META,
} from '@/constants/gameData';
import { isAdMobEnabled } from '@/services/monetization/adAdapter';
import { slashAudio } from '@/services/audio/slashAudio';
import { useKiriStore } from '@/stores/useKiriStore';
import type { BladeId, ShrineSummonResult, TrainingKey } from '@/types';

const TRAINING_KEYS: TrainingKey[] = ['slashWidth', 'focusTime', 'goldBonus'];
type DojoTab = 'training' | 'blades' | 'relics';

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
    canUseDailyFreeShrine,
    summonShrineRelic,
    toggleEquipRelic,
    requestRewardAd,
  } = useKiriStore();

  const [tab, setTab] = useState<DojoTab>('training');
  const [lastPulls, setLastPulls] = useState<ShrineSummonResult[] | null>(null);
  const [showPullModal, setShowPullModal] = useState(false);

  useEffect(() => {
    if (!showPullModal) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setShowPullModal(false);
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [showPullModal]);

  const adEnabled = isAdMobEnabled();
  const canFreeTrialToday = canUseDailyTrialBlade();
  const canFreeShrineToday = canUseDailyFreeShrine();
  const nextGoalHeight = Math.max(100, save.bestHeight + 40);
  const dojoAdvisory = getZoneCombatAdvisory(
    nextGoalHeight,
    save.equippedBlade,
    save.training,
  );

  const relics = save.relics ?? {};
  const equippedRelics = save.equippedRelics ?? [];
  const pityCount = save.shrinePityCount ?? 0;
  const relicBonuses = computeRelicBonuses(relics, equippedRelics);
  const mastery = computeCollectionMastery(save);
  const combatPower = computeCombatPower(save);
  const ownedSkinsCount = (save.ownedSkins ?? ['classic']).length;
  const canAffordTraining = TRAINING_KEYS.some((key) => {
    const lv = save.training[key];
    return lv < TRAINING_META[key].maxLevel && save.gold >= getTrainingCost(key, lv);
  });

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

  const handleFreeShrineDraw = () => {
    if (!canFreeShrineToday) return;
    if (!adEnabled) {
      const res = summonShrineRelic(1, true);
      if (res) {
        setLastPulls(res);
        setShowPullModal(true);
      }
      return;
    }
    requestRewardAd(
      '신사 무료 유물 소환',
      '짧은 광고를 시청하고 오늘의 신사 유물 1회를 무료 소환합니다.',
      () => {
        const res = summonShrineRelic(1, true);
        if (res) {
          setLastPulls(res);
          setShowPullModal(true);
        }
      },
      false,
      'shrine_free_draw',
    );
  };

  const handleSummon = (count: 1 | 10) => {
    const res = summonShrineRelic(count, false);
    if (res) {
      setLastPulls(res);
      setShowPullModal(true);
    }
  };

  const highestPullRarity = lastPulls?.some((r) => r.rarity === 'mythic')
    ? 'mythic'
    : lastPulls?.some((r) => r.rarity === 'legendary')
      ? 'legendary'
      : lastPulls?.some((r) => r.rarity === 'epic')
        ? 'epic'
        : 'rare';
  const pullModalHeading =
    highestPullRarity === 'mythic'
      ? '✨ 신화 강림!'
      : highestPullRarity === 'legendary'
        ? '👑 전설 출현!'
        : highestPullRarity === 'epic'
          ? '💎 영웅 획득!'
          : '⛩️ 신사 소환 완료';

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
        <GoldPill gold={save.gold} />
      </header>

      <div className="segmented-tabs" role="tablist" aria-label="도장 메뉴">
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'training'}
          className={`segmented-tab ${tab === 'training' ? 'active' : ''}`}
          onClick={() => {
            slashAudio.playUiTap();
            setTab('training');
          }}
        >
          <span>수련</span>
          {canAffordTraining && <span className="tab-dot" aria-hidden="true" />}
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'blades'}
          className={`segmented-tab ${tab === 'blades' ? 'active' : ''}`}
          onClick={() => {
            slashAudio.playUiTap();
            setTab('blades');
          }}
        >
          <span>명검 도감</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'relics'}
          className={`segmented-tab ${tab === 'relics' ? 'active' : ''}`}
          onClick={() => {
            slashAudio.playUiTap();
            setTab('relics');
          }}
        >
          <span>신사 유물</span>
          {canFreeShrineToday && <span className="tab-dot" aria-hidden="true" />}
        </button>
      </div>

      <main className="page-scroll page-enter">
        <div className="mastery-banner" role="region" aria-label="도감 수집 마스터리">
          <div className="mastery-banner-top">
            <span className="mastery-title">전투력 {combatPower.toLocaleString()}</span>
            <span className="mastery-counts">
              명검 {save.ownedBlades.length}/{BLADE_LIST.length} · 복장 {ownedSkinsCount}/{CAT_SKIN_LIST.length} · 유물 Lv.{mastery.totalRelicLevels}
            </span>
          </div>
          <div className="mastery-bonus-row">
            <span>영구 수집 보너스:</span>
            <strong>
              사거리 +{mastery.bonusRangePx}px · 냥 +{mastery.bonusGoldPct}% · 집중 +{mastery.bonusFocusSec.toFixed(2)}s
            </strong>
          </div>
        </div>

        {tab === 'training' && (
          <>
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
              const nextGainLabel =
                key === 'slashWidth'
                  ? '+4px'
                  : key === 'focusTime'
                    ? '+0.3s'
                    : '+15%';

              return (
                <div key={key} className="row-card training-row-card">
                  <div className={`training-icon-box tier-${key}`} aria-hidden="true">
                    {key === 'slashWidth' && <Swords size={18} />}
                    {key === 'focusTime' && <Clock size={18} />}
                    {key === 'goldBonus' && <Coins size={18} />}
                  </div>
                  <div className="training-card-body">
                    <div className="training-title-line">
                      <span className="card-name">
                        {meta.name} Lv.{lv}/{meta.maxLevel} ({meta.formatValue(lv)})
                      </span>
                      {!isMax && <span className="training-next-chip">{nextGainLabel}</span>}
                    </div>
                    <div className="training-progress-track" aria-hidden="true">
                      <div
                        className="training-progress-fill"
                        style={{ width: `${Math.min(100, Math.round((lv / meta.maxLevel) * 100))}%` }}
                      />
                    </div>
                    <div className="card-desc">{meta.desc}</div>
                  </div>
                  <button
                    type="button"
                    className={`small-stamp-btn ${
                      notEnoughGold ? 'locked' : !isMax ? 'accent-vermilion' : ''
                    }`}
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

            <div className="dojo-loadout-card" role="region" aria-label="현재 출격 장비">
              <SamuraiCatPortrait
                skinId={save.equippedSkin ?? 'classic'}
                bladeId={trialBladeId ?? save.equippedBlade}
                size={54}
              />
              <div className="dojo-loadout-info">
                <span className="dojo-loadout-eyebrow">현재 출격 장비</span>
                <div className="card-name">
                  {BLADES[trialBladeId ?? save.equippedBlade].name}
                  {trialBladeId ? ' (체험)' : ''}
                </div>
                <div className="dojo-loadout-meta">
                  {BLADES[trialBladeId ?? save.equippedBlade].passiveLabel} · 유물 {equippedRelics.length}/{MAX_EQUIPPED_RELICS}
                </div>
              </div>
              <button
                type="button"
                className="small-stamp-btn accent-vermilion dojo-launch-btn"
                onClick={() => {
                  slashAudio.playUiTap();
                  goTo('play');
                }}
              >
                <Swords size={13} />
                <span>바로 출격</span>
              </button>
            </div>
          </>
        )}

        {tab === 'blades' && (
          <>
            <h2 className="sec-title">명검 도감 (고유 전투 패시브)</h2>
            <section className="blade-grid">
              {BLADE_LIST.map((blade) => {
                const owned = save.ownedBlades.includes(blade.id);
                const equipped = save.equippedBlade === blade.id;
                const isTrialArmed = trialBladeId === blade.id;
                const notEnoughGold = !owned && save.gold < blade.cost;

                return (
                  <div key={blade.id} className={`ink-card blade-card ${equipped ? 'equipped' : ''}`}>
                    <div
                      className="blade-showcase"
                      style={{
                        background: `linear-gradient(135deg, ${blade.trailSecondary}22 0%, ${blade.trailPrimary}14 100%)`,
                        borderColor: `${blade.trailPrimary}38`,
                      }}
                    >
                      <svg
                        viewBox="0 0 140 36"
                        className="blade-katana-svg"
                        aria-hidden="true"
                      >
                        <defs>
                          <linearGradient id={`bg-${blade.id}`} x1="0%" y1="0%" x2="100%" y2="0%">
                            <stop offset="0%" stopColor={blade.trailSecondary} />
                            <stop offset="65%" stopColor={blade.trailPrimary} />
                            <stop offset="100%" stopColor="#FFFFFF" />
                          </linearGradient>
                        </defs>
                        {/* Glow arc */}
                        <path
                          d="M12 24 Q72 22 132 11"
                          stroke={blade.trailPrimary}
                          strokeWidth="7"
                          strokeOpacity="0.22"
                          strokeLinecap="round"
                          fill="none"
                        />
                        {/* Hilt (Tsuka) */}
                        <path
                          d="M10 22 L34 20"
                          stroke="#292524"
                          strokeWidth="5.5"
                          strokeLinecap="round"
                        />
                        <path
                          d="M15 21.5 L18 21.2 M22 21 L25 20.7 M29 20.4 L31 20.2"
                          stroke={blade.scarfColor}
                          strokeWidth="2.5"
                          strokeLinecap="round"
                        />
                        {/* Guard (Tsuba) */}
                        <rect
                          x="34"
                          y="13"
                          width="4.5"
                          height="13.5"
                          rx="2"
                          transform="rotate(-5 36 20)"
                          fill="#E2A925"
                          stroke="#292524"
                          strokeWidth="1"
                        />
                        {/* Blade */}
                        <path
                          d="M38 17.5 Q84 15.5 130 9.5 Q122 16 112 18.5 Q76 22 38 22.5 Z"
                          fill={`url(#bg-${blade.id})`}
                          stroke="#1C1917"
                          strokeOpacity="0.28"
                          strokeWidth="0.8"
                        />
                        {/* Tip glint */}
                        <circle cx="129" cy="10" r="2.2" fill="#FFFFFF" opacity="0.95" />
                      </svg>
                      {equipped ? (
                        <span className="blade-equipped-badge">장착 중</span>
                      ) : owned ? (
                        <span className="blade-owned-badge">보유 중</span>
                      ) : null}
                    </div>
                    <div className="card-name">{blade.name}</div>
                    <div className="card-perk">{blade.perkLabel}</div>
                    <div className="blade-passive-pill">고유 · {blade.passiveLabel}</div>
                    <div className="card-desc">{blade.tagline}</div>

                    <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', marginTop: 'auto' }}>
                      <button
                        type="button"
                        className={`small-stamp-btn ${
                          notEnoughGold ? 'locked' : !equipped ? 'accent-vermilion' : ''
                        }`}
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
                              : `${blade.cost.toLocaleString()}냥`}
                      </button>

                      {!owned && (
                        <button
                          type="button"
                          className={`small-stamp-btn ${
                            isTrialArmed || (!adEnabled && !canFreeTrialToday) ? '' : 'blade-trial-btn'
                          }`}
                          disabled={isTrialArmed || (!adEnabled && !canFreeTrialToday)}
                          onClick={() => handleTrialBlade(blade.id, blade.name)}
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
          </>
        )}

        {tab === 'relics' && (
          <>
            <div className="shrine-panel">
              <div className="shrine-header">
                <div>
                  <span className="offer-badge" style={{ marginBottom: 4 }}>신사 유물 소환</span>
                  <div className="card-name">전설·신화 확정 천장</div>
                </div>
                <span className="shrine-pity-num">
                  {pityCount} / {SHRINE_LEGENDARY_PITY}
                </span>
              </div>

              <div className="pity-track" role="progressbar" aria-valuenow={pityCount} aria-valuemin={0} aria-valuemax={SHRINE_LEGENDARY_PITY}>
                <div
                  className="pity-fill"
                  style={{ width: `${Math.min(100, Math.round((pityCount / SHRINE_LEGENDARY_PITY) * 100))}%` }}
                />
              </div>

              <div className="card-desc" style={{ fontSize: '11px' }}>
                확률: 희귀 58% · 영웅 30% · 전설 10% · 신화 2% (10연차 영웅+ 확정)
              </div>

              <div className="shrine-btn-stack">
                <button
                  type="button"
                  className="stamp-btn sakura compact"
                  disabled={!canFreeShrineToday}
                  onClick={handleFreeShrineDraw}
                >
                  <Sparkles size={14} />
                  <span>{canFreeShrineToday ? (adEnabled ? '무료(광고) 1회 소환' : '일일 무료 1회 소환') : '오늘 무료 소환 완료'}</span>
                </button>
                <div className="shrine-btn-pair">
                  <button
                    type="button"
                    className="stamp-btn paper compact"
                    disabled={save.gold < SHRINE_SUMMON_COST}
                    onClick={() => handleSummon(1)}
                  >
                    1회 · {SHRINE_SUMMON_COST.toLocaleString()}냥
                  </button>
                  <button
                    type="button"
                    className="stamp-btn gold compact"
                    disabled={save.gold < SHRINE_MULTI_COST}
                    onClick={() => handleSummon(10)}
                  >
                    10연 · {SHRINE_MULTI_COST.toLocaleString()}냥
                  </button>
                </div>
              </div>

              {lastPulls && lastPulls.length > 0 && (
                <div className="shrine-pull-result">
                  {lastPulls.map((item, idx) => {
                    const def = RELICS[item.relicId];
                    const rMeta = RELIC_RARITY_META[item.rarity];
                    return (
                      <span
                        key={`${item.relicId}-${idx}`}
                        className={`shrine-pull-chip ${
                          item.rarity === 'mythic' || item.rarity === 'legendary' ? 'high-rarity' : ''
                        }`}
                        style={{ borderColor: rMeta.color, color: rMeta.color, background: rMeta.bg }}
                      >
                        {def.icon} {def.name}
                        {item.isNew ? ' NEW' : item.leveledUp ? ` Lv.${item.newLevel}` : ''}
                      </span>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="relic-slots-bar">
              <div className="relic-slots-title">
                장착 유물 ({equippedRelics.length}/{MAX_EQUIPPED_RELICS})
              </div>
              <div className="relic-socket-grid">
                {Array.from({ length: MAX_EQUIPPED_RELICS }, (_, idx) => {
                  const rid = equippedRelics[idx];
                  if (!rid) {
                    return (
                      <div key={`empty-${idx}`} className="relic-socket-slot" aria-label="빈 유물 슬롯">
                        <span className="relic-socket-empty">+ 빈 슬롯</span>
                      </div>
                    );
                  }
                  const def = RELICS[rid];
                  const lv = relics[rid]?.level ?? 1;
                  const rMeta = RELIC_RARITY_META[def.rarity];
                  return (
                    <button
                      key={rid}
                      type="button"
                      className="relic-socket-slot filled"
                      style={{ borderColor: rMeta.color }}
                      onClick={() => toggleEquipRelic(rid)}
                      title="탭하여 장착 해제"
                    >
                      <span className="relic-socket-icon">{def.icon}</span>
                      <span className="relic-socket-name">{def.name}</span>
                      <span className="relic-socket-lv">Lv.{lv}</span>
                    </button>
                  );
                })}
              </div>
              <div className="relic-slots-summary">
                {relicBonuses.bonusRangePx > 0 && <span>사거리 +{relicBonuses.bonusRangePx}px</span>}
                {relicBonuses.bonusGoldPct > 0 && <span>냥 +{relicBonuses.bonusGoldPct}%</span>}
                {relicBonuses.bonusFocusSec > 0 && <span>집중 +{relicBonuses.bonusFocusSec.toFixed(2)}s</span>}
                {relicBonuses.autoShield && <span>시작 방패</span>}
                {relicBonuses.bossBonusDamage > 0 && <span>보스 피해 +{relicBonuses.bossBonusDamage}</span>}
                {relicBonuses.feverGainPct > 0 && <span>피버 +{relicBonuses.feverGainPct}%</span>}
                {relicBonuses.shieldInvulnBonusSec > 0 && (
                  <span>무적 +{relicBonuses.shieldInvulnBonusSec.toFixed(2)}s</span>
                )}
                {equippedRelics.length === 0 && <span>아래에서 유물을 소환해 장착해 보세요</span>}
              </div>
            </div>

            <section className="blade-grid">
              {[...RELIC_LIST]
                .sort((a, b) => {
                  const rank = (rid: (typeof RELIC_LIST)[number]['id']) =>
                    equippedRelics.includes(rid) ? 0 : relics[rid] ? 1 : 2;
                  return rank(a.id) - rank(b.id);
                })
                .map((relic) => {
                  const entry = relics[relic.id];
                  const owned = Boolean(entry);
                  const level = entry?.level ?? 0;
                  const shards = entry?.shards ?? 0;
                  const needShards = level < MAX_RELIC_LEVEL ? RELIC_SHARDS_PER_LEVEL[level] : 0;
                  const equipped = equippedRelics.includes(relic.id);
                  const rMeta = RELIC_RARITY_META[relic.rarity];

                  return (
                    <div
                      key={relic.id}
                      className={`ink-card relic-card ${equipped ? 'equipped' : ''} ${!owned ? 'unowned' : ''}`}
                      style={{ borderColor: equipped ? rMeta.color : undefined }}
                    >
                      <div className="relic-card-top">
                        <span
                          className="relic-emblem-box"
                          style={{ background: rMeta.bg, borderColor: `${rMeta.color}55` }}
                        >
                          <span className="relic-icon">{relic.icon}</span>
                        </span>
                        <span
                          className="relic-rarity-pill"
                          style={{ color: rMeta.color, background: rMeta.bg, borderColor: rMeta.color }}
                        >
                          {rMeta.label}
                        </span>
                      </div>
                      <div className="card-name">
                        {relic.name} {owned && <span className="relic-lv">Lv.{level}</span>}
                      </div>
                      <div className="card-desc">{relic.desc}</div>
                      <div className="relic-per-lv">{relic.perLevelDesc}</div>
                      {owned && level < MAX_RELIC_LEVEL && (
                        <>
                          <div className="relic-shard-text">조각 {shards} / {needShards}</div>
                          <div className="training-progress-track relic-shard-bar" aria-hidden="true">
                            <div
                              className="training-progress-fill"
                              style={{
                                width: `${Math.min(100, Math.round((shards / Math.max(1, needShards)) * 100))}%`,
                                background: rMeta.color,
                              }}
                            />
                          </div>
                        </>
                      )}
                      {owned && level >= MAX_RELIC_LEVEL && (
                        <div className="relic-shard-text maxed">최대 각성 MAX</div>
                      )}
                      <button
                        type="button"
                        className={`small-stamp-btn ${
                          !owned ? 'locked' : !equipped ? 'accent-vermilion' : ''
                        }`}
                        disabled={!owned}
                        onClick={() => toggleEquipRelic(relic.id)}
                      >
                        {!owned ? '미보유' : equipped ? '장착 해제' : '장착하기'}
                      </button>
                    </div>
                  );
                })}
            </section>
          </>
        )}
      </main>

      <SubScreenNav active="dojo" />

      {showPullModal && lastPulls && lastPulls.length > 0 && (
        <div
          className="overlay-bg"
          role="dialog"
          aria-modal="true"
          aria-label="신사 소환 결과"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowPullModal(false);
          }}
        >
          <div className={`scroll-modal gacha-reveal-modal rarity-${highestPullRarity}`}>
            <div className="gacha-rays" aria-hidden="true" />
            <button
              type="button"
              className="modal-close-x"
              style={{ zIndex: 2 }}
              onClick={() => setShowPullModal(false)}
              aria-label="소환 결과 닫기"
            >
              <X size={16} />
            </button>
            <div className="gacha-content">
              <div className="modal-heading gacha-title">{pullModalHeading}</div>
              <div className={`gacha-grid ${lastPulls.length === 1 ? 'single' : 'multi'}`}>
                {lastPulls.map((item, idx) => {
                  const def = RELICS[item.relicId];
                  const rMeta = RELIC_RARITY_META[item.rarity];
                  const isSingle = lastPulls.length === 1;
                  return (
                    <div
                      key={`${item.relicId}-${idx}`}
                      className={`gacha-card rarity-${item.rarity} ${isSingle ? 'single-showcase' : ''}`}
                      style={{
                        borderColor: rMeta.color,
                        background: rMeta.bg,
                        animationDelay: `${Math.min(idx, 9) * 0.055}s`,
                      }}
                    >
                      {isSingle ? (
                        <span
                          className="relic-emblem-box"
                          style={{
                            width: 56,
                            height: 56,
                            background: '#FFFFFF',
                            borderColor: `${rMeta.color}66`,
                          }}
                        >
                          <span className="gacha-icon" style={{ fontSize: 30 }}>{def.icon}</span>
                        </span>
                      ) : (
                        <span className="gacha-icon">{def.icon}</span>
                      )}
                      <span className="gacha-rarity" style={{ color: rMeta.color }}>
                        {rMeta.label}
                      </span>
                      <span className="gacha-name">{def.name}</span>
                      {isSingle && <span className="gacha-desc">{def.desc}</span>}
                      <span className="gacha-badge">
                        {item.refundedGold > 0
                          ? `+${item.refundedGold}냥 환급`
                          : item.isNew
                            ? 'NEW!'
                            : item.leveledUp
                              ? `Lv.${item.newLevel} 각성!`
                              : '조각 +1'}
                      </span>
                    </div>
                  );
                })}
              </div>
              <button
                type="button"
                className="stamp-btn gold"
                onClick={() => {
                  slashAudio.playUiTap();
                  setShowPullModal(false);
                }}
              >
                확인
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
