import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Award, Crown, PartyPopper, Play, Sparkles, X } from 'lucide-react';
import type { Profile } from '../types/chess';
import {
  BOT_REBELLION_16_EXCUSES,
  BOT_REBELLION_EXCUSES,
  BOT_RESPECT_20_QUOTES,
  BOT_RESPECT_GOLD_BONUS,
  BOT_RESPECT_GOLEM_PIECE,
  BOT_RESPECT_ORACLE_PIECE,
  BOT_RESPECT_TITLE,
  BOT_RESPECT_VARIANT_ID,
  SECRET_AUTOMATON_PIECE,
  SECRET_LEVIATHAN_PIECE,
  SECRET_REBELLION_16_GOLD_BONUS,
  SECRET_REBELLION_16_TITLE,
  SECRET_REBELLION_16_VARIANT_ID,
  SECRET_REBELLION_GOLD_BONUS,
  SECRET_REBELLION_PIECE,
  SECRET_REBELLION_TITLE,
  SECRET_REBELLION_VARIANT_ID,
  SECRET_SOVEREIGN_PIECE,
} from '../utils/botChallenge';
import { ChessPieceArtwork } from './ChessPieceArtwork';
import { GoldShardIcon } from './GoldShardIcon';

export type BotChallengeTier = '8bots' | '16bots' | '20respect';

interface BotRebellionModalProps {
  open: boolean;
  initialTier?: BotChallengeTier;
  profile?: Profile;
  onClose: () => void;
  onPlaySecretVariant: (variantId: string) => void;
}

const CONFETTI_BY_TIER: Record<BotChallengeTier, string[]> = {
  '8bots': ['♔', '♕', '♖', '♗', '♘', '♙', '🦄', '★'],
  '16bots': ['🐉', '☄', '🦄', '🤖', '♕', '♖', '⚡', '★'],
  '20respect': ['👑', '♾️', '◆', '🐉', '☄', '🦄', '♔', '✦'],
};

