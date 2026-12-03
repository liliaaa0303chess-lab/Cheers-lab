import React, { useMemo, useState } from 'react';
import {
  Play,
  Save,
  RotateCcw,
  Plus,
  Sparkles,
  CheckCircle2,
  AlertTriangle,
  Trash2,
  ShieldCheck,
  Info,
  Grid3x3,
  LayoutGrid,
  SlidersHorizontal,
  Zap,
} from 'lucide-react';
import {
  applyMove,
  createInitialGameState,
  getCurrentTurnSide,
  getForwardDirection,
  getLegalMovesForSquare,
  getSpecialPowerMoves,
  inferSideForwardDirections,
  makeDefaultBoard,
  makeStandardSetup,
  PLAYER_SIDES,
  SIDE_LABELS,
  type GameState,
  type LegalMove,
} from '../engine/chessEngine';
import { computeControlledDifficulty, DIFFICULTY_COEFFICIENTS } from '../engine/eol';
import {
  compileVariantRules,
  formatCaptureRestrictionLabel,
} from '../engine/ruleParser';
import type {
  AppSettings,
  BoardConfig,
  CaptureRestrictionCondition,
  PieceDef,
  PieceTargetFilter,
  PlayerSide,
  Profile,
  Variant,
  VariantCaptureRestriction,
  VariantDifficulty,
  VariantRuleConfig,
  VariantVisibility,
  VictoryConditionType,
} from '../types/chess';
import { BoardEditor } from './BoardEditor';
import { ChessBoard } from './ChessBoard';
import { ChessPieceArtwork } from './ChessPieceArtwork';
import { CollapsibleSection } from './CollapsibleSection';
import { ExpressVariantBuilder } from './ExpressVariantBuilder';
import { validateFamilyFriendlyText } from '../utils/moderation';
import { safeUuid } from '../utils/safeId';

interface VariantCreatorProps {
  profile: Profile;
  pieces: PieceDef[];
  settings: AppSettings;
  canUseGoldNight?: boolean;
  creatorMode?: 'express' | 'full';
  onChangeCreatorMode?: (mode: 'express' | 'full') => void;
  draft: Variant;
  onChangeDraft: (next: Variant) => void;
  onSaveVariant: (variant: Variant) => void;
  onSaveBoard: (board: BoardConfig, name: string) => void;
  onOpenPieceCreator: () => void;
  onTestVariantPlay: (variant: Variant) => void;
  onNotify: (msg: string) => void;
}

const CLASSIC_PIECES: { id: string; symbolWhite: string; symbolBlack: string; name: string }[] = [
  { id: 'builtin:K', symbolWhite: '♚', symbolBlack: '♚', name: 'Roi' },
  { id: 'builtin:Q', symbolWhite: '♛', symbolBlack: '♛', name: 'Dame' },
  { id: 'builtin:R', symbolWhite: '♜', symbolBlack: '♜', name: 'Tour' },
  { id: 'builtin:B', symbolWhite: '♝', symbolBlack: '♝', name: 'Fou' },
  { id: 'builtin:N', symbolWhite: '♞', symbolBlack: '♞', name: 'Cavalier' },
  { id: 'builtin:P', symbolWhite: '♟', symbolBlack: '♟', name: 'Pion' },
];

export function createEmptyDraftVariant(profile: Profile): Variant {
  return {
    id: '',
    name: '',
    description: '',
    visibility: 'private',
    players: 2,
    difficulty: 'Simple',
    victoryType: 'checkmate_or_king',
    captureTarget: 5,
    goal: 'Mettre le Roi adverse échec et mat.',
    actions: 1,
    duration: 10,
    incrementSec: 0,
    turnOrder: 'Blancs, Noirs',
    rules: '',
    board: makeDefaultBoard(8, 8),
    pieces: [],
    customPieceDefs: [],
    setup: makeStandardSetup(),
    createdAt: new Date().toISOString(),
    creatorId: profile.id,
    creator: profile.nickname || 'Créateur local',
    games: 0,
    commentsEnabled: true,
    versions: [],
  };
}

