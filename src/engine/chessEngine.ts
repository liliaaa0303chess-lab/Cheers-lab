import type {
  BoardConfig,
  PieceDef,
  PlacedPieceRef,
  PlayerSide,
  SpecialPowerType,
  Variant,
} from '../types/chess.ts';
import {
  areSidesAllied,
  canPieceCaptureTarget,
  compileVariantRules,
  doesPieceMatchFilter,
  doesSquareMatchLocationZone,
  formatTeamLabel,
  getRemainingTeamGroups,
  getTeamSides,
  isPieceBackwardCaptureForbidden,
  isPieceBackwardForbidden,
  isPieceSidewaysForbidden,
  isSpecialEntryAllowed,
  isSquareColorAllowed,
  parsePieceTextConfig,
  resolveDynamicSpecialEffect,
  rotateVisualDirToGrid,
  type CompiledVariantRules,
} from './ruleParser.ts';

export const PLAYER_SIDES: PlayerSide[] = ['white', 'black', 'red', 'blue', 'green', 'gold'];

export const SIDE_LABELS: Record<PlayerSide, string> = {
  white: 'Blancs',
  black: 'Noirs',
  red: 'Rouges',
  blue: 'Bleus',
  green: 'Verts',
  gold: 'Or',
};

export interface BoardPieceInstance {
  uid: string;
  pieceId: string; // e.g. 'builtin:P' or custom id
  side: PlayerSide;
  hasMoved: boolean;
  shielded: boolean;
  invisibleTurns: number;
  frozenTurns: number;
  powerUsesLeft: number;
  capturesMade?: number;
  grantedMoveIds?: string[];
  forcedImmobile?: boolean;
}

export interface LegalMove {
  from: number;
  to: number;
  captureIndex?: number;
  isCastle?: 'kingside' | 'queenside';
  castleRookFrom?: number;
  castleRookTo?: number;
  isEnPassant?: boolean;
  isDrop?: boolean;
  dropPieceId?: string;
  promotionPieceId?: string;
  isPower?: SpecialPowerType;
  powerTarget?: number;
  isRifleCapture?: boolean;
  isSwap?: boolean;
  description?: string;
}

export interface CapturedPieceEntry {
  pieceId: string;
  victimSide: PlayerSide;
}

export interface GameState {
  variant: Variant;
  board: BoardConfig;
  pieces: Record<number, BoardPieceInstance>;
  activeSides: PlayerSide[];
  eliminatedSides: PlayerSide[];
  turnIndex: number;
  actionsRemaining: number;
  bonusActionGrantedThisTurn: boolean;
  halfMoveClock: number;
  fullMoveNumber: number;
  enPassantTarget: number | null; // square index that can be captured en passant
  enPassantVictim: number | null;
  lastCaptureSquare?: number | null;
  capturesCount: Record<PlayerSide, number>;
  checksDelivered: Record<PlayerSide, number>;
  capturedReserve: Record<PlayerSide, string[]>;
  capturedPieces: Record<PlayerSide, CapturedPieceEntry[]>;
  lastMove: { from: number; to: number; description?: string } | null;
  moveHistory: string[];
  winner: PlayerSide | 'draw' | null;
  winningTeam?: PlayerSide[] | null;
  endReason: string | null;
  inCheckSides: PlayerSide[];
  customPieceMap: Record<string, PieceDef>;
  compiledRules: CompiledVariantRules;
  forwardDirections: Record<PlayerSide, [number, number]>;
}

const BUILTIN_MAP: Record<string, { name: string; symbolWhite: string; symbolBlack: string; value: number; isKing?: boolean }> = {
  'builtin:K': { name: 'Roi', symbolWhite: '♚', symbolBlack: '♚', value: 20000, isKing: true },
  'builtin:Q': { name: 'Dame', symbolWhite: '♛', symbolBlack: '♛', value: 900 },
  'builtin:R': { name: 'Tour', symbolWhite: '♜', symbolBlack: '♜', value: 500 },
  'builtin:B': { name: 'Fou', symbolWhite: '♝', symbolBlack: '♝', value: 330 },
  'builtin:N': { name: 'Cavalier', symbolWhite: '♞', symbolBlack: '♞', value: 320 },
  'builtin:P': { name: 'Pion', symbolWhite: '♟', symbolBlack: '♟', value: 100 },
};

const UNICODE_TO_BUILTIN: Record<string, string> = {
  '♔': 'builtin:K', '♚': 'builtin:K',
  '♕': 'builtin:Q', '♛': 'builtin:Q',
  '♖': 'builtin:R', '♜': 'builtin:R',
  '♗': 'builtin:B', '♝': 'builtin:B',
  '♘': 'builtin:N', '♞': 'builtin:N',
  '♙': 'builtin:P', '♟': 'builtin:P',
};

export function normalizePieceRef(raw: string): PlacedPieceRef {
  const match = raw.match(/^(.*)\|(white|black|red|blue|green|gold)$/);
  const side: PlayerSide = (match ? match[2] : 'white') as PlayerSide;
  let pieceId = match ? match[1] : raw;
  if (pieceId.startsWith('builtin:') && UNICODE_TO_BUILTIN[pieceId.slice(8)]) {
    pieceId = UNICODE_TO_BUILTIN[pieceId.slice(8)];
  } else if (UNICODE_TO_BUILTIN[pieceId]) {
    pieceId = UNICODE_TO_BUILTIN[pieceId];
  }
  return { pieceId, side };
}

export function getPieceDisplaySymbol(
  pieceId: string,
  side: PlayerSide,
  customPieceMap: Record<string, PieceDef>
): string {
  const builtin = BUILTIN_MAP[pieceId];
  if (builtin) {
    return side === 'white' ? builtin.symbolWhite : builtin.symbolBlack;
  }
  if (pieceId.startsWith('builtin:') && pieceId.length > 8) {
    return pieceId.slice(8);
  }
  return customPieceMap[pieceId]?.symbol || '★';
}

export function getPieceName(pieceId: string, customPieceMap: Record<string, PieceDef>): string {
  if (BUILTIN_MAP[pieceId]) return BUILTIN_MAP[pieceId].name;
  return customPieceMap[pieceId]?.name || 'Pièce personnalisée';
}

export function isKingPiece(pieceId: string, customPieceMap: Record<string, PieceDef>): boolean {
  if (pieceId === 'builtin:K') return true;
  const def = customPieceMap[pieceId];
  return Boolean(def?.moves?.king && !def.moves.rook && !def.moves.bishop && !def.moves.knight);
}

export function getPieceValue(pieceId: string, customPieceMap: Record<string, PieceDef>): number {
  if (BUILTIN_MAP[pieceId]) return BUILTIN_MAP[pieceId].value;
  const def = customPieceMap[pieceId];
  if (!def) return 300;
  let v = 120;
  if (def.moves.rook) v += 480;
  if (def.moves.bishop) v += 340;
  if (def.moves.knight) v += 310;
  if (def.moves.king) v += 250;
  if (def.moves.pawn) v += 100;
  if (def.powerType && def.powerType !== 'none') v += 160;
  return v;
}

export function makeDefaultBoard(rows = 8, cols = 8): BoardConfig {
  return {
    rows,
    cols,
    cells: Array(rows * cols).fill(1),
    blocked: [],
    special: [],
    specialEffectType: 'none',
    specialEffect: '',
    texture: 'plain',
    light: '#dce5ef',
    dark: '#788ba2',
    rotation: 0,
  };
}

export function makeStandardSetup(): Record<number, string> {
  const setup: Record<number, string> = {};
  const backRank = ['builtin:R', 'builtin:N', 'builtin:B', 'builtin:Q', 'builtin:K', 'builtin:B', 'builtin:N', 'builtin:R'];
  for (let c = 0; c < 8; c++) {
    setup[c] = `${backRank[c]}|black`;
    setup[8 + c] = 'builtin:P|black';
    setup[48 + c] = 'builtin:P|white';
    setup[56 + c] = `${backRank[c]}|white`;
  }
  return setup;
}

export function createInitialGameState(
  variant: Variant,
  allCustomPieces: PieceDef[] = []
): GameState {
  const customPieceMap: Record<string, PieceDef> = {};
  for (const p of variant.customPieceDefs || []) {
    customPieceMap[p.id] = p;
  }
  for (const p of allCustomPieces) {
    if (!customPieceMap[p.id]) customPieceMap[p.id] = p;
  }

  const pieces: Record<number, BoardPieceInstance> = {};
  let uidCounter = 1;
  const presentSides = new Set<PlayerSide>();

  for (const [key, raw] of Object.entries(variant.setup || {})) {
    const idx = Number(key);
    if (
      !Number.isInteger(idx) ||
      idx < 0 ||
      idx >= variant.board.rows * variant.board.cols ||
      variant.board.cells[idx] === 0 ||
      variant.board.blocked?.includes(idx)
    ) {
      continue;
    }
    const { pieceId, side } = normalizePieceRef(raw);
    const def = customPieceMap[pieceId];
    pieces[idx] = {
      uid: `p_${uidCounter++}`,
      pieceId,
      side,
      hasMoved: false,
      shielded: false,
      invisibleTurns: 0,
      frozenTurns: 0,
      powerUsesLeft: def ? (def.limits > 0 ? def.limits : def.powerType !== 'none' ? 3 : 0) : 0,
    };
    presentSides.add(side);
  }

  const compiledRules = compileVariantRules(variant, allCustomPieces);
  const requestedCount = Math.max(2, Math.min(6, variant.players || 2));
  const activeSides =
    presentSides.size >= 2
      ? [...compiledRules.turnOrderSides].filter((s) => presentSides.has(s))
      : [...compiledRules.turnOrderSides].slice(0, requestedCount);
  // Ensure any side present on board is included
  for (const s of presentSides) {
    if (!activeSides.includes(s)) activeSides.push(s);
  }

  const forwardDirections = inferSideForwardDirections(
    pieces,
    variant.board,
    customPieceMap,
    compiledRules
  );

  const zeroCounters = (): Record<PlayerSide, number> => ({
    white: 0,
    black: 0,
    red: 0,
    blue: 0,
    green: 0,
    gold: 0,
  });

  const state: GameState = {
    variant,
    board: variant.board,
    pieces,
    activeSides,
    eliminatedSides: [],
    turnIndex: 0,
    actionsRemaining: compiledRules.progressiveActions
      ? 1
      : Math.max(1, compiledRules.actionsPerTurnOverride || variant.actions || 1),
    bonusActionGrantedThisTurn: false,
    halfMoveClock: 0,
    fullMoveNumber: 1,
    enPassantTarget: null,
    enPassantVictim: null,
    lastCaptureSquare: null,
    capturesCount: zeroCounters(),
    checksDelivered: zeroCounters(),
    capturedReserve: {
      white: [],
      black: [],
      red: [],
      blue: [],
      green: [],
      gold: [],
    },
    capturedPieces: {
      white: [],
      black: [],
      red: [],
      blue: [],
      green: [],
      gold: [],
    },
    lastMove: null,
    moveHistory: [],
    winner: null,
    winningTeam: null,
    endReason: null,
    inCheckSides: [],
    customPieceMap,
    compiledRules,
    forwardDirections,
  };

  state.inCheckSides = compiledRules.noCheckRestriction ? [] : computeInCheckSides(state);
  return state;
}

export function cloneGameState(state: GameState): GameState {
  const pieces: Record<number, BoardPieceInstance> = {};
  for (const [k, v] of Object.entries(state.pieces)) {
    pieces[Number(k)] = {
      ...v,
      grantedMoveIds: v.grantedMoveIds ? [...v.grantedMoveIds] : undefined,
    };
  }
  return {
    ...state,
    pieces,
    activeSides: [...state.activeSides],
    eliminatedSides: [...state.eliminatedSides],
    winningTeam: state.winningTeam ? [...state.winningTeam] : null,
    capturesCount: { ...state.capturesCount },
    checksDelivered: { ...(state.checksDelivered || { white: 0, black: 0, red: 0, blue: 0, green: 0, gold: 0 }) },
    capturedReserve: {
      white: [...(state.capturedReserve?.white || [])],
      black: [...(state.capturedReserve?.black || [])],
      red: [...(state.capturedReserve?.red || [])],
      blue: [...(state.capturedReserve?.blue || [])],
      green: [...(state.capturedReserve?.green || [])],
      gold: [...(state.capturedReserve?.gold || [])],
    },
    capturedPieces: {
      white: (state.capturedPieces?.white || []).map((c) => ({ ...c })),
      black: (state.capturedPieces?.black || []).map((c) => ({ ...c })),
      red: (state.capturedPieces?.red || []).map((c) => ({ ...c })),
      blue: (state.capturedPieces?.blue || []).map((c) => ({ ...c })),
      green: (state.capturedPieces?.green || []).map((c) => ({ ...c })),
      gold: (state.capturedPieces?.gold || []).map((c) => ({ ...c })),
    },
    moveHistory: [...state.moveHistory],
    inCheckSides: [...state.inCheckSides],
    lastMove: state.lastMove ? { ...state.lastMove } : null,
    forwardDirections: state.forwardDirections
      ? {
          white: [...state.forwardDirections.white] as [number, number],
          black: [...state.forwardDirections.black] as [number, number],
          red: [...state.forwardDirections.red] as [number, number],
          blue: [...state.forwardDirections.blue] as [number, number],
          green: [...state.forwardDirections.green] as [number, number],
          gold: [...state.forwardDirections.gold] as [number, number],
        }
      : { ...DEFAULT_FORWARD_DIRECTIONS },
  };
}

function getStateRules(state: GameState): CompiledVariantRules {
  if (state.compiledRules) return state.compiledRules;
  return compileVariantRules(state.variant, Object.values(state.customPieceMap || {}));
}

export function getCurrentTurnSide(state: GameState): PlayerSide {
  return state.activeSides[state.turnIndex % state.activeSides.length] || 'white';
}

export function isCellPlayable(board: BoardConfig, index: number): boolean {
  if (index < 0 || index >= board.rows * board.cols) return false;
  if (board.cells[index] === 0) return false;
  if (board.blocked?.includes(index)) return false;
  return true;
}

export function isStandardChessCompatible(
  variant: Variant,
  extraCustomPieces: PieceDef[] = []
): boolean {
  if (variant.players !== 2) return false;
  if ((variant.actions || 1) !== 1) return false;
  if (variant.board.rows !== 8 || variant.board.cols !== 8) return false;
  if (variant.board.cells.some((c) => c === 0)) return false;
  if ((variant.board.blocked?.length || 0) > 0) return false;
  if ((variant.board.special?.length || 0) > 0) return false;
  if (variant.victoryType && variant.victoryType !== 'checkmate_or_king') return false;
  for (const val of Object.values(variant.setup || {})) {
    const { pieceId, side } = normalizePieceRef(val);
    if (!BUILTIN_MAP[pieceId]) return false;
    if (side !== 'white' && side !== 'black') return false;
  }
  const compiled = compileVariantRules(variant, extraCustomPieces);
  if (compiled.hasAnyCustomEnforcement) return false;
  return true;
}

