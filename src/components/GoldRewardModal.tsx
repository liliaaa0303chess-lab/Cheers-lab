import React from 'react';
import { Settings, Sparkles, X } from 'lucide-react';
import type { NewlyUnlockedGoldRewardItem } from '../utils/goldRewards';
import { GoldShardIcon } from './GoldShardIcon';

interface GoldRewardModalProps {
  rewards: NewlyUnlockedGoldRewardItem[];
  totalGoldCoins: number;
  onOpenSettings: () => void;
  onClose: () => void;
}

export const GoldRewardModal: React.FC<GoldRewardModalProps> = ({
  rewards,
  totalGoldCoins,
  onOpenSettings,
  onClose,
}) => {
  if (rewards.length === 0) return null;

  return (
    <div
      className="fixed inset-0 z-[75] flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="gold-reward-title"
    >
      <div className="w-full max-w-md rounded-2xl border border-amber-400/60 dark:border-amber-400/45 bg-white dark:bg-[#141b26] text-slate-900 dark:text-slate-100 p-5 sm:p-6 shadow-[0_20px_60px_rgba(245,158,11,0.18)] space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-amber-400/25 via-amber-500/15 to-yellow-500/10 border border-amber-400/50 flex items-center justify-center shrink-0">
              <GoldShardIcon className="w-6 h-6" />
            </div>
            <div className="min-w-0">
              <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-700 dark:text-amber-300 font-mono-num">
                <Sparkles className="w-3.5 h-3.5" />
                <span className="inline-flex items-center gap-1">
                  Palier atteint · {totalGoldCoins.toLocaleString('fr-FR')}
                  <GoldShardIcon className="w-3.5 h-3.5" />
                </span>
              </div>
              <h2
                id="gold-reward-title"
                className="text-base sm:text-lg font-bold text-slate-900 dark:text-white leading-snug"
              >
                {rewards.length === 1
                  ? 'Vous avez gagné une récompense !'
                  : `Vous avez gagné ${rewards.length} récompenses !`}
              </h2>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer"
            className="p-1.5 rounded-lg text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="space-y-2.5 max-h-64 overflow-y-auto pr-1">
          {rewards.map((item) => (
            <div
              key={item.id}
              className="rounded-xl border border-amber-400/40 bg-gradient-to-br from-amber-500/12 to-amber-500/5 p-3.5 space-y-1"
            >
              <div className="flex items-center justify-between gap-2 text-[11px] text-amber-700 dark:text-amber-300 font-semibold">
                <span>{item.categoryLabel}</span>
                <span className="inline-flex items-center gap-1 font-mono-num">
                  {item.coinsRequired.toLocaleString('fr-FR')}
                  <GoldShardIcon className="w-3 h-3" />
                </span>
              </div>
              <div className="text-sm font-bold text-slate-900 dark:text-white">
                Vous avez gagné : « {item.label} »
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-300 leading-snug">
                {item.description}
              </p>
            </div>
          ))}
        </div>

        <div className="flex flex-col sm:flex-row gap-2 pt-1">
          <button
            type="button"
            onClick={onOpenSettings}
            className="flex-1 inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 hover:border-sky-400 text-slate-700 dark:text-slate-200 text-xs sm:text-sm font-semibold transition-colors min-h-[44px]"
          >
            <Settings className="w-4 h-4 text-sky-600 dark:text-sky-400" />
            <span>Voir dans Paramètres</span>
          </button>
          <button
            type="button"
            onClick={onClose}
            className="flex-1 inline-flex items-center justify-center px-4 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold text-xs sm:text-sm transition-colors min-h-[44px]"
          >
            Super !
          </button>
        </div>
      </div>
    </div>
  );
};
