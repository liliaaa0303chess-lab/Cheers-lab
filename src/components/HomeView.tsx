import React from 'react';
import {
  Compass,
  Gift,
  Hammer,
  History,
  Library,
  Play,
  Settings,
  Sparkles,
  User,
} from 'lucide-react';
import { getPlayerLevel } from '../engine/eol';
import type { Profile, Variant } from '../types/chess';
import { getStreakRank } from '../utils/streaks';
import { ChessPieceArtwork } from './ChessPieceArtwork';
import { CollapsibleSection } from './CollapsibleSection';
import { DiscoveryQuestsCard } from './DiscoveryQuestsCard';
import { DailyQuestsCard } from './DailyQuestsCard';
import { GoldShardIcon } from './GoldShardIcon';
import { QuickPlayWidget } from './QuickPlayWidget';
import {
  buildDailyChallenge,
  getLocalDateKey,
  isDailyChallengePlayedToday,
  type DailyQuestTargetAction,
  type DiscoveryQuestMeta,
  type EngagementState,
} from '../utils/dailyAndChaos';

export type ScreenId =
  | 'home'
  | 'create'
  | 'pieces'
  | 'discover'
  | 'play'
  | 'history'
  | 'library'
  | 'settings';

interface HomeViewProps {
  profile: Profile;
  variantsCount: number;
  recentVariants: Variant[];
  engagementState?: EngagementState;
  soundEnabled?: boolean;
  soundVolume?: number;
  onNavigate: (screen: ScreenId) => void;
  onPlayVariant: (variant: Variant) => void;
  onQuickWidgetAction?: (action: 'quick' | 'daily' | 'chaos') => void;
  onToggleHomeWidget?: (visible: boolean) => void;
  onQuestAction?: (target: DiscoveryQuestMeta['targetAction']) => void;
  onToggleQuestsCard?: (visible: boolean) => void;
  onDailyQuestAction?: (target: DailyQuestTargetAction) => void;
  onRevealDailyQuest?: (questId: string) => void;
  onRevealWeeklyQuest?: () => void;
  onOpenUltraBox?: () => void;
  onOpenSmallUltraBox?: () => void;
  onToggleDailyQuestsCard?: (visible: boolean) => void;
  onOpenChallenges?: (tab?: 'streak' | 'bots') => void;
}