export function toFen(state: GameState): string | null {
  if (!isStandardChessCompatible(state.variant)) return null;
  const wf = getForwardDirection(state, 'white');
  const bf = getForwardDirection(state, 'black');
  if (wf[0] !== -1 || wf[1] !== 0 || bf[0] !== 1 || bf[1] !== 0) return null;
  const charMap: Record<string, string> = {
    'builtin:K': 'k',
    'builtin:Q': 'q',
    'builtin:R': 'r',
    'builtin:B': 'b',
    'builtin:N': 'n',
    'builtin:P': 'p',
  };
  const ranks: string[] = [];
  for (let r = 0; r < 8; r++) {
    let empty = 0;
    let rowStr = '';
    for (let c = 0; c < 8; c++) {
      const p = state.pieces[r * 8 + c];
      if (!p) {
        empty++;
      } else {
        if (empty > 0) {
          rowStr += String(empty);
          empty = 0;
        }
        const ch = charMap[p.pieceId] || 'p';
        rowStr += p.side === 'white' ? ch.toUpperCase() : ch;
      }
    }
    if (empty > 0) rowStr += String(empty);
    ranks.push(rowStr);
  }
  const turn = getCurrentTurnSide(state) === 'white' ? 'w' : 'b';

  // Castling availability
  let castling = '';
  const wk = state.pieces[60];
  if (wk && wk.pieceId === 'builtin:K' && wk.side === 'white' && !wk.hasMoved) {
    const wrH = state.pieces[63];
    const wrA = state.pieces[56];
    if (wrH && wrH.pieceId === 'builtin:R' && wrH.side === 'white' && !wrH.hasMoved) castling += 'K';
    if (wrA && wrA.pieceId === 'builtin:R' && wrA.side === 'white' && !wrA.hasMoved) castling += 'Q';
  }
  const bk = state.pieces[4];
  if (bk && bk.pieceId === 'builtin:K' && bk.side === 'black' && !bk.hasMoved) {
    const brH = state.pieces[7];
    const brA = state.pieces[0];
    if (brH && brH.pieceId === 'builtin:R' && brH.side === 'black' && !brH.hasMoved) castling += 'k';
    if (brA && brA.pieceId === 'builtin:R' && brA.side === 'black' && !brA.hasMoved) castling += 'q';
  }
  if (!castling) castling = '-';

  let ep = '-';
  if (state.enPassantTarget !== null) {
    const r = Math.floor(state.enPassantTarget / 8);
    const c = state.enPassantTarget % 8;
    ep = String.fromCharCode(97 + c) + String(8 - r);
  }

  return `${ranks.join('/')} ${turn} ${castling} ${ep} ${state.halfMoveClock} ${state.fullMoveNumber}`;
}

export function squareToCoord(index: number, cols: number, rows: number): string {
  const r = Math.floor(index / cols);
  const c = index % cols;
  return `${String.fromCharCode(97 + (c % 26))}${rows - r}`;
}

export function uciToSquare(uciSq: string, cols = 8, rows = 8): number {
  const c = uciSq.charCodeAt(0) - 97;
  const rank = parseInt(uciSq.slice(1), 10);
  const r = rows - rank;
  return r * cols + c;
}

const DEFAULT_FORWARD_DIRECTIONS: Record<PlayerSide, [number, number]> = {
  white: [-1, 0],
  black: [1, 0],
  red: [0, 1],
  blue: [0, -1],
  green: [-1, 0],
  gold: [1, 0],
};

function getPawnFlankOffsets(fdr: number, fdc: number): [number, number][] {
  if (fdr !== 0 && fdc !== 0) {
    return [
      [fdr, 0],
      [0, fdc],
    ];
  }
  return fdr !== 0
    ? [
        [fdr, -1],
        [fdr, 1],
      ]
    : [
        [-1, fdc],
        [1, fdc],
      ];
}

function getPawnBackwardFlankOffsets(fdr: number, fdc: number): [number, number][] {
  if (fdr !== 0 && fdc !== 0) {
    return [
      [-fdr, 0],
      [0, -fdc],
    ];
  }
  return fdr !== 0
    ? [
        [-fdr, -1],
        [-fdr, 1],
      ]
    : [
        [-1, -fdc],
        [1, -fdc],
      ];
}

function getPawnSidewaysOffsets(fdr: number, fdc: number): [number, number][] {
  if (fdr !== 0 && fdc !== 0) {
    return [
      [fdr, -fdc],
      [-fdr, fdc],
    ];
  }
  return fdr !== 0
    ? [
        [0, -1],
        [0, 1],
      ]
    : [
        [-1, 0],
        [1, 0],
      ];
}

function isPawnLikeForOrientation(
  pieceId: string,
  customPieceMap: Record<string, PieceDef>
): boolean {
  if (pieceId === 'builtin:P') return true;
  const def = customPieceMap[pieceId];
  if (!def) return false;
  if (def.moves?.pawn) return true;
  return parsePieceTextConfig(def).berolina;
}

export function inferSideForwardDirections(
  piecesOrSetup:
    | Record<number, { pieceId: string; side: PlayerSide }>
    | Record<number, string>,
  board: BoardConfig,
  customPieceMap: Record<string, PieceDef> = {},
  compiledRules?: CompiledVariantRules
): Record<PlayerSide, [number, number]> {
  const rotation = Number(board.rotation || 0);
  const isDiagonalRotation = (((rotation % 90) + 90) % 90) !== 0;

  const getRotatedDefault = (side: PlayerSide): [number, number] =>
    isDiagonalRotation
      ? rotateVisualDirToGrid(
          DEFAULT_FORWARD_DIRECTIONS[side][0],
          DEFAULT_FORWARD_DIRECTIONS[side][1],
          rotation
        )
      : ([...DEFAULT_FORWARD_DIRECTIONS[side]] as [number, number]);

  const result: Record<PlayerSide, [number, number]> = {
    white: getRotatedDefault('white'),
    black: getRotatedDefault('black'),
    red: getRotatedDefault('red'),
    blue: getRotatedDefault('blue'),
    green: getRotatedDefault('green'),
    gold: getRotatedDefault('gold'),
  };

  const rows = Math.max(2, board.rows || 8);
  const cols = Math.max(2, board.cols || 8);

  const bySide: Partial<
    Record<
      PlayerSide,
      {
        all: { r: number; c: number }[];
        pawns: { r: number; c: number }[];
        back: { r: number; c: number }[];
      }
    >
  > = {};

  for (const [idxStr, val] of Object.entries(piecesOrSetup || {})) {
    const idx = Number(idxStr);
    if (!Number.isInteger(idx) || idx < 0 || idx >= rows * cols) continue;
    const ref: { pieceId: string; side: PlayerSide } | null =
      typeof val === 'string'
        ? normalizePieceRef(val)
        : (val as { pieceId: string; side: PlayerSide } | null);
    if (!ref || !ref.side) continue;
    const r = Math.floor(idx / cols);
    const c = idx % cols;
    const side: PlayerSide = ref.side;
    if (!bySide[side]) {
      bySide[side] = { all: [], pawns: [], back: [] };
    }
    const bucket = bySide[side]!;
    const pt = { r, c };
    bucket.all.push(pt);
    if (isPawnLikeForOrientation(ref.pieceId, customPieceMap)) {
      bucket.pawns.push(pt);
    } else {
      bucket.back.push(pt);
    }
  }

  const presentSides = Object.keys(bySide) as PlayerSide[];
  if (presentSides.length === 0) return result;

  const mean = (pts: { r: number; c: number }[]) => {
    const sum = pts.reduce((acc, p) => ({ r: acc.r + p.r, c: acc.c + p.c }), { r: 0, c: 0 });
    return { r: sum.r / pts.length, c: sum.c / pts.length };
  };

  const countForwardPlayableRoom = (
    pts: { r: number; c: number }[],
    fdr: number,
    fdc: number
  ): { movableCount: number; avgRoom: number } => {
    if (pts.length === 0) return { movableCount: 0, avgRoom: 0 };
    const maxScan = Math.max(rows, cols);
    let movableCount = 0;
    let totalRoom = 0;
    for (const p of pts) {
      let room = 0;
      for (let step = 1; step <= maxScan; step++) {
        const nr = p.r + fdr * step;
        const nc = p.c + fdc * step;
        if (nr < 0 || nr >= rows || nc < 0 || nc >= cols) break;
        const sq = nr * cols + nc;
        if (board.cells?.[sq] === 0 || board.blocked?.includes(sq)) break;
        room++;
      }
      if (room > 0) movableCount++;
      totalRoom += room;
    }
    return { movableCount, avgRoom: totalRoom / pts.length };
  };

  const centerR = (rows - 1) / 2;
  const centerC = (cols - 1) / 2;
  const halfR = Math.max(0.5, centerR);
  const halfC = Math.max(0.5, centerC);
  const CARDINAL_DIRS: [number, number][] = [
    [-1, 0],
    [1, 0],
    [0, 1],
    [0, -1],
  ];
  const DIAGONAL_DIRS: [number, number][] = [
    [-1, -1],
    [1, 1],
    [-1, 1],
    [1, -1],
  ];
  const CANDIDATE_DIRS: [number, number][] = isDiagonalRotation
    ? [...DIAGONAL_DIRS, ...CARDINAL_DIRS]
    : CARDINAL_DIRS;

  for (const side of presentSides) {
    // Priorité 1 : règle textuelle explicite de sens pour ce camp ou son équipe
    const explicitDir = compiledRules?.sideDirectionOverrides?.[side];
    if (explicitDir) {
      result[side] = [explicitDir[0], explicitDir[1]];
      continue;
    }

    const bucket = bySide[side]!;
    const orientTargets = bucket.pawns.length > 0 ? bucket.pawns : bucket.all;

    // Priorité 2 : position des pions par rapport à l'arrière-garde du même camp (vérifiée non bloquée face au bord)
    if (bucket.pawns.length > 0 && bucket.back.length > 0) {
      const pMean = mean(bucket.pawns);
      const bMean = mean(bucket.back);
      const dr = pMean.r - bMean.r;
      const dc = pMean.c - bMean.c;
      const absDr = Math.abs(dr);
      const absDc = Math.abs(dc);
      if (absDr >= 0.35 || absDc >= 0.35) {
        let candidate: [number, number];
        if (
          isDiagonalRotation &&
          absDr >= 0.4 &&
          absDc >= 0.4 &&
          Math.min(absDr, absDc) / Math.max(absDr, absDc) >= 0.5
        ) {
          candidate = [dr >= 0 ? 1 : -1, dc >= 0 ? 1 : -1];
        } else {
          candidate =
            absDr >= absDc
              ? [dr >= 0 ? 1 : -1, 0]
              : [0, dc >= 0 ? 1 : -1];
        }
        const roomCheck = countForwardPlayableRoom(orientTargets, candidate[0], candidate[1]);
        if (roomCheck.movableCount > 0) {
          result[side] = candidate;
          continue;
        }
      }
    }

    // Priorité 3 : évaluation multi-critères pour 2 à 6 joueurs, équipes et plateaux tournés à 45°
    const ownMean = mean(bucket.all);

    const enemyPts: { r: number; c: number }[] = [];
    if (presentSides.length >= 2) {
      for (const other of presentSides) {
        if (other === side) continue;
        if (compiledRules && areSidesAllied(compiledRules, side, other)) continue;
        enemyPts.push(...bySide[other]!.all);
      }
      if (enemyPts.length === 0) {
        for (const other of presentSides) {
          if (other !== side) enemyPts.push(...bySide[other]!.all);
        }
      }
    }

    const enemyMean = enemyPts.length > 0 ? mean(enemyPts) : null;
    const teamPts: { r: number; c: number }[] = [...bucket.all];
    if (compiledRules) {
      for (const ally of getTeamSides(compiledRules, side)) {
        if (ally !== side && bySide[ally]) {
          teamPts.push(...bySide[ally]!.all);
        }
      }
    }
    const hasAlliesOnBoard = teamPts.length > bucket.all.length;
    const teamMean = hasAlliesOnBoard ? mean(teamPts) : ownMean;

    const enemyVec = enemyMean
      ? {
          dr: enemyMean.r - ownMean.r,
          dc: enemyMean.c - ownMean.c,
          len: Math.hypot(enemyMean.r - ownMean.r, enemyMean.c - ownMean.c) || 1,
        }
      : null;
    const teamVec =
      enemyMean && hasAlliesOnBoard
        ? {
            dr: enemyMean.r - teamMean.r,
            dc: enemyMean.c - teamMean.c,
            len: Math.hypot(enemyMean.r - teamMean.r, enemyMean.c - teamMean.c) || 1,
          }
        : null;

    let bestDir: [number, number] = [...result[side]] as [number, number];
    let bestScore = -Infinity;
    const rotDefDir = getRotatedDefault(side);

    for (const [fdr, fdc] of CANDIDATE_DIRS) {
      const { movableCount, avgRoom } = countForwardPlayableRoom(orientTargets, fdr, fdc);
      const movableRatio = movableCount / Math.max(1, orientTargets.length);
      const dirLen = Math.hypot(fdr, fdc) || 1;
      const ufdr = fdr / dirLen;
      const ufdc = fdc / dirLen;

      let score = 0;
      // Empêcher qu'une armée ou ses pions regardent droit dans un mur/bord sans case devant
      if (movableCount === 0) {
        score -= 10000;
      } else {
        score += movableRatio * 75 + avgRoom * 5.5;
      }

      // Orientation vers l'intérieur du plateau (éloignement du bord/coin le plus proche)
      const inwardNorm =
        ((centerR - ownMean.r) / halfR) * ufdr + ((centerC - ownMean.c) / halfC) * ufdc;
      score += inwardNorm * 36;

      // Axe naturel de la formation : une ligne/diagonale large avance perpendiculairement à son front
      let minAlong = Infinity;
      let maxAlong = -Infinity;
      let minPerp = Infinity;
      let maxPerp = -Infinity;
      for (const p of bucket.all) {
        const along = p.r * ufdr + p.c * ufdc;
        const perp = -p.r * ufdc + p.c * ufdr;
        if (along < minAlong) minAlong = along;
        if (along > maxAlong) maxAlong = along;
        if (perp < minPerp) minPerp = perp;
        if (perp > maxPerp) maxPerp = perp;
      }
      const spreadAlong = Math.max(0, maxAlong - minAlong);
      const spreadPerp = Math.max(0, maxPerp - minPerp);
      score += ((spreadPerp - spreadAlong) / Math.max(rows, cols, 1)) * 28;

      // Opposition aux ennemis (camp individuel + équipe)
      if (enemyVec) {
        score += ((enemyVec.dr * ufdr + enemyVec.dc * ufdc) / enemyVec.len) * 24;
      }
      if (teamVec) {
        score += ((teamVec.dr * ufdr + teamVec.dc * ufdc) / teamVec.len) * 14;
      }

      // Légère préférence pour la direction par défaut (tournée selon l'angle) à égalité parfaite
      if (rotDefDir[0] === fdr && rotDefDir[1] === fdc) {
        score += 0.5;
      }

      if (score > bestScore) {
        bestScore = score;
        bestDir = [fdr, fdc];
      }
    }

    result[side] = bestDir;
  }

  return result;
}

export function getForwardDirection(
  state: Pick<GameState, 'forwardDirections'> | null | undefined,
  side: PlayerSide
): [number, number] {
  return state?.forwardDirections?.[side] || DEFAULT_FORWARD_DIRECTIONS[side];
}

export function getPromotionChoicesForState(state: GameState): string[] {
  const rules = getStateRules(state);
  if (rules.disablePromotion) return [];
  if (rules.promoteToPieceId) return [rules.promoteToPieceId];

  const choices = ['builtin:Q', 'builtin:R', 'builtin:B', 'builtin:N'];
  const variantCustomIds = new Set<string>();
  for (const d of state.variant.customPieceDefs || []) {
    if (d?.id) variantCustomIds.add(d.id);
  }
  for (const raw of Object.values(state.variant.setup || {})) {
    if (typeof raw === 'string') {
      const { pieceId } = normalizePieceRef(raw);
      if (!pieceId.startsWith('builtin:')) variantCustomIds.add(pieceId);
    }
  }
  for (const pid of variantCustomIds) {
    if (choices.includes(pid)) continue;
    const def = state.customPieceMap[pid];
    if (!def) continue;
    if (isKingPiece(pid, state.customPieceMap)) continue;
    const isPurePawn =
      Boolean(def.moves?.pawn) &&
      !def.moves?.rook &&
      !def.moves?.bishop &&
      !def.moves?.knight &&
      !def.moves?.king;
    if (isPurePawn) continue;
    choices.push(pid);
  }
  return choices;
}

