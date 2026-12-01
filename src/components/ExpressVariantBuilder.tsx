import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Play,
  RotateCcw,
  Save,
  SlidersHorizontal,
} from 'lucide-react';
import {
  applyMove,
  createInitialGameState,
  getCurrentTurnSide,
  getLegalMovesForSquare,
  getSpecialPowerMoves,
  SIDE_LABELS,
  type GameState,
  type LegalMove,
} from '../engine/chessEngine';
import type { AppSettings, PieceDef, Variant, VariantVisibility } from '../types/chess';
import {
  applyExpressBaseToDraft,
  detectExpressBase,
  EXPRESS_BASES,
  EXPRESS_TWISTS,
  getActiveExpressTwists,
  toggleExpressTwistOnDraft,
} from '../utils/expressVariant';
import { ChessBoard } from './ChessBoard';

interface ExpressVariantBuilderProps {
  draft: Variant;
  pieces: PieceDef[];
  settings: AppSettings;
  onChangeDraft: (next: Variant) => void;
  onTestPlay: () => void;
  onSave: () => void;
  onSwitchToFull: () => void;
}

export const ExpressVariantBuilder: React.FC<ExpressVariantBuilderProps> = ({
  draft,
  pieces,
  settings,
  onChangeDraft,
  onTestPlay,
  onSave,
  onSwitchToFull,
}) => {
  const activeBase = useMemo(() => detectExpressBase(draft), [draft]);
  const activeTwists = useMemo(() => getActiveExpressTwists(draft), [draft]);

  const draftFingerprint = useMemo(
    () =>
      JSON.stringify({
        b: draft.board,
        s: draft.setup,
        r: draft.rules,
        rc: draft.ruleConstraints,
        p: draft.players,
        v: draft.victoryType,
        pc: draft.pieces,
      }),
    [draft]
  );

  const [previewState, setPreviewState] = useState<GameState>(() =>
    createInitialGameState(draft, pieces)
  );
  const [selectedSq, setSelectedSq] = useState<number | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  useEffect(() => {
    setPreviewState(createInitialGameState(draft, pieces));
    setSelectedSq(null);
    setStatusMsg(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [draftFingerprint, pieces]);

  const moveComputation = useMemo(() => {
    if (selectedSq === null) {
      return {
        legalMoves: [] as LegalMove[],
        powerMoves: [] as LegalMove[],
        legalTargets: [] as number[],
        captureTargets: [] as number[],
        powerTargets: [] as number[],
      };
    }
    const piece = previewState.pieces[selectedSq];
    if (!piece) {
      return {
        legalMoves: [] as LegalMove[],
        powerMoves: [] as LegalMove[],
        legalTargets: [] as number[],
        captureTargets: [] as number[],
        powerTargets: [] as number[],
      };
    }
    const evalState =
      piece.side !== getCurrentTurnSide(previewState)
        ? {
            ...previewState,
            turnIndex: Math.max(0, previewState.activeSides.indexOf(piece.side)),
          }
        : previewState;
    const legalMoves = getLegalMovesForSquare(evalState, selectedSq);
    const powerMoves = getSpecialPowerMoves(evalState, selectedSq);
    const legalTargets: number[] = [];
    const captureTargets: number[] = [];
    for (const m of legalMoves) {
      if (m.captureIndex !== undefined) captureTargets.push(m.to);
      else legalTargets.push(m.to);
    }
    const powerTargets = powerMoves.map((m) => m.powerTarget ?? m.to);
    return { legalMoves, powerMoves, legalTargets, captureTargets, powerTargets };
  }, [previewState, selectedSq]);

  const handleCellClick = (index: number) => {
    if (previewState.winner) {
      setStatusMsg(`Fin d’aperçu : ${previewState.endReason || 'partie terminée'}.`);
      return;
    }

    if (selectedSq !== null) {
      if (selectedSq === index) {
        setSelectedSq(null);
        return;
      }
      const matchedPower = moveComputation.powerMoves.find(
        (m) => (m.powerTarget ?? m.to) === index
      );
      const matchedMove =
        matchedPower || moveComputation.legalMoves.find((m) => m.to === index);
      if (matchedMove) {
        const movingPiece = previewState.pieces[selectedSq];
        const baseForApply =
          movingPiece && movingPiece.side !== getCurrentTurnSide(previewState)
            ? {
                ...previewState,
                turnIndex: Math.max(0, previewState.activeSides.indexOf(movingPiece.side)),
              }
            : previewState;
        const nextState = applyMove(baseForApply, matchedMove);
        setPreviewState(nextState);
        setSelectedSq(null);
        setStatusMsg(
          nextState.endReason
            ? `${matchedMove.description || 'Coup joué'} · ${nextState.endReason}`
            : matchedMove.description || 'Coup testé sur l’aperçu.'
        );
        return;
      }
    }

    if (previewState.pieces[index]) {
      setSelectedSq(index);
      return;
    }

    setSelectedSq(null);
  };

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Colonne réglages Express (Étapes 1 & 2) */}
        <div className="lg:col-span-6 space-y-4">
          {/* Étape 1 : Nom & Base */}
          <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#151c27] p-4 sm:p-5 space-y-4">
            <div>
              <div className="text-xs font-semibold uppercase tracking-wider text-sky-400">
                Étape 1 · L’idée de départ
              </div>
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-100 mt-0.5">
                Donnez un nom et choisissez une base
              </h2>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
              <label className="sm:col-span-8 block space-y-1">
                <span className="text-xs text-slate-500 dark:text-slate-400">
                  Nom de votre variante
                </span>
                <input
                  type="text"
                  value={draft.name}
                  onChange={(e) => onChangeDraft({ ...draft, name: e.target.value })}
                  placeholder="Ex. Duel en Losange, Citadelle 6×6..."
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0f151f] px-3.5 py-2.5 text-sm min-h-[44px]"
                />
              </label>

              <label className="sm:col-span-4 block space-y-1">
                <span className="text-xs text-slate-500 dark:text-slate-400">Visibilité</span>
                <select
                  value={draft.visibility}
                  onChange={(e) =>
                    onChangeDraft({
                      ...draft,
                      visibility: e.target.value as VariantVisibility,
                    })
                  }
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0f151f] px-3 py-2.5 text-sm min-h-[44px]"
                >
                  <option value="private">Privée</option>
                  <option value="public">Publique</option>
                  <option value="link">Par lien</option>
                </select>
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {EXPRESS_BASES.map((base) => {
                const selected = activeBase === base.id;
                return (
                  <button
                    key={base.id}
                    type="button"
                    onClick={() => onChangeDraft(applyExpressBaseToDraft(draft, base.id))}
                    className={`flex items-start justify-between gap-2 p-3 rounded-xl border text-left transition-colors min-h-[60px] ${
                      selected
                        ? 'border-sky-500 bg-sky-500/12'
                        : 'border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#0f151f] hover:border-slate-300 dark:hover:border-slate-700'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-slate-900 dark:text-slate-100">
                        {base.label}
                      </div>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 leading-snug">
                        {base.subtitle}
                      </p>
                    </div>
                    <span className="text-[11px] font-mono-num font-semibold text-sky-400 shrink-0">
                      {base.sizeTag}
                    </span>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Étape 2 : 1 ou 2 touches perso */}
          <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#151c27] p-4 sm:p-5 space-y-4">
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="text-xs font-semibold uppercase tracking-wider text-emerald-400">
                  Étape 2 · Vos règles perso
                </div>
                <h2 className="text-base font-bold text-slate-900 dark:text-slate-100 mt-0.5">
                  Ajoutez une ou deux idées (ou gardez tel quel)
                </h2>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {EXPRESS_TWISTS.map((twist) => {
                const active = activeTwists[twist.id];
                return (
                  <button
                    key={twist.id}
                    type="button"
                    onClick={() =>
                      onChangeDraft(toggleExpressTwistOnDraft(draft, twist.id, pieces))
                    }
                    className={`flex items-start justify-between gap-2 p-3 rounded-xl border text-left transition-colors min-h-[54px] ${
                      active
                        ? 'border-emerald-500 bg-emerald-500/12'
                        : 'border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#0f151f] hover:border-slate-300 dark:hover:border-slate-700'
                    }`}
                  >
                    <div className="min-w-0">
                      <div
                        className={`text-xs font-semibold ${
                          active
                            ? 'text-emerald-700 dark:text-emerald-300'
                            : 'text-slate-900 dark:text-slate-100'
                        }`}
                      >
                        {twist.label}
                      </div>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 leading-snug">
                        {twist.hint}
                      </p>
                    </div>
                    {active && <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />}
                  </button>
                );
              })}
            </div>

            {/* Pendule rapide */}
            <div className="pt-2 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
                Pendule
              </span>
              <div className="flex flex-wrap gap-1.5">
                {[
                  { label: 'Illimité', min: 0, inc: 0 },
                  { label: '5 + 3', min: 5, inc: 3 },
                  { label: '10 + 0', min: 10, inc: 0 },
                  { label: '15 + 10', min: 15, inc: 10 },
                ].map((preset) => {
                  const selected =
                    draft.duration === preset.min && (draft.incrementSec || 0) === preset.inc;
                  return (
                    <button
                      key={preset.label}
                      type="button"
                      onClick={() =>
                        onChangeDraft({
                          ...draft,
                          duration: preset.min,
                          incrementSec: preset.inc,
                        })
                      }
                      className={`px-2.5 py-1.5 rounded-lg border text-xs font-medium min-h-[36px] ${
                        selected
                          ? 'border-sky-500 bg-sky-500/15 text-sky-400 font-semibold'
                          : 'border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0f151f] text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      {preset.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </section>
        </div>

        {/* Colonne aperçu en direct (Étape 3) */}
        <section className="lg:col-span-6 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#151c27] p-4 sm:p-5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <div className="text-xs font-semibold uppercase tracking-wider text-amber-400">
                Étape 3 · Aperçu en direct
              </div>
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-100 mt-0.5">
                Touchez une pièce pour tester ses coups
              </h2>
            </div>
            <button
              type="button"
              onClick={() => {
                setPreviewState(createInitialGameState(draft, pieces));
                setSelectedSq(null);
                setStatusMsg('Plateau remis en position de départ.');
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium min-h-[38px]"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Remettre</span>
            </button>
          </div>

          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-100/60 dark:bg-[#0d121a] p-3 space-y-2">
            <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
              <span>
                {previewState.winner
                  ? `Fin : ${previewState.endReason || 'terminé'}`
                  : `Au tour des ${SIDE_LABELS[getCurrentTurnSide(previewState)]}`}
              </span>
              <span className="font-mono-num">
                {draft.board.rows}×{draft.board.cols}
                {(draft.board.rotation || 0) === 45 ? ' · 45°' : ''}
              </span>
            </div>

            <ChessBoard
              board={previewState.board}
              pieces={previewState.pieces}
              customPieces={pieces}
              settings={settings}
              selectedSquare={selectedSq}
              legalTargets={moveComputation.legalTargets}
              captureTargets={moveComputation.captureTargets}
              powerTargets={moveComputation.powerTargets}
              lastMove={previewState.lastMove}
              onCellClick={handleCellClick}
            />

            {statusMsg && (
              <div className="px-3 py-1.5 rounded-lg bg-sky-500/10 border border-sky-500/25 text-xs text-sky-700 dark:text-sky-300">
                {statusMsg}
              </div>
            )}
          </div>

          <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
            <button
              type="button"
              onClick={onTestPlay}
              className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl border border-emerald-500/40 bg-emerald-500/15 hover:bg-emerald-500/20 text-emerald-600 dark:text-emerald-300 font-semibold text-sm min-h-[48px]"
            >
              <Play className="w-4 h-4" />
              <span>Tester en partie</span>
            </button>
            <button
              type="button"
              onClick={onSave}
              className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 font-bold text-sm min-h-[48px]"
            >
              <Save className="w-4 h-4" />
              <span>Enregistrer</span>
            </button>
          </div>

          <div className="pt-1 flex justify-center">
            <button
              type="button"
              onClick={onSwitchToFull}
              className="inline-flex items-center gap-1.5 text-xs text-slate-500 hover:text-sky-400 transition-colors min-h-[36px]"
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span>
                Besoin de placer vos pièces une par une ou d’écrire vos règles ? Passer à l’éditeur complet
              </span>
            </button>
          </div>
        </section>
      </div>
    </div>
  );
};