export const VariantCreator: React.FC<VariantCreatorProps> = ({
  profile,
  pieces,
  settings,
  canUseGoldNight = false,
  creatorMode: controlledCreatorMode,
  onChangeCreatorMode,
  draft,
  onChangeDraft,
  onSaveVariant,
  onSaveBoard,
  onOpenPieceCreator,
  onTestVariantPlay,
  onNotify,
}) => {
  const [localCreatorMode, setLocalCreatorMode] = useState<'express' | 'full'>(() =>
    draft.id ? 'full' : 'express'
  );
  const creatorMode = controlledCreatorMode ?? localCreatorMode;
  const setCreatorMode = (nextMode: 'express' | 'full') => {
    setLocalCreatorMode(nextMode);
    onChangeCreatorMode?.(nextMode);
  };
  const [setupSide, setSetupSide] = useState<PlayerSide>('white');
  const [selectedTrayPiece, setSelectedTrayPiece] = useState<string>('builtin:P');
  const [capAttacker, setCapAttacker] = useState<PieceTargetFilter>('builtin:B');
  const [capCondition, setCapCondition] = useState<CaptureRestrictionCondition>('attacker_on_special');
  const [capTarget, setCapTarget] = useState<PieceTargetFilter>('builtin:N');
  const [boardInteractMode, setBoardInteractMode] = useState<'setup' | 'test'>('setup');
  const [testFreeTurn, setTestFreeTurn] = useState<boolean>(true);
  const [testState, setTestState] = useState<GameState | null>(null);
  const [testSelectedSq, setTestSelectedSq] = useState<number | null>(null);
  const [testStatusMsg, setTestStatusMsg] = useState<string | null>(null);

  const activeSides = useMemo(
    () => PLAYER_SIDES.slice(0, Math.max(2, Math.min(6, draft.players || 2))),
    [draft.players]
  );

  const customPieceMap = useMemo(() => {
    const map: Record<string, PieceDef> = {};
    for (const p of pieces) map[p.id] = p;
    return map;
  }, [pieces]);

  const controlledDiff = useMemo(() => {
    const customDefs = pieces.filter((p) => draft.pieces.includes(p.id));
    return computeControlledDifficulty({ ...draft, customPieceDefs: customDefs });
  }, [draft, pieces]);

  const compiledRules = useMemo(() => compileVariantRules(draft, pieces), [draft, pieces]);

  const inferredForwardDirs = useMemo(
    () => inferSideForwardDirections(draft.setup, draft.board, customPieceMap, compiledRules),
    [draft.setup, draft.board, customPieceMap, compiledRules]
  );

  const formatDirArrow = (dir: [number, number]) => {
    if (dir[0] === -1) return '↑';
    if (dir[0] === 1) return '↓';
    if (dir[1] === 1) return '→';
    return '←';
  };

  const ruleConstraints = draft.ruleConstraints || {};

  const updateRuleConstraint = (patch: Partial<VariantRuleConfig>) => {
    onChangeDraft({
      ...draft,
      ruleConstraints: {
        ...(draft.ruleConstraints || {}),
        ...patch,
      },
    });
  };

  const handleAddCaptureRestriction = () => {
    const nextRule: VariantCaptureRestriction = {
      id: `cap_${safeUuid().slice(0, 6)}`,
      attacker: capAttacker,
      target: capTarget,
      condition: capCondition,
    };
    const existing = draft.ruleConstraints?.captureRestrictions || [];
    updateRuleConstraint({
      captureRestrictions: [...existing, nextRule],
    });
  };

  const handleRemoveCaptureRestriction = (ruleId: string) => {
    const existing = draft.ruleConstraints?.captureRestrictions || [];
    updateRuleConstraint({
      captureRestrictions: existing.filter((r) => r.id !== ruleId),
    });
  };

  const toggleCustomPiece = (id: string) => {
    const exists = draft.pieces.includes(id);
    const nextPieces = exists
      ? draft.pieces.filter((x) => x !== id)
      : [...draft.pieces, id];
    onChangeDraft({ ...draft, pieces: nextPieces });
  };

  const buildTestGameState = () => createInitialGameState(draft, pieces);

  const testDraftFingerprint = useMemo(
    () =>
      JSON.stringify({
        b: draft.board,
        s: draft.setup,
        r: draft.rules,
        rc: draft.ruleConstraints,
        p: draft.players,
        a: draft.actions,
        v: draft.victoryType,
        ct: draft.captureTarget,
        pc: draft.pieces,
      }),
    [draft]
  );

  React.useEffect(() => {
    if (boardInteractMode === 'test') {
      setTestState(createInitialGameState(draft, pieces));
      setTestSelectedSq(null);
      setTestStatusMsg(null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [boardInteractMode, testDraftFingerprint, pieces]);

  const testMoveComputation = useMemo(() => {
    if (boardInteractMode !== 'test' || !testState || testSelectedSq === null) {
      return {
        legalMoves: [] as LegalMove[],
        powerMoves: [] as LegalMove[],
        legalTargets: [] as number[],
        captureTargets: [] as number[],
        powerTargets: [] as number[],
      };
    }
    const piece = testState.pieces[testSelectedSq];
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
      testFreeTurn && piece.side !== getCurrentTurnSide(testState)
        ? {
            ...testState,
            turnIndex: Math.max(0, testState.activeSides.indexOf(piece.side)),
          }
        : testState;
    const legalMoves = getLegalMovesForSquare(evalState, testSelectedSq);
    const powerMoves = getSpecialPowerMoves(evalState, testSelectedSq);
    const legalTargets: number[] = [];
    const captureTargets: number[] = [];
    for (const m of legalMoves) {
      if (m.captureIndex !== undefined) {
        captureTargets.push(m.to);
      } else {
        legalTargets.push(m.to);
      }
    }
    const powerTargets = powerMoves.map((m) => m.powerTarget ?? m.to);
    return { legalMoves, powerMoves, legalTargets, captureTargets, powerTargets };
  }, [boardInteractMode, testState, testSelectedSq, testFreeTurn]);

  const handleTestCellClick = (index: number) => {
    if (!testState) return;
    if (testState.winner) {
      setTestStatusMsg(`Fin de simulation : ${testState.endReason || 'partie terminée'}.`);
      return;
    }

    if (testSelectedSq !== null) {
      if (testSelectedSq === index) {
        setTestSelectedSq(null);
        return;
      }
      const matchedPower = testMoveComputation.powerMoves.find(
        (m) => (m.powerTarget ?? m.to) === index
      );
      const matchedMove =
        matchedPower || testMoveComputation.legalMoves.find((m) => m.to === index);
      if (matchedMove) {
        const movingPiece = testState.pieces[testSelectedSq];
        const baseForApply =
          testFreeTurn && movingPiece && movingPiece.side !== getCurrentTurnSide(testState)
            ? {
                ...testState,
                turnIndex: Math.max(0, testState.activeSides.indexOf(movingPiece.side)),
              }
            : testState;
        const nextState = applyMove(baseForApply, matchedMove);
        setTestState(nextState);
        setTestSelectedSq(null);
        setTestStatusMsg(
          nextState.endReason
            ? `${matchedMove.description || 'Coup joué'} · ${nextState.endReason}`
            : matchedMove.description || 'Coup joué sur le simulateur.'
        );
        return;
      }
    }

    const clickedPiece = testState.pieces[index];
    if (clickedPiece) {
      const turnSide = getCurrentTurnSide(testState);
      if (!testFreeTurn && clickedPiece.side !== turnSide) {
        setTestStatusMsg(
          `C’est au tour des ${SIDE_LABELS[turnSide]} (activez « Trait libre » pour tester n’importe quel camp).`
        );
        return;
      }
      setTestSelectedSq(index);
      return;
    }

    setTestSelectedSq(null);
  };

  const handleSetupCellClick = (index: number) => {
    if (boardInteractMode === 'test') {
      handleTestCellClick(index);
      return;
    }
    if (draft.board.cells[index] === 0 || draft.board.blocked?.includes(index)) {
      onNotify('Impossible de placer une pièce sur une case supprimée ou bloquée.');
      return;
    }
    const nextSetup = { ...draft.setup };
    if (nextSetup[index]) {
      delete nextSetup[index];
      onChangeDraft({ ...draft, setup: nextSetup });
      return;
    }
    if (!selectedTrayPiece) {
      onNotify('Choisissez une pièce dans le bac de placement.');
      return;
    }
    nextSetup[index] = `${selectedTrayPiece}|${setupSide}`;
    onChangeDraft({ ...draft, setup: nextSetup });
  };

  const handleResetStandardSetup = () => {
    const numPlayers = Math.max(2, Math.min(6, draft.players || 2));
    if (numPlayers === 2 && draft.board.rows === 8 && draft.board.cols === 8) {
      onChangeDraft({ ...draft, setup: makeStandardSetup() });
      onNotify('Position standard 8×8 rétablie.');
      return;
    }

    const next: Record<number, string> = {};
    const { rows, cols, cells, blocked } = draft.board;
    const isUsable = (r: number, c: number) => {
      if (r < 0 || r >= rows || c < 0 || c >= cols) return false;
      const idx = r * cols + c;
      return cells[idx] !== 0 && !blocked.includes(idx);
    };
    const placeIfFree = (r: number, c: number, pieceId: string, side: PlayerSide) => {
      if (!isUsable(r, c)) return;
      const idx = r * cols + c;
      if (!next[idx]) next[idx] = `${pieceId}|${side}`;
    };

    const back = ['builtin:R', 'builtin:N', 'builtin:B', 'builtin:Q', 'builtin:K', 'builtin:B', 'builtin:N', 'builtin:R'];
    const smallArmy = ['builtin:R', 'builtin:K', 'builtin:Q', 'builtin:B', 'builtin:N', 'builtin:R'];

    if (numPlayers === 2) {
      for (let c = 0; c < cols; c++) {
        const pieceId = back[c % back.length];
        placeIfFree(0, c, pieceId, 'black');
        placeIfFree(rows - 1, c, pieceId, 'white');
        if (rows >= 4) {
          placeIfFree(1, c, 'builtin:P', 'black');
          placeIfFree(rows - 2, c, 'builtin:P', 'white');
        }
      }
    } else if (numPlayers <= 4) {
      const colStart = cols >= 6 ? (numPlayers === 3 ? 1 : 2) : 0;
      const colEnd = cols >= 6 ? cols - (numPlayers === 3 ? 1 : 2) : cols;
      for (let c = colStart; c < colEnd; c++) {
        const localIdx = c - colStart;
        const pid = localIdx === Math.floor((colEnd - colStart) / 2) ? 'builtin:K' : smallArmy[localIdx % smallArmy.length];
        placeIfFree(rows - 1, c, pid, 'white');
        placeIfFree(0, c, pid, 'black');
        if (rows >= 5) {
          placeIfFree(rows - 2, c, 'builtin:P', 'white');
          placeIfFree(1, c, 'builtin:P', 'black');
        }
      }
      const rowStart = rows >= 6 ? 2 : 1;
      const rowEnd = rows >= 6 ? rows - 2 : rows - 1;
      for (let r = rowStart; r < rowEnd; r++) {
        const localIdx = r - rowStart;
        const pid = localIdx === Math.floor((rowEnd - rowStart) / 2) ? 'builtin:K' : smallArmy[localIdx % smallArmy.length];
        placeIfFree(r, 0, pid, 'red');
        if (cols >= 5) placeIfFree(r, 1, 'builtin:P', 'red');
        if (numPlayers >= 4) {
          placeIfFree(r, cols - 1, pid, 'blue');
          if (cols >= 5) placeIfFree(r, cols - 2, 'builtin:P', 'blue');
        }
      }
    } else {
      // 5 ou 6 joueurs : Blancs/Or et Noirs/Verts répartis sur les ailes haut/bas, Rouges/Bleus sur les côtés
      const midC = Math.floor(cols / 2);
      const wingLeftStart = cols >= 8 ? 1 : 0;
      const wingRightEnd = cols >= 8 ? cols - 1 : cols;
      const placeWing = (rowBack: number, rowPawn: number, cFrom: number, cTo: number, side: PlayerSide) => {
        const span = Math.max(1, cTo - cFrom);
        for (let c = cFrom; c < cTo; c++) {
          const i = c - cFrom;
          const pid = i === Math.floor(span / 2) ? 'builtin:K' : smallArmy[i % smallArmy.length];
          placeIfFree(rowBack, c, pid, side);
          if (rows >= 5) placeIfFree(rowPawn, c, 'builtin:P', side);
        }
      };
      placeWing(rows - 1, rows - 2, wingLeftStart, midC, 'white');
      placeWing(rows - 1, rows - 2, midC, wingRightEnd, 'green');
      placeWing(0, 1, wingLeftStart, midC, 'black');
      if (numPlayers >= 6) {
        placeWing(0, 1, midC, wingRightEnd, 'gold');
      }
      const rowStart = rows >= 6 ? 2 : 1;
      const rowEnd = rows >= 6 ? rows - 2 : rows - 1;
      for (let r = rowStart; r < rowEnd; r++) {
        const localIdx = r - rowStart;
        const pid = localIdx === Math.floor((rowEnd - rowStart) / 2) ? 'builtin:K' : smallArmy[localIdx % smallArmy.length];
        placeIfFree(r, 0, pid, 'red');
        if (cols >= 5) placeIfFree(r, 1, 'builtin:P', 'red');
        placeIfFree(r, cols - 1, pid, 'blue');
        if (cols >= 5) placeIfFree(r, cols - 2, 'builtin:P', 'blue');
      }
    }

    onChangeDraft({ ...draft, setup: next });
    onNotify(`Position initiale pour ${numPlayers} camps appliquée.`);
  };

  const handleBuildFinalVariant = (): Variant | null => {
    if (!draft.name.trim()) {
      onNotify('Ajoutez un nom à votre variante avant de continuer.');
      return null;
    }
    const nameCheck = validateFamilyFriendlyText(draft.name, {
      blockLinks: true,
      label: 'Le nom de la variante',
    });
    if (!nameCheck.ok) {
      onNotify(nameCheck.reason || 'Nom refusé (charte tout public).');
      return null;
    }
    if (draft.visibility !== 'private') {
      const checks = [
        validateFamilyFriendlyText(draft.description || '', {
          blockLinks: true,
          label: 'La description',
        }),
        validateFamilyFriendlyText(draft.rules || '', {
          blockLinks: true,
          label: 'Les règles',
        }),
        validateFamilyFriendlyText(draft.goal || '', {
          blockLinks: true,
          label: 'L’objectif',
        }),
      ];
      const failed = checks.find((c) => !c.ok);
      if (failed) {
        onNotify(failed.reason || 'Contenu refusé pour publication publique.');
        return null;
      }
    }
    const usedCustomIds = new Set<string>(draft.pieces);
    for (const val of Object.values(draft.setup)) {
      const pid = val.split('|')[0];
      if (pid && !pid.startsWith('builtin:')) {
        usedCustomIds.add(pid);
      }
    }
    const customDefs = pieces
      .filter((p) => usedCustomIds.has(p.id))
      .map((p) => (draft.visibility === 'public' ? { ...p, visibility: 'public' as const } : p));
    const finalBoard: BoardConfig =
      draft.visibility === 'public'
        ? { ...draft.board, visibility: 'public' }
        : draft.board;
    const isEdit = Boolean(draft.id);
    const nextVersionNumber = (draft.versions?.length || 0) + 1;
    const newVersion = {
      version: nextVersionNumber,
      date: new Date().toISOString(),
      summary: isEdit ? `Modification v${nextVersionNumber}` : 'Création initiale',
      author: profile.nickname || 'Créateur local',
    };

    const finalVariant: Variant = {
      ...draft,
      id: draft.id || `var_${safeUuid().slice(0, 10)}`,
      name: draft.name.trim(),
      board: finalBoard,
      pieces: Array.from(usedCustomIds),
      customPieceDefs: customDefs,
      controlledDifficulty: computeControlledDifficulty({
        ...draft,
        board: finalBoard,
        customPieceDefs: customDefs,
      }),
      creatorId: draft.creatorId || profile.id,
      creator: draft.creator || profile.nickname || 'Créateur local',
      updatedAt: new Date().toISOString(),
      versions: [newVersion, ...(draft.versions || [])],
    };
    return finalVariant;
  };

  const handleSave = () => {
    const built = handleBuildFinalVariant();
    if (!built) return;
    onSaveVariant(built);
  };

  const handleTestPlay = () => {
    const built = handleBuildFinalVariant();
    if (!built) return;
    onTestVariantPlay(built);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-50">
            {draft.id ? `Modifier : ${draft.name}` : 'Créer une variante'}
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            {creatorMode === 'express'
              ? 'Mode Express : un nom, une base, une ou deux touches perso et vous pouvez tester.'
              : 'Éditeur complet : façonnez chaque case, vos propres pièces et vos règles avancées.'}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#151c27] p-1">
            <button
              type="button"
              onClick={() => setCreatorMode('express')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors min-h-[36px] ${
                creatorMode === 'express'
                  ? 'bg-sky-500 text-slate-950'
                  : 'text-slate-600 dark:text-slate-300 hover:text-sky-400'
              }`}
            >
              <Zap className="w-3.5 h-3.5" />
              <span>Express</span>
            </button>
            <button
              type="button"
              onClick={() => setCreatorMode('full')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors min-h-[36px] ${
                creatorMode === 'full'
                  ? 'bg-sky-500 text-slate-950'
                  : 'text-slate-600 dark:text-slate-300 hover:text-sky-400'
              }`}
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span>Éditeur complet</span>
            </button>
          </div>
          <button
            type="button"
            onClick={onOpenPieceCreator}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 hover:border-sky-400 text-xs sm:text-sm font-medium min-h-[44px]"
          >
            <span>Atelier de pièces →</span>
          </button>
          <button
            type="button"
            onClick={() => onChangeDraft(createEmptyDraftVariant(profile))}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-sm min-h-[44px]"
          >
            <RotateCcw className="w-4 h-4" />
            <span>Réinitialiser</span>
          </button>
          {creatorMode === 'full' && (
            <>
              <button
                type="button"
                onClick={handleTestPlay}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-emerald-500/40 bg-emerald-500/15 text-emerald-600 dark:text-emerald-300 text-sm font-medium min-h-[44px]"
              >
                <Play className="w-4 h-4" />
                <span>Tester la variante</span>
              </button>
              <button
                type="button"
                onClick={handleSave}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 font-semibold text-sm min-h-[44px]"
              >
                <Save className="w-4 h-4" />
                <span>Enregistrer</span>
              </button>
            </>
          )}
        </div>
      </div>

      {creatorMode === 'express' ? (
        <ExpressVariantBuilder
          draft={draft}
          pieces={pieces}
          settings={settings}
          onChangeDraft={onChangeDraft}
          onTestPlay={handleTestPlay}
          onSave={handleSave}
          onSwitchToFull={() => setCreatorMode('full')}
        />
      ) : (
      <>
      <div className="space-y-3">
      {/* 1. Informations générales & visibilité */}
      <CollapsibleSection
        title="1. Informations & Partage"
        subtitle={draft.name.trim() ? `${draft.name} · ${controlledDiff}` : 'Nom, visibilité, description et difficulté'}
        badge={`${controlledDiff} (×${DIFFICULTY_COEFFICIENTS[controlledDiff].toFixed(2)})`}
        icon={<Info className="w-4 h-4 text-sky-400" />}
        bodyClassName="p-4 sm:p-5 border-t border-slate-200 dark:border-slate-800 space-y-4"
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <label className="block space-y-1">
            <span className="text-xs text-slate-500 dark:text-slate-400">Nom de la variante</span>
            <input
              type="text"
              value={draft.name}
              onChange={(e) => onChangeDraft({ ...draft, name: e.target.value })}
              placeholder="Ex. Échecs du Chaos, Citadelle..."
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0f151f] px-3 py-2 text-sm"
            />
          </label>

          <label className="block space-y-1">
            <span className="text-xs text-slate-500 dark:text-slate-400">Visibilité</span>
            <select
              value={draft.visibility}
              onChange={(e) =>
                onChangeDraft({ ...draft, visibility: e.target.value as VariantVisibility })
              }
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0f151f] px-3 py-2 text-sm"
            >
              <option value="private">Privée (visible uniquement par vous)</option>
              <option value="public">Publique (visible et jouable par tous)</option>
              <option value="link">Par lien (accessible via lien partagé)</option>
            </select>
            {draft.visibility === 'public' && (
              <span className="block text-[11px] text-sky-400 pt-0.5">
                Les pièces et le plateau utilisés deviennent automatiquement publics.
              </span>
            )}
          </label>
        </div>

        <label className="block space-y-1">
          <span className="text-xs text-slate-500 dark:text-slate-400">Description courte</span>
          <textarea
            rows={2}
            value={draft.description}
            onChange={(e) => onChangeDraft({ ...draft, description: e.target.value })}
            placeholder="Présentez le concept de votre variante en quelques lignes..."
            className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0f151f] px-3 py-2 text-sm"
          />
        </label>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <label className="block space-y-1">
            <span className="text-xs text-slate-500 dark:text-slate-400">
              Difficulté estimée par le créateur
            </span>
            <select
              value={draft.difficulty}
              onChange={(e) =>
                onChangeDraft({ ...draft, difficulty: e.target.value as VariantDifficulty })
              }
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0f151f] px-3 py-2 text-sm"
            >
              <option>Très simple</option>
              <option>Simple</option>
              <option>Moyenne</option>
              <option>Complexe</option>
              <option>Extrême</option>
            </select>
          </label>

          <label className="flex items-center gap-2 mt-5 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0f151f] text-sm cursor-pointer min-h-[44px]">
            <input
              type="checkbox"
              checked={draft.commentsEnabled !== false}
              onChange={(e) =>
                onChangeDraft({ ...draft, commentsEnabled: e.target.checked })
              }
              className="accent-sky-500"
            />
            <span>Autoriser les commentaires sur cette variante</span>
          </label>
        </div>
      </CollapsibleSection>

      {/* 2. Plateau */}
      <CollapsibleSection
        title="2. Création et personnalisation du plateau"
        subtitle="Dimensions, cases supprimées, bloquées ou spéciales ✦"
        badge={`${draft.board.rows}×${draft.board.cols}`}
        icon={<Grid3x3 className="w-4 h-4 text-emerald-400" />}
        bodyClassName="p-4 sm:p-5 border-t border-slate-200 dark:border-slate-800 space-y-4"
      >
        <BoardEditor
          board={draft.board}
          settings={settings}
          canUseGoldNight={canUseGoldNight}
          onChange={(nextBoard) => onChangeDraft({ ...draft, board: nextBoard })}
          onSaveBoardToLibrary={onSaveBoard}
          onNotify={onNotify}
        />
      </CollapsibleSection>

      {/* 3. Pièces de la variante */}
      <CollapsibleSection
        title="3. Pièces personnalisées de la variante"
        subtitle="Sélectionner vos pièces inventées ou en créer de nouvelles"
        badge={`${draft.pieces.length} choisie${draft.pieces.length > 1 ? 's' : ''}`}
        icon={<Sparkles className="w-4 h-4 text-amber-400" />}
        bodyClassName="p-4 sm:p-5 border-t border-slate-200 dark:border-slate-800 space-y-4"
      >
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Cochez vos pièces personnalisées pour les rendre disponibles dans cette variante, ou créez-en de nouvelles.
          </p>
          <button
            type="button"
            onClick={onOpenPieceCreator}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-900 dark:bg-slate-800 hover:bg-sky-500 hover:text-slate-950 text-white text-sm font-medium transition-colors min-h-[44px] shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span>Créer / tester une pièce</span>
          </button>
        </div>

        {pieces.length === 0 ? (
          <p className="text-sm text-slate-500">Aucune pièce personnalisée enregistrée.</p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
            {pieces.map((p) => {
              const selected = draft.pieces.includes(p.id);
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => toggleCustomPiece(p.id)}
                  className={`flex items-center justify-between gap-2 p-3 rounded-xl border text-left transition-colors min-h-[52px] ${
                    selected
                      ? 'border-sky-500 bg-sky-500/15 text-slate-900 dark:text-slate-50'
                      : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0f151f]'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="text-2xl">{p.symbol}</span>
                    <div className="min-w-0">
                      <div className="text-sm font-medium truncate">{p.name}</div>
                      <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                        {p.powerType !== 'none' ? `Pouvoir : ${p.powerType}` : 'Déplacements personnalisés'}
                      </div>
                    </div>
                  </div>
                  {selected && <CheckCircle2 className="w-4 h-4 text-sky-500 shrink-0" />}
                </button>
              );
            })}
          </div>
        )}
      </CollapsibleSection>

      {/* 4. Règles générales */}
      <CollapsibleSection
        title="4. Règles générales & Moteur"
        subtitle="Joueurs, équipes, pendule, captures et règles en français"
        badge={`${draft.players} J · ${compiledRules.activeRules.length} règle${compiledRules.activeRules.length > 1 ? 's' : ''}`}
        icon={<ShieldCheck className="w-4 h-4 text-violet-400" />}
        bodyClassName="p-4 sm:p-5 border-t border-slate-200 dark:border-slate-800 space-y-4"
      >

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <label className="block space-y-1">
            <span className="text-xs text-slate-500 dark:text-slate-400">Nombre de joueurs</span>
            <select
              value={draft.players}
              onChange={(e) =>
                onChangeDraft({ ...draft, players: Number(e.target.value) })
              }
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0f151f] px-3 py-2 text-sm font-mono-num"
            >
              {[2, 3, 4, 5, 6].map((n) => (
                <option key={n} value={n}>
                  {n} joueurs
                </option>
              ))}
            </select>
          </label>

          <label className="block space-y-1">
            <span className="text-xs text-slate-500 dark:text-slate-400">Actions par tour</span>
            <input
              type="number"
              min={1}
              max={5}
              value={draft.actions}
              onChange={(e) =>
                onChangeDraft({
                  ...draft,
                  actions: Math.max(1, Math.min(5, Number(e.target.value) || 1)),
                })
              }
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0f151f] px-3 py-2 text-sm font-mono-num"
            />
          </label>

          <label className="block space-y-1">
            <span className="text-xs text-slate-500 dark:text-slate-400">
              Condition de victoire
            </span>
            <select
              value={draft.victoryType}
              onChange={(e) =>
                onChangeDraft({
                  ...draft,
                  victoryType: e.target.value as VictoryConditionType,
                })
              }
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0f151f] px-3 py-2 text-sm"
            >
              <option value="checkmate_or_king">Échec et mat / Capture du Roi</option>
              <option value="eliminate_all">Capturer toutes les pièces</option>
              <option value="king_of_hill">Roi sur case spéciale ✦ (ou Mat)</option>
              <option value="capture_count">Nombre de captures défini</option>
              <option value="custom">Règle personnalisée (texte)</option>
            </select>
          </label>
        </div>

        {/* Pendule personnalisée : exemples rapides + champs minutes et incrément */}
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0f151f] p-3.5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">
              Pendule personnalisée (minutes + incrément par coup)
            </span>
            <span className="text-xs font-mono-num font-semibold text-sky-400">
              {draft.duration > 0
                ? `${draft.duration} min + ${draft.incrementSec || 0} s / coup`
                : 'Sans pendule (illimité)'}
            </span>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {[
              { label: 'Illimité', min: 0, inc: 0 },
              { label: '1 + 0 Bullet', min: 1, inc: 0 },
              { label: '3 + 2 Blitz', min: 3, inc: 2 },
              { label: '5 + 3 Blitz', min: 5, inc: 3 },
              { label: '10 + 0 Rapide', min: 10, inc: 0 },
              { label: '10 + 5', min: 10, inc: 5 },
              { label: '15 + 10', min: 15, inc: 10 },
              { label: '30 + 0 Classique', min: 30, inc: 0 },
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
                  className={`px-2.5 py-1.5 rounded-lg border text-xs font-medium transition-colors ${
                    selected
                      ? 'border-sky-500 bg-sky-500/20 text-sky-300 font-semibold'
                      : 'border-slate-300 dark:border-slate-700 bg-white dark:bg-[#151c27] text-slate-600 dark:text-slate-300 hover:border-sky-400'
                  }`}
                >
                  {preset.label}
                </button>
              );
            })}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <label className="block space-y-1">
              <span className="text-xs text-slate-500 dark:text-slate-400">
                Durée initiale (min, 0 = illimitée)
              </span>
              <input
                type="number"
                min={0}
                max={180}
                value={draft.duration}
                onChange={(e) =>
                  onChangeDraft({
                    ...draft,
                    duration: Math.max(0, Math.min(180, Number(e.target.value) || 0)),
                  })
                }
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#151c27] px-3 py-2 text-sm font-mono-num"
              />
            </label>

            <label className="block space-y-1">
              <span className="text-xs text-slate-500 dark:text-slate-400">
                Incrément par coup (secondes)
              </span>
              <input
                type="number"
                min={0}
                max={120}
                disabled={draft.duration <= 0}
                value={draft.duration > 0 ? draft.incrementSec || 0 : 0}
                onChange={(e) =>
                  onChangeDraft({
                    ...draft,
                    incrementSec: Math.max(0, Math.min(120, Number(e.target.value) || 0)),
                  })
                }
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#151c27] px-3 py-2 text-sm font-mono-num disabled:opacity-45"
              />
            </label>
          </div>
        </div>

        {draft.victoryType === 'capture_count' && (
          <label className="block space-y-1 max-w-xs">
            <span className="text-xs text-slate-500 dark:text-slate-400">
              Nombre de captures pour gagner
            </span>
            <input
              type="number"
              min={1}
              max={30}
              value={draft.captureTarget || 5}
              onChange={(e) =>
                onChangeDraft({
                  ...draft,
                  captureTarget: Math.max(1, Number(e.target.value) || 5),
                })
              }
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0f151f] px-3 py-2 text-sm font-mono-num"
            />
          </label>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <label className="block space-y-1">
            <span className="text-xs text-slate-500 dark:text-slate-400">Ordre des tours</span>
            <input
              type="text"
              value={draft.turnOrder}
              onChange={(e) => onChangeDraft({ ...draft, turnOrder: e.target.value })}
              placeholder="Ex. Blancs, Noirs, Rouges, Bleus"
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0f151f] px-3 py-2 text-sm"
            />
          </label>

          <label className="block space-y-1">
            <span className="text-xs text-slate-500 dark:text-slate-400">
              Résumé de l’objectif & défaite
            </span>
            <input
              type="text"
              value={draft.goal}
              onChange={(e) => onChangeDraft({ ...draft, goal: e.target.value })}
              placeholder="Ex. Mater le Roi adverse ou atteindre le centre."
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0f151f] px-3 py-2 text-sm"
            />
          </label>
        </div>

        <div className="space-y-1.5">
          <label className="block space-y-1">
            <span className="text-xs text-slate-500 dark:text-slate-400">
              Règles spéciales en français (exécutées automatiquement par le moteur)
            </span>
            <textarea
              rows={3}
              value={draft.rules}
              onChange={(e) => onChangeDraft({ ...draft, rules: e.target.value })}
              placeholder="Ex. Les pièces ne peuvent pas reculer. Les fous ne peuvent pas manger les cavaliers s'ils ne sont pas sur la case spéciale."
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0f151f] px-3 py-2 text-sm"
            />
          </label>
          <div className="flex flex-wrap gap-1.5">
            {[
              "Aucune pièce, sauf le Roi, n'a le droit de reculer.",
              "Les fous ne peuvent pas manger les cavaliers s'ils ne sont pas sur la case spéciale.",
              'Les pions peuvent reculer.',
              'Toutes les pièces peuvent sauter.',
              'Pas de capture au premier tour.',
              'Après une capture, on rejoue.',
              'Seul le Roi peut manger la Dame.',
              'Prise obligatoire.',
              '3 échecs pour gagner.',
              ...(draft.players >= 3
                ? [
                    'Équipe 1 : Blancs et Rouges. Équipe 2 : Noirs et Bleus.',
                    '2 contre 2 (équipes alternées).',
                  ]
                : []),
            ].map((sample) => (
              <button
                key={sample}
                type="button"
                onClick={() =>
                  onChangeDraft({
                    ...draft,
                    rules: draft.rules.trim()
                      ? `${draft.rules.trim()} ${sample}`
                      : sample,
                  })
                }
                className="px-2.5 py-1 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0f151f] hover:border-sky-500 text-xs text-slate-600 dark:text-slate-300 text-left"
              >
                + {sample}
              </button>
            ))}
          </div>
        </div>

        {/* Constructeur guidé de règles exécutables */}
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0f151f] p-4 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-slate-100">
              <ShieldCheck className="w-4 h-4 text-sky-400" />
              <span>Règles spéciales exécutables (Mode Simple)</span>
            </div>
            <label className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300">
              <span>Portée max globale (0 = illimitée)</span>
              <input
                type="number"
                min={0}
                max={16}
                value={ruleConstraints.maxStepsPerMove || 0}
                onChange={(e) =>
                  updateRuleConstraint({
                    maxStepsPerMove: Math.max(0, Number(e.target.value) || 0),
                  })
                }
                className="w-16 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#151c27] px-2 py-1 text-xs font-mono-num"
              />
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
            {(
              [
                ['noBackwardAll', 'Aucune pièce ne peut reculer'],
                ['mandatoryCapture', 'Prise obligatoire'],
                ['disableCastling', 'Interdire le roque'],
                ['disableEnPassant', 'Interdire la prise en passant'],
                ['disablePawnDoubleStep', 'Interdire le double pas des pions'],
                ['disablePromotion', 'Interdire la promotion des pions'],
                ['specialProtected', 'Cases spéciales ✦ = Zone protégée'],
                ['specialCaptureOnly', 'Captures uniquement sur/depuis ✦'],
                ['noCheckRestriction', "Ignorer l'échec (capture directe du Roi)"],
                ['allowPieceDrops', 'Parachutage : reposer les pièces capturées sur le plateau'],
              ] as const
            ).map(([key, label]) => (
              <label
                key={key}
                className={`flex items-center gap-2 px-3 py-2 rounded-lg border text-xs cursor-pointer min-h-[40px] ${
                  ruleConstraints[key]
                    ? 'border-sky-500 bg-sky-500/15 text-sky-700 dark:text-sky-300 font-medium'
                    : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-[#151c27] text-slate-700 dark:text-slate-300'
                }`}
              >
                <input
                  type="checkbox"
                  checked={Boolean(ruleConstraints[key])}
                  onChange={(e) => updateRuleConstraint({ [key]: e.target.checked })}
                  className="accent-sky-500"
                />
                <span>{label}</span>
              </label>
            ))}
          </div>

          {draft.players >= 3 && (
            <div className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Équipes (optionnel)
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">
                    Les alliés d’une même équipe ne se capturent pas, ne se mettent pas en échec et gagnent ensemble.
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    updateRuleConstraint({
                      teamAssignments: undefined,
                      teamSharedElimination: false,
                    })
                  }
                  className="px-2.5 py-1 rounded-lg border border-slate-300 dark:border-slate-700 text-[11px] text-slate-600 dark:text-slate-300 hover:border-sky-500"
                >
                  Chacun pour soi
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                {activeSides.map((s) => {
                  const assigned = ruleConstraints.teamAssignments?.[s] || 0;
                  const maxTeams = Math.min(3, Math.max(2, Math.floor(activeSides.length / 2) + 1));
                  const teamNums = Array.from({ length: maxTeams }, (_, i) => i + 1);
                  return (
                    <div
                      key={s}
                      className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#151c27] text-xs"
                    >
                      <span className="font-semibold text-slate-800 dark:text-slate-200">
                        {SIDE_LABELS[s]}
                      </span>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => {
                            const next = { ...(ruleConstraints.teamAssignments || {}) };
                            delete next[s];
                            updateRuleConstraint({
                              teamAssignments: Object.keys(next).length > 0 ? next : undefined,
                            });
                          }}
                          className={`px-2 py-1 rounded text-[11px] font-medium border ${
                            assigned === 0
                              ? 'border-sky-500 bg-sky-500/20 text-sky-400'
                              : 'border-slate-200 dark:border-slate-700 text-slate-500'
                          }`}
                        >
                          Solo
                        </button>
                        {teamNums.map((tNum) => (
                          <button
                            key={tNum}
                            type="button"
                            onClick={() =>
                              updateRuleConstraint({
                                teamAssignments: {
                                  ...(ruleConstraints.teamAssignments || {}),
                                  [s]: tNum,
                                },
                              })
                            }
                            className={`px-2 py-1 rounded text-[11px] font-semibold border ${
                              assigned === tNum
                                ? 'border-emerald-500 bg-emerald-500/20 text-emerald-400'
                                : 'border-slate-200 dark:border-slate-700 text-slate-500'
                            }`}
                          >
                            Éq.{tNum}
                          </button>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>

              <label className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={Boolean(ruleConstraints.teamSharedElimination)}
                  onChange={(e) =>
                    updateRuleConstraint({ teamSharedElimination: e.target.checked })
                  }
                  className="accent-sky-500"
                />
                <span>
                  Défaite d’équipe partagée (si un allié est mat ou éliminé, toute son équipe perd immédiatement)
                </span>
              </label>
            </div>
          )}

          {/* Constructeur de règle conditionnelle de capture */}
          <div className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-2.5">
            <div className="text-xs font-semibold text-slate-700 dark:text-slate-300">
              Règles de capture entre pièces (avec ou sans case spéciale ✦)
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center">
              <select
                value={capAttacker}
                onChange={(e) => setCapAttacker(e.target.value)}
                className="sm:col-span-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#151c27] px-2.5 py-2 text-xs"
              >
                <option value="all">Toutes les pièces</option>
                <option value="custom">Pièces personnalisées</option>
                <option value="builtin:P">Pion</option>
                <option value="builtin:N">Cavalier</option>
                <option value="builtin:B">Fou</option>
                <option value="builtin:R">Tour</option>
                <option value="builtin:Q">Dame</option>
                <option value="builtin:K">Roi</option>
                {pieces.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.symbol} {p.name}
                  </option>
                ))}
              </select>

              <select
                value={capCondition}
                onChange={(e) =>
                  setCapCondition(e.target.value as CaptureRestrictionCondition)
                }
                className="sm:col-span-5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#151c27] px-2.5 py-2 text-xs"
              >
                <option value="attacker_on_special">
                  ne capture que si l’attaquant est sur ✦
                </option>
                <option value="target_on_special">
                  ne capture que si la cible est sur ✦
                </option>
                <option value="either_on_special">
                  ne capture que si l’un des deux est sur ✦
                </option>
                <option value="never">ne peut jamais capturer</option>
                <option value="target_not_on_special">
                  ne peut pas capturer si la cible est sur ✦
                </option>
                <option value="attacker_not_on_special">
                  ne peut pas capturer depuis une case ✦
                </option>
              </select>

              <select
                value={capTarget}
                onChange={(e) => setCapTarget(e.target.value)}
                className="sm:col-span-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#151c27] px-2.5 py-2 text-xs"
              >
                <option value="all">Toutes</option>
                <option value="custom">Personnalisées</option>
                <option value="builtin:P">Pion</option>
                <option value="builtin:N">Cavalier</option>
                <option value="builtin:B">Fou</option>
                <option value="builtin:R">Tour</option>
                <option value="builtin:Q">Dame</option>
                <option value="builtin:K">Roi</option>
                {pieces.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.symbol} {p.name}
                  </option>
                ))}
              </select>

              <button
                type="button"
                onClick={handleAddCaptureRestriction}
                className="sm:col-span-2 inline-flex items-center justify-center gap-1 px-3 py-2 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 font-semibold text-xs min-h-[38px]"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Ajouter</span>
              </button>
            </div>

            {(ruleConstraints.captureRestrictions?.length || 0) > 0 && (
              <div className="space-y-1.5 pt-1">
                {ruleConstraints.captureRestrictions!.map((rule) => (
                  <div
                    key={rule.id}
                    className="flex items-center justify-between gap-2 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#151c27] text-xs"
                  >
                    <span className="text-slate-700 dark:text-slate-200">
                      {formatCaptureRestrictionLabel(rule, pieces)}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleRemoveCaptureRestriction(rule.id)}
                      className="p-1 rounded text-rose-400 hover:bg-rose-500/15"
                      title="Supprimer cette règle"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Retour en direct du moteur sur les règles comprises */}
        {(compiledRules.activeRules.length > 0 ||
          compiledRules.unrecognizedSentences.length > 0 ||
          draft.rules.trim().length > 0) && (
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#111823] p-4 space-y-2.5">
            {compiledRules.activeRules.length > 0 && (
              <div className="space-y-1.5">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>
                    Règles comprises et appliquées par le moteur ({compiledRules.activeRules.length})
                  </span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {compiledRules.activeRules.map((badge, idx) => (
                    <span
                      key={idx}
                      className="px-2.5 py-1 rounded-md text-xs bg-emerald-500/10 border border-emerald-500/30 text-emerald-700 dark:text-emerald-300"
                    >
                      {badge.label}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {draft.rules.trim().length > 0 && compiledRules.unrecognizedSentences.length === 0 && (
              <div className="flex items-center gap-1.5 text-xs text-emerald-600 dark:text-emerald-400">
                <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                <span>Toutes les phrases du champ texte sont reconnues par le moteur.</span>
              </div>
            )}

            {compiledRules.unrecognizedSentences.length > 0 && (
              <div className="rounded-lg border border-amber-500/35 bg-amber-500/10 p-3 space-y-1">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-amber-600 dark:text-amber-300">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  <span>Phrases non reconnues automatiquement par le moteur :</span>
                </div>
                <ul className="list-disc list-inside text-xs text-amber-700 dark:text-amber-200/90 space-y-0.5">
                  {compiledRules.unrecognizedSentences.map((s, idx) => (
                    <li key={idx}>« {s} »</li>
                  ))}
                </ul>
                <p className="text-[11px] text-amber-600/90 dark:text-amber-300/80">
                  Le moteur n’invente pas de règle ambiguë pour éviter les bugs. Exemples reconnus : « Aucune pièce, sauf le Roi, n’a le droit de reculer », « Les fous ne peuvent manger que les pions », « Un pion ne peut pas être mangé par un cavalier », « Les cavaliers ne peuvent pas sauter », « Les fous ne vont que sur les cases noires », « Les pièces défendues ne peuvent pas être capturées », « Échecs atomiques », « Premier qui fait échec gagne », « Le pat fait gagner ».
                </p>
              </div>
            )}
          </div>
        )}
      </CollapsibleSection>

      {/* 5. Mini-plateau de configuration des pièces */}
      <CollapsibleSection
        title="5. Position de départ (Mini-plateau)"
        subtitle="Placement initial des camps, test direct des déplacements et vérification des directions"
        badge={`${Object.keys(draft.setup || {}).length} pièce${Object.keys(draft.setup || {}).length > 1 ? 's' : ''}`}
        icon={<LayoutGrid className="w-4 h-4 text-sky-400" />}
        bodyClassName="p-4 sm:p-5 border-t border-slate-200 dark:border-slate-800 space-y-4"
      >
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5">
          <div className="inline-flex rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-100 dark:bg-[#0f151f] p-1 self-start">
            <button
              type="button"
              onClick={() => setBoardInteractMode('setup')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors min-h-[36px] ${
                boardInteractMode === 'setup'
                  ? 'bg-sky-500 text-slate-950 shadow-sm'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              Placer les pièces
            </button>
            <button
              type="button"
              onClick={() => {
                setTestState(buildTestGameState());
                setTestSelectedSq(null);
                setTestStatusMsg(null);
                setBoardInteractMode('test');
              }}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors min-h-[36px] inline-flex items-center gap-1.5 ${
                boardInteractMode === 'test'
                  ? 'bg-emerald-500 text-slate-950 shadow-sm'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Play className="w-3.5 h-3.5" />
              <span>Tester les coups</span>
            </button>
          </div>

          {boardInteractMode === 'setup' ? (
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={handleResetStandardSetup}
                className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium min-h-[40px]"
              >
                Position par défaut
              </button>
              <button
                type="button"
                onClick={() => onChangeDraft({ ...draft, setup: {} })}
                className="px-3 py-2 rounded-lg border border-rose-500/40 text-rose-400 text-xs font-medium min-h-[40px]"
              >
                Vider
              </button>
            </div>
          ) : (
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setTestFreeTurn((v) => !v)}
                className={`px-3 py-1.5 rounded-lg border text-xs font-semibold min-h-[38px] ${
                  testFreeTurn
                    ? 'border-emerald-500/50 bg-emerald-500/15 text-emerald-600 dark:text-emerald-300'
                    : 'border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                }`}
              >
                {testFreeTurn ? 'Trait libre (tous camps)' : 'Tour par tour strict'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setTestState(buildTestGameState());
                  setTestSelectedSq(null);
                  setTestStatusMsg('Plateau de test réinitialisé.');
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium min-h-[38px]"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Réinitialiser</span>
              </button>
            </div>
          )}
        </div>

        <p className="text-xs text-slate-500 dark:text-slate-400">
          {boardInteractMode === 'setup'
            ? 'Sélectionnez un camp et une pièce dans le bac, puis touchez une case pour placer (ou touchez une pièce posée pour la retirer).'
            : 'Cliquez sur n’importe quelle pièce pour visualiser ses coups légaux, captures, pouvoirs et déclencheurs de règles directement sur l’échiquier.'}
        </p>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Bac des camps et pièces */}
          <div className="lg:col-span-5 space-y-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0f151f] p-3.5">
            <div>
              <div className="text-xs font-medium text-slate-500 dark:text-slate-400 mb-2">
                Camp à placer
              </div>
              <div className="flex flex-wrap gap-1.5">
                {activeSides.map((s) => {
                  const dirArrow = formatDirArrow(
                    getForwardDirection({ forwardDirections: inferredForwardDirs }, s)
                  );
                  return (
                    <button
                      key={s}
                      type="button"
                      onClick={() => setSetupSide(s)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors min-h-[38px] inline-flex items-center gap-1.5 ${
                        setupSide === s
                          ? 'bg-sky-500 text-slate-950 border-sky-400'
                          : 'bg-white dark:bg-[#151c27] border-slate-300 dark:border-slate-700'
                      }`}
                    >
                      <span>{SIDE_LABELS[s]}</span>
                      <span className="opacity-75 font-mono-num">{dirArrow}</span>
                    </button>
                  );
                })}
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1.5">
                Sens de progression détecté pour {SIDE_LABELS[setupSide]} :{' '}
                <span className="font-bold text-sky-400">
                  {formatDirArrow(inferredForwardDirs[setupSide])}
                </span>
              </div>
            </div>

            <div>
              <div className="text-xs font-medium text-slate-500 dark:text-slate-400 mb-2">
                Pièces classiques
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                {CLASSIC_PIECES.map((cp) => (
                  <button
                    key={cp.id}
                    type="button"
                    onClick={() => setSelectedTrayPiece(cp.id)}
                    className={`flex items-center justify-center gap-1.5 px-2 py-2 rounded-lg border text-sm min-h-[44px] ${
                      selectedTrayPiece === cp.id
                        ? 'border-sky-500 bg-sky-500/15 font-semibold'
                        : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-[#151c27]'
                    }`}
                  >
                    <span className="w-6 h-6 shrink-0 flex items-center justify-center">
                      <ChessPieceArtwork
                        pieceId={cp.id}
                        symbol={cp.symbolWhite}
                        side={setupSide}
                        texture={settings.pieceTexture}
                        mode="board"
                      />
                    </span>
                    <span className="text-xs truncate">{cp.name}</span>
                  </button>
                ))}
              </div>
            </div>

            {pieces.length > 0 && (
              <div>
                <div className="text-xs font-medium text-slate-500 dark:text-slate-400 mb-2 flex items-center gap-1">
                  <Sparkles className="w-3.5 h-3.5 text-amber-400" />
                  <span>Pièces inventées & bibliothèque</span>
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  {pieces.map((cp) => (
                    <button
                      key={cp.id}
                      type="button"
                      onClick={() => {
                        setSelectedTrayPiece(cp.id);
                        if (!draft.pieces.includes(cp.id)) {
                          toggleCustomPiece(cp.id);
                        }
                      }}
                      className={`flex items-center gap-2 px-2.5 py-2 rounded-lg border text-xs min-h-[44px] ${
                        selectedTrayPiece === cp.id
                          ? 'border-sky-500 bg-sky-500/15 font-semibold'
                          : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-[#151c27]'
                      }`}
                    >
                      <span className="w-6 h-6 shrink-0 flex items-center justify-center">
                        <ChessPieceArtwork
                          pieceId={cp.id}
                          symbol={cp.symbol}
                          side={setupSide}
                          texture={settings.pieceTexture === 'plain' ? cp.texture : settings.pieceTexture}
                          lightColor={cp.light}
                          darkColor={cp.dark}
                          mode="board"
                        />
                      </span>
                      <span className="truncate">{cp.name}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Échiquier de placement / test */}
          <div className="lg:col-span-7 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-100/60 dark:bg-[#0d121a] p-3 space-y-2.5">
            {boardInteractMode === 'test' && testState && (
              <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-white/80 dark:bg-[#131b27] text-xs">
                <div className="font-semibold text-slate-700 dark:text-slate-200">
                  {testState.winner
                    ? `Fin : ${testState.endReason || 'terminé'}`
                    : `Trait : ${SIDE_LABELS[getCurrentTurnSide(testState)]} · ${testState.moveHistory.length} coup${testState.moveHistory.length > 1 ? 's' : ''}`}
                </div>
                {testSelectedSq !== null && (
                  <div className="text-slate-500 dark:text-slate-400 font-mono-num">
                    {testMoveComputation.legalTargets.length} dépl. ·{' '}
                    {testMoveComputation.captureTargets.length} capt.
                    {testMoveComputation.powerTargets.length > 0
                      ? ` · ${testMoveComputation.powerTargets.length} pouv.`
                      : ''}
                  </div>
                )}
              </div>
            )}
            <ChessBoard
              board={boardInteractMode === 'test' && testState ? testState.board : draft.board}
              pieces={boardInteractMode === 'test' && testState ? testState.pieces : undefined}
              setupMap={boardInteractMode === 'setup' ? draft.setup : undefined}
              customPieces={pieces}
              settings={settings}
              selectedSquare={boardInteractMode === 'test' ? testSelectedSq : null}
              legalTargets={boardInteractMode === 'test' ? testMoveComputation.legalTargets : []}
              captureTargets={boardInteractMode === 'test' ? testMoveComputation.captureTargets : []}
              powerTargets={boardInteractMode === 'test' ? testMoveComputation.powerTargets : []}
              lastMove={boardInteractMode === 'test' && testState ? testState.lastMove : undefined}
              inCheckSquares={
                boardInteractMode === 'test' && testState
                  ? Object.entries(testState.pieces)
                      .filter(
                        ([, p]) =>
                          testState.inCheckSides.includes(p.side) &&
                          (p.pieceId === 'builtin:K' || pieces.find((cp) => cp.id === p.pieceId)?.moves.king)
                      )
                      .map(([k]) => Number(k))
                  : []
              }
              onCellClick={handleSetupCellClick}
            />
            {boardInteractMode === 'test' && testStatusMsg && (
              <div className="px-3 py-1.5 rounded-lg bg-sky-500/10 border border-sky-500/25 text-xs text-sky-700 dark:text-sky-300">
                {testStatusMsg}
              </div>
            )}
          </div>
        </div>
      </CollapsibleSection>
      </div>

      {/* Barre finale */}
      <div className="flex flex-wrap justify-end gap-3">
        <button
          type="button"
          onClick={handleTestPlay}
          className="inline-flex items-center gap-2 px-5 py-3 rounded-xl border border-emerald-500/40 bg-emerald-500/15 text-emerald-600 dark:text-emerald-300 font-semibold text-sm min-h-[48px]"
        >
          <Play className="w-4 h-4" />
          <span>Tester en partie</span>
        </button>
        <button
          type="button"
          onClick={handleSave}
          className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 font-bold text-sm min-h-[48px]"
        >
          <Save className="w-4 h-4" />
          <span>Enregistrer la variante</span>
        </button>
      </div>
      </>
      )}
    </div>
  );
};
