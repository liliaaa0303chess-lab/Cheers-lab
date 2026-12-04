import React from 'react';
import {
  Calendar,
  CheckCircle2,
  Flame,
  Play,
  RotateCcw,
  Sparkles,
  Swords,
  Trophy,
  Zap,
} from 'lucide-react';
import { AI_LEVELS, type AiDifficultyLevel, type Variant } from '../types/chess';
import {
  CHAOS_FINAL_REWARD_GOLD,
  CHAOS_STAGE2_REWARD_GOLD,
  DAILY_REWARD_GOLD,
  getActiveChaosWinStreakDays,
  getChaosStageMeta,
  getLocalDateKey,
  isChaosRunLockedToday,
  isDailyChallengeDone,
  type DailyChallengeSpec,
  type EngagementState,
  type VariantRecordEntry,
} from '../utils/dailyAndChaos';

const CHAOS_TOTAL_REWARD_GOLD = CHAOS_STAGE2_REWARD_GOLD + CHAOS_FINAL_REWARD_GOLD;
import { SIDE_LABELS } from '../engine/chessEngine';
import { GoldShardIcon } from './GoldShardIcon';

export type PlayRubricId = 'classic' | 'daily' | 'chaos';

interface PlayRubricTabsProps {
  activeRubric: PlayRubricId;
  onChangeRubric: (rubric: PlayRubricId) => void;
  dailyDoneToday: boolean;
  chaosActive: boolean;
  chaosStage: number;
  chaosLockedToday?: boolean;
}

