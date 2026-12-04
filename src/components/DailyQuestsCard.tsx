import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowRight,
  CalendarClock,
  CheckCircle2,
  Circle,
  EyeOff,
  Flame,
  Gift,
  Lock,
  Sparkles,
  Star,
} from 'lucide-react';
import {
  getDaysUntilMondayReset,
  type DailyQuestInstance,
  type DailyQuestTargetAction,
  type DailyQuestTier,
  type EngagementState,
} from '../utils/dailyAndChaos';
import { playChessSound } from '../utils/sound';
import { GoldShardIcon } from './GoldShardIcon';

interface DailyQuestsCardProps {
  engagement: EngagementState;
  soundEnabled?: boolean;
  soundVolume?: number;
  onQuestAction: (target: DailyQuestTargetAction) => void;
  onRevealQuest: (questId: string) => void;
  onRevealWeeklyQuest?: () => void;
  onOpenUltraBox?: () => void;
  onHideCard: () => void;
}

const TIER_META: Record<
  DailyQuestTier,
  {
    word: string;
    chance: string;
    screenClass: string;
    labelClass: string;
    cardClass: string;
    barClass: string;
  }
> = {
  simple: {
    word: 'Commun',
    chance: '93%',
    screenClass: 'quest-screen-simple',
    labelClass: 'text-emerald-700 dark:text-emerald-300',
    cardClass:
      'border-emerald-500/35 bg-emerald-50/75 dark:border-emerald-500/30 dark:bg-emerald-950/20',
    barClass: 'bg-emerald-500',
  },
  medium: {
    word: 'Super',
    chance: '5%',
    screenClass: 'quest-screen-medium',
    labelClass: 'text-violet-700 dark:text-violet-300',
    cardClass:
      'border-violet-500/40 bg-violet-50/75 dark:border-violet-500/35 dark:bg-violet-950/25',
    barClass: 'bg-violet-500',
  },
  extreme: {
    word: 'Impressionnant',
    chance: '1,5%',
    screenClass: 'quest-screen-extreme',
    labelClass: 'text-orange-700 dark:text-orange-300',
    cardClass:
      'border-orange-300/90 bg-orange-50/85 dark:border-orange-400/40 dark:bg-orange-950/20',
    barClass: 'bg-orange-400',
  },
  ultra: {
    word: 'Prodigieux',
    chance: '0,5%',
    screenClass: 'quest-screen-ultra',
    labelClass: 'text-fuchsia-700 dark:text-fuchsia-300',
    cardClass:
      'border-fuchsia-300/80 bg-gradient-to-br from-fuchsia-50 via-sky-50 to-amber-50 dark:border-fuchsia-400/45 dark:from-[#231932] dark:via-[#162133] dark:to-[#282115]',
    barClass: 'bg-gradient-to-r from-fuchsia-400 via-sky-400 to-amber-300',
  },
};