function isFurthestForwardSquare(
  board: BoardConfig,
  r: number,
  c: number,
  fdr: number,
  fdc: number
): boolean {
  const { rows, cols, cells } = board;
  let nr = r + fdr;
  let nc = c + fdc;
  while (nr >= 0 && nr < rows && nc >= 0 && nc < cols) {
    if (cells[nr * cols + nc] !== 0) return false;
    nr += fdr;
    nc += fdc;
  }
  return true;
}

function getPseudoMovesForPiece(
  state: GameState,
  from: number,
  forAttackCheck = false,
  ignoreVariantRules = false,
  forDefenseCheck = false
): LegalMove[] {
  const piece = state.pieces[from];
  if (!piece || piece.frozenTurns > 0) return [];

  const rules = getStateRules(state);
  const capCount = piece.capturesMade || 0;
  const immobileByCaptureEvo =
    !ignoreVariantRules &&
    !forDefenseCheck &&
    (rules.pieceEvolutionOnCaptures || []).some(
      (evo) =>
        evo.becomeImmobile &&
        capCount >= evo.threshold &&
        doesPieceMatchFilter(piece.pieceId, evo.filter, piece.side)
    );
  const immobileByTurn =
    !ignoreVariantRules &&
    !forDefenseCheck &&
    (rules.timedRules || []).some(
      (tr) =>
        tr.kind === 'global_immobile_until' &&
        state.fullMoveNumber < tr.turnThreshold &&
        doesPieceMatchFilter(piece.pieceId, tr.targetFilter || 'all', piece.side)
    );
  if (
    immobileByCaptureEvo ||
    immobileByTurn ||
    (!ignoreVariantRules && !forDefenseCheck && piece.forcedImmobile) ||
    (!ignoreVariantRules &&
      !forDefenseCheck &&
      rules.immobilePieces.some((f) => doesPieceMatchFilter(piece.pieceId, f, piece.side)))
  ) {
    return [];
  }

  const unlockedBackwardByTurn =
    !ignoreVariantRules &&
    (rules.timedRules || []).some(
      (tr) =>
        tr.kind === 'unlock_backward_after' &&
        state.fullMoveNumber >= tr.turnThreshold &&
        doesPieceMatchFilter(piece.pieceId, tr.targetFilter || 'all', piece.side)
    );
  const enabledJumpByTurn =
    !ignoreVariantRules &&
    (rules.timedRules || []).some(
      (tr) =>
        tr.kind === 'enable_jump_after' &&
        state.fullMoveNumber >= tr.turnThreshold &&
        doesPieceMatchFilter(piece.pieceId, tr.targetFilter || 'all', piece.side)
    );

  const customDef = state.customPieceMap[piece.pieceId];
  const allCustomPieces = Object.values(state.customPieceMap || {});
  const { rows, cols } = state.board;
  const r0 = Math.floor(from / cols);
  const c0 = from % cols;
  const [fdr, fdc] = getForwardDirection(state, piece.side);
  const moves: LegalMove[] = [];

  const jumpForbidden =
    !ignoreVariantRules &&
    !enabledJumpByTurn &&
    rules.forbidJumpPieces.some((f) => doesPieceMatchFilter(piece.pieceId, f, piece.side));

  const globalCanJump =
    !ignoreVariantRules &&
    !jumpForbidden &&
    (enabledJumpByTurn ||
      rules.allCanJump ||
      rules.canJumpPieces.some((f) => doesPieceMatchFilter(piece.pieceId, f, piece.side)));

  const pieceStepCap = !ignoreVariantRules
    ? Object.entries(rules.pieceMaxSteps).reduce((acc, [filter, cap]) => {
        if (cap > 0 && doesPieceMatchFilter(piece.pieceId, filter, piece.side)) {
          return acc > 0 ? Math.min(acc, cap) : cap;
        }
        return acc;
      }, rules.maxStepsPerMove || 0)
    : 0;

  const pieceExpandedRange = !ignoreVariantRules
    ? Object.entries(rules.pieceSlideRange || {}).reduce((acc, [filter, rng]) => {
        if (rng > acc && doesPieceMatchFilter(piece.pieceId, filter, piece.side)) {
          return rng;
        }
        return acc;
      }, 0)
    : 0;

  const isRifleCap =
    !ignoreVariantRules &&
    !forDefenseCheck &&
    (rules.rifleCapturePieces || []).some((f) => doesPieceMatchFilter(piece.pieceId, f, piece.side));

  const isDirectionPermitted = (drFromStart: number, dcFromStart: number, to: number): boolean => {
    if (ignoreVariantRules) return true;
    const absDr = Math.abs(drFromStart);
    const absDc = Math.abs(dcFromStart);
    if (
      absDr > 0 &&
      absDr === absDc &&
      rules.forbidDiagonalPieces.some((f) => doesPieceMatchFilter(piece.pieceId, f, piece.side))
    ) {
      return false;
    }
    if (
      (drFromStart === 0 || dcFromStart === 0) &&
      rules.forbidOrthogonalPieces.some((f) => doesPieceMatchFilter(piece.pieceId, f, piece.side))
    ) {
      return false;
    }
    const dot = drFromStart * fdr + dcFromStart * fdc;
    if (
      dot < 0 &&
      !unlockedBackwardByTurn &&
      isPieceBackwardForbidden(rules, piece.pieceId, from, to, state.board, customDef, piece.side)
    ) {
      return false;
    }
    const { noSideways, strictlyForward } = isPieceSidewaysForbidden(
      rules,
      piece.pieceId,
      customDef,
      piece.side
    );
    if (strictlyForward && dot <= 0) return false;
    if (noSideways && dot === 0) return false;
    return true;
  };

  const isEntryPermitted = (to: number): boolean => {
    if (ignoreVariantRules) return true;
    if (!isSpecialEntryAllowed(rules, state.board, piece.pieceId, to, piece.side)) return false;
    if (!isSquareColorAllowed(rules, piece.pieceId, to, cols, piece.side)) return false;
    if (
      (rules.locationTriggers || []).some(
        (trig) =>
          trig.outcome.kind === 'forbid_entry' &&
          doesPieceMatchFilter(piece.pieceId, trig.pieceFilter, piece.side) &&
          doesSquareMatchLocationZone(trig.zone, to, state.board, piece.side, [fdr, fdc])
      )
    ) {
      return false;
    }
    return true;
  };

  const isTargetSideCapturable = (targetSide: PlayerSide): boolean => {
    const sameSide = targetSide === piece.side;
    const allied = areSidesAllied(rules, piece.side, targetSide);
    if (forDefenseCheck) return ignoreVariantRules ? sameSide : allied;
    if (!allied) return true;
    if (ignoreVariantRules) return false;
    if (sameSide) return rules.allowFriendlyCapture;
    return rules.allowTeammateCapture;
  };

  const canCaptureVictim = (
    victimPieceId: string,
    victimSq: number,
    drFromStart: number,
    dcFromStart: number
  ): boolean => {
    if (ignoreVariantRules || forDefenseCheck) return true;
    const victimPiece = state.pieces[victimSq];
    if (
      victimPiece &&
      areSidesAllied(rules, piece.side, victimPiece.side) &&
      isKingPiece(victimPieceId, state.customPieceMap)
    ) {
      return false;
    }
    const dot = drFromStart * fdr + dcFromStart * fdc;
    const isVictimDefended =
      !forAttackCheck &&
      rules.protectedByAllyUncapturable &&
      victimPiece &&
      !isKingPiece(victimPieceId, state.customPieceMap)
        ? isSquareDefendedByAlly(state, victimSq, victimPiece.side)
        : false;
    const isVictimAdjacentToKing =
      !forAttackCheck &&
      rules.adjacentKingProtected &&
      victimPiece &&
      !isKingPiece(victimPieceId, state.customPieceMap)
        ? isAdjacentToAlliedKing(state, victimSq, victimPiece.side)
        : false;
    const isVictimUnmoved =
      !forAttackCheck &&
      rules.unmovedProtected &&
      victimPiece &&
      !isKingPiece(victimPieceId, state.customPieceMap)
        ? !victimPiece.hasMoved
        : false;

    return canPieceCaptureTarget(
      rules,
      state.board,
      piece.pieceId,
      from,
      victimPieceId,
      victimSq,
      allCustomPieces,
      state.fullMoveNumber,
      {
        attackerValue: getPieceValue(piece.pieceId, state.customPieceMap),
        victimValue: getPieceValue(victimPieceId, state.customPieceMap),
        isVictimDefended,
        isVictimAdjacentToKing,
        isVictimUnmoved,
        lastCaptureSquare: state.lastCaptureSquare ?? null,
        isBackwardMove: dot < 0,
        attackerSide: piece.side,
        victimSide: victimPiece?.side,
      }
    ).allowed;
  };

  const wrapCol = (rawCol: number): number | null => {
    if (rawCol >= 0 && rawCol < cols) return rawCol;
    if (!ignoreVariantRules && rules.wrapHorizontal) {
      return ((rawCol % cols) + cols) % cols;
    }
    return null;
  };

  const addSlide = (dr: number, dc: number, maxSteps: number, canJump = false) => {
    const effectiveCanJump = !jumpForbidden && (canJump || globalCanJump);
    let cappedSteps =
      !ignoreVariantRules && pieceStepCap > 0
        ? Math.min(maxSteps, pieceStepCap)
        : maxSteps;
    if (!ignoreVariantRules && rules.wrapHorizontal && dc !== 0) {
      cappedSteps = Math.min(cappedSteps, Math.max(1, cols - 1));
    }

    for (let step = 1; step <= cappedSteps; step++) {
      const nr = r0 + dr * step;
      if (nr < 0 || nr >= rows) break;
      const nc = wrapCol(c0 + dc * step);
      if (nc === null) break;
      const to = nr * cols + nc;
      if (to === from) break;
      if (state.board.cells[to] === 0 || state.board.blocked?.includes(to)) {
        if (!effectiveCanJump) break;
        continue;
      }
      const dirOk = isDirectionPermitted(dr * step, dc * step, to);
      const specialOk = ignoreVariantRules || isSpecialEntryAllowed(rules, state.board, piece.pieceId, to, piece.side);
      const colorOk = ignoreVariantRules || isSquareColorAllowed(rules, piece.pieceId, to, cols, piece.side);
      const entryOk = specialOk && colorOk;

      const target = state.pieces[to];
      if (!target) {
        if (dirOk && entryOk) {
          moves.push({ from, to });
        } else if (!specialOk && !effectiveCanJump) {
          break;
        }
      } else {
        if (
          dirOk &&
          entryOk &&
          isTargetSideCapturable(target.side) &&
          (forAttackCheck || forDefenseCheck || target.invisibleTurns === 0) &&
          canCaptureVictim(target.pieceId, to, dr * step, dc * step)
        ) {
          moves.push({
            from,
            to,
            captureIndex: to,
            isRifleCapture: isRifleCap ? true : undefined,
          });
        }
        if (!effectiveCanJump) break;
      }
    }
  };

  const addJump = (dr: number, dc: number) => {
    if (
      !ignoreVariantRules &&
      pieceStepCap > 0 &&
      Math.max(Math.abs(dr), Math.abs(dc)) > pieceStepCap
    ) {
      return;
    }
    const nr = r0 + dr;
    if (nr < 0 || nr >= rows) return;
    const nc = wrapCol(c0 + dc);
    if (nc === null) return;
    const to = nr * cols + nc;
    if (to === from) return;
    if (!isCellPlayable(state.board, to)) return;
    if (!isDirectionPermitted(dr, dc, to)) return;
    if (!isEntryPermitted(to)) return;

    const target = state.pieces[to];
    if (!target) {
      moves.push({ from, to });
    } else if (
      isTargetSideCapturable(target.side) &&
      (forAttackCheck || forDefenseCheck || target.invisibleTurns === 0) &&
      canCaptureVictim(target.pieceId, to, dr, dc)
    ) {
      moves.push({
        from,
        to,
        captureIndex: to,
        isRifleCapture: isRifleCap ? true : undefined,
      });
    }
  };

  const maxDim = Math.max(rows, cols);
  const promoId =
    !ignoreVariantRules && rules.disablePromotion
      ? undefined
      : (!ignoreVariantRules && rules.promoteToPieceId) || 'builtin:Q';

  const emitKnightLeaps = () => {
    [[2, 1], [2, -1], [-2, 1], [-2, -1], [1, 2], [1, -2], [-1, 2], [-1, -2]].forEach(([dr, dc]) => {
      if (jumpForbidden) {
        const legR = r0 + (Math.abs(dr) === 2 ? Math.sign(dr) : 0);
        const legC = wrapCol(c0 + (Math.abs(dc) === 2 ? Math.sign(dc) : 0));
        if (legR < 0 || legR >= rows || legC === null) return;
        const legSq = legR * cols + legC;
        if (!isCellPlayable(state.board, legSq) || state.pieces[legSq]) return;
      }
      addJump(dr, dc);
    });
  };

  const emitTemplateMoves = (templateId: string, allowCastle: boolean) => {
    if (templateId === 'builtin:R') {
      [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([dr, dc]) => addSlide(dr, dc, maxDim));
    } else if (templateId === 'builtin:B') {
      [[1, 1], [1, -1], [-1, 1], [-1, -1]].forEach(([dr, dc]) => addSlide(dr, dc, maxDim));
    } else if (templateId === 'builtin:Q') {
      [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]].forEach(([dr, dc]) =>
        addSlide(dr, dc, maxDim)
      );
    } else if (templateId === 'builtin:N') {
      emitKnightLeaps();
    } else if (templateId === 'builtin:K') {
      const kRange = pieceExpandedRange > 1 ? pieceExpandedRange : 1;
      [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]].forEach(([dr, dc]) =>
        kRange > 1 ? addSlide(dr, dc, kRange) : addJump(dr, dc)
      );
      if (allowCastle) {
        // Castling handled below
      }
    } else if (templateId === 'builtin:P') {
      const diagOffsets = getPawnFlankOffsets(fdr, fdc);
      const backwardDiagOffsets = getPawnBackwardFlankOffsets(fdr, fdc);

      const isBerolina = !ignoreVariantRules && rules.berolinaPawns;
      const pawnCanMoveBackward =
        !ignoreVariantRules &&
        (unlockedBackwardByTurn ||
          rules.allowPawnBackward ||
          (rules.allowPawnBackwardSides || []).includes(piece.side));

      if (isBerolina) {
        // Berolina pawn: steps diagonally forward (or backward if allowPawnBackward), captures straight forward
        const activeMoveDiags: [number, number][] =
          pawnCanMoveBackward
            ? [...diagOffsets, ...backwardDiagOffsets]
            : diagOffsets;

        if (!forAttackCheck) {
          for (const [dr, dc] of activeMoveDiags) {
            const r1 = r0 + dr;
            if (r1 < 0 || r1 >= rows) continue;
            const c1 = wrapCol(c0 + dc);
            if (c1 === null) continue;
            const to1 = r1 * cols + c1;
            const isPromo = isFurthestForwardSquare(state.board, r1, c1, fdr, fdc);
            if (
              isCellPlayable(state.board, to1) &&
              !state.pieces[to1] &&
              isDirectionPermitted(dr, dc, to1) &&
              isEntryPermitted(to1)
            ) {
              moves.push({ from, to: to1, promotionPieceId: isPromo ? promoId : undefined });
            }
          }
        }
        const capR = r0 + fdr;
        const capC = wrapCol(c0 + fdc);
        if (capR >= 0 && capR < rows && capC !== null) {
          const to = capR * cols + capC;
          const target = state.pieces[to];
          const isPromo = isFurthestForwardSquare(state.board, capR, capC, fdr, fdc);
          if (isCellPlayable(state.board, to) && isDirectionPermitted(fdr, fdc, to) && isEntryPermitted(to)) {
            if (forAttackCheck || forDefenseCheck) {
              if (!target || canCaptureVictim(target.pieceId, to, fdr, fdc)) {
                if (!rules.noCapturePieces.some((f) => doesPieceMatchFilter(piece.pieceId, f, piece.side))) {
                  moves.push({ from, to, captureIndex: to });
                }
              }
            } else if (
              target &&
              isTargetSideCapturable(target.side) &&
              target.invisibleTurns === 0 &&
              canCaptureVictim(target.pieceId, to, fdr, fdc)
            ) {
              moves.push({
                from,
                to,
                captureIndex: to,
                promotionPieceId: isPromo ? promoId : undefined,
              });
            }
          }
        }
      } else {
        if (!forAttackCheck && !forDefenseCheck) {
          const r1 = r0 + fdr;
          const c1 = wrapCol(c0 + fdc);
          if (r1 >= 0 && r1 < rows && c1 !== null) {
            const to1 = r1 * cols + c1;
            if (isCellPlayable(state.board, to1)) {
              const target1 = state.pieces[to1];
              const isPromo = isFurthestForwardSquare(state.board, r1, c1, fdr, fdc);
              if (!target1 && isDirectionPermitted(fdr, fdc, to1) && isEntryPermitted(to1)) {
                moves.push({
                  from,
                  to: to1,
                  promotionPieceId: isPromo ? promoId : undefined,
                });
                const maxInitial =
                  ignoreVariantRules
                    ? 2
                    : rules.disablePawnDoubleStep || pieceStepCap === 1
                      ? 1
                      : rules.alwaysPawnDoubleStep
                        ? Math.max(2, rules.pawnInitialSteps)
                        : !piece.hasMoved
                          ? Math.max(2, rules.pawnInitialSteps)
                          : 1;
                const effectiveMax = pieceStepCap > 0 ? Math.min(maxInitial, pieceStepCap) : maxInitial;
                for (let step = 2; step <= effectiveMax; step++) {
                  const rN = r0 + fdr * step;
                  const cN = wrapCol(c0 + fdc * step);
                  if (rN < 0 || rN >= rows || cN === null) break;
                  const toN = rN * cols + cN;
                  if (
                    isCellPlayable(state.board, toN) &&
                    !state.pieces[toN] &&
                    isDirectionPermitted(fdr * step, fdc * step, toN) &&
                    isEntryPermitted(toN)
                  ) {
                    const isPromoN = isFurthestForwardSquare(state.board, rN, cN, fdr, fdc);
                    moves.push({
                      from,
                      to: toN,
                      promotionPieceId: isPromoN ? promoId : undefined,
                    });
                  } else {
                    break;
                  }
                }
              } else if (
                !ignoreVariantRules &&
                rules.pawnCaptureForward &&
                target1 &&
                isTargetSideCapturable(target1.side) &&
                target1.invisibleTurns === 0 &&
                isDirectionPermitted(fdr, fdc, to1) &&
                isEntryPermitted(to1) &&
                canCaptureVictim(target1.pieceId, to1, fdr, fdc)
              ) {
                moves.push({
                  from,
                  to: to1,
                  captureIndex: to1,
                  promotionPieceId: isPromo ? promoId : undefined,
                });
              }
            }
          }

          // Backward pawn step when explicitly permitted ("les pions peuvent reculer")
          if (pawnCanMoveBackward) {
            const rb = r0 - fdr;
            const cb = wrapCol(c0 - fdc);
            if (rb >= 0 && rb < rows && cb !== null) {
              const tob = rb * cols + cb;
              if (
                isCellPlayable(state.board, tob) &&
                !state.pieces[tob] &&
                isDirectionPermitted(-fdr, -fdc, tob) &&
                isEntryPermitted(tob)
              ) {
                moves.push({ from, to: tob });
              }
            }
          }
        } else if (!ignoreVariantRules && rules.pawnCaptureForward) {
          const r1 = r0 + fdr;
          const c1 = wrapCol(c0 + fdc);
          if (r1 >= 0 && r1 < rows && c1 !== null) {
            const to1 = r1 * cols + c1;
            const t1 = state.pieces[to1];
            if (
              isCellPlayable(state.board, to1) &&
              isDirectionPermitted(fdr, fdc, to1) &&
              isEntryPermitted(to1) &&
              (!t1 || canCaptureVictim(t1.pieceId, to1, fdr, fdc))
            ) {
              moves.push({ from, to: to1, captureIndex: to1 });
            }
          }
        }

        const activeDiagOffsets: [number, number][] =
          pawnCanMoveBackward
            ? [...diagOffsets, ...backwardDiagOffsets]
            : diagOffsets;

        for (const [dr, dc] of activeDiagOffsets) {
          const nr = r0 + dr;
          const nc = wrapCol(c0 + dc);
          if (nr < 0 || nr >= rows || nc === null) continue;
          const to = nr * cols + nc;
          if (!isCellPlayable(state.board, to)) continue;
          if (!isDirectionPermitted(dr, dc, to)) continue;
          if (!isEntryPermitted(to)) continue;

          const target = state.pieces[to];
          const isPromo = isFurthestForwardSquare(state.board, nr, nc, fdr, fdc);

          if (forAttackCheck || forDefenseCheck) {
            if (!target || (isTargetSideCapturable(target.side) && canCaptureVictim(target.pieceId, to, dr, dc))) {
              if (!rules.noCapturePieces.some((f) => doesPieceMatchFilter(piece.pieceId, f, piece.side))) {
                moves.push({ from, to, captureIndex: to });
              }
            }
          } else if (
            target &&
            isTargetSideCapturable(target.side) &&
            target.invisibleTurns === 0 &&
            canCaptureVictim(target.pieceId, to, dr, dc)
          ) {
            moves.push({
              from,
              to,
              captureIndex: to,
              promotionPieceId: !isRifleCap && isPromo ? promoId : undefined,
              isRifleCapture: isRifleCap ? true : undefined,
            });
          } else if (
            (ignoreVariantRules || !rules.disableEnPassant) &&
            state.enPassantTarget === to &&
            state.enPassantVictim !== null &&
            state.pieces[state.enPassantVictim] &&
            isTargetSideCapturable(state.pieces[state.enPassantVictim].side) &&
            canCaptureVictim(state.pieces[state.enPassantVictim].pieceId, state.enPassantVictim, dr, dc)
          ) {
            moves.push({
              from,
              to,
              captureIndex: state.enPassantVictim,
              isEnPassant: true,
              isRifleCapture: isRifleCap ? true : undefined,
            });
          }
        }

        // Sideways pawn steps / captures when enabled by variant rules
        if (!ignoreVariantRules && (rules.pawnMoveSideways || rules.pawnCaptureSideways)) {
          const sidewaysOffsets = getPawnSidewaysOffsets(fdr, fdc);
          for (const [dr, dc] of sidewaysOffsets) {
            const nr = r0 + dr;
            const nc = wrapCol(c0 + dc);
            if (nr < 0 || nr >= rows || nc === null) continue;
            const to = nr * cols + nc;
            if (!isCellPlayable(state.board, to)) continue;
            if (!isDirectionPermitted(dr, dc, to)) continue;
            if (!isEntryPermitted(to)) continue;
            const target = state.pieces[to];
            if (!target && rules.pawnMoveSideways && !forAttackCheck && !forDefenseCheck) {
              moves.push({ from, to });
            } else if (target && rules.pawnCaptureSideways) {
              if (forAttackCheck || forDefenseCheck) {
                if (isTargetSideCapturable(target.side) && canCaptureVictim(target.pieceId, to, dr, dc)) {
                  moves.push({ from, to, captureIndex: to });
                }
              } else if (
                isTargetSideCapturable(target.side) &&
                target.invisibleTurns === 0 &&
                canCaptureVictim(target.pieceId, to, dr, dc)
              ) {
                moves.push({
                  from,
                  to,
                  captureIndex: to,
                  isRifleCapture: isRifleCap ? true : undefined,
                });
              }
            }
          }
        }
      }
    } else if (state.customPieceMap[templateId]) {
      const tDef = state.customPieceMap[templateId];
      const parsed = parsePieceTextConfig(tDef);
      const maxRange = tDef.moves.maxRange > 0 ? tDef.moves.maxRange : parsed.extraRange || maxDim;
      const canJump = Boolean(tDef.moves.canJump || parsed.canJump);
      if (tDef.moves.rook) {
        [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([dr, dc]) => addSlide(dr, dc, maxRange, canJump));
      }
      if (tDef.moves.bishop) {
        [[1, 1], [1, -1], [-1, 1], [-1, -1]].forEach(([dr, dc]) => addSlide(dr, dc, maxRange, canJump));
      }
      if (tDef.moves.knight) {
        [[2, 1], [2, -1], [-2, 1], [-2, -1], [1, 2], [1, -2], [-1, 2], [-1, -2]].forEach(([dr, dc]) =>
          addJump(dr, dc)
        );
      }
      if (tDef.moves.king) {
        [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]].forEach(([dr, dc]) =>
          addJump(dr, dc)
        );
      }
      if (parsed.nightrider) {
        [[2, 1], [2, -1], [-2, 1], [-2, -1], [1, 2], [1, -2], [-1, 2], [-1, -2]].forEach(([dr, dc]) =>
          addSlide(dr, dc, maxRange, canJump)
        );
      }
      for (const [dr, dc] of parsed.extraSlides) {
        addSlide(dr, dc, maxRange, canJump);
      }
      for (const [dr, dc] of parsed.extraLeaps) {
        addJump(dr, dc);
      }
    }
  };

  const matchingReplacements: string[] = !ignoreVariantRules
    ? Object.entries(rules.replacePieceMoves || {})
        .filter(([filter]) => doesPieceMatchFilter(piece.pieceId, filter, piece.side))
        .flatMap(([, ids]) => ids)
    : [];

  if (matchingReplacements.length > 0) {
    for (const tmplId of matchingReplacements) {
      emitTemplateMoves(tmplId, false);
    }
  } else if (piece.pieceId === 'builtin:R') {
    emitTemplateMoves('builtin:R', false);
  } else if (piece.pieceId === 'builtin:B') {
    emitTemplateMoves('builtin:B', false);
  } else if (piece.pieceId === 'builtin:Q') {
    emitTemplateMoves('builtin:Q', false);
  } else if (piece.pieceId === 'builtin:N') {
    emitTemplateMoves('builtin:N', false);
  } else if (piece.pieceId === 'builtin:K') {
    emitTemplateMoves('builtin:K', true);
    // Flexible castling: supports any board size (>= 4), non-standard rook columns, and vertical/horizontal orientations
    if (
      !forAttackCheck &&
      !forDefenseCheck &&
      (ignoreVariantRules || !rules.disableCastling) &&
      !piece.hasMoved
    ) {
      const isBackEdge = isFurthestForwardSquare(state.board, r0, c0, -fdr, -fdc);
      if (fdc === 0 && cols >= 4 && (r0 === (fdr === -1 ? rows - 1 : 0) || isBackEdge)) {
        for (const dir of [1, -1] as const) {
          let cRook = c0 + dir;
          let pathClear = true;
          let foundRook: number | null = null;
          while (cRook >= 0 && cRook < cols) {
            const sq = r0 * cols + cRook;
            const occupant = state.pieces[sq];
            if (!isCellPlayable(state.board, sq)) {
              pathClear = false;
              break;
            }
            if (occupant) {
              if (
                occupant.side === piece.side &&
                occupant.pieceId === 'builtin:R' &&
                !occupant.hasMoved
              ) {
                foundRook = cRook;
              }
              break;
            }
            cRook += dir;
          }
          if (pathClear && foundRook !== null && Math.abs(foundRook - c0) >= 2) {
            const kingStep = 2;
            const kingToCol = c0 + dir * kingStep;
            const rookToCol = c0 + dir;
            const kingToSq = r0 * cols + kingToCol;
            const rookToSq = r0 * cols + rookToCol;
            const rookSq = r0 * cols + foundRook;
            const passOk = (() => {
              if (rules.noCheckRestriction) return true;
              for (let step = 0; step <= kingStep; step++) {
                if (isSquareAttackedByEnemy(state, r0 * cols + (c0 + dir * step), piece.side)) {
                  return false;
                }
              }
              return true;
            })();
            if (
              passOk &&
              isDirectionPermitted(0, kingToCol - c0, kingToSq) &&
              isEntryPermitted(kingToSq)
            ) {
              moves.push({
                from,
                to: kingToSq,
                isCastle: dir > 0 ? 'kingside' : 'queenside',
                castleRookFrom: rookSq,
                castleRookTo: rookToSq,
              });
            }
          }
        }
      } else if (fdr === 0 && rows >= 4 && (c0 === (fdc === 1 ? 0 : cols - 1) || isBackEdge)) {
        for (const dir of [1, -1] as const) {
          let rRook = r0 + dir;
          let pathClear = true;
          let foundRook: number | null = null;
          while (rRook >= 0 && rRook < rows) {
            const sq = rRook * cols + c0;
            const occupant = state.pieces[sq];
            if (!isCellPlayable(state.board, sq)) {
              pathClear = false;
              break;
            }
            if (occupant) {
              if (
                occupant.side === piece.side &&
                occupant.pieceId === 'builtin:R' &&
                !occupant.hasMoved
              ) {
                foundRook = rRook;
              }
              break;
            }
            rRook += dir;
          }
          if (pathClear && foundRook !== null && Math.abs(foundRook - r0) >= 2) {
            const kingStep = 2;
            const kingToRow = r0 + dir * kingStep;
            const rookToRow = r0 + dir;
            const kingToSq = kingToRow * cols + c0;
            const rookToSq = rookToRow * cols + c0;
            const rookSq = foundRook * cols + c0;
            const passOk = (() => {
              if (rules.noCheckRestriction) return true;
              for (let step = 0; step <= kingStep; step++) {
                if (isSquareAttackedByEnemy(state, (r0 + dir * step) * cols + c0, piece.side)) {
                  return false;
                }
              }
              return true;
            })();
            if (
              passOk &&
              isDirectionPermitted(kingToRow - r0, 0, kingToSq) &&
              isEntryPermitted(kingToSq)
            ) {
              moves.push({
                from,
                to: kingToSq,
                isCastle: dir > 0 ? 'kingside' : 'queenside',
                castleRookFrom: rookSq,
                castleRookTo: rookToSq,
              });
            }
          }
        }
      }
    }
  } else if (piece.pieceId === 'builtin:P') {
    emitTemplateMoves('builtin:P', false);
  } else {
    // Custom piece
    const def = customDef;
    if (def) {
      const parsed = parsePieceTextConfig(def);
      const maxRange = def.moves.maxRange > 0 ? def.moves.maxRange : parsed.extraRange || maxDim;
      const canJump = !jumpForbidden && Boolean(def.moves.canJump || parsed.canJump);

      if (def.moves.rook) {
        [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([dr, dc]) => addSlide(dr, dc, maxRange, canJump));
      }
      if (def.moves.bishop) {
        [[1, 1], [1, -1], [-1, 1], [-1, -1]].forEach(([dr, dc]) => addSlide(dr, dc, maxRange, canJump));
      }
      if (def.moves.knight) {
        emitKnightLeaps();
      }
      if (def.moves.king) {
        const kRange = pieceExpandedRange > 1 ? pieceExpandedRange : 1;
        [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]].forEach(([dr, dc]) =>
          kRange > 1 ? addSlide(dr, dc, kRange) : addJump(dr, dc)
        );
      }
      if (def.moves.pawn) {
        emitTemplateMoves('builtin:P', false);
      }
      if (parsed.berolina) {
        const diags: [number, number][] = fdr !== 0 ? [[fdr, -1], [fdr, 1]] : [[-1, fdc], [1, fdc]];
        if (!forAttackCheck && !forDefenseCheck) {
          for (const [dr, dc] of diags) {
            const nr = r0 + dr;
            const nc = wrapCol(c0 + dc);
            if (nr >= 0 && nr < rows && nc !== null) {
              const to = nr * cols + nc;
              if (
                isCellPlayable(state.board, to) &&
                !state.pieces[to] &&
                isDirectionPermitted(dr, dc, to) &&
                isEntryPermitted(to)
              ) {
                moves.push({ from, to });
              }
            }
          }
        }
        const capR = r0 + fdr;
        const capC = wrapCol(c0 + fdc);
        if (capR >= 0 && capR < rows && capC !== null) {
          const to = capR * cols + capC;
          const target = state.pieces[to];
          if (
            isCellPlayable(state.board, to) &&
            isDirectionPermitted(fdr, fdc, to) &&
            isEntryPermitted(to) &&
            target &&
            isTargetSideCapturable(target.side) &&
            (forAttackCheck || forDefenseCheck || target.invisibleTurns === 0) &&
            canCaptureVictim(target.pieceId, to, fdr, fdc)
          ) {
            moves.push({ from, to, captureIndex: to });
          }
        }
      }
      if (parsed.nightrider) {
        [[2, 1], [2, -1], [-2, 1], [-2, -1], [1, 2], [1, -2], [-1, 2], [-1, -2]].forEach(([dr, dc]) =>
          addSlide(dr, dc, maxRange, canJump)
        );
      }
      for (const [dr, dc] of parsed.extraSlides) {
        addSlide(dr, dc, maxRange, canJump);
      }
      for (const [dr, dc] of parsed.extraLeaps) {
        addJump(dr, dc);
      }
      // Fallback if custom piece had no boxes checked & no parsed slides/leaps
      if (
        !def.moves.rook &&
        !def.moves.bishop &&
        !def.moves.knight &&
        !def.moves.king &&
        !def.moves.pawn &&
        !parsed.berolina &&
        !parsed.nightrider &&
        parsed.extraSlides.length === 0 &&
        parsed.extraLeaps.length === 0
      ) {
        [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]].forEach(([dr, dc]) =>
          addJump(dr, dc)
        );
      }
    } else {
      // Unknown custom piece fallback: king step
      [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([dr, dc]) => addJump(dr, dc));
    }
  }

  // Mimicry / bonus piece movements granted by variant text rules
  if (!ignoreVariantRules) {
    for (const [filter, grantedIds] of Object.entries(rules.grantPieceMoves || {})) {
      if (doesPieceMatchFilter(piece.pieceId, filter, piece.side)) {
        for (const tmplId of grantedIds) {
          if (tmplId !== piece.pieceId) {
            emitTemplateMoves(tmplId, false);
          }
        }
      }
    }
    if (state.board.special?.includes(from)) {
      for (const [filter, grantedIds] of Object.entries(rules.specialGrantPieceMoves || {})) {
        if (doesPieceMatchFilter(piece.pieceId, filter, piece.side)) {
          for (const tmplId of grantedIds) {
            if (tmplId !== piece.pieceId) {
              emitTemplateMoves(tmplId, false);
            }
          }
        }
      }
    }
    for (const evo of rules.pieceEvolutionOnCaptures || []) {
      if (
        evo.grantPieceId &&
        (piece.capturesMade || 0) >= evo.threshold &&
        doesPieceMatchFilter(piece.pieceId, evo.filter, piece.side) &&
        evo.grantPieceId !== piece.pieceId
      ) {
        emitTemplateMoves(evo.grantPieceId, false);
      }
    }
    if (piece.grantedMoveIds && piece.grantedMoveIds.length > 0) {
      for (const tmplId of piece.grantedMoveIds) {
        if (tmplId !== piece.pieceId) {
          emitTemplateMoves(tmplId, false);
        }
      }
    }
  }

  // Ally swap ability ("peut échanger sa place avec une pièce alliée")
  if (
    !ignoreVariantRules &&
    !forAttackCheck &&
    !forDefenseCheck &&
    (rules.swapAllyPieces || []).some((f) => doesPieceMatchFilter(piece.pieceId, f, piece.side))
  ) {
    for (const [dr, dc] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
      const nr = r0 + dr;
      const nc = wrapCol(c0 + dc);
      if (nr < 0 || nr >= rows || nc === null) continue;
      const to = nr * cols + nc;
      if (to === from || !isCellPlayable(state.board, to)) continue;
      const target = state.pieces[to];
      if (!target || !areSidesAllied(rules, piece.side, target.side)) continue;
      if (!isEntryPermitted(to)) continue;
      if (!isSpecialEntryAllowed(rules, state.board, target.pieceId, from, target.side)) continue;
      if (!isSquareColorAllowed(rules, target.pieceId, from, cols, target.side)) continue;
      moves.push({ from, to, isSwap: true, description: 'Échange avec allié' });
    }
  }

  // Deduplicate by target index (non-swap moves take precedence over swaps on same square)
  const unique = new Map<number, LegalMove>();
  for (const m of moves) {
    if (!unique.has(m.to)) unique.set(m.to, m);
  }
  return Array.from(unique.values());
}

