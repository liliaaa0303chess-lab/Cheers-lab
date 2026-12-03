import React, { useState } from 'react';
import { ArrowRight, CheckCircle2, ChevronDown, Circle, EyeOff } from 'lucide-react';
import {
  DISCOVERY_QUESTS,
  type DiscoveryQuestMeta,
  type EngagementState,
} from '../utils/dailyAndChaos';
import { GoldShardIcon } from './GoldShardIcon';

interface DiscoveryQuestsCardProps {
  engagement: EngagementState;
  onQuestAction: (target: DiscoveryQuestMeta['targetAction']) => void;
  onHideCard: () => void;
}

export const DiscoveryQuestsCard: React.FC<DiscoveryQuestsCardProps> = ({
  engagement,
  onQuestAction,
  onHideCard,
}) => {
  const completedCount = DISCOVERY_QUESTS.filter((q) => Boolean(engagement.quests?.[q.id])).length;
  const allDone = completedCount === DISCOVERY_QUESTS.length;
  const [expandedWhenDone, setExpandedWhenDone] = useState(false);

  const showGrid = !allDone || expandedWhenDone;

  return (
    <section
      aria-label="Premiers objectifs"
      data-tutorial="home-quests"
      className="rounded-2xl border border-slate-200/90 dark:border-slate-800/90 bg-white dark:bg-[#141b26] p-4 sm:p-5 space-y-3 shadow-sm"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2.5">
            <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
              Premiers objectifs
            </h2>
            <span className="text-xs font-mono-num font-semibold text-amber-700 dark:text-amber-300">
              {completedCount} / {DISCOVERY_QUESTS.length}
            </span>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            {allDone
              ? 'Tous les objectifs de découverte sont accomplis.'
              : 'Quatre étapes rapides pour prendre vos repères et gagner vos premiers éclats d’or.'}
          </p>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {allDone && (
            <button
              type="button"
              onClick={() => setExpandedWhenDone((v) => !v)}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              <span>{expandedWhenDone ? 'Réduire' : 'Voir'}</span>
              <ChevronDown
                className={`w-3.5 h-3.5 transition-transform ${
                  expandedWhenDone ? 'rotate-180' : ''
                }`}
              />
            </button>
          )}
          <button
            type="button"
            onClick={onHideCard}
            title="Masquer cette liste"
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors shrink-0"
          >
            <EyeOff className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Masquer</span>
          </button>
        </div>
      </div>

      {showGrid && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          {DISCOVERY_QUESTS.map((quest) => {
            const done = Boolean(engagement.quests?.[quest.id]);
            return (
              <div
                key={quest.id}
                className={`flex items-center justify-between gap-3 p-3 rounded-xl border transition-colors ${
                  done
                    ? 'border-emerald-500/30 bg-emerald-500/5'
                    : 'border-slate-200/90 dark:border-slate-800 bg-slate-50/75 dark:bg-[#0f151f]'
                }`}
              >
                <div className="flex items-start gap-2.5 min-w-0">
                  {done ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                  ) : (
                    <Circle className="w-4 h-4 text-slate-400 dark:text-slate-500 shrink-0 mt-0.5" />
                  )}
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span
                        className={`text-xs font-semibold ${
                          done
                            ? 'text-emerald-700 dark:text-emerald-300 line-through decoration-emerald-400/60'
                            : 'text-slate-900 dark:text-slate-100'
                        }`}
                      >
                        {quest.title}
                      </span>
                      <span className="inline-flex items-center gap-0.5 text-[11px] font-mono-num font-semibold text-amber-700 dark:text-amber-300">
                        +{quest.rewardGold}
                        <GoldShardIcon className="w-3 h-3 shrink-0" />
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 leading-snug">
                      {quest.hint}
                    </p>
                  </div>
                </div>

                {!done && (
                  <button
                    type="button"
                    onClick={() => onQuestAction(quest.targetAction)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#141b26] hover:border-sky-400 text-xs font-medium text-slate-700 dark:text-slate-200 transition-colors shrink-0 min-h-[36px]"
                  >
                    <span>{quest.actionLabel}</span>
                    <ArrowRight className="w-3 h-3 text-sky-600 dark:text-sky-400" />
                  </button>
                )}
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
};
