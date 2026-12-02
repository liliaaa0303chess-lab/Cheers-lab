import React from 'react';
import { Compass, Hammer, Play, User } from 'lucide-react';
import { getPlayerLevel } from '../engine/eol';
import type { Profile, Variant } from '../types/chess';
import { getStreakRank } from '../utils/streaks';
import { ChessPieceArtwork } from './ChessPieceArtwork';
import { CollapsibleSection } from './CollapsibleSection';
import { DiscoveryQuestsCard } from './DiscoveryQuestsCard';
import { GoldShardIcon } from './GoldShardIcon';
import { QuickPlayWidget } from './QuickPlayWidget';
import {
  buildDailyChallenge,
  getLocalDateKey,
  isDailyChallengeDone,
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
  onNavigate: (screen: ScreenId) => void;
  onPlayVariant: (variant: Variant) => void;
  onQuickWidgetAction?: (action: 'quick' | 'daily' | 'chaos') => void;
  onToggleHomeWidget?: (visible: boolean) => void;
  onQuestAction?: (target: DiscoveryQuestMeta['targetAction']) => void;
  onToggleQuestsCard?: (visible: boolean) => void;
  onOpenChallenges?: (tab?: 'streak' | 'bots') => void;
}

export const HomeView: React.FC<HomeViewProps> = ({
  profile,
  variantsCount,
  recentVariants,
  engagementState,
  onNavigate,
  onPlayVariant,
  onQuickWidgetAction,
  onToggleHomeWidget,
  onQuestAction,
  onToggleQuestsCard,
  onOpenChallenges,
}) => {
  const { level, title } = getPlayerLevel(profile.eol, profile.gamesPlayed);
  const todayKey = getLocalDateKey();
  const dailySpec = buildDailyChallenge(todayKey, profile.eol);
  const dailyDoneToday = engagementState
    ? isDailyChallengeDone(engagementState, todayKey)
    : false;
  const winRate =
    profile.gamesPlayed > 0
      ? Math.round((profile.wins / profile.gamesPlayed) * 100)
      : 0;
  const streak = Math.max(1, profile.loginStreak || 1);
  const { current: streakRank } = getStreakRank(streak);
  const goldCoins = Math.max(0, Math.trunc(profile.goldCoins || 0));

  return (
    <div className="space-y-4 sm:space-y-6">
      {/* En-tête & résumé Profil ÉOL */}
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#151c27] p-4 sm:p-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 sm:gap-4">
          <div className="space-y-1">
            <p className="text-[11px] sm:text-xs font-medium text-slate-500 dark:text-slate-400">
              Ici, les échecs suivent vos règles
            </p>
            <h1 className="text-xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-50">
              Salut{profile.nickname ? `, ${profile.nickname}` : ' — prêt pour une partie ?'}
            </h1>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 max-w-xl line-clamp-2 sm:line-clamp-none">
              Bricolez votre plateau, testez vos pièces sur le vrai terrain, puis lancez une partie contre l’ordi ou un ami.
            </p>
          </div>

          <div className="flex flex-col sm:items-end gap-2 shrink-0">
            <button
              type="button"
              data-tutorial="home-eol-profile"
              onClick={() => onNavigate('settings')}
              className="flex items-center gap-3 px-3.5 py-2.5 sm:px-4 sm:py-3 rounded-xl border border-slate-200 dark:border-slate-700/80 bg-slate-50 dark:bg-[#1b2433] hover:border-sky-400/60 transition-colors text-left shrink-0 min-h-[44px]"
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
                    title={
                      profile.botRespectUnlocked
                        ? 'Respect Éternel des 20 Bots'
                        : profile.botRebellion16Unlocked
                          ? 'La Grève des 16 Bots'
                          : 'La Grève des 8 Bots'
                    }
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-semibold transition-colors ${
                      profile.botRespectUnlocked
                        ? 'border-amber-300/60 bg-amber-400/15 text-amber-200 hover:bg-amber-400/20'
                        : profile.botRebellion16Unlocked
                          ? 'border-sky-400/40 bg-sky-500/15 text-sky-200 hover:bg-sky-500/20'
                          : 'border-amber-500/30 bg-amber-500/10 text-amber-300 hover:bg-amber-500/15'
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

        {/* Résumé léger en une ligne */}
        <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 mt-4 pt-3.5 border-t border-slate-200 dark:border-slate-800 text-xs sm:text-sm text-slate-600 dark:text-slate-300">
          <span
            data-tutorial="home-eol-metric"
            className="font-semibold font-mono-num text-slate-900 dark:text-slate-100"
          >
            {profile.eol} ÉOL
          </span>
          <button
            type="button"
            data-tutorial="home-history"
            onClick={() => onNavigate('history')}
            className="inline-flex items-center gap-1.5 font-mono-num hover:text-sky-400 transition-colors underline decoration-slate-400/40 underline-offset-4"
            title="Voir l’historique de vos parties"
          >
            <span>
              {profile.gamesPlayed} partie{profile.gamesPlayed > 1 ? 's' : ''}
              {profile.gamesPlayed > 0 ? ` · ${winRate}% victoires` : ''}
            </span>
            <span className="text-sky-400 font-sans text-xs font-medium">Historique →</span>
          </button>
          <span className="inline-flex items-center gap-1.5 font-mono-num text-amber-500 dark:text-amber-300 font-medium">
            <GoldShardIcon className="w-4 h-4 shrink-0" />
            <span>
              {goldCoins} éclat{goldCoins > 1 ? 's' : ''} d’or
            </span>
          </span>
          <span className="text-slate-500 dark:text-slate-400 font-mono-num">
            {variantsCount} variante{variantsCount > 1 ? 's' : ''} prête{variantsCount > 1 ? 's' : ''}
          </span>
        </div>
      </section>

      {/* Raccourcis du jour */}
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
              Afficher le widget « Raccourcis du jour »
            </button>
          </div>
        )
      )}

      {/* Premiers objectifs (courts et atteignables) */}
      {engagementState && !engagementState.hideQuestsCard && onQuestAction && (
        <DiscoveryQuestsCard
          engagement={engagementState}
          onQuestAction={onQuestAction}
          onHideCard={() => onToggleQuestsCard?.(false)}
        />
      )}

      {/* Deux accès rapides complémentaires à la barre du haut : Créer & Découvrir */}
      <div
        data-tutorial="home-quick-grid"
        className="grid grid-cols-1 sm:grid-cols-2 gap-3"
      >
        <button
          type="button"
          data-tutorial="home-create"
          onClick={() => onNavigate('create')}
          className="flex items-center gap-3.5 p-4 rounded-2xl border border-sky-500/40 bg-sky-500/10 hover:bg-sky-500/15 text-left transition-colors min-h-[68px]"
        >
          <span className="w-10 h-10 rounded-xl bg-sky-500 text-slate-950 flex items-center justify-center shrink-0">
            <Hammer className="w-5 h-5" />
          </span>
          <div className="min-w-0">
            <div className="font-semibold text-sm sm:text-base text-slate-900 dark:text-slate-100">
              Créer une variante
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5 leading-snug">
              Mode Express en 3 étapes pour aller vite, ou éditeur complet.
            </p>
          </div>
        </button>

        <button
          type="button"
          data-tutorial="home-discover"
          onClick={() => onNavigate('discover')}
          className="flex items-center gap-3.5 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#151c27] hover:border-sky-400/60 text-left transition-colors min-h-[68px]"
        >
          <span className="w-10 h-10 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 flex items-center justify-center shrink-0">
            <Compass className="w-5 h-5" />
          </span>
          <div className="min-w-0">
            <div className="font-semibold text-sm sm:text-base text-slate-900 dark:text-slate-100">
              Découvrir des variantes
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5 leading-snug">
              Testez les idées d’autres joueurs contre un bot ou en ligne.
            </p>
          </div>
        </button>
      </div>

      {/* Variantes prêtes à jouer (toujours ouvert) */}
      {recentVariants.length > 0 && (
        <CollapsibleSection
          title="Prêtes à jouer tout de suite"
          subtitle="Trois variantes pour démarrer une partie en un clic"
          badge={`${Math.min(3, recentVariants.length)}`}
          icon={<Play className="w-4 h-4 text-emerald-400" />}
          lockedOpen
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {recentVariants.slice(0, 3).map((v) => (
              <div
                key={v.id}
                className="flex flex-col justify-between p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#0f151f]"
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

      {engagementState?.hideQuestsCard && onToggleQuestsCard && (
        <div className="flex justify-end">
          <button
            type="button"
            onClick={() => onToggleQuestsCard(true)}
            className="text-xs text-slate-500 hover:text-sky-400 transition-colors"
          >
            Réafficher « Premiers objectifs »
          </button>
        </div>
      )}
    </div>
  );
};