export const DailyQuestsCard: React.FC<DailyQuestsCardProps> = ({
  engagement,
  soundEnabled = true,
  soundVolume = 65,
  onQuestAction,
  onRevealQuest,
  onRevealWeeklyQuest,
  onOpenUltraBox,
  onHideCard,
}) => {
  const [overlayReveal, setOverlayReveal] = useState<{
    quest: DailyQuestInstance;
    scope: 'daily' | 'weekly';
  } | null>(null);
  const [recentUnveiledId, setRecentUnveiledId] = useState<string | null>(null);

  const dailyDay = engagement.dailyQuests;
  const quests: DailyQuestInstance[] = dailyDay?.quests || [];
  const weeklyState = engagement.weeklyQuest;
  const weeklyQuest = weeklyState?.quest;
  const daysUntilMonday = getDaysUntilMondayReset();

  useEffect(() => {
    if (!overlayReveal) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' || e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        setOverlayReveal(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [overlayReveal]);

  if (quests.length === 0 && !weeklyQuest) return null;

  const revealedSet = new Set(
    Array.isArray(dailyDay?.revealedQuestIds)
      ? dailyDay.revealedQuestIds
      : dailyDay?.revealed
        ? quests.map((q) => q.id)
        : []
  );

  const revealedCount = quests.filter((q) => revealedSet.has(q.id)).length;
  const completedCount = quests.filter((q) => q.completed).length;
  const allDone = quests.length > 0 && completedCount === quests.length;
  const pendingUltraBoxes = Math.max(0, engagement.pendingUltraBoxes || 0);

  const handleUnveilOne = (quest: DailyQuestInstance) => {
    setRecentUnveiledId(quest.id);
    onRevealQuest(quest.id);
    playChessSound('questReveal', soundEnabled, soundVolume, undefined, quest.tier);
    setOverlayReveal({ quest, scope: 'daily' });
  };

  const handleUnveilWeekly = () => {
    if (!weeklyQuest) return;
    setRecentUnveiledId(weeklyQuest.id);
    onRevealWeeklyQuest?.();
    playChessSound('questReveal', soundEnabled, soundVolume, undefined, weeklyQuest.tier);
    setOverlayReveal({ quest: weeklyQuest, scope: 'weekly' });
  };

  return (
    <section
      aria-label="Quêtes du jour"
      className="rounded-2xl border border-slate-200 dark:border-slate-800/90 bg-white dark:bg-[#141b26] p-4 sm:p-5 space-y-3.5"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2.5 flex-wrap">
            <h2 className="text-sm sm:text-base font-bold font-display text-slate-900 dark:text-slate-50 flex items-center gap-1.5">
              <CalendarClock className="w-4 h-4 text-sky-600 dark:text-sky-400 shrink-0" />
              <span>Quêtes quotidiennes &amp; hebdo</span>
            </h2>
            <span className="text-xs font-mono-num font-semibold text-slate-500 dark:text-slate-400">
              · {revealedCount}/{quests.length} révélées · {completedCount}/{quests.length} terminées
            </span>
          </div>
          <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
            {revealedCount < quests.length || (weeklyState && !weeklyState.revealed)
              ? 'Touchez une carte dorée pour révéler sa rareté et votre défi.'
              : allDone
                ? 'Toutes les quêtes du jour sont terminées — 5 nouvelles quêtes arriveront demain.'
                : 'Commun (93%) · Super (5%) · Impressionnant (1,5%) · Prodigieux (0,5%).'}
          </p>
        </div>

        <button
          type="button"
          onClick={onHideCard}
          title="Masquer les quêtes"
          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors shrink-0 whitespace-nowrap"
        >
          <EyeOff className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">Masquer</span>
        </button>
      </div>

      {pendingUltraBoxes > 0 && onOpenUltraBox && (
        <div className="rounded-xl p-3.5 border border-fuchsia-300/80 dark:border-fuchsia-400/50 quest-bg-nacree text-slate-950 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-lg bg-slate-950 text-amber-300 flex items-center justify-center shrink-0">
              <Gift className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="text-xs sm:text-sm font-extrabold text-slate-950">
                Boîte Mystère Ultra prête à ouvrir (×{pendingUltraBoxes})
              </div>
              <div className="text-[11px] text-slate-800 font-medium">
                Contient 100 à 186 éclats d’or ou une pièce, un titre ou un plateau spécial.
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={onOpenUltraBox}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-slate-950 hover:bg-slate-800 text-amber-200 text-xs font-bold transition-colors shrink-0 min-h-[40px] whitespace-nowrap"
          >
            <Sparkles className="w-3.5 h-3.5 text-amber-300" />
            <span>Ouvrir la boîte</span>
          </button>
        </div>
      )}

      {/* Les 5 quêtes sont toujours positionnées dans leurs 5 emplacements */}
      <div className="grid grid-cols-1 md:grid-cols-6 gap-2.5">
        {quests.map((quest, idx) => {
          const spanClass = idx < 3 ? 'md:col-span-2' : 'md:col-span-3';
          const isUnveiled = revealedSet.has(quest.id);

          if (!isUnveiled) {
            return (
              <button
                key={`${quest.id}_${idx}`}
                type="button"
                onClick={() => handleUnveilOne(quest)}
                className={`${spanClass} quest-gold-cover rounded-xl border border-amber-300/90 p-4 text-left flex flex-col justify-between gap-3 min-h-[126px] shadow-[0_6px_20px_rgba(245,158,11,0.18)] hover:brightness-105 active:scale-[0.985] transition-all group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400`}
              >
                <div className="flex items-center justify-between gap-2 w-full">
                  <span className="text-[11px] font-bold text-amber-950/80 font-mono-num">
                    Quête {idx + 1} sur {quests.length}
                  </span>
                  <span className="w-7 h-7 rounded-lg bg-amber-950/15 border border-amber-950/20 flex items-center justify-center text-amber-950">
                    <Lock className="w-3.5 h-3.5" />
                  </span>
                </div>

                <div className="space-y-0.5">
                  <div className="text-sm sm:text-base font-extrabold text-slate-950 leading-snug">
                    Appuyez pour découvrir
                  </div>
                  <div className="text-[11px] font-semibold text-amber-950/85">
                    Défi secret sous voile doré
                  </div>
                </div>
              </button>
            );
          }

          const done = quest.completed;
          const pct = Math.min(
            100,
            Math.max(0, Math.round((quest.progress / Math.max(1, quest.target)) * 100))
          );
          const tierUi = TIER_META[quest.tier] || TIER_META.simple;

          return (
            <div
              key={`${quest.id}_${idx}`}
              className={`${spanClass} flex flex-col justify-between gap-2.5 p-3.5 rounded-xl border transition-colors ${
                recentUnveiledId === quest.id ? 'animate-quest-reveal' : ''
              } ${
                done
                  ? 'border-emerald-500/40 bg-emerald-500/10'
                  : tierUi.cardClass
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className={`text-xs font-extrabold tracking-tight ${tierUi.labelClass}`}>
                  {tierUi.word} · <span className="font-mono-num font-semibold">{tierUi.chance}</span>
                </span>

                {quest.rewardKind === 'ultra_box' ? (
                  <span className="inline-flex items-center gap-1 text-xs font-bold text-fuchsia-700 dark:text-fuchsia-300 whitespace-nowrap">
                    <Gift className="w-3.5 h-3.5 shrink-0" />
                    <span>
                      {(quest.rewardBoxCount || 1) > 1
                        ? `${quest.rewardBoxCount}× Boîtes Ultra`
                        : 'Boîte Ultra'}
                    </span>
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 text-xs font-mono-num font-extrabold text-amber-700 dark:text-amber-300 shrink-0">
                    +{quest.rewardGold}
                    <GoldShardIcon className="w-3.5 h-3.5 shrink-0" />
                  </span>
                )}
              </div>

              <div className="flex items-start justify-between gap-2">
                <div className="flex items-start gap-2 min-w-0">
                  {done ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                  ) : quest.tier === 'ultra' ? (
                    <Star className="w-4 h-4 text-fuchsia-600 dark:text-amber-300 shrink-0 mt-0.5" />
                  ) : quest.tier === 'extreme' ? (
                    <Flame className="w-4 h-4 text-orange-600 dark:text-orange-400 shrink-0 mt-0.5" />
                  ) : quest.tier === 'medium' ? (
                    <Sparkles className="w-4 h-4 text-violet-600 dark:text-violet-400 shrink-0 mt-0.5" />
                  ) : (
                    <Circle className="w-4 h-4 text-emerald-600/80 dark:text-emerald-400/80 shrink-0 mt-0.5" />
                  )}

                  <div className="min-w-0">
                    <div
                      className={`text-xs sm:text-sm font-semibold leading-snug ${
                        done
                          ? 'text-emerald-800 dark:text-emerald-300 line-through decoration-emerald-400/60'
                          : 'text-slate-900 dark:text-slate-100'
                      }`}
                    >
                      {quest.title}
                    </div>
                    <p className="text-[11px] text-slate-600 dark:text-slate-400 mt-0.5 leading-snug">
                      {quest.hint}
                    </p>
                  </div>
                </div>

                {!done && (
                  <button
                    type="button"
                    onClick={() => onQuestAction(quest.targetAction)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#151c27] hover:border-sky-500 text-xs font-medium text-slate-700 dark:text-slate-200 transition-colors shrink-0 min-h-[36px] whitespace-nowrap"
                  >
                    <span>{quest.actionLabel}</span>
                    <ArrowRight className="w-3 h-3 text-sky-600 dark:text-sky-400" />
                  </button>
                )}
              </div>

              <div className="flex items-center gap-2">
                <div className="flex-1 h-1.5 rounded-full bg-slate-200/90 dark:bg-slate-800 overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-300 ${
                      done ? 'bg-emerald-500' : tierUi.barClass
                    }`}
                    style={{ width: `${pct}%` }}
                  />
                </div>
                <span className="text-[11px] font-mono-num text-slate-600 dark:text-slate-400 shrink-0">
                  {quest.progress}/{quest.target}
                </span>
              </div>
            </div>
          );
        })}
      </div>

      {/* Quête hebdomadaire (réinitialisation tous les lundis, mêmes principes, plus longue à réaliser) */}
      {weeklyQuest && (
        <div className="pt-3 border-t border-slate-200/85 dark:border-slate-800/85 space-y-2.5">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-amber-500 dark:text-amber-300 shrink-0" />
              <span>Quête hebdomadaire</span>
            </div>
            <span className="text-[11px] font-mono-num font-medium text-slate-500 dark:text-slate-400">
              Réinitialisée chaque lundi · {daysUntilMonday} j restant{daysUntilMonday > 1 ? 's' : ''}
            </span>
          </div>

          {!weeklyState?.revealed ? (
            <button
              type="button"
              onClick={handleUnveilWeekly}
              className="w-full quest-gold-cover rounded-xl border border-amber-300/90 p-4 text-left flex flex-col sm:flex-row sm:items-center justify-between gap-3 min-h-[96px] shadow-[0_6px_22px_rgba(245,158,11,0.2)] hover:brightness-105 active:scale-[0.99] transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
            >
              <div className="space-y-0.5">
                <div className="text-[11px] font-bold text-amber-950/80 font-mono-num">
                  Défi de la semaine · Reset lundi
                </div>
                <div className="text-sm sm:text-base font-extrabold text-slate-950 leading-snug">
                  Appuyez pour découvrir la quête hebdomadaire
                </div>
                <div className="text-[11px] font-semibold text-amber-950/85">
                  Grand objectif de la semaine sous voile doré
                </div>
              </div>
              <span className="w-9 h-9 rounded-lg bg-amber-950/15 border border-amber-950/20 flex items-center justify-center text-amber-950 shrink-0 self-end sm:self-center">
                <Lock className="w-4 h-4" />
              </span>
            </button>
          ) : (
            (() => {
              const done = weeklyQuest.completed;
              const pct = Math.min(
                100,
                Math.max(0, Math.round((weeklyQuest.progress / Math.max(1, weeklyQuest.target)) * 100))
              );
              const tierUi = TIER_META[weeklyQuest.tier] || TIER_META.simple;

              return (
                <div
                  className={`flex flex-col justify-between gap-2.5 p-4 rounded-xl border transition-colors ${
                    recentUnveiledId === weeklyQuest.id ? 'animate-quest-reveal' : ''
                  } ${done ? 'border-emerald-500/40 bg-emerald-500/10' : tierUi.cardClass}`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className={`text-xs font-extrabold tracking-tight ${tierUi.labelClass}`}>
                      Hebdo · {tierUi.word} ·{' '}
                      <span className="font-mono-num font-semibold">{tierUi.chance}</span>
                    </span>

                    {weeklyQuest.rewardKind === 'ultra_box' ? (
                      <span className="inline-flex items-center gap-1 text-xs font-bold text-fuchsia-700 dark:text-fuchsia-300 whitespace-nowrap">
                        <Gift className="w-3.5 h-3.5 shrink-0" />
                        <span>
                          {(weeklyQuest.rewardBoxCount || 1) > 1
                            ? `${weeklyQuest.rewardBoxCount}× Boîtes Ultra`
                            : 'Boîte Ultra'}
                        </span>
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-xs font-mono-num font-extrabold text-amber-700 dark:text-amber-300 shrink-0">
                        +{weeklyQuest.rewardGold}
                        <GoldShardIcon className="w-3.5 h-3.5 shrink-0" />
                      </span>
                    )}
                  </div>

                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-2.5 min-w-0">
                      {done ? (
                        <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                      ) : weeklyQuest.tier === 'ultra' ? (
                        <Star className="w-4 h-4 text-fuchsia-600 dark:text-amber-300 shrink-0 mt-0.5" />
                      ) : weeklyQuest.tier === 'extreme' ? (
                        <Flame className="w-4 h-4 text-orange-600 dark:text-orange-400 shrink-0 mt-0.5" />
                      ) : weeklyQuest.tier === 'medium' ? (
                        <Sparkles className="w-4 h-4 text-violet-600 dark:text-violet-400 shrink-0 mt-0.5" />
                      ) : (
                        <Circle className="w-4 h-4 text-emerald-600/80 dark:text-emerald-400/80 shrink-0 mt-0.5" />
                      )}

                      <div className="min-w-0">
                        <div
                          className={`text-xs sm:text-sm font-semibold leading-snug ${
                            done
                              ? 'text-emerald-800 dark:text-emerald-300 line-through decoration-emerald-400/60'
                              : 'text-slate-900 dark:text-slate-100'
                          }`}
                        >
                          {weeklyQuest.title}
                        </div>
                        <p className="text-[11px] text-slate-600 dark:text-slate-400 mt-0.5 leading-snug">
                          {weeklyQuest.hint}
                        </p>
                      </div>
                    </div>

                    {!done && (
                      <button
                        type="button"
                        onClick={() => onQuestAction(weeklyQuest.targetAction)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#151c27] hover:border-sky-500 text-xs font-medium text-slate-700 dark:text-slate-200 transition-colors shrink-0 min-h-[36px] whitespace-nowrap"
                      >
                        <span>{weeklyQuest.actionLabel}</span>
                        <ArrowRight className="w-3 h-3 text-sky-600 dark:text-sky-400" />
                      </button>
                    )}
                  </div>

                  <div className="flex items-center gap-2">
                    <div className="flex-1 h-1.5 rounded-full bg-slate-200/90 dark:bg-slate-800 overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-300 ${
                          done ? 'bg-emerald-500' : tierUi.barClass
                        }`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <span className="text-[11px] font-mono-num text-slate-600 dark:text-slate-400 shrink-0">
                      {weeklyQuest.progress}/{weeklyQuest.target}
                    </span>
                  </div>
                </div>
              );
            })()
          )}
        </div>
      )}

      {/* Écran complet de révélation selon la rareté de la quête */}
      {overlayReveal &&
        typeof document !== 'undefined' &&
        createPortal(
          (() => {
            const tierUi = TIER_META[overlayReveal.quest.tier] || TIER_META.simple;
            return (
              <div
                role="dialog"
                aria-modal="true"
                aria-label={`Quête ${tierUi.word} révélée`}
                onClick={() => setOverlayReveal(null)}
                className={`fixed inset-0 z-[92] ${tierUi.screenClass} animate-screen-pop flex flex-col items-center justify-between px-6 py-10 sm:py-14 text-center cursor-pointer select-none`}
              >
                <div className="text-xs sm:text-sm font-bold text-slate-950/75 font-mono-num">
                  {overlayReveal.scope === 'weekly'
                    ? `Quête hebdomadaire · Probabilité ${tierUi.chance} · Reset lundi`
                    : `Quête quotidienne · Probabilité ${tierUi.chance}`}
                </div>

                <div className="max-w-2xl space-y-6 my-auto">
                  <h2 className="font-display font-black text-slate-950 text-4xl sm:text-6xl tracking-tight leading-none">
                    {tierUi.word}
                  </h2>

                  <div className="space-y-3 pt-2 border-t border-slate-950/15">
                    <p className="text-xl sm:text-3xl font-extrabold text-slate-950 leading-snug">
                      {overlayReveal.quest.title}
                    </p>
                    <p className="text-sm sm:text-base font-medium text-slate-950/80 max-w-xl mx-auto leading-relaxed">
                      {overlayReveal.quest.hint}
                    </p>
                  </div>

                  <div className="pt-2 inline-flex items-center justify-center gap-2 text-base sm:text-xl font-black text-slate-950 font-mono-num">
                    {overlayReveal.quest.rewardKind === 'ultra_box' ? (
                      <>
                        <Gift className="w-6 h-6 shrink-0" />
                        <span>
                          {(overlayReveal.quest.rewardBoxCount || 1) > 1
                            ? `Récompense : ${overlayReveal.quest.rewardBoxCount}× Boîtes Mystère Ultra`
                            : 'Récompense : Boîte Mystère Ultra'}
                        </span>
                      </>
                    ) : (
                      <>
                        <GoldShardIcon className="w-6 h-6 shrink-0" />
                        <span>
                          Récompense : +{overlayReveal.quest.rewardGold} éclat
                          {overlayReveal.quest.rewardGold > 1 ? 's' : ''} d’or
                        </span>
                      </>
                    )}
                  </div>
                </div>

                <div className="text-xs sm:text-sm font-bold text-slate-950/75">
                  Appuyez n’importe où pour retourner à l’accueil
                </div>
              </div>
            );
          })(),
          document.body
        )}
    </section>
  );
};