export function getSpecialPowerMoves(state: GameState, from: number): LegalMove[] {
  const piece = state.pieces[from];
  if (!piece || piece.frozenTurns > 0) return [];
  const def = state.customPieceMap[piece.pieceId];
  if (!def || !def.powerType || def.powerType === 'none') return [];
  if (piece.powerUsesLeft <= 0 && def.limits !== 0) return [];

  const parsed = parsePieceTextConfig(def);
  const cond = parsed.powerConditions;
  if (cond.requireNotInCheck && state.inCheckSides.includes(piece.side)) return [];
  if (cond.requireInCheck && !state.inCheckSides.includes(piece.side)) return [];
  if (cond.minTurn > 0 && state.fullMoveNumber < cond.minTurn) return [];
  if (cond.maxTurn > 0 && state.fullMoveNumber > cond.maxTurn) return [];
  if (cond.requireOnSpecial && !state.board.special?.includes(from)) return [];
  if (cond.requireNotOnSpecial && state.board.special?.includes(from)) return [];
  if (cond.requireNotMoved && piece.hasMoved) return [];
  if (cond.requireMoved && !piece.hasMoved) return [];

  const effectivePower =
    def.powerType === 'custom' && parsed.inferredPowerType ? parsed.inferredPowerType : def.powerType;
  if (effectivePower === 'none' || effectivePower === 'custom') return [];

  const rules = getStateRules(state);
  const total = state.board.rows * state.board.cols;
  const moves: LegalMove[] = [];

  if (effectivePower === 'teleport') {
    for (let i = 0; i < total; i++) {
      if (
        i !== from &&
        isCellPlayable(state.board, i) &&
        !state.pieces[i] &&
        isSpecialEntryAllowed(rules, state.board, piece.pieceId, i, piece.side)
      ) {
        moves.push({ from, to: i, isPower: 'teleport', description: 'Téléportation' });
      }
    }
  } else if (effectivePower === 'invisibility') {
    moves.push({ from, to: from, isPower: 'invisibility', description: 'Invisibilité (2 tours)' });
  } else if (effectivePower === 'shield') {
    if (!piece.shielded) {
      moves.push({ from, to: from, isPower: 'shield', description: 'Activer Bouclier' });
    }
  } else if (effectivePower === 'transform') {
    moves.push({
      from,
      to: from,
      isPower: 'transform',
      promotionPieceId: 'builtin:Q',
      description: 'Transformation en Dame',
    });
  } else if (effectivePower === 'duplicate') {
    const r0 = Math.floor(from / state.board.cols);
    const c0 = from % state.board.cols;
    for (const [dr, dc] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
      const nr = r0 + dr;
      const nc = c0 + dc;
      if (nr >= 0 && nr < state.board.rows && nc >= 0 && nc < state.board.cols) {
        const to = nr * state.board.cols + nc;
        if (
          isCellPlayable(state.board, to) &&
          !state.pieces[to] &&
          isSpecialEntryAllowed(rules, state.board, piece.pieceId, to, piece.side)
        ) {
          moves.push({ from, to, isPower: 'duplicate', description: 'Duplication' });
        }
      }
    }
  } else if (effectivePower === 'manipulate') {
    const r0 = Math.floor(from / state.board.cols);
    const c0 = from % state.board.cols;
    for (const [dr, dc] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
      const nr = r0 + dr;
      const nc = c0 + dc;
      if (nr >= 0 && nr < state.board.rows && nc >= 0 && nc < state.board.cols) {
        const targetSq = nr * state.board.cols + nc;
        const targetP = state.pieces[targetSq];
        if (targetP && !isKingPiece(targetP.pieceId, state.customPieceMap)) {
          const pushR = nr + dr;
          const pushC = nc + dc;
          if (pushR >= 0 && pushR < state.board.rows && pushC >= 0 && pushC < state.board.cols) {
            const pushTo = pushR * state.board.cols + pushC;
            if (isCellPlayable(state.board, pushTo) && !state.pieces[pushTo]) {
              moves.push({
                from,
                to: targetSq,
                powerTarget: pushTo,
                isPower: 'manipulate',
                description: 'Repousser la pièce',
              });
            }
          }
        }
      }
    }
  }

  return moves;
}