export const PlayRubricTabs: React.FC<PlayRubricTabsProps> = ({
  activeRubric,
  onChangeRubric,
  dailyDoneToday,
  chaosActive,
  chaosStage,
  chaosLockedToday = false,
}) => {
  const tabs: {
    id: PlayRubricId;
    label: string;
    hint: string;
    icon: React.ReactNode;
  }[] = [
    {
      id: 'classic',
      label: 'Partie libre & Amis',
      hint: 'IA, local, en ligne',
      icon: <Swords className="w-4 h-4 shrink-0" />,
    },
    {
      id: 'daily',
      label: 'Défi du jour',
      hint: dailyDoneToday ? 'Fait aujourd’hui' : `+${DAILY_REWARD_GOLD} éclats`,
      icon: <Calendar className="w-4 h-4 shrink-0" />,
    },
    {
      id: 'chaos',
      label: 'Tour du Chaos',
      hint: chaosLockedToday
        ? 'Fait aujourd’hui'
        : chaosActive
          ? `Manche ${chaosStage + 1}/3`
          : 'Série 3 manches',
      icon: <Flame className="w-4 h-4 shrink-0" />,
    },
  ];

  return (
    <div
      role="tablist"
      aria-label="Rubriques de jeu"
      className="grid grid-cols-1 sm:grid-cols-3 gap-2"
    >
      {tabs.map((tab) => {
        const selected = activeRubric === tab.id;
        return (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={selected}
            onClick={() => onChangeRubric(tab.id)}
            className={`flex items-center justify-between gap-3 px-4 py-3 rounded-xl border text-left transition-colors min-h-[52px] ${
              selected
                ? 'border-sky-500 bg-sky-500/15 text-slate-900 dark:text-white'
                : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-[#151c27] text-slate-700 dark:text-slate-300 hover:border-slate-400 dark:hover:border-slate-600'
            }`}
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <span
                className={
                  selected
                    ? 'text-sky-400'
                    : tab.id === 'daily'
                      ? 'text-amber-400'
                      : tab.id === 'chaos'
                        ? 'text-emerald-400'
                        : 'text-slate-400'
                }
              >
                {tab.icon}
              </span>
              <span className="font-semibold text-sm truncate">{tab.label}</span>
            </div>
            <span
              className={`text-xs font-mono-num shrink-0 ${
                selected
                  ? 'text-sky-500 dark:text-sky-300 font-semibold'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              {tab.hint}
            </span>
          </button>
        );
      })}
    </div>
  );
};

interface QuickMatchStripProps {
  variant: Variant;
  recommendedAiLevel: AiDifficultyLevel;
  record?: VariantRecordEntry;
  onQuickStart: () => void;
}

export const QuickMatchStrip: React.FC<QuickMatchStripProps> = ({
  variant,
  recommendedAiLevel,
  record,
  onQuickStart,
}) => {
  const botMeta = AI_LEVELS.find((l) => l.level === recommendedAiLevel) || AI_LEVELS[2];
  return (
    <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#151c27] p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
      <div className="space-y-1 min-w-0">
        <div className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-slate-100">
          <Zap className="w-4 h-4 text-sky-400 shrink-0" />
          <span>Partie éclair</span>
        </div>
        <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400">
          Pas envie de régler les menus ? On lance tout de suite sur{' '}
          <strong className="text-slate-900 dark:text-slate-200">{variant.name}</strong> face au bot
          Niveau {recommendedAiLevel} ({botMeta.label}).
        </p>
        {record && record.games > 0 && (
          <p className="text-xs text-slate-500 dark:text-slate-400 font-mono-num pt-0.5">
            Vos stats ici : {record.wins} victoire{record.wins > 1 ? 's' : ''} sur {record.games} ·
            Meilleure série : {record.bestStreak}
            {record.highestBotLevel > 0 ? ` · Bot max battu : Niv.${record.highestBotLevel}` : ''}
            {record.fastestWinMoves ? ` · Record : ${record.fastestWinMoves} coups` : ''}
          </p>
        )}
      </div>
      <button
        type="button"
        onClick={onQuickStart}
        className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 font-bold text-sm shrink-0 min-h-[44px] transition-colors"
      >
        <Play className="w-4 h-4" />
        <span>Jouer maintenant</span>
      </button>
    </div>
  );
};

interface DailyChallengePanelProps {
  spec: DailyChallengeSpec;
  engagement: EngagementState;
  doneToday: boolean;
  onStartDaily: () => void;
}

export const DailyChallengePanel: React.FC<DailyChallengePanelProps> = ({
  spec,
  engagement,
  doneToday,
  onStartDaily,
}) => {
  const botMeta = AI_LEVELS.find((l) => l.level === spec.botLevel) || AI_LEVELS[2];
  const wonToday = isDailyChallengeDone(engagement, spec.dateKey);

  return (
    <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#151c27] p-5 sm:p-6 space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
        <div className="space-y-1">
          <div className="text-xs font-semibold text-amber-400 uppercase tracking-wide">
            Défi du {spec.dateKey}
          </div>
          <h2 className="text-xl font-bold text-slate-900 dark:text-slate-50">{spec.title}</h2>
          <p className="text-sm text-slate-600 dark:text-slate-300 max-w-2xl">{spec.tagline}</p>
        </div>
        <div className="text-left sm:text-right shrink-0">
          <div className="text-xs text-slate-500 dark:text-slate-400">Série quotidienne</div>
          <div className="text-lg font-bold font-mono-num text-slate-900 dark:text-slate-100">
            {engagement.daily.streak} jour{engagement.daily.streak > 1 ? 's' : ''}
            {engagement.daily.bestStreak > engagement.daily.streak
              ? ` (record ${engagement.daily.bestStreak})`
              : ''}
          </div>
        </div>
      </div>

      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0f151f] p-4 space-y-2 text-xs sm:text-sm text-slate-600 dark:text-slate-300">
        <div>
          <strong className="text-slate-900 dark:text-slate-100">Condition :</strong>{' '}
          {spec.variant.board.rows}×{spec.variant.board.cols}
          {spec.variant.board.rotation ? ` · Plateau incliné ${spec.variant.board.rotation}°` : ''} ·
          Vous jouez les {SIDE_LABELS[spec.playerSide]} face à l’ordi Niveau {spec.botLevel} (
          {botMeta.label}).
        </div>
        <div>
          <strong className="text-slate-900 dark:text-slate-100">Astuce :</strong> {spec.hint}
        </div>
      </div>

      {doneToday ? (
        <div
          className={`flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border p-4 ${
            wonToday
              ? 'border-emerald-500/40 bg-emerald-500/10'
              : 'border-slate-300 dark:border-slate-700 bg-slate-100/80 dark:bg-slate-800/40'
          }`}
        >
          <div
            className={`flex items-center gap-2.5 text-sm font-medium ${
              wonToday
                ? 'text-emerald-700 dark:text-emerald-200'
                : 'text-slate-700 dark:text-slate-200'
            }`}
          >
            <CheckCircle2
              className={`w-5 h-5 shrink-0 ${
                wonToday ? 'text-emerald-400' : 'text-slate-400'
              }`}
            />
            <span>
              {wonToday
                ? `Défi d’aujourd’hui validé ! Vos ${spec.rewardGold} éclats d’or sont déjà en poche. Revenez demain pour le prochain défi.`
                : 'Défi du jour déjà joué aujourd’hui. Revenez demain pour tenter un nouveau défi !'}
            </span>
          </div>
          <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 shrink-0">
            1 défi par jour
          </span>
        </div>
      ) : (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="text-xs sm:text-sm text-slate-600 dark:text-slate-300">
            Récompense du jour :{' '}
            <strong className="inline-flex items-center gap-1 text-amber-500 dark:text-amber-300">
              <GoldShardIcon className="w-3.5 h-3.5 shrink-0" />
              <span>+{spec.rewardGold} éclats d’or</span>
            </strong>{' '}
            dès votre première victoire aujourd’hui (hors classement ÉOL pour garder le défi juste).
          </div>
          <button
            type="button"
            onClick={onStartDaily}
            className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold text-sm min-h-[44px] shrink-0"
          >
            <Sparkles className="w-4 h-4" />
            <span>Lancer le défi du jour</span>
          </button>
        </div>
      )}
    </section>
  );
};

interface ChaosRunPanelProps {
  variants: Variant[];
  engagement: EngagementState;
  recommendedAiLevel: AiDifficultyLevel;
  onStartOrContinueRun: () => void;
  onResetRun: () => void;
}

export const ChaosRunPanel: React.FC<ChaosRunPanelProps> = ({
  variants,
  engagement,
  recommendedAiLevel,
  onStartOrContinueRun,
  onResetRun,
}) => {
  const { chaos } = engagement;
  const todayKey = getLocalDateKey();
  const chaosLockedToday = isChaosRunLockedToday(engagement, todayKey);
  const chaosStartedToday = chaos.active && chaos.lastRunDate === todayKey;
  const activeChaosStreak = getActiveChaosWinStreakDays(chaos);
  const currentStageMeta = getChaosStageMeta(
    chaos.stage,
    recommendedAiLevel,
    activeChaosStreak
  );

  const stageRows = [0, 1, 2].map((idx) => {
    const meta = getChaosStageMeta(idx, recommendedAiLevel, activeChaosStreak);
    const vId = chaos.variantIds[idx];
    const variantObj = vId ? variants.find((v) => v.id === vId) : undefined;
    const isCompleted = chaos.active && idx < chaos.stage;
    const isCurrent = chaos.active && idx === chaos.stage;
    return {
      idx,
      meta,
      variantName: variantObj ? variantObj.name : 'Tirage aléatoire au lancement',
      isCompleted,
      isCurrent,
    };
  });

  return (
    <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#151c27] p-5 sm:p-6 space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
        <div className="space-y-1">
          <div className="text-xs font-semibold text-emerald-400 uppercase tracking-wide">
            Mode survie · 3 manches
          </div>
          <h2 className="text-xl font-bold text-slate-900 dark:text-slate-50">Tour du Chaos</h2>
          <p className="text-sm text-slate-600 dark:text-slate-300 max-w-2xl">
            Enchaînez trois variantes différentes sans perdre. Chaque victoire corse l’adversaire et
            remplit le coffre, mais une seule défaite remet la série à zéro. Chaque jour de série de
            victoires relève très légèrement le niveau des bots.
          </p>
        </div>
        <div className="flex items-start gap-4 text-left sm:text-right shrink-0">
          <div>
            <div className="text-xs text-slate-500 dark:text-slate-400">Série victoires</div>
            <div className="text-lg font-bold font-mono-num text-slate-900 dark:text-slate-100 flex items-center sm:justify-end gap-1.5">
              <Flame className="w-4 h-4 text-orange-400" />
              <span>{activeChaosStreak} j</span>
            </div>
          </div>
          <div>
            <div className="text-xs text-slate-500 dark:text-slate-400">Séries complètes</div>
            <div className="text-lg font-bold font-mono-num text-slate-900 dark:text-slate-100 flex items-center sm:justify-end gap-1.5">
              <Trophy className="w-4 h-4 text-amber-400" />
              <span>{chaos.fullRunsCleared}</span>
            </div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
        {stageRows.map((row) => (
          <div
            key={row.idx}
            className={`rounded-xl border p-3.5 space-y-1 ${
              row.isCurrent
                ? 'border-sky-500 bg-sky-500/10'
                : row.isCompleted
                  ? 'border-emerald-500/40 bg-emerald-500/10'
                  : 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0f151f]'
            }`}
          >
            <div className="flex items-center justify-between text-xs font-semibold">
              <span
                className={
                  row.isCurrent
                    ? 'text-sky-400'
                    : row.isCompleted
                      ? 'text-emerald-400'
                      : 'text-slate-500 dark:text-slate-400'
                }
              >
                {row.meta.title}
              </span>
              {row.meta.rewardGold > 0 && (
                <span className="inline-flex items-center gap-1 font-mono-num text-amber-400">
                  +{row.meta.rewardGold}
                  <GoldShardIcon className="w-3 h-3 shrink-0" />
                </span>
              )}
            </div>
            <div className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
              {row.variantName}
            </div>
            <div className="text-xs text-slate-500 dark:text-slate-400">
              Bot Niv.{row.meta.botLevel}
              {(row.meta.streakBonus || 0) > 0 ? ` (+${row.meta.streakBonus} série)` : ''}
              {row.isCompleted ? ' · Validée' : row.isCurrent ? ' · Prochaine manche' : ''}
            </div>
          </div>
        ))}
      </div>

      {chaosLockedToday ? (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-100/80 dark:bg-slate-800/40 p-4">
          <div className="flex items-center gap-2.5 text-sm font-medium text-slate-700 dark:text-slate-200">
            <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
            <span>
              Tour du Chaos déjà terminé pour aujourd’hui. Revenez demain pour un nouveau tirage de 3 manches !
            </span>
          </div>
          <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 shrink-0">
            1 tentative par jour
          </span>
        </div>
      ) : (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {chaos.active
              ? `Série en cours : vous attaquez la manche ${chaos.stage + 1}/3 (${currentStageMeta.title}).`
              : `Récompense totale si vous tenez les 3 manches : +${CHAOS_TOTAL_REWARD_GOLD} éclats d’or (1 essai par jour).`}
          </p>
          <div className="flex flex-wrap items-center gap-2">
            {chaos.active && !chaosStartedToday && (
              <button
                type="button"
                onClick={onResetRun}
                className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 hover:border-rose-400 text-slate-700 dark:text-slate-300 text-xs font-semibold min-h-[44px]"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Nouveau tirage</span>
              </button>
            )}
            <button
              type="button"
              onClick={onStartOrContinueRun}
              className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-sm min-h-[44px]"
            >
              <Flame className="w-4 h-4" />
              <span>
                {chaos.active
                  ? `Jouer la manche ${chaos.stage + 1}/3`
                  : 'Démarrer le Tour du Chaos'}
              </span>
            </button>
          </div>
        </div>
      )}
    </section>
  );
};
