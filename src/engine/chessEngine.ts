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

export function isRoyalPiece(
  pieceId: string,
  customPieceMap: Record<string, PieceDef>,
  rules?: CompiledVariantRules,
  side?: PlayerSide
): boolean {
  if (rules?.royalPiecesOverride && rules.royalPiecesOverride.length > 0) {
    return rules.royalPiecesOverride.some((f) => doesPieceMatchFilter(pieceId, f, side));
  }
  return isKingPiece(pieceId, customPieceMap);
}

export function isRoyalPieceForState(
  state: GameState,
  pieceId: string,
  side?: PlayerSide
): boolean {
  return isRoyalPiece(pieceId, state.customPieceMap, getStateRules(state), side);
}

export function getCapturePointsForSide(state: GameState, side: PlayerSide): number {
  const captured = state.capturedPieces?.[side] || [];
  let pts = 0;
  for (let i = 0; i < captured.length; i++) {
    const val = getPieceValue(captured[i].pieceId, state.customPieceMap);
    pts += Math.max(1, Math.round(val / 100));
  }
  return pts;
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
  if (compiledRules.startingShieldPieces?.length || Object.keys(customPieceMap).length > 0) {
    for (const p of Object.values(pieces)) {
      const def = customPieceMap[p.pieceId];
      const defParsed = def ? parsePieceTextConfig(def) : null;
      if (
        defParsed?.startShielded ||
        compiledRules.startingShieldPieces?.some((f) => doesPieceMatchFilter(p.pieceId, f, p.side))
      ) {
        p.shielded = true;
      }
    }
  }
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

const BOARD_LOOKUP_CACHE = new WeakMap<
  BoardConfig,
  { blockedLen: number; specialLen: number; blockedSet: Set<number>; specialSet: Set<number> }
>();
const CUSTOM_PIECES_ARR_CACHE = new WeakMap<Record<string, PieceDef>, PieceDef[]>();
const EMPTY_PIECE_DEFS: PieceDef[] = [];
const ALL_8_DIRS: readonly [number, number][] = [
  [1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1],
];
const ORTHO_4_DIRS: readonly [number, number][] = [
  [1, 0], [-1, 0], [0, 1], [0, -1],
];
const DIAG_4_DIRS: readonly [number, number][] = [
  [1, 1], [1, -1], [-1, 1], [-1, -1],
];
const KNIGHT_8_JUMPS: readonly [number, number][] = [
  [2, 1], [2, -1], [-2, 1], [-2, -1], [1, 2], [1, -2], [-1, 2], [-1, -2],
];

function getBoardLookups(board: BoardConfig): { blockedSet: Set<number>; specialSet: Set<number> } {
  const bLen = board.blocked?.length || 0;
  const sLen = board.special?.length || 0;
  const cached = BOARD_LOOKUP_CACHE.get(board);
  if (cached && cached.blockedLen === bLen && cached.specialLen === sLen) {
    return cached;
  }
  const entry = {
    blockedLen: bLen,
    specialLen: sLen,
    blockedSet: new Set<number>(board.blocked || []),
    specialSet: new Set<number>(board.special || []),
  };
  BOARD_LOOKUP_CACHE.set(board, entry);
  return entry;
}

function isBoardSpecial(board: BoardConfig, index: number): boolean {
  const sp = board.special;
  if (!sp || sp.length === 0) return false;
  if (sp.length <= 3) return sp.includes(index);
  return getBoardLookups(board).specialSet.has(index);
}

function getAllCustomPiecesCached(map: Record<string, PieceDef> | undefined): PieceDef[] {
  if (!map) return EMPTY_PIECE_DEFS;
  const cached = CUSTOM_PIECES_ARR_CACHE.get(map);
  if (cached) return cached;
  const arr = Object.values(map);
  CUSTOM_PIECES_ARR_CACHE.set(map, arr);
  return arr;
}

function clonePieceInstance(p: BoardPieceInstance): BoardPieceInstance {
  return {
    ...p,
    grantedMoveIds: p.grantedMoveIds ? [...p.grantedMoveIds] : undefined,
  };
}

function cloneLightForCheck(state: GameState): GameState {
  return {
    ...state,
    pieces: { ...state.pieces },
  };
}

function getStateRules(state: GameState): CompiledVariantRules {
  if (state.compiledRules) return state.compiledRules;
  return compileVariantRules(state.variant, getAllCustomPiecesCached(state.customPieceMap));
}

export function getCurrentTurnSide(state: GameState): PlayerSide {
  return state.activeSides[state.turnIndex % state.activeSides.length] || 'white';
}

export function isCellPlayable(board: BoardConfig, index: number): boolean {
  if (index < 0 || index >= board.rows * board.cols) return false;
  if (board.cells[index] === 0) return false;
  const bLen = board.blocked?.length || 0;
  if (bLen === 0) return true;
  if (bLen <= 3) return !board.blocked!.includes(index);
  return !getBoardLookups(board).blockedSet.has(index);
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
  if (rules.promotionChoicesOverride && rules.promotionChoicesOverride.length > 0) {
    return Array.from(new Set(rules.promotionChoicesOverride));
  }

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
    if (isRoyalPiece(pid, state.customPieceMap, rules)) continue;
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

function isPawnPromotionSquare(
  board: BoardConfig,
  r: number,
  c: number,
  fdr: number,
  fdc: number,
  rules: CompiledVariantRules,
  side: PlayerSide,
  ignoreVariantRules: boolean
): boolean {
  if (ignoreVariantRules || !rules.promotionDepth || rules.promotionDepth === 1) {
    return isFurthestForwardSquare(board, r, c, fdr, fdc);
  }
  if (rules.promotionDepth < 0) {
    const sq = r * board.cols + c;
    return doesSquareMatchLocationZone({ kind: 'enemy_half' }, sq, board, side, [fdr, fdc]);
  }
  const { rows, cols, cells } = board;
  let aheadPlayable = 0;
  let nr = r + fdr;
  let nc = c + fdc;
  while (nr >= 0 && nr < rows && nc >= 0 && nc < cols) {
    if (cells[nr * cols + nc] !== 0) {
      aheadPlayable++;
      if (aheadPlayable >= rules.promotionDepth) return false;
    }
    nr += fdr;
    nc += fdc;
  }
  return true;
}

function isFrozenByImmobilizer(
  state: GameState,
  sq: number,
  piece: BoardPieceInstance,
  rules: CompiledVariantRules
): boolean {
  const immList = rules.immobilizerPieces;
  if (!immList || immList.length === 0) return false;
  const { rows, cols } = state.board;
  const r0 = Math.floor(sq / cols);
  const c0 = sq % cols;
  for (let i = 0; i < ALL_8_DIRS.length; i++) {
    const [dr, dc] = ALL_8_DIRS[i];
    let nr = r0 + dr;
    let nc = c0 + dc;
    if (nr < 0 || nr >= rows) {
      if (rules.wrapVertical) nr = ((nr % rows) + rows) % rows;
      else continue;
    }
    if (nc < 0 || nc >= cols) {
      if (rules.wrapHorizontal) nc = ((nc % cols) + cols) % cols;
      else continue;
    }
    const nSq = nr * cols + nc;
    if (nSq === sq) continue;
    const neighbor = state.pieces[nSq];
    if (
      neighbor &&
      !areSidesAllied(rules, piece.side, neighbor.side) &&
      !state.eliminatedSides.includes(neighbor.side) &&
      neighbor.frozenTurns === 0 &&
      immList.some((f) => doesPieceMatchFilter(neighbor.pieceId, f, neighbor.side))
    ) {
      return true;
    }
  }
  return false;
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
      rules.immobilePieces.some((f) => doesPieceMatchFilter(piece.pieceId, f, piece.side))) ||
    (!ignoreVariantRules && !forDefenseCheck && isFrozenByImmobilizer(state, from, piece, rules))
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
  const parsedCustom = customDef ? parsePieceTextConfig(customDef) : null;
  let cachedCustomArr: PieceDef[] | null = null;
  const getCustomArr = (): PieceDef[] => {
    if (!cachedCustomArr) cachedCustomArr = getAllCustomPiecesCached(state.customPieceMap);
    return cachedCustomArr;
  };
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

  const canPassAllies =
    !ignoreVariantRules &&
    (Boolean(parsedCustom?.passThroughAllies) ||
      Boolean(rules.passThroughAlliesPieces?.some((f) => doesPieceMatchFilter(piece.pieceId, f, piece.side))));

  const isCannonPiece =
    !ignoreVariantRules &&
    (Boolean(parsedCustom?.cannon) ||
      Boolean(rules.cannonPieces?.some((f) => doesPieceMatchFilter(piece.pieceId, f, piece.side))));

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
      isRoyalPiece(victimPieceId, state.customPieceMap, rules, victimPiece.side)
    ) {
      return false;
    }
    const dot = drFromStart * fdr + dcFromStart * fdc;
    const isVictimRoyal = victimPiece ? isRoyalPiece(victimPieceId, state.customPieceMap, rules, victimPiece.side) : false;
    const isVictimDefended =
      !forAttackCheck &&
      rules.protectedByAllyUncapturable &&
      victimPiece &&
      !isVictimRoyal
        ? isSquareDefendedByAlly(state, victimSq, victimPiece.side)
        : false;
    const isVictimAdjacentToKing =
      !forAttackCheck &&
      rules.adjacentKingProtected &&
      victimPiece &&
      !isVictimRoyal
        ? isAdjacentToAlliedKing(state, victimSq, victimPiece.side)
        : false;
    const isVictimUnmoved =
      !forAttackCheck &&
      rules.unmovedProtected &&
      victimPiece &&
      !isVictimRoyal
        ? !victimPiece.hasMoved
        : false;

    return canPieceCaptureTarget(
      rules,
      state.board,
      piece.pieceId,
      from,
      victimPieceId,
      victimSq,
      getCustomArr(),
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

  const wrapRow = (rawRow: number): number | null => {
    if (rawRow >= 0 && rawRow < rows) return rawRow;
    if (!ignoreVariantRules && rules.wrapVertical) {
      return ((rawRow % rows) + rows) % rows;
    }
    return null;
  };

  const wrapCol = (rawCol: number): number | null => {
    if (rawCol >= 0 && rawCol < cols) return rawCol;
    if (!ignoreVariantRules && rules.wrapHorizontal) {
      return ((rawCol % cols) + cols) % cols;
    }
    return null;
  };

  const capWrappedSteps = (dr: number, dc: number, baseSteps: number): number => {
    if (ignoreVariantRules) return baseSteps;
    if (rules.wrapHorizontal && dc !== 0 && dr === 0) return Math.min(baseSteps, Math.max(1, cols - 1));
    if (rules.wrapVertical && dr !== 0 && dc === 0) return Math.min(baseSteps, Math.max(1, rows - 1));
    if ((rules.wrapHorizontal || rules.wrapVertical) && dr !== 0 && dc !== 0) {
      return Math.min(baseSteps, Math.max(rows, cols));
    }
    return baseSteps;
  };

  const addSlide = (dr: number, dc: number, maxSteps: number, canJump = false) => {
    const effectiveCanJump = !jumpForbidden && (canJump || globalCanJump);
    let cappedSteps =
      !ignoreVariantRules && pieceStepCap > 0
        ? Math.min(maxSteps, pieceStepCap)
        : maxSteps;
    cappedSteps = capWrappedSteps(dr, dc, cappedSteps);

    for (let step = 1; step <= cappedSteps; step++) {
      const nr = wrapRow(r0 + dr * step);
      if (nr === null) break;
      const nc = wrapCol(c0 + dc * step);
      if (nc === null) break;
      const to = nr * cols + nc;
      if (to === from) break;
      if (!isCellPlayable(state.board, to)) {
        if (!effectiveCanJump) break;
        continue;
      }
      const dirOk = isDirectionPermitted(dr * step, dc * step, to);
      const entryOk = isEntryPermitted(to);
      const specialOk = ignoreVariantRules || isSpecialEntryAllowed(rules, state.board, piece.pieceId, to, piece.side);

      const target = state.pieces[to];
      if (!target) {
        if (dirOk && entryOk) {
          moves.push({ from, to });
        } else if (!specialOk && !effectiveCanJump) {
          break;
        }
      } else {
        const alliedNonCapturable =
          areSidesAllied(rules, piece.side, target.side) && !isTargetSideCapturable(target.side);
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
        if (!effectiveCanJump) {
          if (canPassAllies && alliedNonCapturable) continue;
          break;
        }
      }
    }
  };

  const emitCannonMoves = (maxSteps: number) => {
    for (let d = 0; d < ORTHO_4_DIRS.length; d++) {
      const [dr, dc] = ORTHO_4_DIRS[d];
      let cappedSteps =
        !ignoreVariantRules && pieceStepCap > 0
          ? Math.min(maxSteps, pieceStepCap)
          : maxSteps;
      cappedSteps = capWrappedSteps(dr, dc, cappedSteps);
      let screens = 0;
      for (let step = 1; step <= cappedSteps; step++) {
        const nr = wrapRow(r0 + dr * step);
        if (nr === null) break;
        const nc = wrapCol(c0 + dc * step);
        if (nc === null) break;
        const to = nr * cols + nc;
        if (to === from) break;
        if (!isCellPlayable(state.board, to)) break;

        const target = state.pieces[to];
        const dirOk = isDirectionPermitted(dr * step, dc * step, to);
        const entryOk = isEntryPermitted(to);

        if (screens === 0) {
          if (!target) {
            if (!forAttackCheck && !forDefenseCheck && dirOk && entryOk) {
              moves.push({ from, to });
            }
          } else {
            screens = 1;
          }
        } else {
          if (!target) {
            if ((forAttackCheck || forDefenseCheck) && dirOk && entryOk) {
              moves.push({ from, to });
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
            break;
          }
        }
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
    const nr = wrapRow(r0 + dr);
    if (nr === null) return;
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
      : (!ignoreVariantRules && rules.promoteToPieceId) ||
        (!ignoreVariantRules && rules.promotionChoicesOverride?.length
          ? rules.promotionChoicesOverride[0]
          : undefined) ||
        'builtin:Q';

  const emitKnightLeaps = () => {
    for (let i = 0; i < KNIGHT_8_JUMPS.length; i++) {
      const [dr, dc] = KNIGHT_8_JUMPS[i];
      if (jumpForbidden) {
        const legR = wrapRow(r0 + (Math.abs(dr) === 2 ? Math.sign(dr) : 0));
        const legC = wrapCol(c0 + (Math.abs(dc) === 2 ? Math.sign(dc) : 0));
        if (legR === null || legC === null) continue;
        const legSq = legR * cols + legC;
        if (!isCellPlayable(state.board, legSq) || state.pieces[legSq]) continue;
      }
      addJump(dr, dc);
    }
  };

  const emitTemplateMoves = (templateId: string, allowCastle: boolean) => {
    if (templateId === 'builtin:R') {
      if (isCannonPiece && piece.pieceId === 'builtin:R') {
        emitCannonMoves(maxDim);
      } else {
        for (let i = 0; i < ORTHO_4_DIRS.length; i++) {
          addSlide(ORTHO_4_DIRS[i][0], ORTHO_4_DIRS[i][1], maxDim);
        }
      }
    } else if (templateId === 'builtin:B') {
      for (let i = 0; i < DIAG_4_DIRS.length; i++) {
        addSlide(DIAG_4_DIRS[i][0], DIAG_4_DIRS[i][1], maxDim);
      }
    } else if (templateId === 'builtin:Q') {
      if (isCannonPiece && piece.pieceId === 'builtin:Q') {
        emitCannonMoves(maxDim);
        for (let i = 0; i < DIAG_4_DIRS.length; i++) {
          addSlide(DIAG_4_DIRS[i][0], DIAG_4_DIRS[i][1], maxDim);
        }
      } else {
        for (let i = 0; i < ALL_8_DIRS.length; i++) {
          addSlide(ALL_8_DIRS[i][0], ALL_8_DIRS[i][1], maxDim);
        }
      }
    } else if (templateId === 'builtin:N') {
      emitKnightLeaps();
    } else if (templateId === 'builtin:K') {
      const kRange = pieceExpandedRange > 1 ? pieceExpandedRange : 1;
      for (let i = 0; i < ALL_8_DIRS.length; i++) {
        if (kRange > 1) addSlide(ALL_8_DIRS[i][0], ALL_8_DIRS[i][1], kRange);
        else addJump(ALL_8_DIRS[i][0], ALL_8_DIRS[i][1]);
      }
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
            const r1 = wrapRow(r0 + dr);
            if (r1 === null) continue;
            const c1 = wrapCol(c0 + dc);
            if (c1 === null) continue;
            const to1 = r1 * cols + c1;
            const isPromo = isPawnPromotionSquare(state.board, r1, c1, fdr, fdc, rules, piece.side, ignoreVariantRules);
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
        const capR = wrapRow(r0 + fdr);
        const capC = wrapCol(c0 + fdc);
        if (capR !== null && capC !== null) {
          const to = capR * cols + capC;
          const target = state.pieces[to];
          const isPromo = isPawnPromotionSquare(state.board, capR, capC, fdr, fdc, rules, piece.side, ignoreVariantRules);
          if (isCellPlayable(state.board, to) && isDirectionPermitted(fdr, fdc, to) && isEntryPermitted(to)) {
            if (forAttackCheck || forDefenseCheck) {
              if (!target || (isTargetSideCapturable(target.side) && canCaptureVictim(target.pieceId, to, fdr, fdc))) {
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
          const r1 = wrapRow(r0 + fdr);
          const c1 = wrapCol(c0 + fdc);
          if (r1 !== null && c1 !== null) {
            const to1 = r1 * cols + c1;
            if (isCellPlayable(state.board, to1)) {
              const target1 = state.pieces[to1];
              const isPromo = isPawnPromotionSquare(state.board, r1, c1, fdr, fdc, rules, piece.side, ignoreVariantRules);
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
                  const rN = wrapRow(r0 + fdr * step);
                  const cN = wrapCol(c0 + fdc * step);
                  if (rN === null || cN === null) break;
                  const toN = rN * cols + cN;
                  if (
                    isCellPlayable(state.board, toN) &&
                    !state.pieces[toN] &&
                    isDirectionPermitted(fdr * step, fdc * step, toN) &&
                    isEntryPermitted(toN)
                  ) {
                    const isPromoN = isPawnPromotionSquare(state.board, rN, cN, fdr, fdc, rules, piece.side, ignoreVariantRules);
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
            const rb = wrapRow(r0 - fdr);
            const cb = wrapCol(c0 - fdc);
            if (rb !== null && cb !== null) {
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
          const r1 = wrapRow(r0 + fdr);
          const c1 = wrapCol(c0 + fdc);
          if (r1 !== null && c1 !== null) {
            const to1 = r1 * cols + c1;
            const t1 = state.pieces[to1];
            if (
              isCellPlayable(state.board, to1) &&
              isDirectionPermitted(fdr, fdc, to1) &&
              isEntryPermitted(to1) &&
              (!t1 || (isTargetSideCapturable(t1.side) && canCaptureVictim(t1.pieceId, to1, fdr, fdc)))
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
          const nr = wrapRow(r0 + dr);
          const nc = wrapCol(c0 + dc);
          if (nr === null || nc === null) continue;
          const to = nr * cols + nc;
          if (!isCellPlayable(state.board, to)) continue;
          if (!isDirectionPermitted(dr, dc, to)) continue;
          if (!isEntryPermitted(to)) continue;

          const target = state.pieces[to];
          const isPromo = isPawnPromotionSquare(state.board, nr, nc, fdr, fdc, rules, piece.side, ignoreVariantRules);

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
            const nr = wrapRow(r0 + dr);
            const nc = wrapCol(c0 + dc);
            if (nr === null || nc === null) continue;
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
        if (isCannonPiece) {
          emitCannonMoves(maxRange);
        } else {
          for (let i = 0; i < ORTHO_4_DIRS.length; i++) {
            addSlide(ORTHO_4_DIRS[i][0], ORTHO_4_DIRS[i][1], maxRange, canJump);
          }
        }
      }
      if (def.moves.bishop) {
        for (let i = 0; i < DIAG_4_DIRS.length; i++) {
          addSlide(DIAG_4_DIRS[i][0], DIAG_4_DIRS[i][1], maxRange, canJump);
        }
      }
      if (def.moves.knight) {
        emitKnightLeaps();
      }
      if (def.moves.king) {
        const kRange = pieceExpandedRange > 1 ? pieceExpandedRange : 1;
        for (let i = 0; i < ALL_8_DIRS.length; i++) {
          if (kRange > 1) addSlide(ALL_8_DIRS[i][0], ALL_8_DIRS[i][1], kRange);
          else addJump(ALL_8_DIRS[i][0], ALL_8_DIRS[i][1]);
        }
      }
      if (def.moves.pawn) {
        emitTemplateMoves('builtin:P', false);
      }
      if (parsed.berolina) {
        const diags: [number, number][] = fdr !== 0 ? [[fdr, -1], [fdr, 1]] : [[-1, fdc], [1, fdc]];
        if (!forAttackCheck && !forDefenseCheck) {
          for (const [dr, dc] of diags) {
            const nr = wrapRow(r0 + dr);
            const nc = wrapCol(c0 + dc);
            if (nr !== null && nc !== null) {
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
        const capR = wrapRow(r0 + fdr);
        const capC = wrapCol(c0 + fdc);
        if (capR !== null && capC !== null) {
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
        for (let i = 0; i < KNIGHT_8_JUMPS.length; i++) {
          addSlide(KNIGHT_8_JUMPS[i][0], KNIGHT_8_JUMPS[i][1], maxRange, canJump);
        }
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
        if (isCannonPiece) {
          emitCannonMoves(maxRange);
        } else {
          for (let i = 0; i < ALL_8_DIRS.length; i++) {
            addJump(ALL_8_DIRS[i][0], ALL_8_DIRS[i][1]);
          }
        }
      }
    } else {
      // Unknown custom piece fallback: king step
      for (let i = 0; i < ORTHO_4_DIRS.length; i++) {
        addJump(ORTHO_4_DIRS[i][0], ORTHO_4_DIRS[i][1]);
      }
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
    if (isBoardSpecial(state.board, from)) {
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
    for (let i = 0; i < ALL_8_DIRS.length; i++) {
      const [dr, dc] = ALL_8_DIRS[i];
      const nr = wrapRow(r0 + dr);
      const nc = wrapCol(c0 + dc);
      if (nr === null || nc === null) continue;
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
  if (moves.length <= 1) return moves;
  const unique = new Map<number, LegalMove>();
  for (let i = 0; i < moves.length; i++) {
    const m = moves[i];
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

function canPieceAttackSquare(
  state: GameState,
  from: number,
  targetSquare: number,
  forDefenseCheck = false
): boolean {
  const piece = state.pieces[from];
  if (!piece || piece.frozenTurns > 0) return false;
  if (!isCellPlayable(state.board, targetSquare)) return false;

  const rules = getStateRules(state);
  const capCount = piece.capturesMade || 0;
  if (
    !forDefenseCheck &&
    (piece.forcedImmobile ||
      rules.immobilePieces.some((f) => doesPieceMatchFilter(piece.pieceId, f, piece.side)) ||
      (rules.pieceEvolutionOnCaptures || []).some(
        (evo) =>
          evo.becomeImmobile &&
          capCount >= evo.threshold &&
          doesPieceMatchFilter(piece.pieceId, evo.filter, piece.side)
      ) ||
      (rules.timedRules || []).some(
        (tr) =>
          tr.kind === 'global_immobile_until' &&
          state.fullMoveNumber < tr.turnThreshold &&
          doesPieceMatchFilter(piece.pieceId, tr.targetFilter || 'all', piece.side)
      ) ||
      isFrozenByImmobilizer(state, from, piece, rules))
  ) {
    return false;
  }

  const unlockedBackwardByTurn = (rules.timedRules || []).some(
    (tr) =>
      tr.kind === 'unlock_backward_after' &&
      state.fullMoveNumber >= tr.turnThreshold &&
      doesPieceMatchFilter(piece.pieceId, tr.targetFilter || 'all', piece.side)
  );
  const enabledJumpByTurn = (rules.timedRules || []).some(
    (tr) =>
      tr.kind === 'enable_jump_after' &&
      state.fullMoveNumber >= tr.turnThreshold &&
      doesPieceMatchFilter(piece.pieceId, tr.targetFilter || 'all', piece.side)
  );

  const customDef = state.customPieceMap[piece.pieceId];
  const parsedCustom = customDef ? parsePieceTextConfig(customDef) : null;
  let cachedCustomArr: PieceDef[] | null = null;
  const getCustomArr = (): PieceDef[] => {
    if (!cachedCustomArr) cachedCustomArr = getAllCustomPiecesCached(state.customPieceMap);
    return cachedCustomArr;
  };
  const { rows, cols } = state.board;
  const r0 = Math.floor(from / cols);
  const c0 = from % cols;
  const targetR = Math.floor(targetSquare / cols);
  const targetC = targetSquare % cols;
  const diffR = targetR - r0;
  const diffC = targetC - c0;
  const [fdr, fdc] = getForwardDirection(state, piece.side);

  const jumpForbidden =
    !enabledJumpByTurn &&
    rules.forbidJumpPieces.some((f) => doesPieceMatchFilter(piece.pieceId, f, piece.side));
  const globalCanJump =
    !jumpForbidden &&
    (enabledJumpByTurn ||
      rules.allCanJump ||
      rules.canJumpPieces.some((f) => doesPieceMatchFilter(piece.pieceId, f, piece.side)));
  const canPassAllies =
    Boolean(parsedCustom?.passThroughAllies) ||
    Boolean(rules.passThroughAlliesPieces?.some((f) => doesPieceMatchFilter(piece.pieceId, f, piece.side)));
  const isCannonPiece =
    Boolean(parsedCustom?.cannon) ||
    Boolean(rules.cannonPieces?.some((f) => doesPieceMatchFilter(piece.pieceId, f, piece.side)));

  const pieceStepCap = Object.entries(rules.pieceMaxSteps).reduce((acc, [filter, cap]) => {
    if (cap > 0 && doesPieceMatchFilter(piece.pieceId, filter, piece.side)) {
      return acc > 0 ? Math.min(acc, cap) : cap;
    }
    return acc;
  }, rules.maxStepsPerMove || 0);

  const pieceExpandedRange = Object.entries(rules.pieceSlideRange || {}).reduce((acc, [filter, rng]) => {
    if (rng > acc && doesPieceMatchFilter(piece.pieceId, filter, piece.side)) {
      return rng;
    }
    return acc;
  }, 0);

  const isDirectionPermitted = (drFromStart: number, dcFromStart: number, to: number): boolean => {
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
    if (forDefenseCheck) return allied;
    if (!allied) return true;
    if (sameSide) return rules.allowFriendlyCapture;
    return rules.allowTeammateCapture;
  };

  const canCaptureVictim = (
    victimPieceId: string,
    victimSq: number,
    drFromStart: number,
    dcFromStart: number
  ): boolean => {
    if (forDefenseCheck) return true;
    const victimPiece = state.pieces[victimSq];
    if (
      victimPiece &&
      areSidesAllied(rules, piece.side, victimPiece.side) &&
      isRoyalPiece(victimPieceId, state.customPieceMap, rules, victimPiece.side)
    ) {
      return false;
    }
    const dot = drFromStart * fdr + dcFromStart * fdc;
    return canPieceCaptureTarget(
      rules,
      state.board,
      piece.pieceId,
      from,
      victimPieceId,
      victimSq,
      getCustomArr(),
      state.fullMoveNumber,
      {
        attackerValue: getPieceValue(piece.pieceId, state.customPieceMap),
        victimValue: getPieceValue(victimPieceId, state.customPieceMap),
        isVictimDefended: false,
        isVictimAdjacentToKing: false,
        isVictimUnmoved: false,
        lastCaptureSquare: state.lastCaptureSquare ?? null,
        isBackwardMove: dot < 0,
        attackerSide: piece.side,
        victimSide: victimPiece?.side,
      }
    ).allowed;
  };

  const hasWrap = rules.wrapHorizontal || rules.wrapVertical;

  const wrapRow = (rawRow: number): number | null => {
    if (rawRow >= 0 && rawRow < rows) return rawRow;
    if (rules.wrapVertical) return ((rawRow % rows) + rows) % rows;
    return null;
  };

  const wrapCol = (rawCol: number): number | null => {
    if (rawCol >= 0 && rawCol < cols) return rawCol;
    if (rules.wrapHorizontal) return ((rawCol % cols) + cols) % cols;
    return null;
  };

  const capWrappedSteps = (dr: number, dc: number, baseSteps: number): number => {
    if (rules.wrapHorizontal && dc !== 0 && dr === 0) return Math.min(baseSteps, Math.max(1, cols - 1));
    if (rules.wrapVertical && dr !== 0 && dc === 0) return Math.min(baseSteps, Math.max(1, rows - 1));
    if ((rules.wrapHorizontal || rules.wrapVertical) && dr !== 0 && dc !== 0) {
      return Math.min(baseSteps, Math.max(rows, cols));
    }
    return baseSteps;
  };

  const checkSlide = (dr: number, dc: number, maxSteps: number, canJump = false): boolean => {
    const effectiveCanJump = !jumpForbidden && (canJump || globalCanJump);
    let cappedSteps = pieceStepCap > 0 ? Math.min(maxSteps, pieceStepCap) : maxSteps;
    cappedSteps = capWrappedSteps(dr, dc, cappedSteps);

    if (!hasWrap) {
      let stepTarget = 0;
      if (dr === 0) {
        if (diffR !== 0 || diffC === 0 || diffC % dc !== 0) return false;
        stepTarget = diffC / dc;
      } else if (dc === 0) {
        if (diffC !== 0 || diffR === 0 || diffR % dr !== 0) return false;
        stepTarget = diffR / dr;
      } else {
        if (diffR === 0 || diffC === 0 || diffR % dr !== 0 || diffC % dc !== 0) return false;
        const sr = diffR / dr;
        const sc = diffC / dc;
        if (sr !== sc) return false;
        stepTarget = sr;
      }
      if (stepTarget < 1 || stepTarget > cappedSteps) return false;

      if (effectiveCanJump) {
        if (!isDirectionPermitted(diffR, diffC, targetSquare) || !isEntryPermitted(targetSquare)) {
          return false;
        }
        const target = state.pieces[targetSquare];
        if (!target) return true;
        return (
          isTargetSideCapturable(target.side) &&
          canCaptureVictim(target.pieceId, targetSquare, diffR, diffC)
        );
      }

      for (let step = 1; step < stepTarget; step++) {
        const to = (r0 + dr * step) * cols + (c0 + dc * step);
        if (!isCellPlayable(state.board, to)) return false;
        const occ = state.pieces[to];
        if (occ) {
          const alliedPass =
            canPassAllies &&
            areSidesAllied(rules, piece.side, occ.side) &&
            !isTargetSideCapturable(occ.side);
          if (!alliedPass) return false;
        } else if (!isSpecialEntryAllowed(rules, state.board, piece.pieceId, to, piece.side)) {
          return false;
        }
      }
      if (!isDirectionPermitted(diffR, diffC, targetSquare) || !isEntryPermitted(targetSquare)) {
        return false;
      }
      const target = state.pieces[targetSquare];
      if (!target) return true;
      return (
        isTargetSideCapturable(target.side) &&
        canCaptureVictim(target.pieceId, targetSquare, diffR, diffC)
      );
    }

    for (let step = 1; step <= cappedSteps; step++) {
      const nr = wrapRow(r0 + dr * step);
      if (nr === null) break;
      const nc = wrapCol(c0 + dc * step);
      if (nc === null) break;
      const to = nr * cols + nc;
      if (to === from) break;
      if (!isCellPlayable(state.board, to)) {
        if (!effectiveCanJump) break;
        continue;
      }
      const occ = state.pieces[to];
      if (to === targetSquare) {
        if (!isDirectionPermitted(dr * step, dc * step, to) || !isEntryPermitted(to)) {
          return false;
        }
        if (!occ) return true;
        return (
          isTargetSideCapturable(occ.side) &&
          canCaptureVictim(occ.pieceId, to, dr * step, dc * step)
        );
      }
      if (!occ) {
        if (!isSpecialEntryAllowed(rules, state.board, piece.pieceId, to, piece.side) && !effectiveCanJump) {
          break;
        }
      } else if (!effectiveCanJump) {
        const alliedPass =
          canPassAllies &&
          areSidesAllied(rules, piece.side, occ.side) &&
          !isTargetSideCapturable(occ.side);
        if (alliedPass) continue;
        break;
      }
    }
    return false;
  };

  const checkCannon = (maxSteps: number): boolean => {
    for (let d = 0; d < ORTHO_4_DIRS.length; d++) {
      const [dr, dc] = ORTHO_4_DIRS[d];
      if (!hasWrap) {
        if (dr === 0 && (diffR !== 0 || Math.sign(diffC) !== Math.sign(dc))) continue;
        if (dc === 0 && (diffC !== 0 || Math.sign(diffR) !== Math.sign(dr))) continue;
      }
      let cappedSteps = pieceStepCap > 0 ? Math.min(maxSteps, pieceStepCap) : maxSteps;
      cappedSteps = capWrappedSteps(dr, dc, cappedSteps);
      let screens = 0;
      for (let step = 1; step <= cappedSteps; step++) {
        const nr = wrapRow(r0 + dr * step);
        if (nr === null) break;
        const nc = wrapCol(c0 + dc * step);
        if (nc === null) break;
        const to = nr * cols + nc;
        if (to === from) break;
        if (!isCellPlayable(state.board, to)) break;
        const occ = state.pieces[to];
        if (screens === 0) {
          if (to === targetSquare) return false;
          if (occ) screens = 1;
        } else {
          if (to === targetSquare) {
            if (!isDirectionPermitted(dr * step, dc * step, to) || !isEntryPermitted(to)) {
              return false;
            }
            if (!occ) return true;
            return (
              isTargetSideCapturable(occ.side) &&
              canCaptureVictim(occ.pieceId, to, dr * step, dc * step)
            );
          }
          if (occ) break;
        }
      }
    }
    return false;
  };

  const checkJump = (dr: number, dc: number): boolean => {
    if (pieceStepCap > 0 && Math.max(Math.abs(dr), Math.abs(dc)) > pieceStepCap) return false;
    const nr = wrapRow(r0 + dr);
    if (nr === null) return false;
    const nc = wrapCol(c0 + dc);
    if (nc === null) return false;
    const to = nr * cols + nc;
    if (to !== targetSquare || to === from) return false;
    if (!isDirectionPermitted(dr, dc, to) || !isEntryPermitted(to)) return false;
    const occ = state.pieces[to];
    if (!occ) return true;
    return isTargetSideCapturable(occ.side) && canCaptureVictim(occ.pieceId, to, dr, dc);
  };

  const maxDim = Math.max(rows, cols);

  const checkKnightLeaps = (): boolean => {
    for (let i = 0; i < KNIGHT_8_JUMPS.length; i++) {
      const [dr, dc] = KNIGHT_8_JUMPS[i];
      if (!hasWrap && (dr !== diffR || dc !== diffC)) continue;
      if (jumpForbidden) {
        const legR = wrapRow(r0 + (Math.abs(dr) === 2 ? Math.sign(dr) : 0));
        const legC = wrapCol(c0 + (Math.abs(dc) === 2 ? Math.sign(dc) : 0));
        if (legR === null || legC === null) continue;
        const legSq = legR * cols + legC;
        if (!isCellPlayable(state.board, legSq) || state.pieces[legSq]) continue;
      }
      if (checkJump(dr, dc)) return true;
    }
    return false;
  };

  const checkTemplate = (templateId: string): boolean => {
    if (templateId === 'builtin:R') {
      if (isCannonPiece && piece.pieceId === 'builtin:R') return checkCannon(maxDim);
      for (let i = 0; i < ORTHO_4_DIRS.length; i++) {
        if (checkSlide(ORTHO_4_DIRS[i][0], ORTHO_4_DIRS[i][1], maxDim)) return true;
      }
      return false;
    }
    if (templateId === 'builtin:B') {
      for (let i = 0; i < DIAG_4_DIRS.length; i++) {
        if (checkSlide(DIAG_4_DIRS[i][0], DIAG_4_DIRS[i][1], maxDim)) return true;
      }
      return false;
    }
    if (templateId === 'builtin:Q') {
      if (isCannonPiece && piece.pieceId === 'builtin:Q') {
        if (checkCannon(maxDim)) return true;
        for (let i = 0; i < DIAG_4_DIRS.length; i++) {
          if (checkSlide(DIAG_4_DIRS[i][0], DIAG_4_DIRS[i][1], maxDim)) return true;
        }
        return false;
      }
      for (let i = 0; i < ALL_8_DIRS.length; i++) {
        if (checkSlide(ALL_8_DIRS[i][0], ALL_8_DIRS[i][1], maxDim)) return true;
      }
      return false;
    }
    if (templateId === 'builtin:N') {
      return checkKnightLeaps();
    }
    if (templateId === 'builtin:K') {
      const kRange = pieceExpandedRange > 1 ? pieceExpandedRange : 1;
      for (let i = 0; i < ALL_8_DIRS.length; i++) {
        if (kRange > 1 ? checkSlide(ALL_8_DIRS[i][0], ALL_8_DIRS[i][1], kRange) : checkJump(ALL_8_DIRS[i][0], ALL_8_DIRS[i][1])) {
          return true;
        }
      }
      return false;
    }
    if (templateId === 'builtin:P') {
      if (!hasWrap && Math.abs(diffR) > 2 && Math.abs(diffC) > 2) return false;
      const diagOffsets = getPawnFlankOffsets(fdr, fdc);
      const backwardDiagOffsets = getPawnBackwardFlankOffsets(fdr, fdc);
      const pawnCanMoveBackward =
        unlockedBackwardByTurn ||
        rules.allowPawnBackward ||
        (rules.allowPawnBackwardSides || []).includes(piece.side);

      if (rules.berolinaPawns) {
        const capR = wrapRow(r0 + fdr);
        const capC = wrapCol(c0 + fdc);
        if (capR !== null && capC !== null && capR * cols + capC === targetSquare) {
          const target = state.pieces[targetSquare];
          if (
            isDirectionPermitted(fdr, fdc, targetSquare) &&
            isEntryPermitted(targetSquare) &&
            (!target || canCaptureVictim(target.pieceId, targetSquare, fdr, fdc)) &&
            !rules.noCapturePieces.some((f) => doesPieceMatchFilter(piece.pieceId, f, piece.side))
          ) {
            return true;
          }
        }
        return false;
      }

      if (rules.pawnCaptureForward) {
        const r1 = wrapRow(r0 + fdr);
        const c1 = wrapCol(c0 + fdc);
        if (r1 !== null && c1 !== null && r1 * cols + c1 === targetSquare) {
          const t1 = state.pieces[targetSquare];
          if (
            isDirectionPermitted(fdr, fdc, targetSquare) &&
            isEntryPermitted(targetSquare) &&
            (!t1 || (isTargetSideCapturable(t1.side) && canCaptureVictim(t1.pieceId, targetSquare, fdr, fdc)))
          ) {
            return true;
          }
        }
      }

      const activeDiagOffsets = pawnCanMoveBackward
        ? [...diagOffsets, ...backwardDiagOffsets]
        : diagOffsets;
      for (const [dr, dc] of activeDiagOffsets) {
        const nr = wrapRow(r0 + dr);
        const nc = wrapCol(c0 + dc);
        if (nr === null || nc === null || nr * cols + nc !== targetSquare) continue;
        if (!isDirectionPermitted(dr, dc, targetSquare) || !isEntryPermitted(targetSquare)) continue;
        const target = state.pieces[targetSquare];
        if (!target || (isTargetSideCapturable(target.side) && canCaptureVictim(target.pieceId, targetSquare, dr, dc))) {
          if (!rules.noCapturePieces.some((f) => doesPieceMatchFilter(piece.pieceId, f, piece.side))) {
            return true;
          }
        }
      }

      if (rules.pawnCaptureSideways) {
        const sidewaysOffsets = getPawnSidewaysOffsets(fdr, fdc);
        for (const [dr, dc] of sidewaysOffsets) {
          const nr = wrapRow(r0 + dr);
          const nc = wrapCol(c0 + dc);
          if (nr === null || nc === null || nr * cols + nc !== targetSquare) continue;
          const target = state.pieces[targetSquare];
          if (
            target &&
            isDirectionPermitted(dr, dc, targetSquare) &&
            isEntryPermitted(targetSquare) &&
            isTargetSideCapturable(target.side) &&
            canCaptureVictim(target.pieceId, targetSquare, dr, dc)
          ) {
            return true;
          }
        }
      }
      return false;
    }

    const tDef = state.customPieceMap[templateId];
    if (tDef) {
      const parsed = parsePieceTextConfig(tDef);
      const maxRange = tDef.moves.maxRange > 0 ? tDef.moves.maxRange : parsed.extraRange || maxDim;
      const canJump = Boolean(tDef.moves.canJump || parsed.canJump);
      if (tDef.moves.rook) {
        for (let i = 0; i < ORTHO_4_DIRS.length; i++) {
          if (checkSlide(ORTHO_4_DIRS[i][0], ORTHO_4_DIRS[i][1], maxRange, canJump)) return true;
        }
      }
      if (tDef.moves.bishop) {
        for (let i = 0; i < DIAG_4_DIRS.length; i++) {
          if (checkSlide(DIAG_4_DIRS[i][0], DIAG_4_DIRS[i][1], maxRange, canJump)) return true;
        }
      }
      if (tDef.moves.knight) {
        for (let i = 0; i < KNIGHT_8_JUMPS.length; i++) {
          if (checkJump(KNIGHT_8_JUMPS[i][0], KNIGHT_8_JUMPS[i][1])) return true;
        }
      }
      if (tDef.moves.king) {
        for (let i = 0; i < ALL_8_DIRS.length; i++) {
          if (checkJump(ALL_8_DIRS[i][0], ALL_8_DIRS[i][1])) return true;
        }
      }
      if (parsed.nightrider) {
        for (let i = 0; i < KNIGHT_8_JUMPS.length; i++) {
          if (checkSlide(KNIGHT_8_JUMPS[i][0], KNIGHT_8_JUMPS[i][1], maxRange, canJump)) return true;
        }
      }
      for (const [dr, dc] of parsed.extraSlides) {
        if (checkSlide(dr, dc, maxRange, canJump)) return true;
      }
      for (const [dr, dc] of parsed.extraLeaps) {
        if (checkJump(dr, dc)) return true;
      }
    }
    return false;
  };

  const matchingReplacements = Object.entries(rules.replacePieceMoves || {})
    .filter(([filter]) => doesPieceMatchFilter(piece.pieceId, filter, piece.side))
    .flatMap(([, ids]) => ids);

  if (matchingReplacements.length > 0) {
    for (const tmplId of matchingReplacements) {
      if (checkTemplate(tmplId)) return true;
    }
  } else if (
    piece.pieceId === 'builtin:R' ||
    piece.pieceId === 'builtin:B' ||
    piece.pieceId === 'builtin:Q' ||
    piece.pieceId === 'builtin:N' ||
    piece.pieceId === 'builtin:K' ||
    piece.pieceId === 'builtin:P'
  ) {
    if (checkTemplate(piece.pieceId)) return true;
  } else if (customDef && parsedCustom) {
    const maxRange = customDef.moves.maxRange > 0 ? customDef.moves.maxRange : parsedCustom.extraRange || maxDim;
    const canJump = !jumpForbidden && Boolean(customDef.moves.canJump || parsedCustom.canJump);
    if (customDef.moves.rook) {
      if (isCannonPiece) {
        if (checkCannon(maxRange)) return true;
      } else {
        for (let i = 0; i < ORTHO_4_DIRS.length; i++) {
          if (checkSlide(ORTHO_4_DIRS[i][0], ORTHO_4_DIRS[i][1], maxRange, canJump)) return true;
        }
      }
    }
    if (customDef.moves.bishop) {
      for (let i = 0; i < DIAG_4_DIRS.length; i++) {
        if (checkSlide(DIAG_4_DIRS[i][0], DIAG_4_DIRS[i][1], maxRange, canJump)) return true;
      }
    }
    if (customDef.moves.knight && checkKnightLeaps()) return true;
    if (customDef.moves.king) {
      const kRange = pieceExpandedRange > 1 ? pieceExpandedRange : 1;
      for (let i = 0; i < ALL_8_DIRS.length; i++) {
        if (kRange > 1 ? checkSlide(ALL_8_DIRS[i][0], ALL_8_DIRS[i][1], kRange) : checkJump(ALL_8_DIRS[i][0], ALL_8_DIRS[i][1])) {
          return true;
        }
      }
    }
    if (customDef.moves.pawn && checkTemplate('builtin:P')) return true;
    if (parsedCustom.berolina) {
      const capR = wrapRow(r0 + fdr);
      const capC = wrapCol(c0 + fdc);
      if (capR !== null && capC !== null && capR * cols + capC === targetSquare) {
        const target = state.pieces[targetSquare];
        if (
          target &&
          isDirectionPermitted(fdr, fdc, targetSquare) &&
          isEntryPermitted(targetSquare) &&
          isTargetSideCapturable(target.side) &&
          canCaptureVictim(target.pieceId, targetSquare, fdr, fdc)
        ) {
          return true;
        }
      }
    }
    if (parsedCustom.nightrider) {
      for (let i = 0; i < KNIGHT_8_JUMPS.length; i++) {
        if (checkSlide(KNIGHT_8_JUMPS[i][0], KNIGHT_8_JUMPS[i][1], maxRange, canJump)) return true;
      }
    }
    for (const [dr, dc] of parsedCustom.extraSlides) {
      if (checkSlide(dr, dc, maxRange, canJump)) return true;
    }
    for (const [dr, dc] of parsedCustom.extraLeaps) {
      if (checkJump(dr, dc)) return true;
    }
    if (
      !customDef.moves.rook &&
      !customDef.moves.bishop &&
      !customDef.moves.knight &&
      !customDef.moves.king &&
      !customDef.moves.pawn &&
      !parsedCustom.berolina &&
      !parsedCustom.nightrider &&
      parsedCustom.extraSlides.length === 0 &&
      parsedCustom.extraLeaps.length === 0
    ) {
      if (isCannonPiece) {
        if (checkCannon(maxRange)) return true;
      } else {
        for (let i = 0; i < ALL_8_DIRS.length; i++) {
          if (checkJump(ALL_8_DIRS[i][0], ALL_8_DIRS[i][1])) return true;
        }
      }
    }
  } else {
    for (let i = 0; i < ORTHO_4_DIRS.length; i++) {
      if (checkJump(ORTHO_4_DIRS[i][0], ORTHO_4_DIRS[i][1])) return true;
    }
  }

  for (const [filter, grantedIds] of Object.entries(rules.grantPieceMoves || {})) {
    if (doesPieceMatchFilter(piece.pieceId, filter, piece.side)) {
      for (const tmplId of grantedIds) {
        if (tmplId !== piece.pieceId && checkTemplate(tmplId)) return true;
      }
    }
  }
  if (isBoardSpecial(state.board, from)) {
    for (const [filter, grantedIds] of Object.entries(rules.specialGrantPieceMoves || {})) {
      if (doesPieceMatchFilter(piece.pieceId, filter, piece.side)) {
        for (const tmplId of grantedIds) {
          if (tmplId !== piece.pieceId && checkTemplate(tmplId)) return true;
        }
      }
    }
  }
  for (const evo of rules.pieceEvolutionOnCaptures || []) {
    if (
      evo.grantPieceId &&
      capCount >= evo.threshold &&
      doesPieceMatchFilter(piece.pieceId, evo.filter, piece.side) &&
      evo.grantPieceId !== piece.pieceId &&
      checkTemplate(evo.grantPieceId)
    ) {
      return true;
    }
  }
  if (piece.grantedMoveIds && piece.grantedMoveIds.length > 0) {
    for (const tmplId of piece.grantedMoveIds) {
      if (tmplId !== piece.pieceId && checkTemplate(tmplId)) return true;
    }
  }

  return false;
}

export function isSquareAttackedByEnemy(
  state: GameState,
  square: number,
  defenderSide: PlayerSide
): boolean {
  const rules = getStateRules(state);
  for (const idxStr in state.pieces) {
    const p = state.pieces[Number(idxStr)];
    if (areSidesAllied(rules, p.side, defenderSide) || state.eliminatedSides.includes(p.side)) {
      continue;
    }
    if (canPieceAttackSquare(state, Number(idxStr), square, false)) return true;
  }
  return false;
}

function isSquareDefendedByAlly(
  state: GameState,
  square: number,
  allySide: PlayerSide
): boolean {
  const rules = getStateRules(state);
  for (const idxStr in state.pieces) {
    const sq = Number(idxStr);
    const p = state.pieces[sq];
    if (
      sq === square ||
      !areSidesAllied(rules, p.side, allySide) ||
      state.eliminatedSides.includes(p.side)
    ) {
      continue;
    }
    if (canPieceAttackSquare(state, sq, square, true)) return true;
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
  for (let i = 0; i < ALL_8_DIRS.length; i++) {
    const [dr, dc] = ALL_8_DIRS[i];
    const nr = r0 + dr;
    const nc = c0 + dc;
    if (nr < 0 || nr >= rows || nc < 0 || nc >= cols) continue;
    const p = state.pieces[nr * cols + nc];
    if (
      p &&
      areSidesAllied(rules, p.side, side) &&
      !state.eliminatedSides.includes(p.side) &&
      isRoyalPiece(p.pieceId, state.customPieceMap, rules, p.side)
    ) {
      return true;
    }
  }
  return false;
}

function findRoyalSquares(state: GameState, side: PlayerSide, out?: number[]): number[] {
  const rules = getStateRules(state);
  const res = out || [];
  for (const idxStr in state.pieces) {
    const sq = Number(idxStr);
    const p = state.pieces[sq];
    if (p.side === side && isRoyalPiece(p.pieceId, state.customPieceMap, rules, p.side)) {
      res.push(sq);
    }
  }
  return res;
}

function findKingSquare(state: GameState, side: PlayerSide): number | null {
  const rules = getStateRules(state);
  for (const idxStr in state.pieces) {
    const sq = Number(idxStr);
    const p = state.pieces[sq];
    if (p.side === side && isRoyalPiece(p.pieceId, state.customPieceMap, rules, p.side)) {
      return sq;
    }
  }
  return null;
}

export function computeInCheckSides(state: GameState): PlayerSide[] {
  const rules = getStateRules(state);
  if (rules.noCheckRestriction) return [];
  const checked: PlayerSide[] = [];
  const royals: number[] = [];
  for (const side of state.activeSides) {
    if (state.eliminatedSides.includes(side)) continue;
    royals.length = 0;
    findRoyalSquares(state, side, royals);
    for (let i = 0; i < royals.length; i++) {
      if (isSquareAttackedByEnemy(state, royals[i], side)) {
        checked.push(side);
        break;
      }
    }
  }
  return checked;
}

function isKingSafeAfterSim(sim: GameState, side: PlayerSide, rules: CompiledVariantRules): boolean {
  if (!rules.royalPiecesOverride?.length) {
    const kSq = findKingSquare(sim, side);
    return kSq === null || !isSquareAttackedByEnemy(sim, kSq, side);
  }
  const royals = findRoyalSquares(sim, side);
  for (let i = 0; i < royals.length; i++) {
    if (isSquareAttackedByEnemy(sim, royals[i], side)) return false;
  }
  return true;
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
  const candidates = powers.length > 0 ? [...pseudo, ...powers] : pseudo;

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
  for (let i = 0; i < candidates.length; i++) {
    const move = candidates[i];
    const sim = applyMoveRaw(state, move, true);
    if (isKingSafeAfterSim(sim, currentSide, rules)) {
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
    for (const idxStr in state.pieces) {
      const sq = Number(idxStr);
      const p = state.pieces[sq];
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
        if (isPawnPromotionSquare(state.board, r, c, fdr, fdc, rules, side, false)) continue;
      }
      const candidate: LegalMove = {
        from: -1,
        to: sq,
        isDrop: true,
        dropPieceId: dropPid,
      };
      if (enforceKingSafety) {
        const sim = applyMoveRaw(state, candidate, true);
        if (!isKingSafeAfterSim(sim, side, rules)) {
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

export function hasAnyLegalMoveForSide(
  state: GameState,
  side: PlayerSide,
  includePowers = true
): boolean {
  if (state.winner) return false;
  if (getCurrentTurnSide(state) !== side) return false;
  const rules = getStateRules(state);
  const hasKing = findKingSquare(state, side) !== null;
  const enforceKingSafety =
    !rules.noCheckRestriction &&
    !rules.eliminateAllOverride &&
    hasKing &&
    (!state.variant.victoryType ||
      state.variant.victoryType === 'checkmate_or_king' ||
      state.variant.victoryType === 'king_of_hill');

  for (const idxStr in state.pieces) {
    const sq = Number(idxStr);
    const p = state.pieces[sq];
    if (p.side !== side) continue;
    const pseudo = getPseudoMovesForPiece(state, sq, false);
    if (!enforceKingSafety) {
      if (pseudo.length > 0) return true;
      if (includePowers && getSpecialPowerMoves(state, sq).length > 0) return true;
    } else {
      for (let i = 0; i < pseudo.length; i++) {
        const sim = applyMoveRaw(state, pseudo[i], true);
        if (isKingSafeAfterSim(sim, side, rules)) return true;
      }
      if (includePowers) {
        const powers = getSpecialPowerMoves(state, sq);
        for (let i = 0; i < powers.length; i++) {
          const sim = applyMoveRaw(state, powers[i], true);
          if (isKingSafeAfterSim(sim, side, rules)) return true;
        }
      }
    }
  }

  if (rules.allowPieceDrops && getCurrentTurnSide(state) === side) {
    if (getLegalDropMovesForSide(state, side).length > 0) return true;
  }
  return false;
}

export function getAllLegalMovesForSide(
  state: GameState,
  side: PlayerSide,
  includePowers = true
): LegalMove[] {
  if (state.winner) return [];
  const all: LegalMove[] = [];
  for (const idxStr in state.pieces) {
    const p = state.pieces[Number(idxStr)];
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
  const allCustomPieces = getAllCustomPiecesCached(state.customPieceMap);

  if (rules.immobilePieces.some((f) => doesPieceMatchFilter(piece.pieceId, f, piece.side))) {
    return 'Règle de la variante : cette pièce est immobile et ne peut pas se déplacer.';
  }
  if (piece.forcedImmobile) {
    return 'Règle de la variante : cette pièce a été immobilisée.';
  }
  if (isFrozenByImmobilizer(state, from, piece, rules)) {
    return 'Règle de la variante : cette pièce est immobilisée par une pièce paralysante adjacente.';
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

function applyMoveRaw(
  prevState: GameState,
  move: LegalMove,
  lightweightForCheck = false
): GameState {
  const state: GameState = lightweightForCheck
    ? cloneLightForCheck(prevState)
    : {
        ...prevState,
        pieces: { ...prevState.pieces },
        activeSides: [...prevState.activeSides],
        eliminatedSides: [...prevState.eliminatedSides],
        winningTeam: prevState.winningTeam ? [...prevState.winningTeam] : null,
        capturesCount: { ...prevState.capturesCount },
        checksDelivered: { ...(prevState.checksDelivered || { white: 0, black: 0, red: 0, blue: 0, green: 0, gold: 0 }) },
        moveHistory: [...prevState.moveHistory],
        inCheckSides: [...prevState.inCheckSides],
      };

  const recordCaptured = (capturerSide: PlayerSide, pieceId: string, victimSide: PlayerSide) => {
    if (lightweightForCheck) return;
    if (!state.capturedPieces || state.capturedPieces === prevState.capturedPieces) {
      const prevCp = prevState.capturedPieces;
      state.capturedPieces = {
        white: prevCp?.white ? [...prevCp.white] : [],
        black: prevCp?.black ? [...prevCp.black] : [],
        red: prevCp?.red ? [...prevCp.red] : [],
        blue: prevCp?.blue ? [...prevCp.blue] : [],
        green: prevCp?.green ? [...prevCp.green] : [],
        gold: prevCp?.gold ? [...prevCp.gold] : [],
      };
    }
    state.capturedPieces[capturerSide].push({ pieceId, victimSide });
  };

  const pushToReserve = (side: PlayerSide, pieceId: string) => {
    if (lightweightForCheck) return;
    const prevRes = prevState.capturedReserve;
    if (!state.capturedReserve || state.capturedReserve === prevRes) {
      state.capturedReserve = {
        white: [...(prevRes?.white || [])],
        black: [...(prevRes?.black || [])],
        red: [...(prevRes?.red || [])],
        blue: [...(prevRes?.blue || [])],
        green: [...(prevRes?.green || [])],
        gold: [...(prevRes?.gold || [])],
      };
    }
    state.capturedReserve[side].push(pieceId);
  };

  const rules = getStateRules(state);
  state.lastCaptureSquare = null;

  // Handle parachutage / piece drops
  if (move.isDrop && move.dropPieceId) {
    const currentSide = getCurrentTurnSide(state);
    if (!lightweightForCheck) {
      const prevRes = prevState.capturedReserve;
      state.capturedReserve = {
        white: [...(prevRes?.white || [])],
        black: [...(prevRes?.black || [])],
        red: [...(prevRes?.red || [])],
        blue: [...(prevRes?.blue || [])],
        green: [...(prevRes?.green || [])],
        gold: [...(prevRes?.gold || [])],
      };
      const reserve = state.capturedReserve[currentSide];
      const idxInRes = reserve.indexOf(move.dropPieceId);
      if (idxInRes >= 0) reserve.splice(idxInRes, 1);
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
    if (isBoardSpecial(state.board, move.to)) {
      const eff = resolveDynamicSpecialEffect(rules, state.fullMoveNumber);
      if (eff === 'teleport' && (state.board.special?.length || 0) > 1) {
        const others = state.board.special!.filter((sq) => sq !== move.to && !state.pieces[sq]);
        if (others.length > 0) finalDropIdx = others[0];
      } else if (eff === 'promote' && !isRoyalPiece(dropped.pieceId, state.customPieceMap, rules, dropped.side)) {
        dropped.pieceId = rules.specialPromoteTarget || 'builtin:Q';
      } else if (eff === 'shield') {
        dropped.shielded = true;
      } else if (eff === 'freeze') {
        dropped.frozenTurns = 2;
      } else if (eff === 'trap' && !isRoyalPiece(dropped.pieceId, state.customPieceMap, rules, dropped.side)) {
        return state;
      }
    }
    const locRes = applyLandingLocationTriggers(state, dropped, finalDropIdx, move.to, lightweightForCheck);
    if (!locRes.destroyed) {
      state.pieces[locRes.finalIndex] = dropped;
      if (locRes.duplicatePending) {
        spawnAdjacentLocationDuplicate(state, dropped, locRes.finalIndex);
      }
    }
    return state;
  }

  const origMoving = state.pieces[move.from];
  if (!origMoving) return state;

  // Handle ally swap ("échange de place avec un allié")
  if (move.isSwap) {
    const origPartner = state.pieces[move.to];
    state.enPassantTarget = null;
    state.enPassantVictim = null;
    if (origPartner) {
      const movingCopy = clonePieceInstance(origMoving);
      const partnerCopy = clonePieceInstance(origPartner);
      movingCopy.hasMoved = true;
      partnerCopy.hasMoved = true;
      state.pieces[move.to] = movingCopy;
      state.pieces[move.from] = partnerCopy;
    }
    return state;
  }

  // Handle special powers first
  if (move.isPower) {
    const movingCopy = clonePieceInstance(origMoving);
    if (movingCopy.powerUsesLeft > 0) movingCopy.powerUsesLeft -= 1;
    if (move.isPower === 'teleport') {
      delete state.pieces[move.from];
      movingCopy.hasMoved = true;
      state.pieces[move.to] = movingCopy;
    } else if (move.isPower === 'invisibility') {
      movingCopy.invisibleTurns = 2;
      state.pieces[move.from] = movingCopy;
    } else if (move.isPower === 'shield') {
      movingCopy.shielded = true;
      state.pieces[move.from] = movingCopy;
    } else if (move.isPower === 'transform') {
      movingCopy.pieceId = move.promotionPieceId || 'builtin:Q';
      state.pieces[move.from] = movingCopy;
    } else if (move.isPower === 'duplicate') {
      state.pieces[move.from] = movingCopy;
      state.pieces[move.to] = {
        ...movingCopy,
        uid: `dup_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        powerUsesLeft: 0,
      };
    } else if (move.isPower === 'manipulate' && move.powerTarget !== undefined) {
      state.pieces[move.from] = movingCopy;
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
  const victimIsAllied = victim ? areSidesAllied(rules, origMoving.side, victim.side) : false;
  const isCaptureTarget = Boolean(
    !move.isCastle &&
      victim &&
      (!victimIsAllied ||
        (victim.side === origMoving.side ? rules.allowFriendlyCapture : rules.allowTeammateCapture))
  );
  if (victim && isCaptureTarget && victim.shielded) {
    const victimCopy = clonePieceInstance(victim);
    victimCopy.shielded = false;
    state.pieces[victimIdx] = victimCopy;
    return state;
  }

  const moving = clonePieceInstance(origMoving);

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

  let capturedSuccessful = false;
  let capturedPieceIdForReserve: string | null = null;
  let capturedSquareActual: number | null = null;
  if (move.isEnPassant && prevEpVictim !== null && state.pieces[prevEpVictim]) {
    const epVictimPiece = state.pieces[prevEpVictim];
    capturedPieceIdForReserve = epVictimPiece.pieceId;
    capturedSquareActual = prevEpVictim;
    recordCaptured(moving.side, epVictimPiece.pieceId, epVictimPiece.side);
    delete state.pieces[prevEpVictim];
    if (!lightweightForCheck) state.capturesCount[moving.side] += 1;
    capturedSuccessful = true;
  } else if (victim && isCaptureTarget) {
    capturedPieceIdForReserve = victim.pieceId;
    capturedSquareActual = victimIdx;
    recordCaptured(moving.side, victim.pieceId, victim.side);
    delete state.pieces[victimIdx];
    if (!lightweightForCheck) state.capturesCount[moving.side] += 1;
    capturedSuccessful = true;
  }

  if (capturedSuccessful) {
    state.lastCaptureSquare = capturedSquareActual;
    moving.capturesMade = (moving.capturesMade || 0) + 1;
  }

  const shouldConvertVictim =
    capturedSuccessful &&
    capturedPieceIdForReserve &&
    !isRoyalPiece(capturedPieceIdForReserve, state.customPieceMap, rules) &&
    (rules.convertOnCapturePieces || []).some((f) =>
      doesPieceMatchFilter(moving.pieceId, f, moving.side)
    );

  // Rifle capture: attacker eliminates target from afar and remains on move.from
  if (move.isRifleCapture && capturedSuccessful) {
    moving.hasMoved = true;
    state.pieces[move.from] = moving;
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

  const movingCustomDef = state.customPieceMap[moving.pieceId];
  const movingParsed = movingCustomDef ? parsePieceTextConfig(movingCustomDef) : null;
  const pieceIsAtomic =
    rules.atomicCapture ||
    Boolean(movingParsed?.atomic) ||
    Boolean(rules.atomicCapturePieces?.some((f) => doesPieceMatchFilter(moving.pieceId, f, moving.side)));
  const pieceIsKamikaze =
    pieceIsAtomic ||
    rules.kamikazeOnCapture ||
    Boolean(movingParsed?.kamikaze) ||
    Boolean(rules.kamikazeOnCapturePieces?.some((f) => doesPieceMatchFilter(moving.pieceId, f, moving.side)));

  if (capturedSuccessful && pieceIsKamikaze) {
    if (pieceIsAtomic) {
      const { rows, cols } = state.board;
      const vr = Math.floor(victimIdx / cols);
      const vc = victimIdx % cols;
      for (let i = 0; i < ALL_8_DIRS.length; i++) {
        const [dr, dc] = ALL_8_DIRS[i];
        const nr = vr + dr;
        const nc = vc + dc;
        if (nr >= 0 && nr < rows && nc >= 0 && nc < cols) {
          const adjSq = nr * cols + nc;
          const adjP = state.pieces[adjSq];
          if (adjP && adjP.pieceId !== 'builtin:P') {
            if (adjP.side !== moving.side) {
              recordCaptured(moving.side, adjP.pieceId, adjP.side);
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
    !isRoyalPiece(capturedPieceIdForReserve, state.customPieceMap, rules)
  ) {
    pushToReserve(moving.side, capturedPieceIdForReserve);
  }

  if (move.promotionPieceId) {
    moving.pieceId = move.promotionPieceId;
  } else if (
    capturedSuccessful &&
    rules.promoteOnCapturePieces.some((f) => doesPieceMatchFilter(moving.pieceId, f, moving.side)) &&
    !isRoyalPiece(moving.pieceId, state.customPieceMap, rules, moving.side)
  ) {
    moving.pieceId = rules.promoteOnCaptureTarget || 'builtin:Q';
  } else if (capturedSuccessful && (rules.pieceEvolutionOnCaptures || []).length > 0) {
    const evo = rules.pieceEvolutionOnCaptures.find(
      (e) =>
        e.becomePieceId &&
        (moving.capturesMade || 0) >= e.threshold &&
        doesPieceMatchFilter(moving.pieceId, e.filter, moving.side)
    );
    if (evo?.becomePieceId && !isRoyalPiece(moving.pieceId, state.customPieceMap, rules, moving.side)) {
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
  if (isBoardSpecial(state.board, move.to)) {
    const eff = resolveDynamicSpecialEffect(rules, state.fullMoveNumber);
    if (eff === 'teleport' && (state.board.special?.length || 0) > 1) {
      const others = state.board.special!.filter((sq) => sq !== move.to && !state.pieces[sq]);
      if (others.length > 0) {
        finalIndex = others[0];
      }
    } else if (eff === 'promote' && !isRoyalPiece(moving.pieceId, state.customPieceMap, rules, moving.side)) {
      moving.pieceId = rules.specialPromoteTarget || 'builtin:Q';
    } else if (eff === 'shield') {
      moving.shielded = true;
    } else if (eff === 'freeze') {
      moving.frozenTurns = 2;
    } else if (eff === 'trap' && !isRoyalPiece(moving.pieceId, state.customPieceMap, rules, moving.side)) {
      // Piece is destroyed by trap
      return state;
    }
  }

  const locRes = applyLandingLocationTriggers(
    state,
    moving,
    finalIndex,
    move.from * 17 + move.to * 31,
    lightweightForCheck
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
  for (let i = 0; i < ALL_8_DIRS.length; i++) {
    const [dr, dc] = ALL_8_DIRS[i];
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
  moveSeed: number,
  lightweightForCheck = false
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
        if (!isRoyalPiece(moving.pieceId, state.customPieceMap, rules, moving.side)) {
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
        if (!isRoyalPiece(moving.pieceId, state.customPieceMap, rules, moving.side)) {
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
        if (!isRoyalPiece(moving.pieceId, state.customPieceMap, rules, moving.side) || trig.pieceFilter !== 'all') {
          return { finalIndex, destroyed: true, duplicatePending: false };
        }
        break;
      case 'explode': {
        const { rows, cols } = state.board;
        const vr = Math.floor(finalIndex / cols);
        const vc = finalIndex % cols;
        for (let i = 0; i < ALL_8_DIRS.length; i++) {
          const [dr, dc] = ALL_8_DIRS[i];
          const nr = vr + dr;
          const nc = vc + dc;
          if (nr >= 0 && nr < rows && nc >= 0 && nc < cols) {
            const adjSq = nr * cols + nc;
            const adjP = state.pieces[adjSq];
            if (
              adjP &&
              (!isRoyalPiece(adjP.pieceId, state.customPieceMap, rules, adjP.side) ||
                rules.noCheckRestriction ||
                rules.eliminateAllOverride)
            ) {
              if (!lightweightForCheck && adjP.side !== moving.side) {
                state.capturedPieces[moving.side].push({
                  pieceId: adjP.pieceId,
                  victimSide: adjP.side,
                });
              }
              delete state.pieces[adjSq];
            }
          }
        }
        if (!isRoyalPiece(moving.pieceId, state.customPieceMap, rules, moving.side) || trig.pieceFilter !== 'all') {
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

  const state = applyMoveRaw(prevState, move, false);
  const rules = getStateRules(state);
  state.halfMoveClock = isCaptureOrPawn ? 0 : prevState.halfMoveClock + 1;

  // Special square double_action
  if (
    !move.isPower &&
    isBoardSpecial(state.board, move.to) &&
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
    const aliveCounts: Partial<Record<PlayerSide, number>> = {};
    for (const idxStr in state.pieces) {
      const p = state.pieces[Number(idxStr)];
      aliveCounts[p.side] = (aliveCounts[p.side] || 0) + 1;
    }
    for (const s of state.activeSides) {
      if ((aliveCounts[s] || 0) === 0) {
        setWinnerForSide(
          s,
          `${SIDE_LABELS[s]} n’ont plus aucune pièce et remportent la partie (Qui-perd-gagne) !`,
          'remporte la partie (Qui-perd-gagne) !'
        );
        return state;
      }
    }
  }

  // Check if any side lost all pieces, lost royal pieces, bare king, pawn extinction, or custom type extinction
  const loseTypeFilters = rules.loseAllTypeLoses || [];
  const needPrevScan =
    loseTypeFilters.length > 0 ||
    rules.bareKingLoses ||
    rules.loseAllPawnsLoses ||
    (!rules.reverseWin && !rules.eliminateAllOverride && state.variant.victoryType !== 'eliminate_all');

  const nowStats: Partial<
    Record<PlayerSide, { count: number; hasRoyal: boolean; hasPawns: boolean; typeMask: number }>
  > = {};
  const prevStats: Partial<
    Record<PlayerSide, { count: number; hasRoyal: boolean; hasPawns: boolean; typeMask: number }>
  > = {};

  for (const idxStr in state.pieces) {
    const p = state.pieces[Number(idxStr)];
    let st = nowStats[p.side];
    if (!st) {
      st = { count: 0, hasRoyal: false, hasPawns: false, typeMask: 0 };
      nowStats[p.side] = st;
    }
    st.count += 1;
    if (!st.hasRoyal && isRoyalPiece(p.pieceId, state.customPieceMap, rules, p.side)) {
      st.hasRoyal = true;
    }
    if (rules.loseAllPawnsLoses && !st.hasPawns && isPawnLikeForOrientation(p.pieceId, state.customPieceMap)) {
      st.hasPawns = true;
    }
    for (let ti = 0; ti < loseTypeFilters.length; ti++) {
      const bit = 1 << ti;
      if ((st.typeMask & bit) === 0 && doesPieceMatchFilter(p.pieceId, loseTypeFilters[ti], p.side)) {
        st.typeMask |= bit;
      }
    }
  }

  if (needPrevScan) {
    for (const idxStr in prevState.pieces) {
      const p = prevState.pieces[Number(idxStr)];
      let st = prevStats[p.side];
      if (!st) {
        st = { count: 0, hasRoyal: false, hasPawns: false, typeMask: 0 };
        prevStats[p.side] = st;
      }
      st.count += 1;
      if (!st.hasRoyal && isRoyalPiece(p.pieceId, state.customPieceMap, rules, p.side)) {
        st.hasRoyal = true;
      }
      if (rules.loseAllPawnsLoses && !st.hasPawns && isPawnLikeForOrientation(p.pieceId, state.customPieceMap)) {
        st.hasPawns = true;
      }
      for (let ti = 0; ti < loseTypeFilters.length; ti++) {
        const bit = 1 << ti;
        if ((st.typeMask & bit) === 0 && doesPieceMatchFilter(p.pieceId, loseTypeFilters[ti], p.side)) {
          st.typeMask |= bit;
        }
      }
    }
  }

  const newlyEliminated: PlayerSide[] = [];
  for (const s of state.activeSides) {
    if (state.eliminatedSides.includes(s)) continue;
    const ns = nowStats[s] || { count: 0, hasRoyal: false, hasPawns: false, typeMask: 0 };
    const ps = prevStats[s] || { count: 0, hasRoyal: false, hasPawns: false, typeMask: 0 };
    const isBareKingLoss = rules.bareKingLoses && ns.hasRoyal && ns.count === 1 && ps.count > 1;
    const isPawnExtinctionLoss = rules.loseAllPawnsLoses && ps.hasPawns && !ns.hasPawns;
    let isTypeExtinctionLoss = false;
    if (loseTypeFilters.length > 0) {
      const lostBits = ps.typeMask & ~ns.typeMask;
      if (lostBits !== 0) isTypeExtinctionLoss = true;
    }

    if (
      ns.count === 0 ||
      (ps.hasRoyal &&
        !ns.hasRoyal &&
        !rules.reverseWin &&
        !rules.eliminateAllOverride &&
        state.variant.victoryType !== 'eliminate_all') ||
      isBareKingLoss ||
      isPawnExtinctionLoss ||
      isTypeExtinctionLoss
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
      if (p && isRoyalPiece(p.pieceId, state.customPieceMap, rules, p.side)) {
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
    const { cols } = state.board;
    for (const idxStr in state.pieces) {
      const idx = Number(idxStr);
      const p = state.pieces[idx];
      if (!rules.reachOppositeRankPieces.some((f) => doesPieceMatchFilter(p.pieceId, f, p.side))) continue;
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

  // Capture points victory ("Premier à 15 points gagne")
  if ((rules.pointsTarget || 0) > 0) {
    const currentTeam = getTeamSides(rules, currentSide).filter((m) => state.activeSides.includes(m));
    const teamPoints =
      currentTeam.length > 1
        ? currentTeam.reduce((sum, m) => sum + getCapturePointsForSide(state, m), 0)
        : getCapturePointsForSide(state, currentSide);
    if (teamPoints >= rules.pointsTarget) {
      setWinnerForSide(
        currentSide,
        `${SIDE_LABELS[currentSide]} atteignent ${teamPoints} points de capture (objectif ${rules.pointsTarget}) !`,
        `atteint ${teamPoints} points de capture !`
      );
      return state;
    }
  }

  // Decrement actionsRemaining or advance turn
  state.actionsRemaining -= 1;
  if (state.actionsRemaining <= 0) {
    for (const idxStr in state.pieces) {
      const sq = Number(idxStr);
      const p = state.pieces[sq];
      if (p.side === currentSide && (p.invisibleTurns > 0 || p.frozenTurns > 0)) {
        state.pieces[sq] = {
          ...p,
          invisibleTurns: p.invisibleTurns > 0 ? p.invisibleTurns - 1 : 0,
          frozenTurns: p.frozenTurns > 0 ? p.frozenTurns - 1 : 0,
        };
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
      if ((rules.maxTurnsLimit || 0) > 0 && state.fullMoveNumber > rules.maxTurnsLimit) {
        if (
          rules.surviveWinnerSide &&
          state.activeSides.includes(rules.surviveWinnerSide) &&
          !state.eliminatedSides.includes(rules.surviveWinnerSide)
        ) {
          setWinnerForSide(
            rules.surviveWinnerSide,
            `${SIDE_LABELS[rules.surviveWinnerSide]} ont survécu ${rules.maxTurnsLimit} tours et remportent la partie !`,
            `remporte la partie en survivant ${rules.maxTurnsLimit} tours !`
          );
        } else {
          state.winner = 'draw';
          state.winningTeam = null;
          state.endReason = `Limite de ${rules.maxTurnsLimit} tours atteinte (match nul).`;
          state.inCheckSides = [];
        }
        return state;
      }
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

  // Check checkmate / stalemate for next active player (team-aware, zero-allocation early exit)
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
  const nextHasMove = hasAnyLegalMoveForSide(state, nextSide, true);
  if (!nextHasMove) {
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
        return hasAnyLegalMoveForSide(probeState, ally, true);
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
