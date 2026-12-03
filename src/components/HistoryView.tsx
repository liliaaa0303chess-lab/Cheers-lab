import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  Copy,
  Hammer,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  RotateCw,
  Star,
  Swords,
  User,
  UserCheck,
  UserPlus,
  X,
} from 'lucide-react';
import {
  applyMove,
  createInitialGameState,
  getPieceValue,
  isKingPiece,
  type GameState,
} from '../engine/chessEngine';
import { areSidesAllied } from '../engine/ruleParser';
import type {
  AppSettings,
  FriendEntry,
  GameRecord,
  PieceDef,
  Variant,
} from '../types/chess';
import { getStarterVariants } from '../utils/defaultVariants';
import { ChessBoard } from './ChessBoard';
import { CollapsibleSection } from './CollapsibleSection';

interface HistoryViewProps {
  history: GameRecord[];
  ratings: Record<string, number>;
  variants: Variant[];
  customPieces: PieceDef[];
  settings: AppSettings;
  friends?: FriendEntry[];
  sentFriendRequestUids?: string[];
  onRateVariant: (variantId: string, stars: number) => void;
  onOpenPlayerProfile?: (record: GameRecord) => void;
  onSendFriendRequestFromRecord?: (record: GameRecord) => void;
}

export const HistoryView: React.FC<HistoryViewProps> = ({
  history,
  ratings,
  variants,
  customPieces,
  settings,
  friends = [],
  sentFriendRequestUids = [],
  onRateVariant,
  onOpenPlayerProfile,
  onSendFriendRequestFromRecord,
}) => {
  const [selectedRecord, setSelectedRecord] = useState<GameRecord | null>(null);
  const [editingRating, setEditingRating] = useState(false);
  const [replayStep, setReplayStep] = useState<number>(0);
  const [replayPlaying, setReplayPlaying] = useState(false);
  const [replaySpeed, setReplaySpeed] = useState<0.5 | 1 | 2>(1);
  const [replayFlipped, setReplayFlipped] = useState(false);
  const [copiedMoves, setCopiedMoves] = useState(false);
  const [showReplayBoard, setShowReplayBoard] = useState(false);
  const [isReplayFullscreen, setIsReplayFullscreen] = useState(false);
  const [openOpponentMenuId, setOpenOpponentMenuId] = useState<string | null>(null);
  const [historyFilter, setHistoryFilter] = useState<'all' | 'wins' | 'losses' | 'created'>('all');

  const displayedHistory = useMemo(() => {
    if (historyFilter === 'wins') return history.filter((r) => r.result === 'win');
    if (historyFilter === 'losses') return history.filter((r) => r.result === 'loss');
    if (historyFilter === 'created') return history.filter((r) => r.type === 'Variante créée');
    return history;
  }, [history, historyFilter]);

  const isFriendRecord = (rec: GameRecord) =>
    Boolean(rec.opponentUid && friends.some((f) => f.uid === rec.opponentUid));

  const isRequestSentRecord = (rec: GameRecord) =>
    Boolean(rec.opponentUid && sentFriendRequestUids.includes(rec.opponentUid));

  const canSendFriendReq = (rec: GameRecord) =>
    Boolean(
      onSendFriendRequestFromRecord &&
        rec.opponentUid &&
        !rec.opponentUid.startsWith('ai_') &&
        rec.type !== 'Variante créée'
    );

  const resultLabel: Record<GameRecord['result'], { text: string; color: string }> = {
    win: { text: 'Victoire', color: 'text-emerald-400' },
    loss: { text: 'Défaite', color: 'text-rose-400' },
    draw: { text: 'Match nul', color: 'text-amber-400' },
    saved: { text: 'Enregistré', color: 'text-sky-400' },
  };

  // Precompute all board snapshots for the currently selected game's replay
  const replaySnapshots: GameState[] = useMemo(() => {
    if (!selectedRecord || !selectedRecord.replayMoves || selectedRecord.replayMoves.length === 0) {
      return [];
    }
    const resolvedVariant =
      selectedRecord.variantSnapshot ||
      variants.find((v) => v.id === selectedRecord.variantId) ||
      getStarterVariants()[0];
    if (!resolvedVariant) return [];

    const combinedPieces = [...customPieces, ...(resolvedVariant.customPieceDefs || [])];
    const frames: GameState[] = [createInitialGameState(resolvedVariant, combinedPieces)];
    for (const move of selectedRecord.replayMoves) {
      const prev = frames[frames.length - 1];
      frames.push(applyMove(prev, move));
    }
    return frames;
  }, [selectedRecord, variants, customPieces]);

  useEffect(() => {
    if (!replayPlaying || replaySnapshots.length === 0) return;
    if (replayStep >= replaySnapshots.length - 1) {
      setReplayPlaying(false);
      return;
    }
    const intervalMs = replaySpeed === 2 ? 400 : replaySpeed === 0.5 ? 1500 : 850;
    const timer = setTimeout(() => {
      setReplayStep((s) => Math.min(replaySnapshots.length - 1, s + 1));
    }, intervalMs);
    return () => clearTimeout(timer);
  }, [replayPlaying, replayStep, replaySnapshots.length, replaySpeed]);

  const currentReplayState =
    replaySnapshots.length > 0
      ? replaySnapshots[Math.min(replayStep, replaySnapshots.length - 1)]
      : null;

  const replayMaterial = useMemo(() => {
    if (!currentReplayState || !selectedRecord) return null;
    const mySide = selectedRecord.playerSide || 'white';
    let alliedPts = 0;
    let enemyPts = 0;
    for (const p of Object.values(currentReplayState.pieces)) {
      if (isKingPiece(p.pieceId, currentReplayState.customPieceMap)) continue;
      const pts = getPieceValue(p.pieceId, currentReplayState.customPieceMap) / 100;
      if (areSidesAllied(currentReplayState.compiledRules, p.side, mySide)) {
        alliedPts += pts;
      } else {
        enemyPts += pts;
      }
    }
    const diff = Math.round((alliedPts - enemyPts) * 10) / 10;
    const total = alliedPts + enemyPts;
    const alliedShare = total > 0 ? Math.max(12, Math.min(88, (alliedPts / total) * 100)) : 50;
    return { alliedPts: Math.round(alliedPts * 10) / 10, enemyPts: Math.round(enemyPts * 10) / 10, diff, alliedShare };
  }, [currentReplayState, selectedRecord]);

  useEffect(() => {
    const activeReplay = Boolean(
      selectedRecord && replaySnapshots.length > 0 && (showReplayBoard || isReplayFullscreen)
    );
    if (!activeReplay) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)
      ) {
        return;
      }
      if (e.key === 'Escape' && isReplayFullscreen) {
        setIsReplayFullscreen(false);
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        setReplayPlaying(false);
        setReplayStep((s) => Math.max(0, s - 1));
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        setReplayPlaying(false);
        setReplayStep((s) => Math.min(replaySnapshots.length - 1, s + 1));
      } else if (e.key === 'Home') {
        e.preventDefault();
        setReplayPlaying(false);
        setReplayStep(0);
      } else if (e.key === 'End') {
        e.preventDefault();
        setReplayPlaying(false);
        setReplayStep(replaySnapshots.length - 1);
      } else if (e.key === ' ') {
        e.preventDefault();
        if (replayStep >= replaySnapshots.length - 1) {
          setReplayStep(0);
          setReplayPlaying(true);
        } else {
          setReplayPlaying((p) => !p);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selectedRecord, showReplayBoard, isReplayFullscreen, replaySnapshots.length, replayStep]);

  const handleCopyReplayMoves = () => {
    const movesList = replaySnapshots[replaySnapshots.length - 1]?.moveHistory || [];
    if (movesList.length === 0) return;
    const formatted = movesList.map((m, idx) => `${idx + 1}. ${m}`).join('  ');
    navigator.clipboard?.writeText(formatted).then(() => {
      setCopiedMoves(true);
      window.setTimeout(() => setCopiedMoves(false), 1800);
    }).catch(() => {});
  };

  return (
    <div className="space-y-6">
      <div className="space-y-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-50">
            Historique des parties
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Ouvrez une partie pour la revoir coup par coup ou cliquez sur un adversaire pour voir son profil ou l’ajouter en ami.
          </p>
        </div>
        {history.length > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  ['all', `Tout (${history.length})`],
                  ['wins', `Victoires (${history.filter((r) => r.result === 'win').length})`],
                  ['losses', `Défaites (${history.filter((r) => r.result === 'loss').length})`],
                  ['created', `Créations (${history.filter((r) => r.type === 'Variante créée').length})`],
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setHistoryFilter(id)}
                  className={`px-3 py-1.5 rounded-lg border text-xs font-semibold transition-colors ${
                    historyFilter === id
                      ? 'border-sky-400 bg-sky-500/15 text-sky-600 dark:text-sky-300'
                      : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-[#151c27] text-slate-600 dark:text-slate-400 hover:border-slate-400'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
            <span className="text-xs font-mono-num text-slate-500 dark:text-slate-400">
              {history.filter((r) => Boolean(r.replayMoves?.length)).length} replays disponibles
            </span>
          </div>
        )}
      </div>

      {displayedHistory.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#151c27] p-8 text-center text-sm text-slate-500">
          {history.length === 0
            ? 'Aucune partie ou analyse enregistrée pour le moment.'
            : 'Aucun élément pour ce filtre.'}
        </div>
      ) : (() => {
        const playedRecords = displayedHistory.filter((rec) => rec.type !== 'Variante créée');
        const createdRecords = displayedHistory.filter((rec) => rec.type === 'Variante créée');
        const renderRecordsList = (records: GameRecord[], emptyText: string) =>
          records.length === 0 ? (
            <p className="text-sm text-slate-500">{emptyText}</p>
          ) : (
            <div className="divide-y divide-slate-200 dark:divide-slate-800 -m-4">
              {records.map((rec) => {
                const rInfo = resultLabel[rec.result];
                const currentRating = rec.variantId ? ratings[rec.variantId] || 0 : 0;
                const delta = rec.eolBreakdown?.counted ? rec.eolBreakdown.delta : null;
                const hasReplay = Boolean(rec.replayMoves && rec.replayMoves.length > 0);
                const hasOpponent = rec.type !== 'Variante créée' && Boolean(rec.opponentName);
                const menuOpen = openOpponentMenuId === rec.id;
                const alreadyFriend = isFriendRecord(rec);
                const alreadySent = isRequestSentRecord(rec);

                return (
                  <div
                    key={rec.id}
                    className="p-4 hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors"
                  >
                    <div
                      role="button"
                      tabIndex={0}
                      onClick={() => {
                        setSelectedRecord(rec);
                        setEditingRating(false);
                        setReplayPlaying(false);
                        setReplayStep(0);
                        setReplayFlipped(false);
                        setCopiedMoves(false);
                        setIsReplayFullscreen(false);
                        setShowReplayBoard(hasReplay);
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          setSelectedRecord(rec);
                          setEditingRating(false);
                          setReplayPlaying(false);
                          setReplayStep(0);
                          setReplayFlipped(false);
                          setCopiedMoves(false);
                          setIsReplayFullscreen(false);
                          setShowReplayBoard(hasReplay);
                        }
                      }}
                      className="w-full flex items-center justify-between gap-3 text-left cursor-pointer min-h-[52px]"
                    >
                      <div className="min-w-0 space-y-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-semibold text-slate-900 dark:text-slate-100 truncate">
                            {rec.variantName}
                          </span>
                          <span className={`text-xs font-semibold ${rInfo.color}`}>
                            {rInfo.text}
                          </span>
                          {hasReplay && (
                            <span className="text-[11px] font-medium text-sky-400">
                              · Replay disponible
                            </span>
                          )}
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                          <span>
                            {rec.type}
                            {rec.competitive === false ? ' (Amical)' : ''} ·
                          </span>
                          {hasOpponent ? (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setOpenOpponentMenuId(menuOpen ? null : rec.id);
                              }}
                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md border border-sky-500/35 bg-sky-500/10 text-sky-300 hover:bg-sky-500/20 font-semibold transition-colors"
                              title="Cliquer pour voir le profil ou demander en ami"
                            >
                              <span>vs {rec.opponentName}</span>
                              {rec.opponentEol ? (
                                <span className="font-mono-num text-[11px] opacity-85">
                                  ({rec.opponentEol} ÉOL)
                                </span>
                              ) : null}
                            </button>
                          ) : (
                            <span>{rec.opponentName}</span>
                          )}
                          <span>· {new Date(rec.date).toLocaleDateString('fr-FR')}</span>
                        </div>
                      </div>

                      <div className="flex items-center gap-4 shrink-0">
                        {delta !== null && (
                          <span
                            className={`text-sm font-bold font-mono-num ${
                              delta >= 0 ? 'text-emerald-400' : 'text-rose-400'
                            }`}
                          >
                            {delta >= 0 ? '+' : ''}
                            {delta} ÉOL
                          </span>
                        )}
                        {currentRating > 0 && (
                          <span className="inline-flex items-center gap-1 text-xs font-mono-num text-amber-400">
                            <Star className="w-3.5 h-3.5 fill-amber-400" />
                            {currentRating}/5
                          </span>
                        )}
                        <ChevronRight className="w-4 h-4 text-slate-400" />
                      </div>
                    </div>

                    {menuOpen && hasOpponent && (
                      <div className="mt-2.5 pt-2.5 border-t border-slate-200 dark:border-slate-800/80 flex flex-wrap items-center gap-2">
                        <span className="text-[11px] text-slate-400 mr-1">
                          {rec.opponentName} :
                        </span>
                        {onOpenPlayerProfile && (
                          <button
                            type="button"
                            onClick={() => {
                              setOpenOpponentMenuId(null);
                              onOpenPlayerProfile(rec);
                            }}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-100 text-xs font-semibold"
                          >
                            <User className="w-3.5 h-3.5 text-sky-400" />
                            <span>Profil</span>
                          </button>
                        )}
                        {alreadyFriend ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 text-xs font-semibold">
                            <UserCheck className="w-3.5 h-3.5" />
                            <span>Déjà ami</span>
                          </span>
                        ) : canSendFriendReq(rec) ? (
                          <button
                            type="button"
                            disabled={alreadySent}
                            onClick={() => onSendFriendRequestFromRecord?.(rec)}
                            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold ${
                              alreadySent
                                ? 'bg-emerald-500/15 border border-emerald-500/35 text-emerald-300'
                                : 'bg-sky-500 hover:bg-sky-400 text-slate-950'
                            }`}
                          >
                            {alreadySent ? (
                              <>
                                <Check className="w-3.5 h-3.5" />
                                <span>Demande envoyée</span>
                              </>
                            ) : (
                              <>
                                <UserPlus className="w-3.5 h-3.5" />
                                <span>Demande d’ami</span>
                              </>
                            )}
                          </button>
                        ) : (
                          <span className="text-[11px] text-slate-500">
                            (Adversaire local / IA)
                          </span>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          );

        return (
          <div className="space-y-3">
            <CollapsibleSection
              title="Parties jouées"
              subtitle="Replays, calculs ÉOL, profils adverses et notes"
              badge={`${playedRecords.length}`}
              icon={<Swords className="w-4 h-4 text-sky-400" />}
              lockedOpen
            >
              {renderRecordsList(playedRecords, 'Aucune partie jouée enregistrée.')}
            </CollapsibleSection>

            {createdRecords.length > 0 && (
              <CollapsibleSection
                title="Créations & Analyses enregistrées"
                subtitle="Historique de vos variantes sauvegardées"
                badge={`${createdRecords.length}`}
                icon={<Hammer className="w-4 h-4 text-emerald-400" />}
              >
                {renderRecordsList(createdRecords, 'Aucune création enregistrée.')}
              </CollapsibleSection>
            )}
          </div>
        );
      })()}

      {/* Modale détail + lecteur de replay coup par coup */}
      {selectedRecord && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/70 backdrop-blur-sm p-0 sm:p-4">
          <div
            className={`w-full ${
              showReplayBoard && currentReplayState ? 'max-w-2xl' : 'max-w-lg'
            } max-h-[92vh] overflow-y-auto rounded-t-3xl sm:rounded-2xl border border-slate-700 bg-white dark:bg-[#151c27] p-5 sm:p-6 space-y-4 shadow-2xl`}
          >
            <div className="flex items-center justify-between">
              <div>
                <div className="text-xs text-slate-400">
                  {selectedRecord.type}
                  {selectedRecord.competitive === false ? ' · Amical (sans ÉOL)' : ''}
                </div>
                <h2 className="text-lg font-bold text-slate-900 dark:text-slate-50">
                  {selectedRecord.variantName}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => {
                  setReplayPlaying(false);
                  setIsReplayFullscreen(false);
                  setSelectedRecord(null);
                }}
                className="p-2 rounded-lg hover:bg-slate-800"
                aria-label="Fermer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Lecteur interactif de replay coup par coup */}
            {replaySnapshots.length > 0 && currentReplayState && (
              <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0d121a] p-3.5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setShowReplayBoard((v) => {
                        if (v) setIsReplayFullscreen(false);
                        return !v;
                      });
                      setReplayPlaying(false);
                    }}
                    className="text-xs font-semibold text-sky-400 hover:underline min-h-[36px]"
                  >
                    {showReplayBoard ? 'Masquer l’échiquier de replay' : 'Revoir la partie sur l’échiquier'}
                  </button>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {showReplayBoard && (
                      <>
                        <div className="inline-flex rounded-lg border border-slate-300 dark:border-slate-700 overflow-hidden text-[11px] font-mono-num">
                          {([0.5, 1, 2] as const).map((spd) => (
                            <button
                              key={spd}
                              type="button"
                              onClick={() => setReplaySpeed(spd)}
                              className={`px-2 py-1.5 min-h-[34px] transition-colors ${
                                replaySpeed === spd
                                  ? 'bg-sky-500 text-slate-950 font-bold'
                                  : 'bg-white dark:bg-[#151c27] text-slate-600 dark:text-slate-300'
                              }`}
                              title={`Vitesse ${spd}×`}
                            >
                              {spd}×
                            </button>
                          ))}
                        </div>
                        <button
                          type="button"
                          onClick={() => setReplayFlipped((f) => !f)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 hover:border-sky-400 text-xs font-semibold text-slate-700 dark:text-slate-200 min-h-[34px]"
                          title="Retourner l'échiquier"
                        >
                          <RotateCw className="w-3.5 h-3.5 text-sky-400" />
                          <span className="hidden sm:inline">Pivoter</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setIsReplayFullscreen(true)}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 hover:border-sky-400 text-xs font-semibold text-slate-700 dark:text-slate-200 min-h-[34px]"
                          aria-label="Afficher le replay en grand écran"
                        >
                          <Maximize2 className="w-3.5 h-3.5 text-sky-400" />
                          <span>Grand écran</span>
                        </button>
                      </>
                    )}
                    <span className="text-xs font-mono-num text-slate-400">
                      Coup {replayStep} / {replaySnapshots.length - 1}
                    </span>
                  </div>
                </div>

                {showReplayBoard && (
                  <>
                    {replayMaterial && (
                      <div className="space-y-1">
                        <div className="flex items-center justify-between text-[11px] font-mono-num text-slate-500 dark:text-slate-400">
                          <span>Votre camp : {replayMaterial.alliedPts}</span>
                          <span
                            className={
                              replayMaterial.diff > 0
                                ? 'text-emerald-400 font-semibold'
                                : replayMaterial.diff < 0
                                  ? 'text-rose-400 font-semibold'
                                  : 'text-slate-400'
                            }
                          >
                            {replayMaterial.diff > 0
                              ? `+${replayMaterial.diff} matériel`
                              : replayMaterial.diff < 0
                                ? `${replayMaterial.diff} matériel`
                                : 'Équilibre matériel'}
                          </span>
                          <span>Adversaire : {replayMaterial.enemyPts}</span>
                        </div>
                        <div className="h-1.5 w-full rounded-full bg-rose-500/35 overflow-hidden">
                          <div
                            className="h-full bg-emerald-400 transition-all duration-200"
                            style={{ width: `${replayMaterial.alliedShare}%` }}
                          />
                        </div>
                      </div>
                    )}

                    <ChessBoard
                      board={currentReplayState.board}
                      pieces={currentReplayState.pieces}
                      customPieces={[
                        ...customPieces,
                        ...(currentReplayState.variant.customPieceDefs || []),
                      ]}
                      settings={settings}
                      lastMove={currentReplayState.lastMove}
                      viewerSide={selectedRecord.playerSide || 'white'}
                      flipBoard={
                        replayFlipped
                          ? (selectedRecord.playerSide || 'white') !== 'black'
                          : (selectedRecord.playerSide || 'white') === 'black'
                      }
                      compact
                    />

                    <div className="flex items-center justify-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          setReplayPlaying(false);
                          setReplayStep(0);
                        }}
                        disabled={replayStep === 0}
                        className="p-2 rounded-lg border border-slate-300 dark:border-slate-700 disabled:opacity-35"
                        aria-label="Début"
                      >
                        <ChevronsLeft className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setReplayPlaying(false);
                          setReplayStep((s) => Math.max(0, s - 1));
                        }}
                        disabled={replayStep === 0}
                        className="p-2 rounded-lg border border-slate-300 dark:border-slate-700 disabled:opacity-35"
                        aria-label="Coup précédent"
                      >
                        <ChevronLeft className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          if (replayStep >= replaySnapshots.length - 1) {
                            setReplayStep(0);
                            setReplayPlaying(true);
                          } else {
                            setReplayPlaying((p) => !p);
                          }
                        }}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 font-semibold text-xs min-h-[38px]"
                      >
                        {replayPlaying ? (
                          <>
                            <Pause className="w-4 h-4" />
                            <span>Pause</span>
                          </>
                        ) : (
                          <>
                            <Play className="w-4 h-4" />
                            <span>Lecture</span>
                          </>
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setReplayPlaying(false);
                          setReplayStep((s) =>
                            Math.min(replaySnapshots.length - 1, s + 1)
                          );
                        }}
                        disabled={replayStep >= replaySnapshots.length - 1}
                        className="p-2 rounded-lg border border-slate-300 dark:border-slate-700 disabled:opacity-35"
                        aria-label="Coup suivant"
                      >
                        <ChevronRight className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setReplayPlaying(false);
                          setReplayStep(replaySnapshots.length - 1);
                        }}
                        disabled={replayStep >= replaySnapshots.length - 1}
                        className="p-2 rounded-lg border border-slate-300 dark:border-slate-700 disabled:opacity-35"
                        aria-label="Fin"
                      >
                        <ChevronsRight className="w-4 h-4" />
                      </button>
                    </div>

                    {replaySnapshots[replaySnapshots.length - 1].moveHistory.length > 0 && (
                      <div className="space-y-1.5 pt-1">
                        <div className="flex items-center justify-between text-[11px] text-slate-400">
                          <span>Raccourcis : ← → Espace</span>
                          <button
                            type="button"
                            onClick={handleCopyReplayMoves}
                            className="inline-flex items-center gap-1 px-2 py-1 rounded border border-slate-300 dark:border-slate-700 hover:border-sky-400 text-slate-600 dark:text-slate-300"
                          >
                            {copiedMoves ? (
                              <>
                                <Check className="w-3 h-3 text-emerald-400" />
                                <span className="text-emerald-400">Copié</span>
                              </>
                            ) : (
                              <>
                                <Copy className="w-3 h-3" />
                                <span>Copier les coups</span>
                              </>
                            )}
                          </button>
                        </div>
                        <div className="max-h-28 overflow-y-auto flex flex-wrap gap-1">
                          {replaySnapshots[replaySnapshots.length - 1].moveHistory.map(
                            (notation, idx) => {
                              const moveNum = idx + 1;
                              const isActive = replayStep === moveNum;
                              return (
                                <button
                                  key={idx}
                                  type="button"
                                  onClick={() => {
                                    setReplayPlaying(false);
                                    setReplayStep(moveNum);
                                  }}
                                  className={`px-2 py-1 rounded text-xs font-mono-num border transition-colors ${
                                    isActive
                                      ? 'border-sky-400 bg-sky-500/20 text-sky-300 font-semibold'
                                      : 'border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-slate-500'
                                  }`}
                                >
                                  {moveNum}. {notation}
                                </button>
                              );
                            }
                          )}
                        </div>
                      </div>
                    )}
                  </>
                )}
              </div>
            )}

            <div className="grid grid-cols-2 gap-3 text-xs p-3.5 rounded-xl bg-slate-50 dark:bg-[#0f151f] border border-slate-200 dark:border-slate-800">
              <div className="space-y-1.5">
                <span className="text-slate-400 block">Adversaire</span>
                <span className="font-semibold text-slate-900 dark:text-slate-100 block">
                  {selectedRecord.opponentName}
                  {selectedRecord.opponentEol ? ` (${selectedRecord.opponentEol} ÉOL)` : ''}
                </span>
                {selectedRecord.type !== 'Variante créée' && selectedRecord.opponentName && (
                  <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                    {onOpenPlayerProfile && (
                      <button
                        type="button"
                        onClick={() => onOpenPlayerProfile(selectedRecord)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-100 text-[11px] font-semibold"
                      >
                        <User className="w-3 h-3 text-sky-400" />
                        <span>Profil</span>
                      </button>
                    )}
                    {isFriendRecord(selectedRecord) ? (
                      <span className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 text-[11px] font-semibold">
                        <UserCheck className="w-3 h-3" />
                        <span>Ami</span>
                      </span>
                    ) : canSendFriendReq(selectedRecord) ? (
                      <button
                        type="button"
                        disabled={isRequestSentRecord(selectedRecord)}
                        onClick={() => onSendFriendRequestFromRecord?.(selectedRecord)}
                        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold ${
                          isRequestSentRecord(selectedRecord)
                            ? 'bg-emerald-500/15 border border-emerald-500/35 text-emerald-300'
                            : 'bg-sky-500 hover:bg-sky-400 text-slate-950'
                        }`}
                      >
                        <UserPlus className="w-3 h-3" />
                        <span>
                          {isRequestSentRecord(selectedRecord) ? 'Envoyée' : 'Demande d’ami'}
                        </span>
                      </button>
                    ) : null}
                  </div>
                )}
              </div>
              <div>
                <span className="text-slate-400 block">Résultat</span>
                <span className={`font-semibold ${resultLabel[selectedRecord.result].color}`}>
                  {resultLabel[selectedRecord.result].text}
                </span>
              </div>
              <div>
                <span className="text-slate-400 block">Date</span>
                <span className="font-mono-num text-slate-900 dark:text-slate-100">
                  {new Date(selectedRecord.date).toLocaleString('fr-FR')}
                </span>
              </div>
              <div>
                <span className="text-slate-400 block">Coups joués</span>
                <span className="font-mono-num text-slate-900 dark:text-slate-100">
                  {selectedRecord.movesCount ?? '—'}
                </span>
              </div>
            </div>

            {selectedRecord.reason && (
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Motif : {selectedRecord.reason}
              </p>
            )}

            {/* Détail du calcul des ÉOL */}
            {selectedRecord.eolBreakdown && (
              <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0f151f] space-y-2 text-xs">
                <div className="font-semibold text-slate-900 dark:text-slate-100 text-sm">
                  Détail du calcul ÉOL
                </div>
                {selectedRecord.eolBreakdown.counted ? (
                  <div className="space-y-1 text-slate-600 dark:text-slate-300 font-mono-num">
                    <div className="flex justify-between">
                      <span>ÉOL avant → après :</span>
                      <span className="font-bold">
                        {selectedRecord.eolBreakdown.playerEolBefore} →{' '}
                        {selectedRecord.eolBreakdown.playerEolAfter} (
                        {selectedRecord.eolBreakdown.delta >= 0 ? '+' : ''}
                        {selectedRecord.eolBreakdown.delta})
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span>Écart de classement :</span>
                      <span>
                        {selectedRecord.eolBreakdown.gap} (×
                        {selectedRecord.eolBreakdown.gapMultiplier.toFixed(2)})
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span>Gain de base :</span>
                      <span>{selectedRecord.eolBreakdown.baseGain}</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Familiarité ({selectedRecord.eolBreakdown.priorGames} parties) :</span>
                      <span>×{selectedRecord.eolBreakdown.familiarityMultiplier.toFixed(2)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Difficulté ({selectedRecord.eolBreakdown.difficultyLabel}) :</span>
                      <span>×{selectedRecord.eolBreakdown.difficultyMultiplier.toFixed(2)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Modificateur créateur :</span>
                      <span>×{selectedRecord.eolBreakdown.creatorMultiplier.toFixed(2)}</span>
                    </div>
                    {selectedRecord.eolBreakdown.modeMultiplier !== undefined &&
                      selectedRecord.eolBreakdown.modeMultiplier < 1 && (
                        <div className="flex justify-between text-sky-400">
                          <span>Modificateur mode (IA / Local) :</span>
                          <span>×{selectedRecord.eolBreakdown.modeMultiplier.toFixed(2)} (−50 %)</span>
                        </div>
                      )}
                    {selectedRecord.eolBreakdown.discoveryLossProtectionApplied && (
                      <div className="text-emerald-400">
                        Protection découverte appliquée (−20 % sur perte)
                      </div>
                    )}
                    {selectedRecord.eolBreakdown.capped && (
                      <div className="text-amber-400">Plafond de bonus appliqué</div>
                    )}
                  </div>
                ) : (
                  <p className="text-amber-400">
                    {selectedRecord.eolBreakdown.reasonIfUncounted}
                  </p>
                )}
              </div>
            )}

            {/* Note attribuée */}
            {selectedRecord.variantId && (
              <div className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-2">
                <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  Votre note pour cette variante
                </div>

                {!editingRating ? (
                  <button
                    type="button"
                    onClick={() => setEditingRating(true)}
                    className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 hover:border-amber-400 transition-colors min-h-[44px]"
                  >
                    <span className="flex items-center gap-0.5">
                      {[1, 2, 3, 4, 5].map((s) => (
                        <Star
                          key={s}
                          className={`w-4 h-4 ${
                            (ratings[selectedRecord.variantId!] || 0) >= s
                              ? 'fill-amber-400 text-amber-400'
                              : 'text-slate-400'
                          }`}
                        />
                      ))}
                    </span>
                    <span className="text-xs text-sky-400 font-medium">
                      {(ratings[selectedRecord.variantId] || 0) > 0
                        ? `${ratings[selectedRecord.variantId]}/5 — Cliquer pour modifier`
                        : 'Attribuer une note'}
                    </span>
                  </button>
                ) : (
                  <div className="flex items-center gap-1.5">
                    {[1, 2, 3, 4, 5].map((s) => (
                      <button
                        key={s}
                        type="button"
                        onClick={() => {
                          onRateVariant(selectedRecord.variantId!, s);
                          setEditingRating(false);
                        }}
                        className="p-2 rounded-lg hover:bg-slate-800 min-h-[44px] min-w-[44px] flex items-center justify-center"
                      >
                        <Star
                          className={`w-6 h-6 ${
                            (ratings[selectedRecord.variantId!] || 0) >= s
                              ? 'fill-amber-400 text-amber-400'
                              : 'text-slate-400'
                          }`}
                        />
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Mode Grand écran pour le replay */}
      {isReplayFullscreen && selectedRecord && currentReplayState && (
        <div className="fixed inset-0 z-[70] bg-[#090d14] text-slate-100 flex flex-col justify-between p-3 sm:p-5 overflow-hidden">
          <div className="flex items-center justify-between gap-3 max-w-4xl w-full mx-auto">
            <div className="min-w-0">
              <div className="text-xs text-slate-400 truncate">
                Replay · {selectedRecord.opponentName ? `vs ${selectedRecord.opponentName}` : selectedRecord.type}
              </div>
              <div className="text-base sm:text-lg font-bold text-slate-50 truncate">
                {selectedRecord.variantName}
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <div className="inline-flex rounded-xl border border-slate-700 overflow-hidden text-xs font-mono-num">
                {([0.5, 1, 2] as const).map((spd) => (
                  <button
                    key={spd}
                    type="button"
                    onClick={() => setReplaySpeed(spd)}
                    className={`px-2.5 py-2 min-h-[44px] transition-colors ${
                      replaySpeed === spd
                        ? 'bg-sky-500 text-slate-950 font-bold'
                        : 'bg-[#151c27] text-slate-300'
                    }`}
                  >
                    {spd}×
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() => setReplayFlipped((f) => !f)}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-700 bg-[#151c27] hover:border-sky-400 text-xs font-semibold min-h-[44px]"
              >
                <RotateCw className="w-4 h-4 text-sky-400" />
                <span className="hidden sm:inline">Pivoter</span>
              </button>
              <span className="text-xs font-mono-num text-slate-300 px-2.5 py-1.5 rounded-lg border border-slate-800 bg-[#0f151f]">
                Coup {replayStep} / {replaySnapshots.length - 1}
              </span>
              <button
                type="button"
                onClick={() => setIsReplayFullscreen(false)}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-700 bg-[#151c27] hover:border-sky-400 text-xs font-semibold min-h-[44px]"
              >
                <Minimize2 className="w-4 h-4 text-sky-400" />
                <span>Réduire</span>
              </button>
            </div>
          </div>

          <div className="flex-1 flex items-center justify-center min-h-0 py-2">
            <ChessBoard
              board={currentReplayState.board}
              pieces={currentReplayState.pieces}
              customPieces={[
                ...customPieces,
                ...(currentReplayState.variant.customPieceDefs || []),
              ]}
              settings={settings}
              lastMove={currentReplayState.lastMove}
              viewerSide={selectedRecord.playerSide || 'white'}
              flipBoard={
                replayFlipped
                  ? (selectedRecord.playerSide || 'white') !== 'black'
                  : (selectedRecord.playerSide || 'white') === 'black'
              }
              fullscreen
            />
          </div>

          <div className="flex flex-col items-center gap-2 max-w-2xl w-full mx-auto">
            <div className="flex flex-wrap items-center justify-center gap-2">
              {replayStep > 0 && currentReplayState.lastMove?.description && (
                <div className="text-xs font-mono-num text-sky-300 bg-[#0f151f] border border-slate-800 px-3 py-1 rounded-lg">
                  Coup {replayStep} : {currentReplayState.lastMove.description}
                </div>
              )}
              {replayMaterial && (
                <div className="text-xs font-mono-num bg-[#0f151f] border border-slate-800 px-3 py-1 rounded-lg text-slate-300">
                  {replayMaterial.diff > 0
                    ? `+${replayMaterial.diff} matériel`
                    : replayMaterial.diff < 0
                      ? `${replayMaterial.diff} matériel`
                      : 'Matériel égal'}
                </div>
              )}
            </div>
            <div className="flex items-center justify-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setReplayPlaying(false);
                  setReplayStep(0);
                }}
                disabled={replayStep === 0}
                className="p-2.5 rounded-xl border border-slate-700 bg-[#151c27] disabled:opacity-35 min-h-[44px] min-w-[44px] flex items-center justify-center"
                aria-label="Début"
              >
                <ChevronsLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => {
                  setReplayPlaying(false);
                  setReplayStep((s) => Math.max(0, s - 1));
                }}
                disabled={replayStep === 0}
                className="p-2.5 rounded-xl border border-slate-700 bg-[#151c27] disabled:opacity-35 min-h-[44px] min-w-[44px] flex items-center justify-center"
                aria-label="Coup précédent"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => {
                  if (replayStep >= replaySnapshots.length - 1) {
                    setReplayStep(0);
                    setReplayPlaying(true);
                  } else {
                    setReplayPlaying((p) => !p);
                  }
                }}
                className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 font-bold text-xs min-h-[44px]"
              >
                {replayPlaying ? (
                  <>
                    <Pause className="w-4 h-4" />
                    <span>Pause</span>
                  </>
                ) : (
                  <>
                    <Play className="w-4 h-4" />
                    <span>Lecture</span>
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={() => {
                  setReplayPlaying(false);
                  setReplayStep((s) => Math.min(replaySnapshots.length - 1, s + 1));
                }}
                disabled={replayStep >= replaySnapshots.length - 1}
                className="p-2.5 rounded-xl border border-slate-700 bg-[#151c27] disabled:opacity-35 min-h-[44px] min-w-[44px] flex items-center justify-center"
                aria-label="Coup suivant"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => {
                  setReplayPlaying(false);
                  setReplayStep(replaySnapshots.length - 1);
                }}
                disabled={replayStep >= replaySnapshots.length - 1}
                className="p-2.5 rounded-xl border border-slate-700 bg-[#151c27] disabled:opacity-35 min-h-[44px] min-w-[44px] flex items-center justify-center"
                aria-label="Fin"
              >
                <ChevronsRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
