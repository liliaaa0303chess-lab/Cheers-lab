import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, Crown, Grid3x3, Layers, UserPlus, X } from 'lucide-react';
import type { BattleCardData, FriendRequestEntry, PublicPlayerProfile } from '../types/chess';
import { fetchFullPlayerProfileFirestore } from '../utils/firestoreSync';
import { isUltraChestTitle } from '../utils/goldRewards';
import { BattleCard } from './BattleCard';

interface FriendRequestModalProps {
  open: boolean;
  request: FriendRequestEntry | null;
  pendingCount?: number;
  onAccept: (req: FriendRequestEntry) => void;
  onDecline: (req: FriendRequestEntry) => void;
  onLater: (req: FriendRequestEntry) => void;
}

export const FriendRequestModal: React.FC<FriendRequestModalProps> = ({
  open,
  request,
  pendingCount = 1,
  onAccept,
  onDecline,
  onLater,
}) => {
  const [fullProfile, setFullProfile] = useState<PublicPlayerProfile | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!open || !request?.fromUid) {
      setFullProfile(null);
      return;
    }
    let cancelled = false;
    setLoading(true);
    void fetchFullPlayerProfileFirestore(request.fromUid)
      .then((res) => {
        if (!cancelled) setFullProfile(res);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [open, request?.fromUid]);

  useEffect(() => {
    if (!open || !request) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onLater(request);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, request, onLater]);

  if (!open || !request || typeof document === 'undefined') return null;

  const battleCard: BattleCardData = fullProfile
    ? {
        uid: fullProfile.uid,
        nickname: fullProfile.nickname,
        avatarColor: fullProfile.avatarColor,
        avatarSymbol: fullProfile.avatarSymbol,
        eol: fullProfile.eol,
        title: fullProfile.title || request.fromTitle,
        ultraTitle: fullProfile.ultraTitle || request.fromUltraTitle,
        streakPieceSymbol: fullProfile.streakPieceSymbol || request.fromStreakPieceSymbol || '♙',
        streakPieceLabel: fullProfile.streakPieceLabel,
        battleCardStyle: fullProfile.battleCardStyle || request.fromBattleCardStyle || 'classic',
        isOnline: fullProfile.isOnline,
      }
    : {
        uid: request.fromUid,
        nickname: request.fromNickname,
        avatarColor: request.fromAvatarColor,
        avatarSymbol: request.fromAvatarSymbol,
        eol: request.fromEol,
        title: request.fromTitle,
        ultraTitle: request.fromUltraTitle,
        streakPieceSymbol: request.fromStreakPieceSymbol || '♙',
        battleCardStyle: request.fromBattleCardStyle || 'classic',
      };

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Invitation d’ami de ${battleCard.nickname}`}
      className="fixed inset-0 z-[85] flex items-center justify-center bg-black/75 backdrop-blur-sm p-3 sm:p-5"
      onClick={() => onLater(request)}
    >
      <div
        className="w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#131a24] p-4 sm:p-6 shadow-2xl space-y-4"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="w-9 h-9 rounded-xl bg-amber-500/15 border border-amber-400/35 text-amber-500 dark:text-amber-300 flex items-center justify-center shrink-0">
              <UserPlus className="w-4 h-4" />
            </span>
            <div className="min-w-0">
              <h2 className="text-base sm:text-lg font-bold text-slate-900 dark:text-slate-100 truncate">
                Invitation d’ami reçue
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {pendingCount > 1
                  ? `${pendingCount} demandes en attente · ${battleCard.nickname} veut vous ajouter`
                  : `${battleCard.nickname} souhaite devenir votre ami sur Chess Lab`}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onLater(request)}
            aria-label="Plus tard"
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-800 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Carte de combat complète du joueur */}
        <BattleCard card={battleCard} showOnlineDot={Boolean(fullProfile)} size="normal" />

        {/* Statistiques publiques : variantes, pièces, plateaux, parties */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0d131c] p-2.5">
            <div className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-1">
              <Layers className="w-3.5 h-3.5 text-sky-400 shrink-0" />
              <span className="truncate">Variantes pub.</span>
            </div>
            <div className="text-sm font-bold text-slate-900 dark:text-slate-100 font-mono-num mt-0.5">
              {loading && !fullProfile ? '…' : fullProfile ? fullProfile.publicVariants.length : 0}
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0d131c] p-2.5">
            <div className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-1">
              <Crown className="w-3.5 h-3.5 text-amber-400 shrink-0" />
              <span className="truncate">Pièces pub.</span>
            </div>
            <div className="text-sm font-bold text-slate-900 dark:text-slate-100 font-mono-num mt-0.5">
              {loading && !fullProfile ? '…' : fullProfile ? fullProfile.publicPieces.length : 0}
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0d131c] p-2.5">
            <div className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-1">
              <Grid3x3 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
              <span className="truncate">Plateaux pub.</span>
            </div>
            <div className="text-sm font-bold text-slate-900 dark:text-slate-100 font-mono-num mt-0.5">
              {loading && !fullProfile ? '…' : fullProfile ? fullProfile.publicBoards.length : 0}
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0d131c] p-2.5">
            <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
              Parties / Victoires
            </div>
            <div className="text-sm font-bold text-slate-900 dark:text-slate-100 font-mono-num mt-0.5">
              {loading && !fullProfile
                ? '…'
                : fullProfile
                  ? `${fullProfile.gamesPlayed} · ${fullProfile.wins}V`
                  : '—'}
            </div>
          </div>
        </div>

        {fullProfile && fullProfile.unlockedTitles.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5 text-xs">
            <span className="text-slate-500 dark:text-slate-400 font-medium mr-0.5">
              Titres :
            </span>
            {fullProfile.unlockedTitles.slice(0, 6).map((t) => (
              <span
                key={t}
                className={
                  isUltraChestTitle(t)
                    ? 'title-nacree-rainbow text-xs font-extrabold'
                    : 'text-amber-600 dark:text-amber-300 font-semibold'
                }
              >
                ✦ {t}
              </span>
            ))}
          </div>
        )}

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-end gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
          <button
            type="button"
            onClick={() => onLater(request)}
            className="px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-semibold min-h-[44px]"
          >
            Plus tard
          </button>
          <button
            type="button"
            onClick={() => onDecline(request)}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl border border-rose-500/40 bg-rose-500/10 hover:bg-rose-500/20 text-rose-600 dark:text-rose-300 text-xs font-bold min-h-[44px]"
          >
            <X className="w-4 h-4" />
            <span>Refuser</span>
          </button>
          <button
            type="button"
            onClick={() => onAccept(request)}
            className="inline-flex items-center justify-center gap-1.5 px-5 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-bold min-h-[44px]"
          >
            <Check className="w-4 h-4" />
            <span>Accepter l’invitation</span>
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
};