export function isSquareAttackedByEnemy(
  state: GameState,
  square: number,
  defenderSide: PlayerSide
): boolean {
  const rules = getStateRules(state);
  for (const [idxStr, p] of Object.entries(state.pieces)) {
    if (areSidesAllied(rules, p.side, defenderSide) || state.eliminatedSides.includes(p.side)) {
      continue;
    }
    const moves = getPseudoMovesForPiece(state, Number(idxStr), true);
    if (moves.some((m) => m.to === square)) return true;
  }
  return false;
}

function isSquareDefendedByAlly(
  state: GameState,
  square: number,
  allySide: PlayerSide
): boolean {
  const rules = getStateRules(state);
  for (const [idxStr, p] of Object.entries(state.pieces)) {
    const sq = Number(idxStr);
    if (
      sq === square ||
      !areSidesAllied(rules, p.side, allySide) ||
      state.eliminatedSides.includes(p.side)
    ) {
      continue;
    }
    const moves = getPseudoMovesForPiece(state, sq, true, false, true);
    if (moves.some((m) => m.to === square)) return true;
  }
  return false;
}

function isAdjacentToAlliedKing(
  state: GameState,
  square: number,
  side: PlayerSide
): boolean {
  const { rows, cols } = state.board;
  const r0 = Math.floor(square / cols);
  const c0 = square % cols;
  const rules = getStateRules(state);
  for (const [dr, dc] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
    const nr = r0 + dr;
    const nc = c0 + dc;
    if (nr < 0 || nr >= rows || nc < 0 || nc >= cols) continue;
    const p = state.pieces[nr * cols + nc];
    if (
      p &&
      areSidesAllied(rules, p.side, side) &&
      !state.eliminatedSides.includes(p.side) &&
      isKingPiece(p.pieceId, state.customPieceMap)
    ) {
      return true;
    }
  }
  return false;
}

function findKingSquare(state: GameState, side: PlayerSide): number | null {
  for (const [idxStr, p] of Object.entries(state.pieces)) {
    if (p.side === side && isKingPiece(p.pieceId, state.customPieceMap)) {
      return Number(idxStr);
    }
  }
  return null;
}

export function computeInCheckSides(state: GameState): PlayerSide[] {
  const rules = getStateRules(state);
  if (rules.noCheckRestriction) return [];
  const checked: PlayerSide[] = [];
  for (const side of state.activeSides) {
    if (state.eliminatedSides.includes(side)) continue;
    const kSq = findKingSquare(state, side);
    if (kSq !== null && isSquareAttackedByEnemy(state, kSq, side)) {
      checked.push(side);
    }
  }
  return checked;
}

function getCheckLegalMovesForSquare(
  state: GameState,
  from: number,
  includePowers = true
): LegalMove[] {
  if (state.winner) return [];
  const piece = state.pieces[from];
  const currentSide = getCurrentTurnSide(state);
  if (!piece || piece.side !== currentSide) return [];

  const rules = getStateRules(state);
  const pseudo = getPseudoMovesForPiece(state, from, false);
  const powers = includePowers ? getSpecialPowerMoves(state, from) : [];
  const candidates = [...pseudo, ...powers];

  const hasKing = findKingSquare(state, currentSide) !== null;
  const enforceKingSafety =
    !rules.noCheckRestriction &&
    !rules.eliminateAllOverride &&
    hasKing &&
    (!state.variant.victoryType ||
      state.variant.victoryType === 'checkmate_or_king' ||
      state.variant.victoryType === 'king_of_hill');

  if (!enforceKingSafety) {
    return candidates;
  }

  const legal: LegalMove[] = [];
  for (const move of candidates) {
    const sim = applyMoveRaw(state, move);
    const kSq = findKingSquare(sim, currentSide);
    if (kSq === null || !isSquareAttackedByEnemy(sim, kSq, currentSide)) {
      legal.push(move);
    }
  }
  return legal;
}

export function getLegalMovesForSquare(
  state: GameState,
  from: number,
  includePowers = true
): LegalMove[] {
  const legal = getCheckLegalMovesForSquare(state, from, includePowers);
  const rules = getStateRules(state);
  if (!rules.mandatoryCapture || legal.length === 0) {
    return legal;
  }

  const currentSide = getCurrentTurnSide(state);
  let anyCaptureExists = legal.some((m) => m.captureIndex !== undefined);
  if (!anyCaptureExists) {
    for (const [idxStr, p] of Object.entries(state.pieces)) {
      const sq = Number(idxStr);
      if (p.side === currentSide && sq !== from) {
        if (
          getCheckLegalMovesForSquare(state, sq, includePowers).some(
            (m) => m.captureIndex !== undefined
          )
        ) {
          anyCaptureExists = true;
          break;
        }
      }
    }
  }

  return anyCaptureExists ? legal.filter((m) => m.captureIndex !== undefined) : legal;
}

export function getLegalDropMovesForSide(
  state: GameState,
  side: PlayerSide,
  pieceIdFilter?: string
): LegalMove[] {
  if (state.winner) return [];
  if (getCurrentTurnSide(state) !== side) return [];
  const rules = getStateRules(state);
  if (!rules.allowPieceDrops) return [];

  const reserve = state.capturedReserve?.[side] || [];
  if (reserve.length === 0) return [];

  const uniquePieceIds = pieceIdFilter
    ? reserve.includes(pieceIdFilter)
      ? [pieceIdFilter]
      : []
    : Array.from(new Set(reserve));
  if (uniquePieceIds.length === 0) return [];

  const { rows, cols } = state.board;
  const [fdr, fdc] = getForwardDirection(state, side);
  const hasKing = findKingSquare(state, side) !== null;
  const enforceKingSafety =
    !rules.noCheckRestriction &&
    !rules.eliminateAllOverride &&
    hasKing &&
    (!state.variant.victoryType ||
      state.variant.victoryType === 'checkmate_or_king' ||
      state.variant.victoryType === 'king_of_hill');

  const dropMoves: LegalMove[] = [];
  for (const dropPid of uniquePieceIds) {
    const isPawnLike = isPawnLikeForOrientation(dropPid, state.customPieceMap);
    for (let sq = 0; sq < rows * cols; sq++) {
      if (!isCellPlayable(state.board, sq) || state.pieces[sq]) continue;
      if (!isSpecialEntryAllowed(rules, state.board, dropPid, sq, side)) continue;
      if (!isSquareColorAllowed(rules, dropPid, sq, cols, side)) continue;
      if (
        (rules.locationTriggers || []).some(
          (trig) =>
            trig.outcome.kind === 'forbid_entry' &&
            doesPieceMatchFilter(dropPid, trig.pieceFilter, side) &&
            doesSquareMatchLocationZone(trig.zone, sq, state.board, side, [fdr, fdc])
        )
      ) {
        continue;
      }
      if (isPawnLike) {
        const r = Math.floor(sq / cols);
        const c = sq % cols;
        if (isFurthestForwardSquare(state.board, r, c, fdr, fdc)) continue;
      }
      const candidate: LegalMove = {
        from: -1,
        to: sq,
        isDrop: true,
        dropPieceId: dropPid,
      };
      if (enforceKingSafety) {
        const sim = applyMoveRaw(state, candidate);
        const kSq = findKingSquare(sim, side);
        if (kSq !== null && isSquareAttackedByEnemy(sim, kSq, side)) {
          continue;
        }
      }
      dropMoves.push(candidate);
    }
  }
  return dropMoves;
}