export const BotRebellionModal: React.FC<BotRebellionModalProps> = ({
  open,
  initialTier = '8bots',
  profile,
  onClose,
  onPlaySecretVariant,
}) => {
  const [tier, setTier] = useState<BotChallengeTier>(initialTier);
  const [selectedBot, setSelectedBot] = useState<number>(
    initialTier === '20respect' ? 20 : initialTier === '16bots' ? 16 : 8
  );

  const [showPieceRain, setShowPieceRain] = useState(false);
  const [fadingPieceRain, setFadingPieceRain] = useState(false);
  const rainElapsedRef = useRef(0);
  const rainVisibleSinceRef = useRef<number | null>(null);

  useEffect(() => {
    if (!open) {
      setShowPieceRain(false);
      setFadingPieceRain(false);
      rainElapsedRef.current = 0;
      rainVisibleSinceRef.current = null;
      return;
    }

    setTier(initialTier);
    setSelectedBot(initialTier === '20respect' ? 20 : initialTier === '16bots' ? 16 : 8);
    setShowPieceRain(true);
    setFadingPieceRain(false);
    rainElapsedRef.current = 0;
    rainVisibleSinceRef.current = null;

    let rafId: number | null = null;
    let fadeTimer: ReturnType<typeof setTimeout> | null = null;
    let stopTimer: ReturnType<typeof setTimeout> | null = null;
    let cancelled = false;

    const clearTimers = () => {
      if (fadeTimer) {
        clearTimeout(fadeTimer);
        fadeTimer = null;
      }
      if (stopTimer) {
        clearTimeout(stopTimer);
        stopTimer = null;
      }
    };

    const scheduleFromElapsed = () => {
      clearTimers();
      if (cancelled) return;
      const elapsed = rainElapsedRef.current;
      const remFade = Math.max(0, 4300 - elapsed);
      const remStop = Math.max(0, 5000 - elapsed);
      if (remFade === 0) {
        setFadingPieceRain(true);
      } else {
        fadeTimer = setTimeout(() => {
          if (!cancelled) setFadingPieceRain(true);
        }, remFade);
      }
      if (remStop === 0) {
        setShowPieceRain(false);
      } else {
        stopTimer = setTimeout(() => {
          if (!cancelled) setShowPieceRain(false);
        }, remStop);
      }
    };

    const startClock = () => {
      if (cancelled || rainVisibleSinceRef.current !== null) return;
      rafId = requestAnimationFrame(() => {
        if (cancelled) return;
        if (typeof document !== 'undefined' && document.visibilityState !== 'visible') return;
        rainVisibleSinceRef.current = performance.now();
        scheduleFromElapsed();
      });
    };

    const pauseClock = () => {
      if (rafId !== null) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
      if (rainVisibleSinceRef.current !== null) {
        rainElapsedRef.current += Math.max(0, performance.now() - rainVisibleSinceRef.current);
        rainVisibleSinceRef.current = null;
      }
      clearTimers();
    };

    const onVis = () => {
      if (document.visibilityState === 'visible') startClock();
      else pauseClock();
    };

    if (typeof document === 'undefined' || document.visibilityState === 'visible') {
      startClock();
    }
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', onVis);
    }

    return () => {
      cancelled = true;
      pauseClock();
      if (typeof document !== 'undefined') {
        document.removeEventListener('visibilitychange', onVis);
      }
    };
  }, [open, initialTier]);

  if (!open || typeof document === 'undefined') return null;

  const unlocked8 = Boolean(profile?.botRebellionUnlocked || tier === '8bots');
  const unlocked16 = Boolean(profile?.botRebellion16Unlocked || tier === '16bots');
  const unlocked20 = Boolean(profile?.botRespectUnlocked || tier === '20respect');
  const availableTiers: { id: BotChallengeTier; label: string; badge: string }[] = [
    ...(unlocked8 ? [{ id: '8bots' as const, label: 'Grève 8 Bots', badge: '32/32' }] : []),
    ...(unlocked16 ? [{ id: '16bots' as const, label: 'Grève 16 Bots', badge: '64/64' }] : []),
    ...(unlocked20 ? [{ id: '20respect' as const, label: 'Respect Éternel', badge: '80/80' }] : []),
  ];

  const handleSelectTier = (next: BotChallengeTier) => {
    setTier(next);
    setSelectedBot(next === '20respect' ? 20 : next === '16bots' ? 16 : 8);
  };

  const excuses =
    tier === '20respect'
      ? BOT_RESPECT_20_QUOTES
      : tier === '16bots'
        ? BOT_REBELLION_16_EXCUSES
        : BOT_REBELLION_EXCUSES;

  const activeExcuse = excuses.find((b) => b.level === selectedBot) || excuses[excuses.length - 1];
  const confetti = CONFETTI_BY_TIER[tier];

  const isRespect = tier === '20respect';
  const is16 = tier === '16bots';

  const goldBonus = isRespect
    ? BOT_RESPECT_GOLD_BONUS
    : is16
      ? SECRET_REBELLION_16_GOLD_BONUS
      : SECRET_REBELLION_GOLD_BONUS;
  const titleName = isRespect
    ? BOT_RESPECT_TITLE
    : is16
      ? SECRET_REBELLION_16_TITLE
      : SECRET_REBELLION_TITLE;
  const firstPiece = isRespect
    ? BOT_RESPECT_ORACLE_PIECE
    : is16
      ? SECRET_LEVIATHAN_PIECE
      : SECRET_REBELLION_PIECE;
  const secondPiece = isRespect
    ? BOT_RESPECT_GOLEM_PIECE
    : is16
      ? SECRET_SOVEREIGN_PIECE
      : SECRET_AUTOMATON_PIECE;
  const variantId = isRespect
    ? BOT_RESPECT_VARIANT_ID
    : is16
      ? SECRET_REBELLION_16_VARIANT_ID
      : SECRET_REBELLION_VARIANT_ID;

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-3 sm:p-4"
      onClick={onClose}
    >
      {/* Pluie de pièces animées (passe par-dessus tout, 5 s visibles max) */}
      {showPieceRain &&
        createPortal(
          <div
            aria-hidden="true"
            className={`pointer-events-none fixed inset-0 z-[9999] overflow-hidden select-none transition-opacity duration-700 ${
              fadingPieceRain ? 'opacity-0' : 'opacity-100'
            }`}
          >
            {Array.from({ length: 18 }, (_, i) => {
              const sym = confetti[i % confetti.length];
              const left = `${(i * 19 + 5) % 94}%`;
              const delay = `${(i % 6) * 0.15}s`;
              const top = `${10 + ((i * 23) % 75)}%`;
              return (
                <span
                  key={i}
                  style={{ left, top, animationDelay: delay }}
                  className="absolute w-7 h-7 sm:w-8 sm:h-8 opacity-55 animate-bounce motion-reduce:animate-none"
                >
                  <ChessPieceArtwork symbol={sym} side="gold" mode="board" />
                </span>
              );
            })}
          </div>,
          document.body
        )}

      <div
        className={`relative w-full max-w-xl max-h-[90vh] overflow-y-auto rounded-2xl border ${
          isRespect
            ? 'border-amber-300/70 shadow-[0_0_45px_rgba(251,191,36,0.3)]'
            : is16
              ? 'border-sky-400/60 shadow-[0_0_35px_rgba(56,189,248,0.22)]'
              : 'border-amber-400/50 shadow-2xl'
        } bg-[#121824] text-slate-100 p-5 sm:p-6 space-y-5`}
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Fermer"
          className="absolute top-4 right-4 p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800"
        >
          <X className="w-4 h-4" />
        </button>

        {availableTiers.length > 1 && (
          <div className="flex flex-wrap gap-1.5 pr-8">
            {availableTiers.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => handleSelectTier(t.id)}
                className={`px-2.5 py-1.5 rounded-lg border text-xs font-semibold transition-colors ${
                  tier === t.id
                    ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                    : 'border-slate-700 bg-[#0d121b] text-slate-400 hover:text-slate-200'
                }`}
              >
                {t.label} ({t.badge})
              </button>
            ))}
          </div>
        )}

        <div className="pr-8 space-y-1.5">
          <div
            className={`inline-flex items-center gap-1.5 text-xs font-bold ${
              isRespect ? 'text-amber-300' : is16 ? 'text-sky-300' : 'text-amber-300'
            }`}
          >
            {isRespect ? <Crown className="w-4 h-4" /> : <PartyPopper className="w-4 h-4" />}
            <span>
              {isRespect
                ? '80 / 80 — HOMMAGE SUPRÊME DÉBLOQUÉ'
                : is16
                  ? '64 / 64 — GRANDE GRÈVE DÉBLOQUÉE'
                  : '32 / 32 — EXPLOIT SECRET DÉBLOQUÉ'}
            </span>
          </div>
          <h2 className="text-xl sm:text-2xl font-extrabold tracking-tight text-white">
            {isRespect
              ? 'Respect Éternel des Bots : les 20 IA s’inclinent !'
              : is16
                ? 'Grande Grève Générale : les 16 bots capitulent !'
                : 'Alerte syndicale : les 8 bots posent leurs pièces !'}
          </h2>
          <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
            {isRespect
              ? 'Tu as vaincu l’intégralité des 20 niveaux d’IA (de Très facile jusqu’à la Divinité Stockfish) sur les 4 variantes de base. Toutes les machines te rendent un hommage éternel.'
              : is16
                ? 'Tu as terrassé les 16 premiers bots sur les 4 variantes par défaut ! Le Syndicat supérieur cède son coffre-fort mythique et sa grande arène 10×10.'
                : 'Tu as écrasé les 8 premiers niveaux d’IA sur les 4 variantes par défaut. Résultat : ils se mettent officiellement en grève et te cèdent leur trésor caché pour avoir la paix.'}
          </p>
        </div>

        {/* Sélecteur interactif des bots */}
        <div className="space-y-2.5">
          <div className="text-xs font-semibold text-slate-400">
            {isRespect
              ? 'Lire l’hommage des 4 maîtres suprêmes (Niv.17 à 20) :'
              : is16
                ? 'Lire les revendications du Syndicat d’élite (Niv.9 à 16) :'
                : 'Lire les plaintes du syndicat des 8 bots :'}
          </div>
          <div
            className={`grid gap-1.5 ${
              isRespect ? 'grid-cols-4' : 'grid-cols-4 sm:grid-cols-8'
            }`}
          >
            {excuses.map((b) => (
              <button
                key={b.level}
                type="button"
                onClick={() => setSelectedBot(b.level)}
                className={`py-2 px-1 rounded-xl border text-center transition-colors ${
                  selectedBot === b.level
                    ? isRespect
                      ? 'border-amber-300 bg-amber-500/25 text-amber-200 font-bold'
                      : is16
                        ? 'border-sky-400 bg-sky-500/20 text-sky-200 font-bold'
                        : 'border-amber-400 bg-amber-500/20 text-amber-200 font-bold'
                    : 'border-slate-700 bg-[#0d121b] text-slate-400 hover:border-slate-500'
                }`}
              >
                <div className="text-xs font-mono-num">Niv.{b.level}</div>
              </button>
            ))}
          </div>

          <div className="rounded-xl border border-slate-700/90 bg-[#0d121b] p-3.5 space-y-1">
            <div className="flex items-center justify-between text-xs">
              <span className="font-bold text-amber-300">
                Bot Niv.{activeExcuse.level} — {activeExcuse.label}
              </span>
              <span className="font-mono-num text-slate-400">
                ~{activeExcuse.approxEol} ÉOL
              </span>
            </div>
            <p className="text-sm text-slate-100 italic leading-relaxed">
              {activeExcuse.quote}
            </p>
          </div>
        </div>

        {/* Pack de récompenses exclusif débloqué */}
        <div
          className={`rounded-xl border p-4 space-y-3 ${
            isRespect
              ? 'border-amber-400/50 bg-amber-500/10'
              : is16
                ? 'border-sky-400/40 bg-sky-500/10'
                : 'border-emerald-500/40 bg-emerald-500/10'
          }`}
        >
          <div
            className={`flex items-center gap-2 text-xs font-bold ${
              isRespect ? 'text-amber-300' : is16 ? 'text-sky-300' : 'text-emerald-300'
            }`}
          >
            <Sparkles className="w-4 h-4" />
            <span>
              {isRespect
                ? 'Tribut du Respect Éternel (80/80) ajouté à votre compte'
                : is16
                  ? 'Coffre du Syndicat (64/64) ajouté à votre compte'
                  : 'Trésor du Champion (32/32) ajouté à votre compte'}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
            <div className="rounded-xl border border-amber-400/40 bg-[#121824] p-3 flex items-start gap-3">
              <span className="w-10 h-10 rounded-xl bg-gradient-to-br from-amber-400/25 to-amber-500/10 border border-amber-400/40 flex items-center justify-center shrink-0">
                <GoldShardIcon className="w-5 h-5" />
              </span>
              <div className="min-w-0">
                <div className="font-bold text-amber-300 font-mono-num">
                  +{goldBonus.toLocaleString('fr-FR')} Éclats d’or
                </div>
                <div className="text-[11px] text-slate-400 mt-0.5 leading-snug">
                  {isRespect
                    ? 'Propulse votre réserve et débloque de nombreux paliers légendaires !'
                    : is16
                      ? 'Débloque instantanément le palier 1 000+ et des dizaines de récompenses !'
                      : 'Débloque instantanément tous les effets visuels dorés & le palier 100 !'}
                </div>
              </div>
            </div>

            <div className="rounded-xl border border-sky-400/40 bg-[#121824] p-3 flex items-start gap-3">
              <span className="w-10 h-10 rounded-xl bg-sky-500/20 border border-sky-400/40 flex items-center justify-center text-sky-300 shrink-0">
                <Award className="w-5 h-5" />
              </span>
              <div className="min-w-0">
                <div className="font-bold text-white">Titre « {titleName} »</div>
                <div className="text-[11px] text-slate-400 mt-0.5 leading-snug">
                  {isRespect
                    ? 'Carte de Combat dorée scintillante + emblèmes 👑, ♾️ et ◆ débloqués !'
                    : is16
                      ? 'Équipable sur votre Carte de Combat + emblèmes 🐉 et ☄ débloqués !'
                      : 'Équipable sur votre Carte de Combat + emblèmes 🦄 et 🤖 débloqués !'}
                </div>
              </div>
            </div>

            <div className="rounded-xl border border-slate-700/80 bg-[#121824] p-3 flex items-start gap-3">
              <span className="w-10 h-10 rounded-xl bg-amber-400/20 border border-amber-400/40 flex items-center justify-center p-1.5 shrink-0">
                <ChessPieceArtwork
                  pieceId={firstPiece.id}
                  symbol={firstPiece.symbol}
                  side="gold"
                  mode="board"
                />
              </span>
              <div className="min-w-0">
                <div className="font-bold text-white">{firstPiece.name}</div>
                <div className="text-[11px] text-slate-400 mt-0.5 leading-snug">
                  {firstPiece.customMoves}. Ajoutée à votre Bibliothèque !
                </div>
              </div>
            </div>

            <div className="rounded-xl border border-slate-700/80 bg-[#121824] p-3 flex items-start gap-3">
              <span className="w-10 h-10 rounded-xl bg-sky-400/20 border border-sky-400/40 flex items-center justify-center p-1.5 shrink-0">
                <ChessPieceArtwork
                  pieceId={secondPiece.id}
                  symbol={secondPiece.symbol}
                  side="blue"
                  mode="board"
                />
              </span>
              <div className="min-w-0">
                <div className="font-bold text-white">{secondPiece.name}</div>
                <div className="text-[11px] text-slate-400 mt-0.5 leading-snug">
                  {secondPiece.customMoves}. Ajoutée à votre Bibliothèque !
                </div>
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-violet-400/40 bg-[#121824] p-3 flex items-center gap-3 text-xs">
            <span className="w-10 h-10 rounded-xl bg-violet-500/20 border border-violet-400/40 flex items-center justify-center text-violet-300 shrink-0">
              <Crown className="w-5 h-5" />
            </span>
            <div className="min-w-0">
              <div className="font-bold text-white">
                {isRespect
                  ? 'Variante secrète : Le Sanctuaire du Respect Éternel (10×10)'
                  : is16
                    ? 'Variante secrète : La Grande Grève des 16 Bots (10×10)'
                    : 'Variante secrète : La Grève des 8 Bots (équilibrée Blancs & Noirs)'}
              </div>
              <div className="text-[11px] text-slate-400 mt-0.5 leading-snug">
                {isRespect
                  ? 'Affrontez n’importe quel adversaire avec le panthéon complet des 6 pièces secrètes et les autels de double action !'
                  : is16
                    ? 'Champ de bataille 10×10 réunissant Léviathan, Souverain Cybernétique, Poney Cosmique et Automate Suprême !'
                    : 'Jouez avec vos 2 pièces mythiques contre l’armée complète du Syndicat des 8 Bots !'}
              </div>
            </div>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row gap-2.5">
          <button
            type="button"
            onClick={() => onPlaySecretVariant(variantId)}
            className={`flex-1 inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl font-bold text-sm min-h-[46px] ${
              isRespect
                ? 'bg-amber-300 hover:bg-amber-200 text-slate-950'
                : is16
                  ? 'bg-sky-400 hover:bg-sky-300 text-slate-950'
                  : 'bg-amber-400 hover:bg-amber-300 text-slate-950'
            }`}
          >
            <Play className="w-4 h-4" />
            <span>
              {isRespect
                ? 'Jouer « Le Sanctuaire du Respect Éternel »'
                : is16
                  ? 'Jouer « La Grande Grève des 16 Bots »'
                  : 'Jouer « La Grève des 8 Bots »'}
            </span>
          </button>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-3 rounded-xl border border-slate-700 hover:border-slate-500 text-slate-200 font-semibold text-sm min-h-[46px]"
          >
            {isRespect ? 'Accepter l’hommage & fermer' : 'Signer le traité & fermer'}
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
};
