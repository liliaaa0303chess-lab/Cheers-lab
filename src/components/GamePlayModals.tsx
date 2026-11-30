import React from 'react';
import { X } from 'lucide-react';
import type { GameState } from '../engine/chessEngine';
import type { PieceDef, Profile } from '../types/chess';
import { VariantRulesSummary } from './VariantRulesSummary';

interface GamePlayModalsProps {
  isFullscreen: boolean;
  gameState: GameState | null;
  profile: Profile;
  customPieces: PieceDef[];
  showCapturedPieces: boolean;
  onCloseCapturedPieces: () => void;
  capturedPiecesContent: React.ReactNode;
  showRulesModal: boolean;
  onCloseRulesModal: () => void;
  showResignConfirm: boolean;
  onConfirmResign: () => void;
  onCancelResign: () => void;
  pendingDrawOffer: 'incoming' | 'local_prompt' | null;
  onRespondDraw: (accept: boolean) => void;
}

export const GamePlayModals: React.FC<GamePlayModalsProps> = ({
  isFullscreen,
  gameState,
  profile,
  customPieces,
  showCapturedPieces,
  onCloseCapturedPieces,
  capturedPiecesContent,
  showRulesModal,
  onCloseRulesModal,
  showResignConfirm,
  onConfirmResign,
  onCancelResign,
  pendingDrawOffer,
  onRespondDraw,
}) => (
  <>
    {isFullscreen && showCapturedPieces && gameState && (
      <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
        <div className="w-full max-w-lg max-h-[85vh] overflow-y-auto rounded-2xl border border-slate-700 bg-[#151c27] p-5 space-y-4 shadow-2xl">
          <div className="flex items-center justify-between">
            <h3 className="text-lg font-bold text-slate-50">Pièces mangées</h3>
            <button
              type="button"
              onClick={onCloseCapturedPieces}
              className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800"
              aria-label="Fermer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          {capturedPiecesContent}
        </div>
      </div>
    )}

    {isFullscreen && showRulesModal && gameState && (
      <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
        <div className="w-full max-w-lg max-h-[85vh] overflow-y-auto rounded-2xl border border-slate-700 bg-[#151c27] p-5 space-y-4 shadow-2xl">
          <div className="flex items-center justify-between">
            <h3 className="text-lg font-bold text-slate-50">Règles de {gameState.variant.name}</h3>
            <button
              type="button"
              onClick={onCloseRulesModal}
              className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800"
              aria-label="Fermer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <VariantRulesSummary
            variant={gameState.variant}
            profile={profile}
            customPieces={customPieces}
            showEolPreview={false}
            compact
          />
        </div>
      </div>
    )}

    {showResignConfirm && (
      <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/65 backdrop-blur-sm p-4">
        <div className="w-full max-w-sm rounded-2xl border border-slate-700 bg-[#151c27] p-6 space-y-4 shadow-2xl">
          <h3 className="text-lg font-bold text-slate-50">
            Êtes-vous sûr de vouloir abandonner ?
          </h3>
          <p className="text-sm text-slate-400">
            Confirmer entraînera une défaite immédiate sur cette partie.
          </p>
          <div className="flex gap-3">
            <button
              type="button"
              onClick={onConfirmResign}
              className="flex-1 py-2.5 px-4 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-semibold text-sm min-h-[44px]"
            >
              Oui
            </button>
            <button
              type="button"
              onClick={onCancelResign}
              className="flex-1 py-2.5 px-4 rounded-xl border border-slate-600 text-slate-200 font-semibold text-sm min-h-[44px]"
            >
              Non
            </button>
          </div>
        </div>
      </div>
    )}

    {pendingDrawOffer && (
      <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/65 backdrop-blur-sm p-4">
        <div className="w-full max-w-sm rounded-2xl border border-slate-700 bg-[#151c27] p-6 space-y-4 shadow-2xl">
          <h3 className="text-lg font-bold text-slate-50">Proposition de match nul</h3>
          <p className="text-sm text-slate-400">
            {pendingDrawOffer === 'incoming'
              ? 'Votre adversaire propose de terminer la partie sur une égalité.'
              : 'Le joueur adverse accepte-t-il le match nul ?'}
          </p>
          <div className="flex gap-3">
            <button
              type="button"
              onClick={() => onRespondDraw(true)}
              className="flex-1 py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-sm min-h-[44px]"
            >
              Accepter
            </button>
            <button
              type="button"
              onClick={() => onRespondDraw(false)}
              className="flex-1 py-2.5 px-4 rounded-xl border border-slate-600 text-slate-200 font-semibold text-sm min-h-[44px]"
            >
              Refuser
            </button>
          </div>
        </div>
      </div>
    )}
  </>
);
