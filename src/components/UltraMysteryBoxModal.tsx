import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Award, Check, Grid, Sparkles, X } from 'lucide-react';
import type { BoardConfig } from '../types/chess';
import type { UltraMysteryBoxReward } from '../utils/goldRewards';
import { playChessSound } from '../utils/sound';
import { ChessPieceArtwork } from './ChessPieceArtwork';
import { GoldShardIcon } from './GoldShardIcon';

interface UltraMysteryBoxModalProps {
  open: boolean;
  variant?: 'normal' | 'small';
  pendingCount: number;
  rewardResult: UltraMysteryBoxReward | null;
  soundEnabled?: boolean;
  soundVolume?: number;
  onRollOpenBox: () => void;
  onEquipTitle?: (title: string) => void;
  onApplyBoard?: (board: BoardConfig) => void;
  onClose: () => void;
}

const AngelWingSvg: React.FC<{ side: 'left' | 'right'; small?: boolean }> = ({
  side,
  small = false,
}) => {
  const isRight = side === 'right';
  return (
    <svg
      viewBox="0 0 120 148"
      aria-hidden="true"
      className={`${
        small ? 'w-14 h-16 sm:w-18 sm:h-24' : 'w-20 h-24 sm:w-28 sm:h-36'
      } drop-shadow-[0_10px_18px_rgba(148,163,184,0.38)] ${
        isRight ? '-scale-x-100' : ''
      }`}
    >
      <defs>
        <linearGradient id={`wingPearl_${side}`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#ffffff" />
          <stop offset="55%" stopColor="#f5f3ff" />
          <stop offset="100%" stopColor="#fde68a" />
        </linearGradient>
        <linearGradient id={`wingGoldEdge_${side}`} x1="0%" y1="15%" x2="100%" y2="85%">
          <stop offset="0%" stopColor="#fef3c7" />
          <stop offset="50%" stopColor="#f59e0b" />
          <stop offset="100%" stopColor="#d97706" />
        </linearGradient>
      </defs>

      {/* Rémiges externes sculptées */}
      <path
        d="M114 90 C92 52, 54 14, 10 8 C18 28, 34 46, 52 58 C30 48, 12 40, 4 38 C14 58, 34 72, 58 80 C34 74, 16 70, 8 70 C20 88, 44 98, 72 102 C50 100, 32 100, 22 102 C36 116, 66 122, 108 114 Z"
        fill={`url(#wingPearl_${side})`}
        stroke={`url(#wingGoldEdge_${side})`}
        strokeWidth="2.2"
        strokeLinejoin="round"
      />

      {/* Couche médiane de plumes */}
      <path
        d="M112 96 C94 68, 64 42, 30 34 C42 50, 58 64, 78 74 C56 68, 38 64, 28 64 C42 78, 62 88, 88 94 C68 94, 52 94, 44 96 C60 106, 84 110, 110 106 Z"
        fill="#ffffff"
        fillOpacity="0.86"
        stroke="#e2e8f0"
        strokeWidth="1.2"
        strokeLinejoin="round"
      />

      {/* Nervures dorées fines */}
      <path
        d="M108 100 Q72 72 28 24 M108 104 Q72 86 24 54 M108 108 Q76 98 34 84"
        fill="none"
        stroke="#eab308"
        strokeOpacity="0.45"
        strokeWidth="1.3"
        strokeLinecap="round"
      />
    </svg>
  );
};

export const UltraMysteryBoxModal: React.FC<UltraMysteryBoxModalProps> = ({
  open,
  variant = 'normal',
  pendingCount,
  rewardResult,
  soundEnabled = true,
  soundVolume = 65,
  onRollOpenBox,
  onEquipTitle,
  onApplyBoard,
  onClose,
}) => {
  const isSmall = variant === 'small';
  const [animatingOpen, setAnimatingOpen] = useState(false);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    if (!open) {
      setAnimatingOpen(false);
      if (timerRef.current) {
        window.clearTimeout(timerRef.current);
        timerRef.current = null;
      }
    }
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open || typeof document === 'undefined') return null;

  const isChestOpened = Boolean(rewardResult) || animatingOpen;

  const triggerOpenChest = (e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    if (animatingOpen || pendingCount <= 0) return;
    setAnimatingOpen(true);
    playChessSound('ultraBoxOpen', soundEnabled, soundVolume);
    timerRef.current = window.setTimeout(() => {
      onRollOpenBox();
      setAnimatingOpen(false);
    }, 480);
  };

  const handleOpenNext = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (animatingOpen || pendingCount <= 0) return;
    setAnimatingOpen(true);
    playChessSound('ultraBoxOpen', soundEnabled, soundVolume);
    timerRef.current = window.setTimeout(() => {
      onRollOpenBox();
      setAnimatingOpen(false);
    }, 420);
  };

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="ultra-box-fullscreen-title"
      onClick={() => {
        if (rewardResult) onClose();
      }}
      className={`fixed inset-0 z-[95] quest-screen-ultra quest-bg-nacree animate-screen-pop flex flex-col items-center justify-between px-5 py-8 sm:py-12 text-center select-none overflow-y-auto ${
        rewardResult ? 'cursor-pointer' : ''
      }`}
    >
      {/* En-tête : titre en gras noir centré + fermeture discrète */}
      <div className="w-full max-w-3xl relative flex flex-col items-center pt-2">
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onClose();
          }}
          aria-label="Fermer"
          className="absolute right-0 top-0 p-2 rounded-xl text-slate-900/70 hover:text-slate-950 hover:bg-slate-950/10 transition-colors"
        >
          <X className="w-5 h-5" />
        </button>

        <h1
          id="ultra-box-fullscreen-title"
          className={`font-display font-black text-slate-950 tracking-tight leading-tight px-8 ${
            isSmall ? 'text-2xl sm:text-4xl' : 'text-3xl sm:text-5xl'
          }`}
        >
          {isSmall ? 'Petit Coffre Mystère Ultra' : 'Boîte Mystère Ultra'}
        </h1>
        <p className="text-xs sm:text-sm font-bold text-slate-900/75 mt-1.5 font-mono-num">
          {rewardResult
            ? pendingCount > 0
              ? `Récompense obtenue · ${pendingCount} autre${pendingCount > 1 ? 's' : ''} coffre${pendingCount > 1 ? 's' : ''} disponible${pendingCount > 1 ? 's' : ''}`
              : 'Récompense exclusive révélée'
            : isSmall
              ? `${pendingCount} petit coffre offert · 25 à 55 éclats ou bonus exclusif`
              : `${pendingCount} boîte${pendingCount > 1 ? 's' : ''} prête${pendingCount > 1 ? 's' : ''} · 100 à 186 éclats ou pièce, titre ou plateau spécial`}
        </p>
      </div>

      {/* Centre : Boîte carrée 3D avec 2 ailes d'ange */}
      <div className="my-auto py-4 flex flex-col items-center gap-6 w-full max-w-xl">
        <button
          type="button"
          disabled={Boolean(rewardResult) || animatingOpen || pendingCount <= 0}
          onClick={triggerOpenChest}
          aria-label={rewardResult ? 'Boîte ouverte' : 'Appuyer pour ouvrir le coffre mystère Ultra'}
          className={`relative flex items-center justify-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-950 rounded-3xl p-4 ${
            !rewardResult && pendingCount > 0
              ? 'cursor-pointer hover:scale-[1.02] active:scale-[0.98] transition-transform'
              : 'cursor-default'
          }`}
        >
          {/* Halo doux nacré derrière la boîte ouverte */}
          <div
            className={`absolute inset-4 rounded-full pointer-events-none transition-all duration-500 ${
              isChestOpened
                ? 'opacity-100 scale-110 bg-[radial-gradient(circle,rgba(255,255,255,0.95)_0%,rgba(253,230,138,0.55)_45%,rgba(255,255,255,0)_75%)]'
                : 'opacity-65 scale-95 bg-[radial-gradient(circle,rgba(255,255,255,0.75)_0%,rgba(255,255,255,0)_72%)]'
            }`}
          />

          <div
            className={`relative flex items-center justify-center ultra-angel-float ${
              isChestOpened ? 'ultra-wings-open' : ''
            }`}
          >
            {/* Aile gauche d'ange */}
            <div className={`ultra-wing-left z-0 pointer-events-none ${isSmall ? '-mr-2 sm:-mr-3' : '-mr-3 sm:-mr-4'}`}>
              <AngelWingSvg side="left" small={isSmall} />
            </div>

            {/* Boîte carrée 3D */}
            <div
              className={`ultra-3d-stage relative z-10 flex items-center justify-center ${
                isSmall ? 'w-24 h-24 sm:w-28 sm:h-28' : 'w-36 h-36 sm:w-44 sm:h-44'
              }`}
            >
              <div
                className={`ultra-3d-cube relative ${
                  isSmall ? 'ultra-3d-cube-small w-18 h-18 sm:w-[88px] sm:h-[88px]' : 'w-28 h-28 sm:w-36 sm:h-36'
                } ${isChestOpened ? 'is-opened' : ''}`}
              >
                {/* Intérieur lumineux visible quand le couvercle se soulève */}
                <div
                  className="absolute inset-x-1 top-1 h-10 rounded-md"
                  style={{
                    transform: 'rotateX(90deg) translateZ(16px)',
                    background: isChestOpened
                      ? 'radial-gradient(circle, #ffffff 10%, #fde68a 65%, #d97706 100%)'
                      : '#451a03',
                    boxShadow: isChestOpened ? '0 0 28px rgba(251, 191, 36, 0.9)' : 'none',
                  }}
                />

                {/* Face avant carrée */}
                <div
                  className="absolute inset-0 rounded-xl border-2 border-amber-500 shadow-lg flex flex-col items-center justify-center overflow-hidden"
                  style={{
                    transform: 'translateZ(var(--box-half))',
                    background:
                      'linear-gradient(145deg, #ffffff 0%, #fef3c7 48%, #f5d0fe 100%)',
                  }}
                >
                  {/* Bordures intérieures dorées */}
                  <div className="absolute inset-2 rounded-lg border border-amber-500/60 pointer-events-none" />
                  {/* Ruban horizontal doré de fermeture */}
                  <div className="w-full h-3.5 bg-gradient-to-r from-amber-500 via-yellow-300 to-amber-500 border-y border-amber-700/40" />
                  {/* Serrure médaillon centrale */}
                  <div className="absolute w-9 h-9 rounded-full bg-gradient-to-br from-yellow-200 via-amber-400 to-amber-600 border-2 border-amber-800/50 shadow flex items-center justify-center">
                    <Sparkles className="w-4 h-4 text-slate-950" />
                  </div>
                </div>

                {/* Face arrière */}
                <div
                  className="absolute inset-0 rounded-xl border-2 border-amber-600/70"
                  style={{
                    transform: 'rotateY(180deg) translateZ(var(--box-half))',
                    background: 'linear-gradient(145deg, #f3e8ff 0%, #fde68a 100%)',
                  }}
                />

                {/* Face droite (profondeur 3D) */}
                <div
                  className="absolute inset-0 rounded-xl border-2 border-amber-600/80 flex items-center justify-center"
                  style={{
                    transform: 'rotateY(90deg) translateZ(var(--box-half))',
                    background:
                      'linear-gradient(160deg, #e0f2fe 0%, #f5d0fe 55%, #fcd34d 100%)',
                  }}
                >
                  <div className="w-full h-3.5 bg-gradient-to-r from-amber-600 via-amber-400 to-amber-600 opacity-85" />
                </div>

                {/* Face gauche (profondeur 3D) */}
                <div
                  className="absolute inset-0 rounded-xl border-2 border-amber-600/80 flex items-center justify-center"
                  style={{
                    transform: 'rotateY(-90deg) translateZ(var(--box-half))',
                    background:
                      'linear-gradient(160deg, #fdf4ff 0%, #fef3c7 60%, #e9d5ff 100%)',
                  }}
                >
                  <div className="w-full h-3.5 bg-gradient-to-r from-amber-600 via-amber-400 to-amber-600 opacity-85" />
                </div>

                {/* Base inférieure */}
                <div
                  className="absolute inset-0 rounded-xl"
                  style={{
                    transform: 'rotateX(-90deg) translateZ(var(--box-half))',
                    background: '#b45309',
                    boxShadow: '0 24px 36px rgba(15, 23, 42, 0.25)',
                  }}
                />

                {/* Couvercle supérieur articulé en 3D */}
                <div
                  className={`ultra-3d-lid absolute inset-x-0 top-0 rounded-xl border-2 border-amber-400 shadow-md flex items-center justify-center ${
                    isSmall ? 'h-18 sm:h-[88px]' : 'h-28 sm:h-36'
                  } ${isChestOpened ? 'is-opened' : ''}`}
                  style={{
                    transform: isChestOpened
                      ? 'translateY(calc(-1.45 * var(--box-half))) translateZ(calc(-0.75 * var(--box-half))) rotateX(148deg)'
                      : 'rotateX(90deg) translateZ(var(--box-half))',
                    background:
                      'linear-gradient(135deg, #ffffff 0%, #fdf4ff 40%, #fef3c7 75%, #e0f2fe 100%)',
                  }}
                >
                  <div className={`${isSmall ? 'w-3' : 'w-4'} h-full bg-gradient-to-b from-amber-400 via-yellow-300 to-amber-500 opacity-85`} />
                  <div className={`absolute inset-x-0 ${isSmall ? 'h-3' : 'h-4'} bg-gradient-to-r from-amber-400 via-yellow-300 to-amber-500 opacity-85`} />
                </div>
              </div>
            </div>

            {/* Aile droite d'ange */}
            <div className={`ultra-wing-right z-0 pointer-events-none ${isSmall ? '-ml-2 sm:-ml-3' : '-ml-3 sm:-ml-4'}`}>
              <AngelWingSvg side="right" small={isSmall} />
            </div>
          </div>
        </button>

        {!rewardResult ? (
          <div className="space-y-3">
            <p className="text-base sm:text-xl font-extrabold text-slate-950">
              {animatingOpen
                ? 'Ouverture du coffret…'
                : 'Appuyez sur la boîte pour l’ouvrir'}
            </p>
            <button
              type="button"
              onClick={triggerOpenChest}
              disabled={animatingOpen || pendingCount <= 0}
              className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-slate-950 hover:bg-slate-800 disabled:opacity-50 text-amber-200 text-sm font-extrabold shadow-lg min-h-[46px] whitespace-nowrap"
            >
              <Sparkles className="w-4 h-4 text-amber-300" />
              <span>{animatingOpen ? 'Ouverture…' : 'Ouvrir maintenant'}</span>
            </button>
          </div>
        ) : (
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-2xl border-2 border-slate-950/20 bg-white/85 backdrop-blur-md text-slate-950 p-5 shadow-xl space-y-4 animate-quest-reveal"
          >
            <div className="text-xs font-extrabold uppercase tracking-wider text-slate-700">
              {rewardResult.kind === 'gold'
                ? 'Trésor d’Éclats d’or'
                : rewardResult.kind === 'piece'
                  ? 'Pièce spéciale débloquée'
                  : rewardResult.kind === 'title'
                    ? 'Titre exclusif débloqué'
                    : 'Plateau spécial débloqué'}
            </div>

            {rewardResult.kind === 'gold' && (
              <div className="flex items-center justify-center gap-3">
                <div className="w-12 h-12 rounded-xl bg-slate-950 text-amber-300 flex items-center justify-center shrink-0">
                  <GoldShardIcon className="w-7 h-7" />
                </div>
                <div className="text-left">
                  <div className="text-2xl font-black font-mono-num">
                    +{rewardResult.goldAmount} éclats d’or
                  </div>
                  <p className="text-xs font-medium text-slate-700">
                    {rewardResult.description}
                  </p>
                </div>
              </div>
            )}

            {rewardResult.kind === 'piece' && rewardResult.piece && (
              <div className="flex items-center gap-3 text-left">
                <div className="w-14 h-14 rounded-xl border border-slate-950/20 bg-white flex items-center justify-center p-1.5 shrink-0">
                  <ChessPieceArtwork
                    pieceId={rewardResult.piece.id}
                    symbol={rewardResult.piece.symbol}
                    side="white"
                    texture={rewardResult.piece.texture}
                    lightColor={rewardResult.piece.light}
                    darkColor={rewardResult.piece.dark}
                    mode="board"
                    className="w-10 h-10"
                  />
                </div>
                <div>
                  <div className="text-lg font-black">{rewardResult.piece.name}</div>
                  <p className="text-xs text-slate-700 font-medium">{rewardResult.description}</p>
                </div>
              </div>
            )}

            {rewardResult.kind === 'title' && rewardResult.title && (
              <div className="flex items-center justify-center gap-3 text-left">
                <div className="w-12 h-12 rounded-xl bg-slate-950 text-amber-300 flex items-center justify-center shrink-0">
                  <Award className="w-6 h-6" />
                </div>
                <div className="space-y-1">
                  <span className="title-nacree-rainbow inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-sm sm:text-base font-black">
                    <span>✧</span>
                    <span>{rewardResult.title}</span>
                  </span>
                  <p className="text-xs text-slate-700 font-medium">{rewardResult.description}</p>
                </div>
              </div>
            )}

            {rewardResult.kind === 'board' && rewardResult.board && (
              <div className="flex items-center gap-3 text-left">
                <div className="w-12 h-12 rounded-xl border border-slate-950/25 overflow-hidden grid grid-cols-2 grid-rows-2 shrink-0">
                  <div style={{ backgroundColor: rewardResult.board.light }} />
                  <div style={{ backgroundColor: rewardResult.board.dark }} />
                  <div style={{ backgroundColor: rewardResult.board.dark }} />
                  <div style={{ backgroundColor: rewardResult.board.light }} />
                </div>
                <div>
                  <div className="text-lg font-black flex items-center gap-1.5">
                    <Grid className="w-4 h-4 shrink-0" />
                    <span>{rewardResult.board.name}</span>
                  </div>
                  <p className="text-xs text-slate-700 font-medium">{rewardResult.description}</p>
                </div>
              </div>
            )}

            <div className="flex flex-col sm:flex-row gap-2 pt-1">
              {rewardResult.kind === 'title' && rewardResult.title && onEquipTitle && (
                <button
                  type="button"
                  onClick={() => {
                    onEquipTitle(rewardResult.title!);
                    onClose();
                  }}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl border border-slate-950/25 bg-white hover:bg-slate-100 text-slate-950 text-xs sm:text-sm font-bold min-h-[44px] whitespace-nowrap"
                >
                  <Check className="w-4 h-4" />
                  <span>Équiper ce titre</span>
                </button>
              )}

              {rewardResult.kind === 'board' && rewardResult.board && onApplyBoard && (
                <button
                  type="button"
                  onClick={() => {
                    onApplyBoard(rewardResult.board!);
                    onClose();
                  }}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl border border-slate-950/25 bg-white hover:bg-slate-100 text-slate-950 text-xs sm:text-sm font-bold min-h-[44px] whitespace-nowrap"
                >
                  <Check className="w-4 h-4" />
                  <span>Appliquer ce plateau</span>
                </button>
              )}

              {pendingCount > 0 ? (
                <button
                  type="button"
                  onClick={handleOpenNext}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-slate-950 hover:bg-slate-800 text-amber-200 font-extrabold text-xs sm:text-sm min-h-[44px] whitespace-nowrap"
                >
                  <Sparkles className="w-4 h-4 text-amber-300" />
                  <span>Ouvrir la suivante (×{pendingCount})</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={onClose}
                  className="flex-1 inline-flex items-center justify-center px-4 py-2.5 rounded-xl bg-slate-950 hover:bg-slate-800 text-amber-200 font-extrabold text-xs sm:text-sm min-h-[44px] whitespace-nowrap"
                >
                  Continuer
                </button>
              )}
            </div>
          </div>
        )}
      </div>

      <div className="text-xs sm:text-sm font-bold text-slate-950/75 pb-1">
        {rewardResult
          ? 'Appuyez n’importe où en dehors du cadre pour revenir'
          : isSmall
            ? 'Offert à tous ceux qui installent l’application Chess Lab'
            : 'Exclusivité Quête Prodigieuse (0,5 %) & Palier 100 000 Éclats d’or'}
      </div>
    </div>,
    document.body
  );
};