export function getPremoveCandidateTargets(
  state: GameState,
  from: number,
  side: PlayerSide
): number[] {
  const piece = state.pieces[from];
  if (!piece || piece.side !== side || state.winner) return [];
  // Probe on a board with only blocked/disabled squares blocking sliders so recaptures/pre-advances are selectable
  const probe = cloneGameState(state);
  probe.pieces = { [from]: { ...piece, frozenTurns: 0 } };
  const moves = getPseudoMovesForPiece(probe, from, false, true, false);
  const targets = new Set<number>(moves.map((m) => m.to));
  // For standard pawns, also include diagonal pre-captures since probe cleared enemy pieces
  if (piece.pieceId === 'builtin:P' || state.customPieceMap[piece.pieceId]?.moves?.pawn) {
    const { rows, cols } = state.board;
    const r0 = Math.floor(from / cols);
    const c0 = from % cols;
    const [fdr, fdc] = getForwardDirection(state, side);
    const diags = getPawnFlankOffsets(fdr, fdc);
    for (const [dr, dc] of diags) {
      const nr = r0 + dr;
      const nc = c0 + dc;
      if (nr >= 0 && nr < rows && nc >= 0 && nc < cols) {
        const to = nr * cols + nc;
        if (isCellPlayable(state.board, to)) targets.add(to);
      }
    }
  }
  return Array.from(targets);
}

export function getAllLegalMovesForSide(
  state: GameState,
  side: PlayerSide,
  includePowers = true
): LegalMove[] {
  if (state.winner) return [];
  const all: LegalMove[] = [];
  for (const [idxStr, p] of Object.entries(state.pieces)) {
    if (p.side === side) {
      all.push(...getCheckLegalMovesForSquare(state, Number(idxStr), includePowers));
    }
  }
  const rules = getStateRules(state);
  if (rules.allowPieceDrops) {
    all.push(...getLegalDropMovesForSide(state, side));
  }
  if (rules.mandatoryCapture && all.some((m) => m.captureIndex !== undefined)) {
    return all.filter((m) => m.captureIndex !== undefined);
  }
  return all;
}

export function explainBlockedMove(
  state: GameState,
  from: number,
  to: number
): string | null {
  const piece = state.pieces[from];
  if (!piece) return null;
  const rules = getStateRules(state);
  const customDef = state.customPieceMap[piece.pieceId];
  const allCustomPieces = Object.values(state.customPieceMap || {});

  if (rules.immobilePieces.some((f) => doesPieceMatchFilter(piece.pieceId, f, piece.side))) {
    return 'Règle de la variante : cette pièce est immobile et ne peut pas se déplacer.';
  }
  if (piece.forcedImmobile) {
    return 'Règle de la variante : cette pièce a été immobilisée.';
  }

  // Check if the piece could move there if variant rules were ignored
  const unrestrictedMoves = getPseudoMovesForPiece(state, from, false, true);
  const candidate = unrestrictedMoves.find((m) => m.to === to);
  if (!candidate) {
    if (rules.mandatoryCapture) {
      const allLegal = getAllLegalMovesForSide(state, piece.side, true);
      if (allLegal.some((m) => m.captureIndex !== undefined)) {
        return 'Prise obligatoire : vous devez jouer une capture disponible.';
      }
    }
    return null;
  }

  const cols = state.board.cols;
  const r0 = Math.floor(from / cols);
  const c0 = from % cols;
  const r1 = Math.floor(to / cols);
  const c1 = to % cols;
  const [fdr, fdc] = getForwardDirection(state, piece.side);
  const dot = (r1 - r0) * fdr + (c1 - c0) * fdc;

  const dr = r1 - r0;
  const dc = c1 - c0;
  if (
    Math.abs(dr) > 0 &&
    Math.abs(dr) === Math.abs(dc) &&
    rules.forbidDiagonalPieces.some((f) => doesPieceMatchFilter(piece.pieceId, f, piece.side))
  ) {
    return 'Règle de la variante : déplacement en diagonale interdit pour cette pièce.';
  }
  if (
    (dr === 0 || dc === 0) &&
    rules.forbidOrthogonalPieces.some((f) => doesPieceMatchFilter(piece.pieceId, f, piece.side))
  ) {
    return 'Règle de la variante : déplacement en ligne droite interdit pour cette pièce.';
  }

  const pieceCap = Object.entries(rules.pieceMaxSteps).reduce((acc, [filter, cap]) => {
    if (cap > 0 && doesPieceMatchFilter(piece.pieceId, filter, piece.side)) {
      return acc > 0 ? Math.min(acc, cap) : cap;
    }
    return acc;
  }, rules.maxStepsPerMove || 0);
  if (pieceCap > 0 && Math.max(Math.abs(dr), Math.abs(dc)) > pieceCap) {
    return `Règle de la variante : portée maximale de ${pieceCap} case(s) pour cette pièce.`;
  }

  if (
    dot < 0 &&
    isPieceBackwardForbidden(rules, piece.pieceId, from, to, state.board, customDef, piece.side)
  ) {
    return 'Règle de la variante : cette pièce ne peut pas reculer.';
  }

  const { noSideways, strictlyForward } = isPieceSidewaysForbidden(
    rules,
    piece.pieceId,
    customDef,
    piece.side
  );
  if ((strictlyForward || noSideways) && dot === 0) {
    return 'Règle de la variante : déplacement latéral interdit pour cette pièce.';
  }

  if (!isSpecialEntryAllowed(rules, state.board, piece.pieceId, to, piece.side)) {
    return 'Règle de la variante : cette pièce n’a pas le droit d’entrer sur cette case spéciale ✦.';
  }

  if (!isSquareColorAllowed(rules, piece.pieceId, to, cols, piece.side)) {
    return 'Règle de la variante : cette pièce ne peut pas aller sur une case de cette couleur.';
  }

  if (
    (rules.locationTriggers || []).some(
      (trig) =>
        trig.outcome.kind === 'forbid_entry' &&
        doesPieceMatchFilter(piece.pieceId, trig.pieceFilter, piece.side) &&
        doesSquareMatchLocationZone(trig.zone, to, state.board, piece.side, [fdr, fdc])
    )
  ) {
    return 'Règle de la variante : cette case est interdite à cette pièce.';
  }

  if (
    rules.forbidJumpPieces.some((f) => doesPieceMatchFilter(piece.pieceId, f, piece.side)) &&
    ((Math.abs(dr) === 2 && Math.abs(dc) === 1) || (Math.abs(dr) === 1 && Math.abs(dc) === 2))
  ) {
    const legR = r0 + (Math.abs(dr) === 2 ? Math.sign(dr) : 0);
    const legC = c0 + (Math.abs(dc) === 2 ? Math.sign(dc) : 0);
    const legSq = legR * cols + legC;
    if (state.pieces[legSq]) {
      return 'Règle de la variante : cette pièce n’a pas le droit de sauter par-dessus une autre pièce.';
    }
  }

  const victimSq = candidate.captureIndex ?? to;
  const victim = state.pieces[victimSq];
  const victimIsAllied = victim ? areSidesAllied(rules, piece.side, victim.side) : false;
  if (
    victim &&
    (!victimIsAllied ||
      (victim.side === piece.side ? rules.allowFriendlyCapture : rules.allowTeammateCapture))
  ) {
    const isVictimDefended =
      rules.protectedByAllyUncapturable &&
      !isKingPiece(victim.pieceId, state.customPieceMap) &&
      isSquareDefendedByAlly(state, victimSq, victim.side);
    const isVictimAdjacentToKing =
      rules.adjacentKingProtected &&
      !isKingPiece(victim.pieceId, state.customPieceMap) &&
      isAdjacentToAlliedKing(state, victimSq, victim.side);
    const isVictimUnmoved =
      rules.unmovedProtected &&
      !isKingPiece(victim.pieceId, state.customPieceMap) &&
      !victim.hasMoved;

    const capCheck = canPieceCaptureTarget(
      rules,
      state.board,
      piece.pieceId,
      from,
      victim.pieceId,
      victimSq,
      allCustomPieces,
      state.fullMoveNumber,
      {
        attackerValue: getPieceValue(piece.pieceId, state.customPieceMap),
        victimValue: getPieceValue(victim.pieceId, state.customPieceMap),
        isVictimDefended,
        isVictimAdjacentToKing,
        isVictimUnmoved,
        lastCaptureSquare: state.lastCaptureSquare ?? null,
        isBackwardMove: dot < 0,
        attackerSide: piece.side,
        victimSide: victim.side,
      }
    );
    if (!capCheck.allowed && capCheck.reason) {
      return `Règle de la variante : ${capCheck.reason}`;
    }
  }

  if (candidate.isCastle && rules.disableCastling) {
    return 'Règle de la variante : le roque est interdit.';
  }
  if (candidate.isEnPassant && rules.disableEnPassant) {
    return 'Règle de la variante : la prise en passant est interdite.';
  }
  if (
    piece.pieceId === 'builtin:P' &&
    (Math.abs(r1 - r0) === 2 || Math.abs(c1 - c0) === 2) &&
    rules.disablePawnDoubleStep
  ) {
    return 'Règle de la variante : les pions ne peuvent avancer que d’une case.';
  }
  if (rules.mandatoryCapture) {
    return 'Prise obligatoire : vous devez effectuer une capture.';
  }

  return null;
}

function applyMoveRaw(prevState: GameState, move: LegalMove): GameState {
  const state = cloneGameState(prevState);
  const rules = getStateRules(state);
  state.lastCaptureSquare = null;

  // Handle parachutage / piece drops
  if (move.isDrop && move.dropPieceId) {
    const currentSide = getCurrentTurnSide(state);
    const reserve = state.capturedReserve?.[currentSide] || [];
    const idxInRes = reserve.indexOf(move.dropPieceId);
    if (idxInRes >= 0) {
      reserve.splice(idxInRes, 1);
    }
    state.enPassantTarget = null;
    state.enPassantVictim = null;

    const def = state.customPieceMap[move.dropPieceId];
    const dropped: BoardPieceInstance = {
      uid: `drop_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      pieceId: move.dropPieceId,
      side: currentSide,
      hasMoved: true,
      shielded: false,
      invisibleTurns: 0,
      frozenTurns: 0,
      powerUsesLeft: def ? (def.limits > 0 ? def.limits : def.powerType !== 'none' ? 3 : 0) : 0,
      capturesMade: 0,
    };

    let finalDropIdx = move.to;
    if (state.board.special?.includes(move.to)) {
      const eff = resolveDynamicSpecialEffect(rules, state.fullMoveNumber);
      if (eff === 'teleport' && state.board.special.length > 1) {
        const others = state.board.special.filter((sq) => sq !== move.to && !state.pieces[sq]);
        if (others.length > 0) finalDropIdx = others[0];
      } else if (eff === 'promote' && !isKingPiece(dropped.pieceId, state.customPieceMap)) {
        dropped.pieceId = rules.specialPromoteTarget || 'builtin:Q';
      } else if (eff === 'shield') {
        dropped.shielded = true;
      } else if (eff === 'freeze') {
        dropped.frozenTurns = 2;
      } else if (eff === 'trap' && !isKingPiece(dropped.pieceId, state.customPieceMap)) {
        return state;
      }
    }
    const locRes = applyLandingLocationTriggers(state, dropped, finalDropIdx, move.to);
    if (!locRes.destroyed) {
      state.pieces[locRes.finalIndex] = dropped;
      if (locRes.duplicatePending) {
        spawnAdjacentLocationDuplicate(state, dropped, locRes.finalIndex);
      }
    }
    return state;
  }

  const moving = state.pieces[move.from];
  if (!moving) return state;

  // Handle ally swap ("échange de place avec un allié")
  if (move.isSwap) {
    const partner = state.pieces[move.to];
    state.enPassantTarget = null;
    state.enPassantVictim = null;
    if (partner) {
      moving.hasMoved = true;
      partner.hasMoved = true;
      state.pieces[move.to] = moving;
      state.pieces[move.from] = partner;
    }
    return state;
  }

  // Handle special powers first
  if (move.isPower) {
    if (moving.powerUsesLeft > 0) moving.powerUsesLeft -= 1;
    if (move.isPower === 'teleport') {
      delete state.pieces[move.from];
      moving.hasMoved = true;
      state.pieces[move.to] = moving;
    } else if (move.isPower === 'invisibility') {
      moving.invisibleTurns = 2;
    } else if (move.isPower === 'shield') {
      moving.shielded = true;
    } else if (move.isPower === 'transform') {
      moving.pieceId = move.promotionPieceId || 'builtin:Q';
    } else if (move.isPower === 'duplicate') {
      state.pieces[move.to] = {
        ...moving,
        uid: `dup_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        powerUsesLeft: 0,
      };
    } else if (move.isPower === 'manipulate' && move.powerTarget !== undefined) {
      const targetPiece = state.pieces[move.to];
      if (targetPiece) {
        delete state.pieces[move.to];
        state.pieces[move.powerTarget] = targetPiece;
      }
    }
    return state;
  }

  // Handle Shield absorption on capture (never treat own castling rook as capture)
  const victimIdx = move.captureIndex ?? move.to;
  const victim = state.pieces[victimIdx];
  const victimIsAllied = victim ? areSidesAllied(rules, moving.side, victim.side) : false;
  const isCaptureTarget = Boolean(
    !move.isCastle &&
      victim &&
      (!victimIsAllied ||
        (victim.side === moving.side ? rules.allowFriendlyCapture : rules.allowTeammateCapture))
  );
  if (victim && isCaptureTarget && victim.shielded) {
    // Shield absorbs the attack!
    victim.shielded = false;
    return state;
  }

  // En passant reset
  const prevEpVictim = state.enPassantVictim;
  state.enPassantTarget = null;
  state.enPassantVictim = null;

  if (moving.pieceId === 'builtin:P' && !move.isRifleCapture) {
    const cols = state.board.cols;
    const r0 = Math.floor(move.from / cols);
    const c0 = move.from % cols;
    const r1 = Math.floor(move.to / cols);
    const c1 = move.to % cols;
    if (Math.abs(r1 - r0) === 2 && c0 === c1) {
      const midR = (r0 + r1) / 2;
      state.enPassantTarget = midR * cols + c0;
      state.enPassantVictim = move.to;
    } else if (Math.abs(c1 - c0) === 2 && r0 === r1) {
      const midC = (c0 + c1) / 2;
      state.enPassantTarget = r0 * cols + midC;
      state.enPassantVictim = move.to;
    } else if (Math.abs(r1 - r0) === 2 && Math.abs(c1 - c0) === 2) {
      const midR = (r0 + r1) / 2;
      const midC = (c0 + c1) / 2;
      state.enPassantTarget = midR * cols + midC;
      state.enPassantVictim = move.to;
    }
  }

  if (!state.capturedPieces) {
    state.capturedPieces = {
      white: [],
      black: [],
      red: [],
      blue: [],
      green: [],
      gold: [],
    };
  }

  let capturedSuccessful = false;
  let capturedPieceIdForReserve: string | null = null;
  let capturedSquareActual: number | null = null;
  if (move.isEnPassant && prevEpVictim !== null && state.pieces[prevEpVictim]) {
    const epVictimPiece = state.pieces[prevEpVictim];
    capturedPieceIdForReserve = epVictimPiece.pieceId;
    capturedSquareActual = prevEpVictim;
    state.capturedPieces[moving.side].push({
      pieceId: epVictimPiece.pieceId,
      victimSide: epVictimPiece.side,
    });
    delete state.pieces[prevEpVictim];
    state.capturesCount[moving.side] += 1;
    capturedSuccessful = true;
  } else if (victim && isCaptureTarget) {
    capturedPieceIdForReserve = victim.pieceId;
    capturedSquareActual = victimIdx;
    state.capturedPieces[moving.side].push({
      pieceId: victim.pieceId,
      victimSide: victim.side,
    });
    delete state.pieces[victimIdx];
    state.capturesCount[moving.side] += 1;
    capturedSuccessful = true;
  }

  if (capturedSuccessful) {
    state.lastCaptureSquare = capturedSquareActual;
    moving.capturesMade = (moving.capturesMade || 0) + 1;
  }

  const shouldConvertVictim =
    capturedSuccessful &&
    capturedPieceIdForReserve &&
    !isKingPiece(capturedPieceIdForReserve, state.customPieceMap) &&
    (rules.convertOnCapturePieces || []).some((f) =>
      doesPieceMatchFilter(moving.pieceId, f, moving.side)
    );

  // Rifle capture: attacker eliminates target from afar and remains on move.from
  if (move.isRifleCapture && capturedSuccessful) {
    moving.hasMoved = true;
    if (shouldConvertVictim && capturedPieceIdForReserve && capturedSquareActual !== null) {
      const def = state.customPieceMap[capturedPieceIdForReserve];
      state.pieces[capturedSquareActual] = {
        uid: `conv_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        pieceId: capturedPieceIdForReserve,
        side: moving.side,
        hasMoved: true,
        shielded: false,
        invisibleTurns: 0,
        frozenTurns: 0,
        powerUsesLeft: def ? (def.limits > 0 ? def.limits : def.powerType !== 'none' ? 3 : 0) : 0,
        capturesMade: 0,
      };
    }
    return state;
  }

  delete state.pieces[move.from];
  moving.hasMoved = true;

  if (capturedSuccessful && (rules.kamikazeOnCapture || rules.atomicCapture)) {
    if (rules.atomicCapture) {
      const { rows, cols } = state.board;
      const vr = Math.floor(victimIdx / cols);
      const vc = victimIdx % cols;
      for (const [dr, dc] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
        const nr = vr + dr;
        const nc = vc + dc;
        if (nr >= 0 && nr < rows && nc >= 0 && nc < cols) {
          const adjSq = nr * cols + nc;
          const adjP = state.pieces[adjSq];
          if (adjP && adjP.pieceId !== 'builtin:P') {
            if (adjP.side !== moving.side) {
              state.capturedPieces[moving.side].push({
                pieceId: adjP.pieceId,
                victimSide: adjP.side,
              });
            }
            delete state.pieces[adjSq];
          }
        }
      }
    }
    return state;
  }

  if (shouldConvertVictim && capturedPieceIdForReserve) {
    const def = state.customPieceMap[capturedPieceIdForReserve];
    state.pieces[move.from] = {
      uid: `conv_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      pieceId: capturedPieceIdForReserve,
      side: moving.side,
      hasMoved: true,
      shielded: false,
      invisibleTurns: 0,
      frozenTurns: 0,
      powerUsesLeft: def ? (def.limits > 0 ? def.limits : def.powerType !== 'none' ? 3 : 0) : 0,
      capturesMade: 0,
    };
  } else if (
    capturedSuccessful &&
    rules.allowPieceDrops &&
    capturedPieceIdForReserve &&
    !isKingPiece(capturedPieceIdForReserve, state.customPieceMap)
  ) {
    state.capturedReserve[moving.side].push(capturedPieceIdForReserve);
  }

  if (move.promotionPieceId) {
    moving.pieceId = move.promotionPieceId;
  } else if (
    capturedSuccessful &&
    rules.promoteOnCapturePieces.some((f) => doesPieceMatchFilter(moving.pieceId, f, moving.side)) &&
    !isKingPiece(moving.pieceId, state.customPieceMap)
  ) {
    moving.pieceId = rules.promoteOnCaptureTarget || 'builtin:Q';
  } else if (capturedSuccessful && (rules.pieceEvolutionOnCaptures || []).length > 0) {
    const evo = rules.pieceEvolutionOnCaptures.find(
      (e) =>
        e.becomePieceId &&
        (moving.capturesMade || 0) >= e.threshold &&
        doesPieceMatchFilter(moving.pieceId, e.filter, moving.side)
    );
    if (evo?.becomePieceId && !isKingPiece(moving.pieceId, state.customPieceMap)) {
      moving.pieceId = evo.becomePieceId;
    }
  }

  // Castling rook move (supports flexible rook positions + vertical castling + legacy 8x8 fallback)
  if (move.isCastle) {
    if (move.castleRookFrom !== undefined && move.castleRookTo !== undefined) {
      if (state.pieces[move.castleRookFrom]) {
        state.pieces[move.castleRookTo] = { ...state.pieces[move.castleRookFrom], hasMoved: true };
        delete state.pieces[move.castleRookFrom];
      }
    } else {
      const row = Math.floor(move.to / state.board.cols);
      if (move.isCastle === 'kingside') {
        const rFrom = row * state.board.cols + 7;
        const rTo = row * state.board.cols + 5;
        if (state.pieces[rFrom]) {
          state.pieces[rTo] = { ...state.pieces[rFrom], hasMoved: true };
          delete state.pieces[rFrom];
        }
      } else {
        const rFrom = row * state.board.cols;
        const rTo = row * state.board.cols + 3;
        if (state.pieces[rFrom]) {
          state.pieces[rTo] = { ...state.pieces[rFrom], hasMoved: true };
          delete state.pieces[rFrom];
        }
      }
    }
  }

  let finalIndex = move.to;

  // Special square effects when landing (supports dropdown, descriptive text, or periodic rotation)!
  if (state.board.special?.includes(move.to)) {
    const eff = resolveDynamicSpecialEffect(rules, state.fullMoveNumber);
    if (eff === 'teleport' && state.board.special.length > 1) {
      const others = state.board.special.filter((sq) => sq !== move.to && !state.pieces[sq]);
      if (others.length > 0) {
        finalIndex = others[0];
      }
    } else if (eff === 'promote' && !isKingPiece(moving.pieceId, state.customPieceMap)) {
      moving.pieceId = rules.specialPromoteTarget || 'builtin:Q';
    } else if (eff === 'shield') {
      moving.shielded = true;
    } else if (eff === 'freeze') {
      moving.frozenTurns = 2;
    } else if (eff === 'trap' && !isKingPiece(moving.pieceId, state.customPieceMap)) {
      // Piece is destroyed by trap
      return state;
    }
  }

  const locRes = applyLandingLocationTriggers(
    state,
    moving,
    finalIndex,
    move.from * 17 + move.to * 31
  );
  if (locRes.destroyed) {
    return state;
  }
  finalIndex = locRes.finalIndex;
  state.pieces[finalIndex] = moving;
  if (locRes.duplicatePending) {
    spawnAdjacentLocationDuplicate(state, moving, finalIndex);
  }
  return state;
}

