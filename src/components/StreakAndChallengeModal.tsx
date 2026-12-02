import React from 'react';
import { createPortal } from 'react-dom';
import { Award, Check, Crown, Lock, Sparkles, Trophy, X } from 'lucide-react';
import type { Profile } from '../types/chess';
import {
  ALL_CHALLENGE_BOT_LEVELS,
  BOT_RESPECT_GOLD_BONUS,
  CHALLENGE_VARIANTS,
  getBotChallengeProgress,
  SECRET_REBELLION_16_GOLD_BONUS,
  SECRET_REBELLION_GOLD_BONUS,
} from '../utils/botChallenge';
import { getStreakRank, getStreakRewardSummary } from '../utils/streaks';
import type { BotChallengeTier } from './BotRebellionModal';
import { ChessPieceArtwork } from './ChessPieceArtwork';
import { GoldShardIcon } from './GoldShardIcon';

interface StreakAndChallengeModalProps {
  open: boolean;
  initialTab?: 'streak' | 'bots';
  profile: Profile;
  onClose: () => void;
  onOpenRebellionScene?: (tier?: BotChallengeTier) => void;
}

export const StreakAndChallengeModal: React.FC<StreakAndChallengeModalProps> = ({
  open,
  initialTab = 'streak',
  profile,
  onClose,
  onOpenRebellionScene,
}) => {
  const botProg = getBotChallengeProgress(profile);
  const botsUnlocked = Boolean(
    profile.botRebellionUnlocked ||
      profile.botRebellion16Unlocked ||
      profile.botRespectUnlocked ||
      botProg.completed20 > 0
  );
  const [tab, setTab] = React.useState<'streak' | 'bots'>(
    botsUnlocked && initialTab === 'bots' ? 'bots' : 'streak'
  );

  React.useEffect(() => {
    if (open) {
      setTab(botsUnlocked && initialTab === 'bots' ? 'bots' : 'streak');
    }
  }, [open, initialTab, botsUnlocked]);

  if (!open || typeof document === 'undefined') return null;

  const streak = Math.max(1, profile.loginStreak || 1);
  const bestStreak = Math.max(streak, profile.bestLoginStreak || 1);
  const { current: rank } = getStreakRank(streak);
  const todayReward = getStreakRewardSummary(streak);
  const goldCoins = Math.max(0, Math.trunc(profile.goldCoins || 0));
  const effectiveTab = botsUnlocked ? tab : 'streak';

  const highestTierTitle = profile.botRespectUnlocked
    ? 'Respect Éternel (20 Bots)'
    : profile.botRebellion16Unlocked
      ? 'La Grève des 16 Bots'
      : 'La Grève des 8 Bots';
  const highestTierSymbol = profile.botRespectUnlocked
    ? '👑'
    : profile.botRebellion16Unlocked
      ? '🐉'
      : '🦄';

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl max-h-[88vh] overflow-y-auto rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#151c27] p-5 sm:p-6 shadow-2xl space-y-4"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
            <Crown className="w-5 h-5 text-amber-400 shrink-0" />
            <span>{botsUnlocked ? 'Série quotidienne & Défis des Bots' : 'Série quotidienne'}</span>
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer"
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-100 hover:bg-slate-800"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {botsUnlocked && (
          <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-slate-100 dark:bg-[#0f151f]">
            <button
              type="button"
              onClick={() => setTab('streak')}
              className={`py-2 px-3 rounded-lg text-xs font-semibold transition-colors flex items-center justify-center gap-1.5 ${
                effectiveTab === 'streak'
                  ? 'bg-white dark:bg-[#1a2333] text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-200'
              }`}
            >
              <span className="w-4 h-4 shrink-0 inline-flex items-center justify-center">
                <ChessPieceArtwork symbol={rank.symbol} side="gold" mode="board" />
              </span>
              <span>Série ({streak} j)</span>
            </button>
            <button
              type="button"
              onClick={() => setTab('bots')}
              className={`py-2 px-3 rounded-lg text-xs font-semibold transition-colors flex items-center justify-center gap-1.5 ${
                effectiveTab === 'bots'
                  ? 'bg-white dark:bg-[#1a2333] text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-200'
              }`}
            >
              <span className="w-4 h-4 shrink-0 inline-flex items-center justify-center">
                <ChessPieceArtwork symbol={highestTierSymbol} side="gold" mode="board" />
              </span>
              <span className="truncate">{highestTierTitle}</span>
            </button>
          </div>
        )}

        {effectiveTab === 'streak' ? (
          <div className="space-y-4">
            <div
              className={`rounded-xl border p-4 flex items-center justify-between gap-3 ${rank.bgClass} ${rank.borderClass}`}
            >
              <div className="flex items-center gap-3.5 min-w-0">
                <span className="w-14 h-14 rounded-xl bg-slate-950/50 border border-white/10 flex items-center justify-center p-2 shrink-0">
                  <ChessPieceArtwork symbol={rank.symbol} side="gold" mode="board" />
                </span>
                <div className="min-w-0 space-y-0.5">
                  <div className={`text-lg font-bold font-mono-num ${rank.colorClass}`}>
                    {streak} {streak > 1 ? 'jours d’affilée' : 'jour d’affilée'}
                  </div>
                  <div className="text-sm text-slate-900 dark:text-slate-100 font-semibold">
                    Transformation actuelle : {rank.title}
                  </div>
                  <div className="text-xs text-slate-500 dark:text-slate-400">
                    {rank.subtitle} · Record personnel : {bestStreak} j
                  </div>
                </div>
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0f151f] p-4 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-semibold text-slate-900 dark:text-slate-100">
                  <Award className="w-4 h-4 text-sky-400 shrink-0" />
                  <span>Éclats d’or quotidiens (Jour {streak} · ∞)</span>
                </div>
                <span className="inline-flex items-center gap-1 text-xs font-mono-num font-bold text-amber-400">
                  <GoldShardIcon className="w-3.5 h-3.5 shrink-0" />
                  <span>
                    {goldCoins} Éclat{goldCoins > 1 ? 's' : ''} d’or
                  </span>
                </span>
              </div>
              <p className="text-xs text-slate-700 dark:text-slate-300 font-medium">
                {todayReward.rewardLabel}
              </p>
              <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                Les éclats d’or quotidiens (+1 éclat/jour) continuent à l’infini, tandis que les prix bonus tous les 10 jours s’arrêtent au 1000e jour ({streak <= 1000 ? `${streak} / 1000 j` : '1000 / 1000 j atteints'}). Personnalisez vos effets dans <span className="font-semibold">Paramètres → Éclats d’or</span>.
              </p>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            {/* Paliers 1, 2 & 3 */}
            <div className="space-y-2.5">
              {/* Palier 1 : 8 Bots */}
              <div
                className={`rounded-xl border p-3.5 space-y-2 ${
                  profile.botRebellionUnlocked
                    ? 'border-emerald-500/40 bg-emerald-500/10'
                    : 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0f151f]'
                }`}
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="text-xs min-w-0">
                    <div className="font-bold flex items-center gap-1.5 text-slate-900 dark:text-amber-200">
                      <Sparkles className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                      <span>Palier 1 : La Grève des 8 Bots (Niv.1–8)</span>
                      <span className="font-mono-num text-[11px] text-emerald-400">
                        {botProg.completed8}/{botProg.total8}
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-600 dark:text-slate-300/90 mt-0.5 flex flex-wrap items-center gap-1">
                      <span className="inline-flex items-center gap-0.5 font-mono-num font-semibold text-amber-500 dark:text-amber-300">
                        +{SECRET_REBELLION_GOLD_BONUS.toLocaleString('fr-FR')}
                        <GoldShardIcon className="w-3 h-3 shrink-0" />
                      </span>
                      <span>
                        , titre « Briseur des 8 Bots », Poney Cosmique (🦄), Automate Suprême (🤖) & variante 8×8.
                      </span>
                    </div>
                  </div>
                  {profile.botRebellionUnlocked && onOpenRebellionScene && (
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onOpenRebellionScene('8bots');
                      }}
                      className="px-2.5 py-1.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold text-[11px] shrink-0"
                    >
                      Revoir
                    </button>
                  )}
                </div>
              </div>

              {/* Palier 2 : 16 Bots */}
              <div
                className={`rounded-xl border p-3.5 space-y-2 ${
                  profile.botRebellion16Unlocked
                    ? 'border-sky-400/50 bg-sky-500/10'
                    : 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0f151f]'
                }`}
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="text-xs min-w-0">
                    <div className="font-bold flex items-center gap-1.5 text-slate-900 dark:text-sky-200">
                      {profile.botRebellion16Unlocked ? (
                        <Sparkles className="w-3.5 h-3.5 text-sky-400 shrink-0" />
                      ) : (
                        <Lock className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      )}
                      <span>Palier 2 : La Grève des 16 Bots (Niv.1–16)</span>
                      <span className="font-mono-num text-[11px] text-sky-400">
                        {botProg.completed16}/{botProg.total16}
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-600 dark:text-slate-300/90 mt-0.5 flex flex-wrap items-center gap-1">
                      <span className="inline-flex items-center gap-0.5 font-mono-num font-semibold text-amber-500 dark:text-amber-300">
                        +{SECRET_REBELLION_16_GOLD_BONUS.toLocaleString('fr-FR')}
                        <GoldShardIcon className="w-3 h-3 shrink-0" />
                      </span>
                      <span>
                        , titre « Dompteur des 16 Bots », Léviathan (🐉), Souverain Cybernétique (☄) & variante 10×10.
                      </span>
                    </div>
                  </div>
                  {profile.botRebellion16Unlocked && onOpenRebellionScene && (
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onOpenRebellionScene('16bots');
                      }}
                      className="px-2.5 py-1.5 rounded-lg bg-sky-400 hover:bg-sky-300 text-slate-950 font-bold text-[11px] shrink-0"
                    >
                      Revoir
                    </button>
                  )}
                </div>
                {!profile.botRebellion16Unlocked && (
                  <div className="h-1.5 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                    <div
                      className="h-full bg-sky-400 transition-all"
                      style={{
                        width: `${Math.min(100, Math.round((botProg.completed16 / botProg.total16) * 100))}%`,
                      }}
                    />
                  </div>
                )}
              </div>

              {/* Palier 3 : Respect Éternel (20 Bots) */}
              <div
                className={`rounded-xl border p-3.5 space-y-2 ${
                  profile.botRespectUnlocked
                    ? 'border-amber-300/60 bg-amber-500/15'
                    : 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0f151f]'
                }`}
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="text-xs min-w-0">
                    <div className="font-bold flex items-center gap-1.5 text-slate-900 dark:text-amber-200">
                      {profile.botRespectUnlocked ? (
                        <Crown className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                      ) : (
                        <Lock className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      )}
                      <span>Palier 3 : Respect Éternel des Bots (Niv.1–20)</span>
                      <span className="font-mono-num text-[11px] text-amber-300">
                        {botProg.completed20}/{botProg.total20}
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-600 dark:text-slate-300/90 mt-0.5 flex flex-wrap items-center gap-1">
                      <span className="inline-flex items-center gap-0.5 font-mono-num font-semibold text-amber-500 dark:text-amber-300">
                        +{BOT_RESPECT_GOLD_BONUS.toLocaleString('fr-FR')}
                        <GoldShardIcon className="w-3 h-3 shrink-0" />
                      </span>
                      <span>
                        , titre « Respect Éternel des Bots », L’Oracle Éternel (👑), Golem d’Éternité (◆), Carte dorée & Sanctuaire 10×10.
                      </span>
                    </div>
                  </div>
                  {profile.botRespectUnlocked && onOpenRebellionScene && (
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onOpenRebellionScene('20respect');
                      }}
                      className="px-2.5 py-1.5 rounded-lg bg-amber-300 hover:bg-amber-200 text-slate-950 font-bold text-[11px] shrink-0"
                    >
                      Hommage
                    </button>
                  )}
                </div>
                {!profile.botRespectUnlocked && (
                  <div className="h-1.5 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                    <div
                      className="h-full bg-amber-400 transition-all"
                      style={{
                        width: `${Math.min(100, Math.round((botProg.completed20 / botProg.total20) * 100))}%`,
                      }}
                    />
                  </div>
                )}
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                <span className="font-semibold flex items-center gap-1.5 text-slate-800 dark:text-slate-200">
                  <Trophy className="w-4 h-4 text-amber-400" />
                  <span>Tableau de chasse (20 bots × 4 variantes)</span>
                </span>
                <span className="font-mono-num font-bold text-amber-400">
                  {botProg.completed20} / {botProg.total20}
                </span>
              </div>
              {CHALLENGE_VARIANTS.map((cv) => {
                const beaten = botProg.map[cv.id] || [];
                return (
                  <div
                    key={cv.id}
                    className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0f151f] p-3 space-y-2"
                  >
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-slate-900 dark:text-slate-100">
                        {cv.fullName}
                      </span>
                      <span className="font-mono-num text-emerald-400 font-semibold">
                        {beaten.length}/20
                      </span>
                    </div>
                    <div className="grid grid-cols-10 gap-1">
                      {ALL_CHALLENGE_BOT_LEVELS.map((lvl) => {
                        const isBeaten = beaten.includes(lvl);
                        const tierTone = isBeaten
                          ? lvl >= 17
                            ? 'border-amber-400/70 bg-amber-400/20 text-amber-200'
                            : lvl >= 9
                              ? 'border-sky-400/60 bg-sky-500/20 text-sky-200'
                              : 'border-emerald-500/50 bg-emerald-500/20 text-emerald-300'
                          : 'border-slate-300 dark:border-slate-700/80 bg-white/60 dark:bg-[#121926] text-slate-400 dark:text-slate-500';
                        return (
                          <div
                            key={lvl}
                            title={`Bot Niv.${lvl}${isBeaten ? ' — Vaincu' : ' — À battre'}`}
                            className={`h-6 rounded-md border flex items-center justify-center text-[10px] font-mono-num font-semibold ${tierTone}`}
                          >
                            {isBeaten ? <Check className="w-3 h-3" /> : lvl}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>,
    document.body
  );
};