export const HomeView: React.FC<HomeViewProps> = ({
  profile,
  variantsCount,
  recentVariants,
  engagementState,
  soundEnabled = true,
  soundVolume = 0.7,
  onNavigate,
  onPlayVariant,
  onQuickWidgetAction,
  onToggleHomeWidget,
  onQuestAction,
  onToggleQuestsCard,
  onDailyQuestAction,
  onRevealDailyQuest,
  onRevealWeeklyQuest,
  onOpenUltraBox,
  onOpenSmallUltraBox,
  onToggleDailyQuestsCard,
  onOpenChallenges,
}) => {
  const { level, title } = getPlayerLevel(profile.eol, profile.gamesPlayed);
  const todayKey = getLocalDateKey();
  const dailySpec = buildDailyChallenge(todayKey, profile.eol);
  const dailyDoneToday = engagementState
    ? isDailyChallengePlayedToday(engagementState, todayKey)
    : false;
  const winRate =
    profile.gamesPlayed > 0
      ? Math.round((profile.wins / profile.gamesPlayed) * 100)
      : 0;
  const streak = Math.max(1, profile.loginStreak || 1);
  const { current: streakRank } = getStreakRank(streak);
  const goldCoins = Math.max(0, Math.trunc(profile.goldCoins || 0));
  const pendingUltraBoxes = Math.max(0, engagementState?.pendingUltraBoxes || 0);
  const pendingSmallUltraBoxes = Math.max(0, engagementState?.pendingSmallUltraBoxes || 0);
  const compWins = Math.max(0, engagementState?.winStreak?.count || 0);
  const compProgress = compWins % 3;

  return (
    <div className="space-y-5">
      {/* 1. En-tête & Profil compact */}
      <section className="rounded-2xl border border-slate-200/90 dark:border-slate-800/90 bg-white dark:bg-[#141b26] p-4 sm:p-6 shadow-sm">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 sm:gap-4">
          <div className="space-y-1">
            <p className="text-[11px] sm:text-xs font-medium text-slate-500 dark:text-slate-400">
              Ici, les échecs suivent vos règles
            </p>
            <h1 className="text-xl sm:text-3xl font-bold font-display tracking-tight text-slate-900 dark:text-slate-50">
              Salut{profile.nickname ? `, ${profile.nickname}` : ' — prêt pour une partie ?'}
            </h1>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 max-w-xl">
              Jouez une partie, inventez vos règles et vos pièces, ou découvrez les variantes de la communauté.
            </p>
          </div>

          <div className="flex flex-col sm:items-end gap-2 shrink-0">
            <button
              type="button"
              data-tutorial="home-eol-profile"
              onClick={() => onNavigate('settings')}
              className="flex items-center gap-3 px-3.5 py-2.5 sm:px-4 sm:py-3 rounded-xl border border-slate-200 dark:border-slate-700/80 bg-slate-50 dark:bg-[#1a2232] hover:border-sky-400/70 hover:shadow-sm transition-all text-left shrink-0 min-h-[44px]"
            >
              <span
                className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl flex items-center justify-center p-1.5 shrink-0 shadow-sm border border-white/15"
                style={{ backgroundColor: profile.avatarColor || '#7ebcff' }}
              >
                <ChessPieceArtwork
                  symbol={profile.avatarSymbol || '♔'}
                  mode="emblem"
                  bgColor={profile.avatarColor || '#7ebcff'}
                />
              </span>
              <div>
                <div className="text-sm font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
                  <User className="w-3.5 h-3.5 text-slate-400" />
                  <span>{profile.nickname || 'Créer un profil'}</span>
                </div>
                <div className="text-xs text-slate-500 dark:text-slate-400 font-mono-num">
                  {profile.eol} ÉOL · Niv. {level} ({title})
                </div>
              </div>
            </button>

            {onOpenChallenges && (
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => onOpenChallenges('streak')}
                  title="Série de connexions quotidiennes — Promotion d’échiquier"
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-semibold transition-colors ${streakRank.bgClass} ${streakRank.borderClass} ${streakRank.colorClass} hover:brightness-110`}
                >
                  <span className="w-4 h-4 shrink-0 flex items-center justify-center">
                    <ChessPieceArtwork symbol={streakRank.symbol} side="gold" mode="board" />
                  </span>
                  <span className="font-mono-num">{streak} j</span>
                  <span className="text-slate-600 dark:text-slate-300 font-medium">
                    · {streakRank.title}
                  </span>
                </button>
                {(profile.botRebellionUnlocked ||
                  profile.botRebellion16Unlocked ||
                  profile.botRespectUnlocked) && (
                  <button
                    type="button"
                    onClick={() => onOpenChallenges('bots')}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-semibold transition-colors ${
                      profile.botRespectUnlocked
                        ? 'border-amber-300/60 bg-amber-400/15 text-amber-700 dark:text-amber-200 hover:bg-amber-400/20'
                        : profile.botRebellion16Unlocked
                          ? 'border-sky-400/40 bg-sky-500/15 text-sky-700 dark:text-sky-200 hover:bg-sky-500/20'
                          : 'border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300 hover:bg-amber-500/15'
                    }`}
                  >
                    <span className="w-4 h-4 shrink-0 flex items-center justify-center">
                      <ChessPieceArtwork
                        symbol={
                          profile.botRespectUnlocked
                            ? '👑'
                            : profile.botRebellion16Unlocked
                              ? '🐉'
                              : '🦄'
                        }
                        side="gold"
                        mode="board"
                      />
                    </span>
                    <span>
                      {profile.botRespectUnlocked
                        ? 'Respect Éternel des Bots'
                        : profile.botRebellion16Unlocked
                          ? 'La Grève des 16 Bots'
                          : 'La Grève des 8 Bots'}
                    </span>
                  </button>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Métriques compactes en une ligne */}
        <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 mt-4 pt-3.5 border-t border-slate-200 dark:border-slate-800 text-xs sm:text-sm text-slate-600 dark:text-slate-300">
          <span
            data-tutorial="home-eol-metric"
            className="font-semibold font-mono-num text-slate-900 dark:text-slate-100"
          >
            {profile.eol} ÉOL
          </span>
          <span className="inline-flex items-center gap-1.5 font-mono-num text-amber-700 dark:text-amber-300 font-semibold">
            <GoldShardIcon className="w-4 h-4 shrink-0" />
            <span>
              {goldCoins.toLocaleString('fr-FR')} éclat{goldCoins > 1 ? 's' : ''} d’or
            </span>
          </span>
          <button
            type="button"
            data-tutorial="home-history"
            onClick={() => onNavigate('history')}
            className="inline-flex items-center gap-1.5 font-mono-num hover:text-sky-600 dark:hover:text-sky-400 transition-colors underline decoration-slate-400/40 underline-offset-4"
          >
            <span>
              {profile.gamesPlayed} partie{profile.gamesPlayed > 1 ? 's' : ''}
              {profile.gamesPlayed > 0 ? ` · ${winRate}% victoires` : ''}
            </span>
            <span className="text-sky-600 dark:text-sky-400 font-sans text-xs font-semibold">
              Historique →
            </span>
          </button>
          <span className="text-slate-500 dark:text-slate-400 font-mono-num">
            Série classée : {compProgress}/3
            {compWins >= 3 ? ` (${compWins} d’affilée)` : ' (+1 éclat au 3e)'}
          </span>
          <span className="text-slate-500 dark:text-slate-400 font-mono-num">
            {variantsCount} variante{variantsCount > 1 ? 's' : ''} prête{variantsCount > 1 ? 's' : ''}
          </span>
        </div>
      </section>

      {/* Coffrets Mystère Ultra en attente */}
      {pendingUltraBoxes > 0 && onOpenUltraBox && (
        <section className="rounded-2xl quest-bg-nacree border border-fuchsia-300 text-slate-900 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-sm">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-11 h-11 rounded-xl bg-slate-950 text-amber-300 flex items-center justify-center shrink-0 shadow-sm">
              <Gift className="w-6 h-6" />
            </div>
            <div className="min-w-0">
              <div className="text-sm font-extrabold">
                Boîte Mystère Ultra débloquée (×{pendingUltraBoxes})
              </div>
              <div className="text-xs text-slate-700 font-medium">
                Gagnez entre 100 et 186 éclats d’or ou une pièce, un titre nacré ou un plateau spécial !
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={onOpenUltraBox}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-slate-950 hover:bg-slate-900 text-amber-300 text-xs sm:text-sm font-extrabold shrink-0 min-h-[44px]"
          >
            <Sparkles className="w-4 h-4" />
            <span>Ouvrir le coffret</span>
          </button>
        </section>
      )}

      {pendingSmallUltraBoxes > 0 && onOpenSmallUltraBox && (
        <section className="rounded-2xl quest-bg-nacree border border-sky-300 text-slate-900 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-sm">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-slate-950 text-sky-300 flex items-center justify-center shrink-0 shadow-sm">
              <Gift className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="text-sm font-extrabold">
                Petit Coffre Mystère Ultra · Cadeau d’installation (×{pendingSmallUltraBoxes})
              </div>
              <div className="text-xs text-slate-700 font-medium">
                Merci d’avoir installé Chess Lab ! Contient 25 à 55 éclats d’or ou une récompense spéciale.
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={onOpenSmallUltraBox}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-slate-950 hover:bg-slate-900 text-amber-300 text-xs sm:text-sm font-extrabold shrink-0 min-h-[42px]"
          >
            <Sparkles className="w-4 h-4" />
            <span>Ouvrir le petit coffre</span>
          </button>
        </section>
      )}

      {/* 2. Menu d'action principal clair (3 portes d'entrée) */}
      <section aria-label="Actions principales" className="space-y-2.5">
        <div className="flex items-center justify-between px-0.5">
          <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Où aller ?
          </h2>
          <span className="text-[11px] text-slate-500 dark:text-slate-400">
            Choisissez votre espace
          </span>
        </div>
        <div
          data-tutorial="home-quick-grid"
          className="grid grid-cols-1 sm:grid-cols-3 gap-3"
        >
          <button
            type="button"
            onClick={() => onNavigate('play')}
            className="flex items-center gap-3.5 p-4 rounded-2xl border border-emerald-500/40 bg-emerald-500/10 hover:bg-emerald-500/15 hover:-translate-y-0.5 hover:shadow-md text-left transition-all duration-150 min-h-[72px]"
          >
            <span className="w-10 h-10 rounded-xl bg-emerald-500 text-slate-950 flex items-center justify-center shrink-0 shadow-sm">
              <Play className="w-5 h-5" />
            </span>
            <div className="min-w-0">
              <div className="font-bold text-sm sm:text-base text-slate-900 dark:text-slate-100">
                Jouer maintenant
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5 leading-snug">
                Ordi, duel local, en ligne, Défi du jour ou Tour du Chaos.
              </p>
            </div>
          </button>

          <button
            type="button"
            data-tutorial="home-create"
            onClick={() => onNavigate('create')}
            className="flex items-center gap-3.5 p-4 rounded-2xl border border-sky-500/40 bg-sky-500/10 hover:bg-sky-500/15 hover:-translate-y-0.5 hover:shadow-md text-left transition-all duration-150 min-h-[72px]"
          >
            <span className="w-10 h-10 rounded-xl bg-sky-500 text-slate-950 flex items-center justify-center shrink-0 shadow-sm">
              <Hammer className="w-5 h-5" />
            </span>
            <div className="min-w-0">
              <div className="font-bold text-sm sm:text-base text-slate-900 dark:text-slate-100">
                Créer une variante
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5 leading-snug">
                Mode Express rapide en 3 étapes ou éditeur complet.
              </p>
            </div>
          </button>

          <button
            type="button"
            data-tutorial="home-discover"
            onClick={() => onNavigate('discover')}
            className="flex items-center gap-3.5 p-4 rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-[#141b26] hover:border-sky-400/70 hover:-translate-y-0.5 hover:shadow-md text-left transition-all duration-150 min-h-[72px] shadow-xs"
          >
            <span className="w-10 h-10 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 flex items-center justify-center shrink-0">
              <Compass className="w-5 h-5" />
            </span>
            <div className="min-w-0">
              <div className="font-bold text-sm sm:text-base text-slate-900 dark:text-slate-100">
                Découvrir la communauté
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5 leading-snug">
                Testez les créations des joueurs avec bonus +35% ÉOL.
              </p>
            </div>
          </button>
        </div>
      </section>

      {/* 3. Quêtes quotidiennes & hebdomadaire (voile individuel doré -> écran rareté) */}
      {engagementState && !engagementState.hideDailyQuestsCard && onDailyQuestAction && (
        <DailyQuestsCard
          engagement={engagementState}
          soundEnabled={soundEnabled}
          soundVolume={soundVolume}
          onQuestAction={onDailyQuestAction}
          onRevealQuest={(questId) => onRevealDailyQuest?.(questId)}
          onRevealWeeklyQuest={onRevealWeeklyQuest}
          onOpenUltraBox={onOpenUltraBox}
          onHideCard={() => onToggleDailyQuestsCard?.(false)}
        />
      )}

      {/* 4. Raccourcis du jour (Défi du jour, Tour du Chaos, Partie rapide) */}
      {engagementState && onQuickWidgetAction && (
        engagementState.showHomeWidget ? (
          <div data-tutorial="home-play">
            <QuickPlayWidget
              engagement={engagementState}
              dailySpec={dailySpec}
              doneToday={dailyDoneToday}
              quickVariant={recentVariants[0]}
              onLaunchQuickPlay={() => onQuickWidgetAction('quick')}
              onLaunchDaily={() => onQuickWidgetAction('daily')}
              onLaunchChaos={() => onQuickWidgetAction('chaos')}
              onHideWidget={() => onToggleHomeWidget?.(false)}
            />
          </div>
        ) : (
          <div data-tutorial="home-play" className="flex justify-end">
            <button
              type="button"
              onClick={() => onToggleHomeWidget?.(true)}
              className="text-xs text-slate-500 hover:text-sky-400 transition-colors"
            >
              Afficher « Raccourcis du jour »
            </button>
          </div>
        )
      )}

      {/* 5. Variantes prêtes à jouer en 1 clic */}
      {recentVariants.length > 0 && (
        <CollapsibleSection
          title="Prêtes à jouer tout de suite"
          subtitle="Démarrez une partie immédiate contre l’IA"
          badge={`${Math.min(3, recentVariants.length)}`}
          icon={<Play className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />}
          lockedOpen
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {recentVariants.slice(0, 3).map((v) => (
              <div
                key={v.id}
                className="flex flex-col justify-between p-4 rounded-xl border border-slate-200/90 dark:border-slate-800 bg-slate-50/75 dark:bg-[#0f151f] hover:border-sky-400/50 transition-colors"
              >
                <div>
                  <h3 className="font-semibold text-slate-900 dark:text-slate-100 truncate">
                    {v.name}
                  </h3>
                  <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                    {v.board.rows}×{v.board.cols} · {v.controlledDifficulty || v.difficulty} · {v.players} joueurs
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-300 mt-2 line-clamp-2">
                    {v.description || v.goal || 'Variante personnalisée Chess Lab.'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onPlayVariant(v)}
                  className="mt-4 w-full py-2 px-4 rounded-lg bg-slate-900 dark:bg-slate-800 hover:bg-sky-500 hover:text-slate-950 text-white text-sm font-medium transition-colors min-h-[44px]"
                >
                  Jouer
                </button>
              </div>
            ))}
          </div>
        </CollapsibleSection>
      )}

      {/* 6. Premiers objectifs (replié automatiquement si 4/4 terminé) */}
      {engagementState && !engagementState.hideQuestsCard && onQuestAction && (
        <DiscoveryQuestsCard
          engagement={engagementState}
          onQuestAction={onQuestAction}
          onHideCard={() => onToggleQuestsCard?.(false)}
        />
      )}

      {/* 7. Accès secondaires regroupés */}
      <section
        aria-label="Raccourcis utiles"
        className="flex flex-wrap items-center justify-between gap-3 pt-1 border-t border-slate-200 dark:border-slate-800"
      >
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onNavigate('library')}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#141b26] hover:border-sky-400 text-xs font-medium text-slate-700 dark:text-slate-200 transition-colors min-h-[38px]"
          >
            <Library className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" />
            <span>Bibliothèque & Amis</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('history')}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#141b26] hover:border-sky-400 text-xs font-medium text-slate-700 dark:text-slate-200 transition-colors min-h-[38px]"
          >
            <History className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" />
            <span>Historique & Replays</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('settings')}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#141b26] hover:border-sky-400 text-xs font-medium text-slate-700 dark:text-slate-200 transition-colors min-h-[38px]"
          >
            <Settings className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" />
            <span>Récompenses & Paramètres</span>
          </button>
        </div>

        {(engagementState?.hideQuestsCard || engagementState?.hideDailyQuestsCard) && (
          <div className="flex flex-wrap gap-3">
            {engagementState?.hideDailyQuestsCard && onToggleDailyQuestsCard && (
              <button
                type="button"
                onClick={() => onToggleDailyQuestsCard(true)}
                className="text-xs text-slate-500 hover:text-sky-400 transition-colors"
              >
                Réafficher « Quêtes du jour &amp; hebdo »
              </button>
            )}
            {engagementState?.hideQuestsCard && onToggleQuestsCard && (
              <button
                type="button"
                onClick={() => onToggleQuestsCard(true)}
                className="text-xs text-slate-500 hover:text-sky-400 transition-colors"
              >
                Réafficher « Premiers objectifs »
              </button>
            )}
          </div>
        )}
      </section>
    </div>
  );
};