function spawnAdjacentLocationDuplicate(
  state: GameState,
  sourcePiece: BoardPieceInstance,
  centerSq: number
) {
  const { rows, cols } = state.board;
  const r0 = Math.floor(centerSq / cols);
  const c0 = centerSq % cols;
  for (const [dr, dc] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
    const nr = r0 + dr;
    const nc = c0 + dc;
    if (nr >= 0 && nr < rows && nc >= 0 && nc < cols) {
      const adj = nr * cols + nc;
      if (isCellPlayable(state.board, adj) && !state.pieces[adj]) {
        state.pieces[adj] = {
          ...sourcePiece,
          uid: `locdup_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          grantedMoveIds: sourcePiece.grantedMoveIds ? [...sourcePiece.grantedMoveIds] : undefined,
          powerUsesLeft: 0,
        };
        return;
      }
    }
  }
}

function applyLandingLocationTriggers(
  state: GameState,
  moving: BoardPieceInstance,
  arrivalIndex: number,
  moveSeed: number
): { finalIndex: number; destroyed: boolean; duplicatePending: boolean } {
  const rules = getStateRules(state);
  const triggers = rules.locationTriggers || [];
  if (triggers.length === 0) {
    return { finalIndex: arrivalIndex, destroyed: false, duplicatePending: false };
  }

  const arrivalPieceId = moving.pieceId;
  const fwd = getForwardDirection(state, moving.side);
  let finalIndex = arrivalIndex;
  let duplicatePending = false;

  for (const trig of triggers) {
    if (trig.outcome.kind === 'forbid_entry') continue;
    if (!doesPieceMatchFilter(arrivalPieceId, trig.pieceFilter, moving.side)) continue;
    if (!doesSquareMatchLocationZone(trig.zone, arrivalIndex, state.board, moving.side, fwd)) continue;

    switch (trig.outcome.kind) {
      case 'promote':
        if (!isKingPiece(moving.pieceId, state.customPieceMap)) {
          moving.pieceId = trig.outcome.targetPieceId;
        }
        break;
      case 'shield':
        moving.shielded = true;
        break;
      case 'freeze':
        moving.frozenTurns = Math.max(moving.frozenTurns, trig.outcome.turns);
        break;
      case 'become_immobile':
        moving.forcedImmobile = true;
        break;
      case 'grant_moves': {
        const nextGranted = [...(moving.grantedMoveIds || [])];
        for (const tid of trig.outcome.templatePieceIds) {
          if (!nextGranted.includes(tid)) nextGranted.push(tid);
        }
        moving.grantedMoveIds = nextGranted;
        break;
      }
      case 'convert_side':
        if (!isKingPiece(moving.pieceId, state.customPieceMap)) {
          const enemySide = state.activeSides.find(
            (s) => !state.eliminatedSides.includes(s) && !areSidesAllied(rules, moving.side, s)
          );
          if (enemySide) {
            moving.side = enemySide;
          }
        }
        break;
      case 'duplicate':
        duplicatePending = true;
        break;
      case 'teleport_to': {
        const total = state.board.rows * state.board.cols;
        for (let sq = 0; sq < total; sq++) {
          if (
            sq !== finalIndex &&
            isCellPlayable(state.board, sq) &&
            !state.pieces[sq] &&
            doesSquareMatchLocationZone(trig.outcome.targetZone, sq, state.board, moving.side, fwd)
          ) {
            finalIndex = sq;
            break;
          }
        }
        break;
      }
      case 'teleport_random': {
        const total = state.board.rows * state.board.cols;
        const emptySqs: number[] = [];
        for (let sq = 0; sq < total; sq++) {
          if (sq !== finalIndex && isCellPlayable(state.board, sq) && !state.pieces[sq]) {
            emptySqs.push(sq);
          }
        }
        if (emptySqs.length > 0) {
          const hash = Math.abs(state.fullMoveNumber * 31 + state.moveHistory.length * 17 + moveSeed);
          finalIndex = emptySqs[hash % emptySqs.length];
        }
        break;
      }
      case 'destroy':
        if (!isKingPiece(moving.pieceId, state.customPieceMap) || trig.pieceFilter !== 'all') {
          return { finalIndex, destroyed: true, duplicatePending: false };
        }
        break;
      case 'explode': {
        const { rows, cols } = state.board;
        const vr = Math.floor(finalIndex / cols);
        const vc = finalIndex % cols;
        for (const [dr, dc] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
          const nr = vr + dr;
          const nc = vc + dc;
          if (nr >= 0 && nr < rows && nc >= 0 && nc < cols) {
            const adjSq = nr * cols + nc;
            const adjP = state.pieces[adjSq];
            if (
              adjP &&
              (!isKingPiece(adjP.pieceId, state.customPieceMap) ||
                rules.noCheckRestriction ||
                rules.eliminateAllOverride)
            ) {
              if (adjP.side !== moving.side) {
                state.capturedPieces[moving.side].push({
                  pieceId: adjP.pieceId,
                  victimSide: adjP.side,
                });
              }
              delete state.pieces[adjSq];
            }
          }
        }
        if (!isKingPiece(moving.pieceId, state.customPieceMap) || trig.pieceFilter !== 'all') {
          return { finalIndex, destroyed: true, duplicatePending: false };
        }
        break;
      }
    }
  }

  return { finalIndex, destroyed: false, duplicatePending };
}

export function applyMove(prevState: GameState, move: LegalMove): GameState {
  if (prevState.winner) return prevState;
  const currentSide = getCurrentTurnSide(prevState);
  const isDropMove = Boolean(move.isDrop && move.dropPieceId);
  const movingBefore = isDropMove ? null : prevState.pieces[move.from];
  if (!isDropMove && (!movingBefore || movingBefore.side !== currentSide)) return prevState;

  const isCaptureOrPawn = isDropMove
    ? move.dropPieceId === 'builtin:P'
    : Boolean(move.captureIndex !== undefined && prevState.pieces[move.captureIndex]) ||
      movingBefore?.pieceId === 'builtin:P';

  const state = applyMoveRaw(prevState, move);
  const rules = getStateRules(state);
  state.halfMoveClock = isCaptureOrPawn ? 0 : prevState.halfMoveClock + 1;

  // Special square double_action
  if (
    !move.isPower &&
    state.board.special?.includes(move.to) &&
    resolveDynamicSpecialEffect(rules, state.fullMoveNumber) === 'double_action' &&
    !state.bonusActionGrantedThisTurn
  ) {
    state.actionsRemaining += 1;
    state.bonusActionGrantedThisTurn = true;
  }

  // Location trigger action modifiers (double_action / end_turn)
  const triggerPieceIdBefore = isDropMove ? move.dropPieceId! : movingBefore!.pieceId;
  const triggerFwd = getForwardDirection(prevState, currentSide);
  if (!move.isPower && !move.isSwap && !move.isRifleCapture && (rules.locationTriggers || []).length > 0) {
    for (const trig of rules.locationTriggers) {
      if (!doesPieceMatchFilter(triggerPieceIdBefore, trig.pieceFilter, currentSide)) continue;
      if (!doesSquareMatchLocationZone(trig.zone, move.to, state.board, currentSide, triggerFwd)) continue;
      if (trig.outcome.kind === 'double_action' && !state.bonusActionGrantedThisTurn) {
        state.actionsRemaining += 1;
        state.bonusActionGrantedThisTurn = true;
      } else if (trig.outcome.kind === 'end_turn') {
        state.actionsRemaining = 1;
      }
    }
  }

  // Bonus action after capture ("après une capture, on rejoue")
  const victimBefore = move.captureIndex !== undefined ? prevState.pieces[move.captureIndex] : undefined;
  const victimWasAllied = victimBefore
    ? areSidesAllied(rules, currentSide, victimBefore.side)
    : false;
  if (
    !move.isPower &&
    !isDropMove &&
    rules.extraActionOnCapture &&
    victimBefore &&
    !victimBefore.shielded &&
    (!victimWasAllied ||
      (victimBefore.side === currentSide ? rules.allowFriendlyCapture : rules.allowTeammateCapture))
  ) {
    state.actionsRemaining += 1;
  }

  // Record algebraic/readable notation
  const toCoord = squareToCoord(move.to, state.board.cols, state.board.rows);
  const pieceIdForSym = isDropMove ? move.dropPieceId! : movingBefore!.pieceId;
  const sym = getPieceDisplaySymbol(pieceIdForSym, currentSide, state.customPieceMap);
  const label = isDropMove
    ? `${sym}@${toCoord}`
    : (() => {
        const fromCoord = squareToCoord(move.from, state.board.cols, state.board.rows);
        return move.isPower
          ? `${sym} ${fromCoord} (${move.description || move.isPower})`
          : move.isSwap
            ? `${sym} ${fromCoord}⇄${toCoord}`
            : move.isCastle === 'kingside'
              ? 'O-O'
              : move.isCastle === 'queenside'
                ? 'O-O-O'
                : `${sym} ${fromCoord}${
                    move.isRifleCapture
                      ? '⌖'
                      : move.captureIndex !== undefined
                        ? '×'
                        : '→'
                  }${toCoord}${
                    move.promotionPieceId
                      ? `=${getPieceDisplaySymbol(move.promotionPieceId, currentSide, state.customPieceMap)}`
                      : ''
                  }`;
      })();

  state.moveHistory.push(label);
  state.lastMove = { from: isDropMove ? move.to : move.from, to: move.to, description: label };

  const setWinnerForSide = (winSide: PlayerSide, soloReason: string, teamReasonPrefix: string) => {
    const team = getTeamSides(rules, winSide).filter((m) => state.activeSides.includes(m));
    state.winner = winSide;
    state.winningTeam = team.length > 1 ? team : null;
    state.endReason = team.length > 1 ? `L’équipe ${formatTeamLabel(team)} ${teamReasonPrefix}` : soloReason;
    state.inCheckSides = [];
  };

  // Reverse win (Antichess / Qui-perd-gagne)
  if (rules.reverseWin) {
    for (const s of state.activeSides) {
      const sidePieces = Object.values(state.pieces).filter((p) => p.side === s);
      if (sidePieces.length === 0) {
        setWinnerForSide(
          s,
          `${SIDE_LABELS[s]} n’ont plus aucune pièce et remportent la partie (Qui-perd-gagne) !`,
          'remporte la partie (Qui-perd-gagne) !'
        );
        return state;
      }
    }
  }

  // Check if any side lost all pieces or lost their king
  const newlyEliminated: PlayerSide[] = [];
  for (const s of state.activeSides) {
    if (state.eliminatedSides.includes(s)) continue;
    const sidePieces = Object.values(state.pieces).filter((p) => p.side === s);
    const hasKing = sidePieces.some((p) => isKingPiece(p.pieceId, state.customPieceMap));
    const prevSidePieces = Object.values(prevState.pieces).filter((p) => p.side === s);
    const startedWithKing = prevSidePieces.some((p) =>
      isKingPiece(p.pieceId, state.customPieceMap)
    );
    const isBareKingLoss =
      rules.bareKingLoses &&
      hasKing &&
      sidePieces.length === 1 &&
      prevSidePieces.length > 1;
    const hadPawnsBefore = prevSidePieces.some((p) =>
      isPawnLikeForOrientation(p.pieceId, state.customPieceMap)
    );
    const hasPawnsNow = sidePieces.some((p) =>
      isPawnLikeForOrientation(p.pieceId, state.customPieceMap)
    );
    const isPawnExtinctionLoss = rules.loseAllPawnsLoses && hadPawnsBefore && !hasPawnsNow;

    if (
      sidePieces.length === 0 ||
      (startedWithKing &&
        !hasKing &&
        !rules.reverseWin &&
        !rules.eliminateAllOverride &&
        state.variant.victoryType !== 'eliminate_all') ||
      isBareKingLoss ||
      isPawnExtinctionLoss
    ) {
      newlyEliminated.push(s);
    }
  }
  for (const s of newlyEliminated) {
    if (!state.eliminatedSides.includes(s)) state.eliminatedSides.push(s);
    if (rules.teamSharedElimination) {
      for (const ally of getTeamSides(rules, s)) {
        if (state.activeSides.includes(ally) && !state.eliminatedSides.includes(ally)) {
          state.eliminatedSides.push(ally);
        }
      }
    }
  }

  const remainingGroups = getRemainingTeamGroups(rules, state.activeSides, state.eliminatedSides);
  if (remainingGroups.length === 0) {
    state.winner = 'draw';
    state.winningTeam = null;
    state.endReason = 'Tous les camps ont été éliminés simultanément (match nul).';
    state.inCheckSides = [];
    return state;
  }
  if (remainingGroups.length === 1) {
    const winGroup = remainingGroups[0];
    const leadSide = winGroup.includes(currentSide) ? currentSide : winGroup[0];
    state.winner = leadSide;
    state.winningTeam = winGroup.length > 1 ? winGroup : null;
    state.endReason =
      winGroup.length > 1
        ? `L’équipe ${formatTeamLabel(winGroup)} remporte la partie !`
        : `${SIDE_LABELS[leadSide]} remportent la partie !`;
    state.inCheckSides = [];
    return state;
  }

  // King of the Hill special victory (explicit special squares OR center-hill text rule)
  if (
    state.variant.victoryType === 'king_of_hill' ||
    rules.centerHillWin ||
    (state.board.special?.length &&
      resolveDynamicSpecialEffect(rules, state.fullMoveNumber) === 'king_hill')
  ) {
    const hillSquares = new Set<number>(state.board.special || []);
    if (rules.centerHillWin || (state.variant.victoryType === 'king_of_hill' && hillSquares.size === 0)) {
      const { rows, cols } = state.board;
      const rOpts = Array.from(new Set([Math.floor((rows - 1) / 2), Math.ceil((rows - 1) / 2)]));
      const cOpts = Array.from(new Set([Math.floor((cols - 1) / 2), Math.ceil((cols - 1) / 2)]));
      for (const r of rOpts) {
        for (const c of cOpts) {
          hillSquares.add(r * cols + c);
        }
      }
    }
    for (const sq of hillSquares) {
      const p = state.pieces[sq];
      if (p && isKingPiece(p.pieceId, state.customPieceMap)) {
        setWinnerForSide(
          p.side,
          `${SIDE_LABELS[p.side]} atteignent la case royale !`,
          'atteint la case royale !'
        );
        return state;
      }
    }
  }

  // Special-square occupancy victory from parsed rules
  if (rules.specialWinPieces.length > 0 && (state.board.special?.length || 0) > 0) {
    for (const sq of state.board.special || []) {
      const p = state.pieces[sq];
      if (p && rules.specialWinPieces.some((f) => doesPieceMatchFilter(p.pieceId, f, p.side))) {
        setWinnerForSide(
          p.side,
          `${SIDE_LABELS[p.side]} atteignent une case spéciale ✦ victorieuse !`,
          'atteint une case spéciale ✦ victorieuse !'
        );
        return state;
      }
    }
  }

  // Reach opposite rank victory from parsed rules
  if (rules.reachOppositeRankPieces.length > 0) {
    const { rows, cols } = state.board;
    for (const [idxStr, p] of Object.entries(state.pieces)) {
      if (!rules.reachOppositeRankPieces.some((f) => doesPieceMatchFilter(p.pieceId, f, p.side))) continue;
      const idx = Number(idxStr);
      const r = Math.floor(idx / cols);
      const c = idx % cols;
      const [fdr, fdc] = getForwardDirection(state, p.side);
      const reached = isFurthestForwardSquare(state.board, r, c, fdr, fdc);
      if (reached) {
        setWinnerForSide(
          p.side,
          `${SIDE_LABELS[p.side]} atteignent la dernière rangée avec ${getPieceName(p.pieceId, state.customPieceMap)} !`,
          `atteint la dernière rangée avec ${getPieceName(p.pieceId, state.customPieceMap)} !`
        );
        return state;
      }
    }
  }

  // Location trigger victory / defeat conditions (no special squares required)
  if (!move.isPower && !move.isSwap && !move.isRifleCapture && (rules.locationTriggers || []).length > 0) {
    for (const trig of rules.locationTriggers) {
      if (!doesPieceMatchFilter(triggerPieceIdBefore, trig.pieceFilter, currentSide)) continue;
      if (!doesSquareMatchLocationZone(trig.zone, move.to, state.board, currentSide, triggerFwd)) continue;
      if (trig.outcome.kind === 'win') {
        setWinnerForSide(
          currentSide,
          `${SIDE_LABELS[currentSide]} déclenchent la victoire (${trig.label}) !`,
          `remporte la partie (${trig.label}) !`
        );
        return state;
      }
      if (trig.outcome.kind === 'lose') {
        if (!state.eliminatedSides.includes(currentSide)) {
          state.eliminatedSides.push(currentSide);
        }
        if (rules.teamSharedElimination) {
          for (const ally of getTeamSides(rules, currentSide)) {
            if (state.activeSides.includes(ally) && !state.eliminatedSides.includes(ally)) {
              state.eliminatedSides.push(ally);
            }
          }
        }
        const stillAfterLocLoss = getRemainingTeamGroups(rules, state.activeSides, state.eliminatedSides);
        if (stillAfterLocLoss.length === 0) {
          state.winner = 'draw';
          state.winningTeam = null;
          state.endReason = 'Match nul.';
          state.inCheckSides = [];
          return state;
        }
        if (stillAfterLocLoss.length === 1) {
          const winGroup = stillAfterLocLoss[0];
          const leadSide = winGroup[0];
          state.winner = leadSide;
          state.winningTeam = winGroup.length > 1 ? winGroup : null;
          state.endReason =
            winGroup.length > 1
              ? `L’équipe ${formatTeamLabel(winGroup)} gagne (${trig.label}) !`
              : `${SIDE_LABELS[leadSide]} remportent la partie (${trig.label}) !`;
          state.inCheckSides = [];
          return state;
        }
        state.actionsRemaining = 1;
        break;
      }
    }
  }

  // Capture count victory (structured victoryType OR parsed capture target rule)
  if (state.variant.victoryType === 'capture_count' || rules.captureTargetOverride > 0) {
    const target =
      rules.captureTargetOverride > 0
        ? rules.captureTargetOverride
        : Math.max(1, state.variant.captureTarget || 5);
    const currentTeam = getTeamSides(rules, currentSide).filter((m) => state.activeSides.includes(m));
    const teamCaptures =
      currentTeam.length > 1
        ? currentTeam.reduce((sum, m) => sum + (state.capturesCount[m] || 0), 0)
        : state.capturesCount[currentSide] || 0;
    if (teamCaptures >= target) {
      setWinnerForSide(
        currentSide,
        `${SIDE_LABELS[currentSide]} atteignent ${target} captures !`,
        `atteint ${target} captures !`
      );
      return state;
    }
  }

  // Decrement actionsRemaining or advance turn
  state.actionsRemaining -= 1;
  if (state.actionsRemaining <= 0) {
    for (const p of Object.values(state.pieces)) {
      if (p.side === currentSide) {
        if (p.invisibleTurns > 0) p.invisibleTurns -= 1;
        if (p.frozenTurns > 0) p.frozenTurns -= 1;
      }
    }

    let nextIdx = (state.turnIndex + 1) % state.activeSides.length;
    let guard = 0;
    while (state.eliminatedSides.includes(state.activeSides[nextIdx]) && guard < state.activeSides.length) {
      nextIdx = (nextIdx + 1) % state.activeSides.length;
      guard++;
    }
    if (nextIdx <= state.turnIndex) {
      state.fullMoveNumber += 1;
    }
    state.turnIndex = nextIdx;
    state.actionsRemaining = rules.progressiveActions
      ? Math.min(6, state.fullMoveNumber)
      : Math.max(1, rules.actionsPerTurnOverride || state.variant.actions || 1);
    state.bonusActionGrantedThisTurn = false;
  }

  state.inCheckSides = computeInCheckSides(state);

  // N-Checks victory (e.g. Trois échecs)
  if (rules.checksTarget > 0) {
    const checkingEnemy = state.inCheckSides.some((s) => !areSidesAllied(rules, currentSide, s));
    if (checkingEnemy) {
      state.checksDelivered[currentSide] = (state.checksDelivered[currentSide] || 0) + 1;
      const currentTeam = getTeamSides(rules, currentSide).filter((m) => state.activeSides.includes(m));
      const teamChecks =
        currentTeam.length > 1
          ? currentTeam.reduce((sum, m) => sum + (state.checksDelivered[m] || 0), 0)
          : state.checksDelivered[currentSide];
      if (teamChecks >= rules.checksTarget) {
        setWinnerForSide(
          currentSide,
          `${SIDE_LABELS[currentSide]} remportent la partie avec ${rules.checksTarget} échecs !`,
          `remporte la partie avec ${rules.checksTarget} échecs !`
        );
        return state;
      }
    }
  }

  // Check checkmate / stalemate for next active player (team-aware)
  const advanceToNextAliveSide = () => {
    let nxt = (state.turnIndex + 1) % state.activeSides.length;
    let g = 0;
    while (state.eliminatedSides.includes(state.activeSides[nxt]) && g < state.activeSides.length) {
      nxt = (nxt + 1) % state.activeSides.length;
      g++;
    }
    state.turnIndex = nxt;
  };

  const nextSide = getCurrentTurnSide(state);
  const nextMoves = getAllLegalMovesForSide(state, nextSide, true);
  if (nextMoves.length === 0) {
    if (rules.reverseWin) {
      setWinnerForSide(
        nextSide,
        `Plus aucun coup légal pour les ${SIDE_LABELS[nextSide]} — victoire Qui-perd-gagne !`,
        'remporte la partie (Qui-perd-gagne) !'
      );
    } else if (state.inCheckSides.includes(nextSide) || rules.stalemateWins) {
      const wasCheckmate = state.inCheckSides.includes(nextSide);
      if (!state.eliminatedSides.includes(nextSide)) {
        state.eliminatedSides.push(nextSide);
      }
      if (rules.teamSharedElimination) {
        for (const ally of getTeamSides(rules, nextSide)) {
          if (state.activeSides.includes(ally) && !state.eliminatedSides.includes(ally)) {
            state.eliminatedSides.push(ally);
          }
        }
      }
      const stillGroups = getRemainingTeamGroups(rules, state.activeSides, state.eliminatedSides);
      if (stillGroups.length === 0) {
        state.winner = 'draw';
        state.winningTeam = null;
        state.endReason = 'Match nul.';
      } else if (stillGroups.length === 1) {
        const winGroup = stillGroups[0];
        const leadSide = winGroup.includes(currentSide) ? currentSide : winGroup[0];
        state.winner = leadSide;
        state.winningTeam = winGroup.length > 1 ? winGroup : null;
        if (wasCheckmate) {
          state.endReason =
            winGroup.length > 1
              ? `Échec et mat ! Victoire de l’équipe ${formatTeamLabel(winGroup)}.`
              : `Échec et mat ! Victoire des ${SIDE_LABELS[leadSide]}.`;
        } else {
          state.endReason =
            winGroup.length > 1
              ? `Pat ! Victoire de l’équipe ${formatTeamLabel(winGroup)} (le pat fait gagner).`
              : `Pat ! Victoire des ${SIDE_LABELS[leadSide]} (le pat fait gagner).`;
        }
        state.inCheckSides = [];
      } else {
        advanceToNextAliveSide();
      }
    } else {
      // Stalemate: check if an alive teammate can still play
      const aliveTeammates = getTeamSides(rules, nextSide).filter(
        (m) => m !== nextSide && state.activeSides.includes(m) && !state.eliminatedSides.includes(m)
      );
      const allyWithMoves = aliveTeammates.find((ally) => {
        const allyIdx = state.activeSides.indexOf(ally);
        if (allyIdx < 0) return false;
        const probeState = { ...state, turnIndex: allyIdx };
        return getAllLegalMovesForSide(probeState, ally, true).length > 0;
      });
      if (allyWithMoves) {
        advanceToNextAliveSide();
      } else {
        const currentRemainingGroups = getRemainingTeamGroups(rules, state.activeSides, state.eliminatedSides);
        if (currentRemainingGroups.length > 2) {
          for (const m of getTeamSides(rules, nextSide)) {
            if (state.activeSides.includes(m) && !state.eliminatedSides.includes(m)) {
              state.eliminatedSides.push(m);
            }
          }
          const stillGroups = getRemainingTeamGroups(rules, state.activeSides, state.eliminatedSides);
          if (stillGroups.length === 1) {
            const winGroup = stillGroups[0];
            state.winner = winGroup[0];
            state.winningTeam = winGroup.length > 1 ? winGroup : null;
            state.endReason =
              winGroup.length > 1
                ? `L’équipe ${formatTeamLabel(winGroup)} remporte la partie !`
                : `${SIDE_LABELS[winGroup[0]]} remportent la partie !`;
          } else {
            advanceToNextAliveSide();
          }
        } else {
          state.winner = 'draw';
          state.winningTeam = null;
          state.endReason = 'Pat — Aucun coup légal disponible (match nul).';
        }
      }
    }
  } else if (state.halfMoveClock >= 100) {
    state.winner = 'draw';
    state.winningTeam = null;
    state.endReason = 'Règle des 50 coups sans prise ni mouvement de pion (match nul).';
  }

  return state;
}
