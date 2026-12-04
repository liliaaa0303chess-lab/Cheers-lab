import React from 'react';
import { Calendar, CheckCircle2, EyeOff, Flame, Play, Zap } from 'lucide-react';
import type { Variant } from '../types/chess';
import {
  CHAOS_FINAL_REWARD_GOLD,
  CHAOS_STAGE2_REWARD_GOLD,
  DAILY_REWARD_GOLD,
  getLocalDateKey,
  isChaosRunLockedToday,
  type DailyChallengeSpec,
  type EngagementState,
} from '../utils/dailyAndChaos';
import { GoldShardIcon } from './GoldShardIcon';

const CHAOS_TOTAL_REWARD_GOLD = CHAOS_STAGE2_REWARD_GOLD + CHAOS_FINAL_REWARD_GOLD;

interface QuickPlayWidgetProps {
  engagement: EngagementState;
  dailySpec: DailyChallengeSpec;
  doneToday: boolean;
  quickVariant: Variant | undefined;
  onLaunchQuickPlay: () => void;
  onLaunchDaily: () => void;
  onLaunchChaos: () => void;
  onHideWidget: () => void;
}

export const QuickPlayWidget: React.FC<QuickPlayWidgetProps> = ({
  engagement,
  dailySpec,
  doneToday,
  quickVariant,
  onLaunchQuickPlay,
  onLaunchDaily,
  onLaunchChaos,
  onHideWidget,
}) => {
  const chaosLockedToday = isChaosRunLockedToday(engagement, getLocalDateKey());
  return (
    <section
      aria-label="Widget accès direct"
      className="rounded-2xl border border-slate-200/90 dark:border-slate-800/90 bg-white dark:bg-[#141b26] p-4 sm:p-5 space-y-3 shadow-sm"
    >
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
            Raccourcis du jour
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Lancez une partie en un geste sans passer par les menus.
          </p>
        </div>
        <button
          type="button"
          onClick={onHideWidget}
          title="Masquer ce widget de l’accueil"
          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors shrink-0"
        >
          <EyeOff className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">Masquer</span>
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
        <button
          type="button"
          onClick={onLaunchQuickPlay}
          className="flex items-center justify-between gap-3 p-3.5 rounded-xl border border-slate-200/90 dark:border-slate-700/80 bg-slate-50/80 dark:bg-[#0f151f] hover:border-sky-400 hover:-translate-y-0.5 hover:shadow-sm text-left transition-all duration-150 min-h-[56px]"
        >
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 text-xs font-bold text-sky-600 dark:text-sky-400">
              <Zap className="w-3.5 h-3.5 shrink-0" />
              <span>Partie éclair</span>
            </div>
            <div className="text-xs text-slate-700 dark:text-slate-200 truncate mt-0.5 font-medium">
              {quickVariant ? quickVariant.name : 'Échecs Classiques'}
            </div>
          </div>
          <Play className="w-4 h-4 text-sky-600 dark:text-sky-400 shrink-0" />
        </button>

        <button
          type="button"
          onClick={onLaunchDaily}
          disabled={doneToday}
          aria-disabled={doneToday}
          className={`flex items-center justify-between gap-3 p-3.5 rounded-xl border text-left transition-all duration-150 min-h-[56px] ${
            doneToday
              ? 'border-emerald-500/35 bg-emerald-500/10 cursor-not-allowed opacity-75'
              : 'border-amber-400/50 bg-amber-500/10 hover:border-amber-300 hover:-translate-y-0.5 hover:shadow-sm'
          }`}
        >
          <div className="min-w-0">
            <div
              className={`flex items-center gap-1.5 text-xs font-bold ${
                doneToday
                  ? 'text-emerald-700 dark:text-emerald-400'
                  : 'text-amber-700 dark:text-amber-300'
              }`}
            >
              <Calendar className="w-3.5 h-3.5 shrink-0" />
              <span>Défi du jour</span>
            </div>
            <div className="text-xs text-slate-700 dark:text-slate-200 truncate mt-0.5 font-medium flex items-center gap-1">
              {doneToday ? (
                <span>Fait aujourd’hui · 1/jour</span>
              ) : (
                <>
                  <span className="truncate">{dailySpec.title}</span>
                  <span className="inline-flex items-center gap-0.5 text-amber-700 dark:text-amber-300 font-mono-num shrink-0">
                    (+{DAILY_REWARD_GOLD}
                    <GoldShardIcon className="w-3 h-3 shrink-0" />)
                  </span>
                </>
              )}
            </div>
          </div>
          {doneToday ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
          ) : (
            <Play className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
          )}
        </button>

        <button
          type="button"
          onClick={onLaunchChaos}
          disabled={chaosLockedToday}
          aria-disabled={chaosLockedToday}
          className={`flex items-center justify-between gap-3 p-3.5 rounded-xl border text-left transition-all duration-150 min-h-[56px] ${
            chaosLockedToday
              ? 'border-emerald-500/35 bg-emerald-500/10 cursor-not-allowed opacity-75'
              : 'border-slate-200/90 dark:border-slate-700/80 bg-slate-50/80 dark:bg-[#0f151f] hover:border-emerald-400 hover:-translate-y-0.5 hover:shadow-sm'
          }`}
        >
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 text-xs font-bold text-emerald-700 dark:text-emerald-400">
              <Flame className="w-3.5 h-3.5 shrink-0" />
              <span>Tour du Chaos</span>
            </div>
            <div className="text-xs text-slate-700 dark:text-slate-200 truncate mt-0.5 font-medium flex items-center gap-1">
              {chaosLockedToday ? (
                <span>Fait aujourd’hui · 1/jour</span>
              ) : engagement.chaos.active ? (
                <span>Reprendre manche {engagement.chaos.stage + 1}/3</span>
              ) : (
                <>
                  <span>Série 3 manches</span>
                  <span className="inline-flex items-center gap-0.5 text-amber-700 dark:text-amber-300 font-mono-num shrink-0">
                    (+{CHAOS_TOTAL_REWARD_GOLD}
                    <GoldShardIcon className="w-3 h-3 shrink-0" />)
                  </span>
                </>
              )}
            </div>
          </div>
          {chaosLockedToday ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
          ) : (
            <Play className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
          )}
        </button>
      </div>
    </section>
  );
};
