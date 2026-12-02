import { AI_LEVELS, type AiDifficultyLevel, type BoardConfig, type PlayerSide } from '../types/chess';
import {
  applyMove,
  getAllLegalMovesForSide,
  getCapturePointsForSide,
  getCurrentTurnSide,
  getForwardDirection,
  getPieceValue,
  isRoyalPieceForState,
  type GameState,
  type LegalMove,
} from './chessEngine';
import { areSidesAllied, doesPieceMatchFilter, doesSquareMatchLocationZone, type LocationZone } from './ruleParser';

const AI_SPECIAL_SET_CACHE = new WeakMap<BoardConfig, { len: number; set: Set<number> }>();
function isAiBoardSpecial(board: BoardConfig, idx: number): boolean {
  const sp = board.special;
  if (!sp || sp.length === 0) return false;
  if (sp.length <= 3) return sp.includes(idx);
  let entry = AI_SPECIAL_SET_CACHE.get(board);
  if (!entry || entry.len !== sp.length) {
    entry = { len: sp.length, set: new Set<number>(sp) };
    AI_SPECIAL_SET_CACHE.set(board, entry);
  }
  return entry.set.has(idx);
}

function distanceToLocationZone(
  zone: LocationZone,
  r: number,
  c: number,
  rows: number,
  cols: number,
  fdr: number,
  fdc: number
): number {
  switch (zone.kind) {
    case 'coords': {
      let best = rows + cols;
      for (const sq of zone.squares) {
        const sr = Math.floor(sq / cols);
        const sc = sq % cols;
        best = Math.min(best, Math.abs(r - sr) + Math.abs(c - sc));
      }
      return best;
    }
    case 'center':
      return Math.abs(r - (rows - 1) / 2) + Math.abs(c - (cols - 1) / 2);
    case 'corners':
      return Math.min(
        r + c,
        r + (cols - 1 - c),
        rows - 1 - r + c,
        rows - 1 - r + (cols - 1 - c)
      );
    case 'edge':
      return Math.min(r, rows - 1 - r, c, cols - 1 - c);
    case 'rank':
      return Math.abs(rows - r - zone.rank1Based);
    case 'file':
      return Math.abs(c - zone.colIndex);
    case 'opposite_rank':
      if (fdr !== 0 && fdc !== 0) {
        return Math.min(fdr < 0 ? r : rows - 1 - r, fdc < 0 ? c : cols - 1 - c);
      }
      return fdr < 0 ? r : fdr > 0 ? rows - 1 - r : fdc > 0 ? cols - 1 - c : c;
    case 'enemy_half': {
      if (fdr !== 0 && fdc !== 0) {
        const dot = (r - (rows - 1) / 2) * fdr + (c - (cols - 1) / 2) * fdc;
        return dot > 0 ? 0 : Math.ceil((-dot) / 2);
      }
      const halfR = Math.floor(rows / 2);
      const halfC = Math.floor(cols / 2);
      if (fdr < 0) return Math.max(0, r - (halfR - 1));
      if (fdr > 0) return Math.max(0, halfR - r);
      if (fdc > 0) return Math.max(0, halfC - c);
      return Math.max(0, c - (halfC - 1));
    }
    case 'light_squares':
      return (r + c) % 2 === 0 ? 0 : 1;
    case 'dark_squares':
      return (r + c) % 2 === 1 ? 0 : 1;
  }
}

export interface AiProfileTuning {
  sfDepth: number;
  sfSkill: number;
  sfMoveTime: number;
  sfMultiPv: number;
  sfToleranceCp: number;
  sfOpeningToleranceCp: number;
  sfTempCp: number;
  sfBlunderRate: number;
  sfBlunderCapCp: number;
  sfAvoidBestChance: number;
  sfRandomLegalChance: number;
  varDepth: number;
  varMoveTime: number;
  varRandomChance: number;
  varJitter: number;
  varTolerance: number;
  varTemp: number;
}

export function getAiTuning(level: AiDifficultyLevel): AiProfileTuning {
  switch (level) {
    case 1:
      return {
        sfDepth: 1, sfSkill: 0, sfMoveTime: 60, sfMultiPv: 18,
        sfToleranceCp: 950, sfOpeningToleranceCp: 1000, sfTempCp: 500,
        sfBlunderRate: 0.80, sfBlunderCapCp: 1500, sfAvoidBestChance: 0.90, sfRandomLegalChance: 0.68,
        varDepth: 1, varMoveTime: 120, varRandomChance: 0.65, varJitter: 280, varTolerance: 450, varTemp: 260,
      };
    case 2:
      return {
        sfDepth: 1, sfSkill: 0, sfMoveTime: 75, sfMultiPv: 16,
        sfToleranceCp: 740, sfOpeningToleranceCp: 800, sfTempCp: 380,
        sfBlunderRate: 0.68, sfBlunderCapCp: 1200, sfAvoidBestChance: 0.82, sfRandomLegalChance: 0.52,
        varDepth: 1, varMoveTime: 150, varRandomChance: 0.44, varJitter: 210, varTolerance: 330, varTemp: 190,
      };
    case 3:
      return {
        sfDepth: 1, sfSkill: 0, sfMoveTime: 90, sfMultiPv: 15,
        sfToleranceCp: 580, sfOpeningToleranceCp: 640, sfTempCp: 300,
        sfBlunderRate: 0.55, sfBlunderCapCp: 950, sfAvoidBestChance: 0.72, sfRandomLegalChance: 0.36,
        varDepth: 1, varMoveTime: 180, varRandomChance: 0.28, varJitter: 155, varTolerance: 245, varTemp: 140,
      };
    case 4:
      return {
        sfDepth: 1, sfSkill: 0, sfMoveTime: 105, sfMultiPv: 14,
        sfToleranceCp: 440, sfOpeningToleranceCp: 500, sfTempCp: 225,
        sfBlunderRate: 0.44, sfBlunderCapCp: 740, sfAvoidBestChance: 0.60, sfRandomLegalChance: 0.22,
        varDepth: 2, varMoveTime: 240, varRandomChance: 0.14, varJitter: 110, varTolerance: 175, varTemp: 105,
      };
    case 5:
      return {
        sfDepth: 1, sfSkill: 0, sfMoveTime: 130, sfMultiPv: 12,
        sfToleranceCp: 340, sfOpeningToleranceCp: 390, sfTempCp: 170,
        sfBlunderRate: 0.34, sfBlunderCapCp: 560, sfAvoidBestChance: 0.48, sfRandomLegalChance: 0.12,
        varDepth: 2, varMoveTime: 320, varRandomChance: 0.06, varJitter: 75, varTolerance: 125, varTemp: 75,
      };
    case 6:
      return {
        sfDepth: 1, sfSkill: 0, sfMoveTime: 160, sfMultiPv: 10,
        sfToleranceCp: 250, sfOpeningToleranceCp: 295, sfTempCp: 130,
        sfBlunderRate: 0.22, sfBlunderCapCp: 430, sfAvoidBestChance: 0.36, sfRandomLegalChance: 0.05,
        varDepth: 2, varMoveTime: 420, varRandomChance: 0, varJitter: 48, varTolerance: 86, varTemp: 50,
      };
    case 7:
      return {
        sfDepth: 1, sfSkill: 1, sfMoveTime: 200, sfMultiPv: 9,
        sfToleranceCp: 185, sfOpeningToleranceCp: 220, sfTempCp: 95,
        sfBlunderRate: 0.14, sfBlunderCapCp: 330, sfAvoidBestChance: 0.24, sfRandomLegalChance: 0,
        varDepth: 3, varMoveTime: 540, varRandomChance: 0, varJitter: 30, varTolerance: 60, varTemp: 36,
      };
    case 8:
      return {
        sfDepth: 1, sfSkill: 1, sfMoveTime: 260, sfMultiPv: 8,
        sfToleranceCp: 130, sfOpeningToleranceCp: 165, sfTempCp: 68,
        sfBlunderRate: 0.08, sfBlunderCapCp: 240, sfAvoidBestChance: 0.14, sfRandomLegalChance: 0,
        varDepth: 3, varMoveTime: 700, varRandomChance: 0, varJitter: 20, varTolerance: 40, varTemp: 24,
      };
    case 9:
      return {
        sfDepth: 2, sfSkill: 3, sfMoveTime: 340, sfMultiPv: 7,
        sfToleranceCp: 85, sfOpeningToleranceCp: 115, sfTempCp: 44,
        sfBlunderRate: 0.04, sfBlunderCapCp: 160, sfAvoidBestChance: 0.08, sfRandomLegalChance: 0,
        varDepth: 3, varMoveTime: 900, varRandomChance: 0, varJitter: 12, varTolerance: 24, varTemp: 15,
      };
    case 10:
      return {
        sfDepth: 2, sfSkill: 6, sfMoveTime: 480, sfMultiPv: 6,
        sfToleranceCp: 52, sfOpeningToleranceCp: 76, sfTempCp: 28,
        sfBlunderRate: 0, sfBlunderCapCp: 0, sfAvoidBestChance: 0.03, sfRandomLegalChance: 0,
        varDepth: 4, varMoveTime: 1100, varRandomChance: 0, varJitter: 6, varTolerance: 15, varTemp: 10,
      };
    case 11:
      return {
        sfDepth: 3, sfSkill: 10, sfMoveTime: 700, sfMultiPv: 4,
        sfToleranceCp: 28, sfOpeningToleranceCp: 44, sfTempCp: 16,
        sfBlunderRate: 0, sfBlunderCapCp: 0, sfAvoidBestChance: 0, sfRandomLegalChance: 0,
        varDepth: 4, varMoveTime: 1350, varRandomChance: 0, varJitter: 0, varTolerance: 7, varTemp: 5,
      };
    case 12:
      return {
        sfDepth: 5, sfSkill: 14, sfMoveTime: 1020, sfMultiPv: 3,
        sfToleranceCp: 12, sfOpeningToleranceCp: 22, sfTempCp: 8,
        sfBlunderRate: 0, sfBlunderCapCp: 0, sfAvoidBestChance: 0, sfRandomLegalChance: 0,
        varDepth: 4, varMoveTime: 1600, varRandomChance: 0, varJitter: 0, varTolerance: 3, varTemp: 3,
      };
    case 13:
      return {
        sfDepth: 6, sfSkill: 17, sfMoveTime: 1320, sfMultiPv: 2,
        sfToleranceCp: 5, sfOpeningToleranceCp: 10, sfTempCp: 4,
        sfBlunderRate: 0, sfBlunderCapCp: 0, sfAvoidBestChance: 0, sfRandomLegalChance: 0,
        varDepth: 4, varMoveTime: 1900, varRandomChance: 0, varJitter: 0, varTolerance: 0, varTemp: 1,
      };
    case 14:
      return {
        sfDepth: 8, sfSkill: 19, sfMoveTime: 1650, sfMultiPv: 2,
        sfToleranceCp: 2, sfOpeningToleranceCp: 5, sfTempCp: 2,
        sfBlunderRate: 0, sfBlunderCapCp: 0, sfAvoidBestChance: 0, sfRandomLegalChance: 0,
        varDepth: 4, varMoveTime: 2200, varRandomChance: 0, varJitter: 0, varTolerance: 0, varTemp: 1,
      };
    default: {
      const cfg = AI_LEVELS.find((l) => l.level === level) || AI_LEVELS[14];
      return {
        sfDepth: Math.max(10, Math.min(19, cfg.depth)),
        sfSkill: 20,
        sfMoveTime: Math.min(3600, 1900 + (cfg.level - 14) * 280),
        sfMultiPv: 1,
        sfToleranceCp: 0,
        sfOpeningToleranceCp: 0,
        sfTempCp: 1,
        sfBlunderRate: 0,
        sfBlunderCapCp: 0,
        sfAvoidBestChance: 0,
        sfRandomLegalChance: 0,
        varDepth: 5,
        varMoveTime: Math.min(3400, 2200 + (cfg.level - 14) * 200),
        varRandomChance: 0,
        varJitter: 0,
        varTolerance: 0,
        varTemp: 1,
      };
    }
  }
}

export function sampleWeightedCandidate<T>(
  items: { item: T; score: number }[],
  bestScore: number,
  temperature: number
): T {
  if (items.length === 1) return items[0].item;
  const temp = Math.max(1, temperature);
  const weights = items.map((c) => Math.exp(-Math.max(0, bestScore - c.score) / temp));
  const total = weights.reduce((a, b) => a + b, 0);
  if (total <= 0) return items[0].item;
  let roll = Math.random() * total;
  for (let i = 0; i < items.length; i++) {
    roll -= weights[i];
    if (roll <= 0) return items[i].item;
  }
  return items[items.length - 1].item;
}

function hashStringMix(h: number, s: string): number {
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h;
}

function hashIntMix(h: number, v: number): number {
  h ^= v | 0;
  return Math.imul(h, 16777619);
}

function hashGameState(state: GameState): number {
  let h1 = 2166136261;
  let h2 = 2166136261 ^ 0x9e3779b9;

  const turnSide = getCurrentTurnSide(state);
  h1 = hashStringMix(h1, turnSide);
  h2 = Math.imul(h2 ^ h1, 2246822519);

  const act = state.actionsRemaining || 1;
  const ep = state.enPassantTarget ?? -1;
  h1 = hashIntMix(h1, act);
  h2 = hashIntMix(h2, act ^ 0x5bd1e995);
  h1 = hashIntMix(h1, ep);
  h2 = hashIntMix(h2, ep * 31);

  if (state.winner) {
    h1 = hashStringMix(h1, state.winner);
    h2 = hashStringMix(h2, state.winner);
  }

  for (const idxStr in state.pieces) {
    const idx = Number(idxStr);
    const p = state.pieces[idx];
    const flags =
      (p.hasMoved ? 1 : 0) |
      (p.shielded ? 2 : 0) |
      (p.forcedImmobile ? 4 : 0) |
      ((p.frozenTurns > 0 ? 1 : 0) << 3) |
      ((p.invisibleTurns > 0 ? 1 : 0) << 4) |
      ((p.grantedMoveIds?.length || 0) << 5);

    h1 = hashIntMix(h1, idx);
    h1 = hashStringMix(h1, p.pieceId);
    h1 = hashStringMix(h1, p.side);
    h1 = hashIntMix(h1, flags);

    h2 = Math.imul(h2 ^ ((idx + 17) * 2654435761), 1597334677);
    h2 = hashStringMix(h2, p.side);
    h2 = hashStringMix(h2, p.pieceId);
    h2 = Math.imul(h2 ^ (flags * 1013904223), 16777619);
  }

  if (state.compiledRules?.allowPieceDrops && state.capturedReserve) {
    for (const s of state.activeSides) {
      const res = state.capturedReserve[s];
      if (res && res.length > 0) {
        h1 = hashStringMix(h1, s);
        h1 = hashIntMix(h1, res.length);
        h2 = hashIntMix(h2, res.length * 17 + s.charCodeAt(0));
      }
    }
  }

  if (state.variant.victoryType === 'capture_count' || (state.compiledRules?.captureTargetOverride || 0) > 0) {
    for (const s of state.activeSides) {
      const c = state.capturesCount[s] || 0;
      h1 = hashIntMix(h1, c);
      h2 = hashIntMix(h2, c ^ 0x85ebca6b);
    }
  }
  if ((state.compiledRules?.pointsTarget || 0) > 0) {
    for (const s of state.activeSides) {
      const pts = getCapturePointsForSide(state, s);
      h1 = hashIntMix(h1, pts);
      h2 = hashIntMix(h2, pts * 13);
    }
  }
  if (state.compiledRules?.checksTarget) {
    for (const s of state.activeSides) {
      const ch = state.checksDelivered?.[s] || 0;
      h1 = hashIntMix(h1, ch);
      h2 = hashIntMix(h2, ch * 37);
    }
  }
  if ((state.compiledRules?.maxTurnsLimit || 0) > 0) {
    h1 = hashIntMix(h1, state.fullMoveNumber);
    h2 = hashIntMix(h2, state.fullMoveNumber * 73);
  }

  return (h1 & 0x1fffff) * 4294967296 + (h2 >>> 0);
}

function getMoveKey(m: LegalMove): string {
  return `${m.from}:${m.to}:${m.promotionPieceId || ''}:${m.dropPieceId || ''}:${m.isPower || ''}:${m.powerTarget ?? ''}`;
}

interface TTEntry {
  depth: number;
  flag: 'EXACT' | 'LOWER' | 'UPPER';
  value: number;
  bestMoveKey?: string;
}

interface SearchContext {
  rootSide: PlayerSide;
  deadline: number;
  tt: Map<number, TTEntry>;
  killers: Map<number, [string | undefined, string | undefined]>;
  history: Map<string, number>;
  nodes: number;
  aborted: boolean;
  quiescenceDepth: number;
}

const MAX_TT_ENTRIES = 60000;

function evaluateState(state: GameState, perspective: PlayerSide): number {
  const rules = state.compiledRules;
  if (state.winner === 'draw') return 0;
  if (state.winner) {
    return areSidesAllied(rules, state.winner, perspective) ? 100000 : -100000;
  }

  let score = 0;
  const rows = state.board.rows;
  const cols = state.board.cols;
  const centerR = (rows - 1) / 2;
  const centerC = (cols - 1) / 2;
  const isReverse = Boolean(rules?.reverseWin);

  const isHillMode = Boolean(
    rules?.centerHillWin ||
      state.variant.victoryType === 'king_of_hill' ||
      rules?.effectiveSpecialEffect === 'king_hill'
  );
  const alliedLookup: Partial<Record<PlayerSide, boolean>> = {};
  for (const s of state.activeSides) {
    alliedLookup[s] = areSidesAllied(rules, s, perspective);
  }
  const isAllied = (s: PlayerSide): boolean => {
    const cached = alliedLookup[s];
    if (cached !== undefined) return cached;
    const v = areSidesAllied(rules, s, perspective);
    alliedLookup[s] = v;
    return v;
  };

  const hasSpecialWin = (rules?.specialWinPieces?.length || 0) > 0 && (state.board.special?.length || 0) > 0;
  const hasOppRankWin = (rules?.reachOppositeRankPieces?.length || 0) > 0;
  const hasLocTriggers = (rules?.locationTriggers?.length || 0) > 0;
  const hasImmobilizers = (rules?.immobilizerPieces?.length || 0) > 0;
  const loseTypeFilters = rules?.loseAllTypeLoses || [];

  const sideNonKingCounts: Partial<Record<PlayerSide, number>> = {};
  const sidePawnCounts: Partial<Record<PlayerSide, number>> = {};
  const sideTypeCounts: Partial<Record<PlayerSide, number[]>> = {};

  let totalPieceCount = 0;
  for (const idxStr in state.pieces) {
    totalPieceCount++;
    const idx = Number(idxStr);
    const p = state.pieces[idx];
    const r = Math.floor(idx / cols);
    const c = idx % cols;
    const baseVal = getPieceValue(p.pieceId, state.customPieceMap);
    const distToCenter = Math.abs(r - centerR) + Math.abs(c - centerC);
    const isRoyal = isRoyalPieceForState(state, p.pieceId, p.side);
    const centerBonus = isRoyal ? 0 : Math.max(0, 4 - distToCenter) * 7;
    const shieldBonus = p.shielded ? 85 : 0;
    const frozenPenalty = p.frozenTurns > 0 ? -45 * p.frozenTurns : 0;
    const specialBonus = isAiBoardSpecial(state.board, idx)
      ? rules?.specialProtected
        ? 65
        : 25
      : 0;

    if (!isRoyal) {
      sideNonKingCounts[p.side] = (sideNonKingCounts[p.side] || 0) + 1;
    }

    if (loseTypeFilters.length > 0) {
      let arr = sideTypeCounts[p.side];
      if (!arr) {
        arr = new Array(loseTypeFilters.length).fill(0);
        sideTypeCounts[p.side] = arr;
      }
      for (let ti = 0; ti < loseTypeFilters.length; ti++) {
        if (doesPieceMatchFilter(p.pieceId, loseTypeFilters[ti], p.side)) {
          arr[ti] += 1;
        }
      }
    }

    let positionalBonus = 0;
    const isPawn = p.pieceId === 'builtin:P' || state.customPieceMap[p.pieceId]?.moves?.pawn;
    if (isPawn) {
      sidePawnCounts[p.side] = (sidePawnCounts[p.side] || 0) + 1;
      const [fdr, fdc] = getForwardDirection(state, p.side);
      const fwdProgress =
        fdr !== 0 && fdc !== 0
          ? Math.min(fdr < 0 ? rows - 1 - r : r, fdc < 0 ? cols - 1 - c : c)
          : fdr < 0
            ? rows - 1 - r
            : fdr > 0
              ? r
              : fdc > 0
                ? c
                : cols - 1 - c;
      positionalBonus += fwdProgress * 8;
    } else if (isRoyal) {
      if (!isHillMode && distToCenter > 0) {
        positionalBonus += Math.min(distToCenter, 4) * 3;
      }
    }

    if (hasImmobilizers && rules.immobilizerPieces.some((f) => doesPieceMatchFilter(p.pieceId, f, p.side))) {
      for (let dr = -1; dr <= 1; dr++) {
        for (let dc = -1; dc <= 1; dc++) {
          if (dr === 0 && dc === 0) continue;
          const nr = r + dr;
          const nc = c + dc;
          if (nr < 0 || nr >= rows || nc < 0 || nc >= cols) continue;
          const adj = state.pieces[nr * cols + nc];
          if (adj && !areSidesAllied(rules, p.side, adj.side) && adj.pieceId !== 'builtin:P') {
            positionalBonus += 42;
          }
        }
      }
    }

    let goalBonus = 0;
    if (isHillMode && isRoyal) {
      goalBonus += Math.max(0, 8 - distToCenter) * 34;
    }
    if (hasSpecialWin && rules.specialWinPieces.some((f) => doesPieceMatchFilter(p.pieceId, f, p.side))) {
      let bestSpecialDist = 16;
      for (const spSq of state.board.special || []) {
        const sr = Math.floor(spSq / cols);
        const sc = spSq % cols;
        bestSpecialDist = Math.min(bestSpecialDist, Math.abs(r - sr) + Math.abs(c - sc));
      }
      goalBonus += Math.max(0, 8 - bestSpecialDist) * 28;
    }
    if (hasOppRankWin && rules.reachOppositeRankPieces.some((f) => doesPieceMatchFilter(p.pieceId, f, p.side))) {
      const [fdr, fdc] = getForwardDirection(state, p.side);
      let progress: number;
      if (fdr !== 0 && fdc !== 0) {
        const remR = fdr < 0 ? r : rows - 1 - r;
        const remC = fdc < 0 ? c : cols - 1 - c;
        const maxSteps = Math.min(rows - 1, cols - 1);
        progress = Math.max(0, maxSteps - Math.min(remR, remC));
      } else {
        progress = fdr < 0 ? rows - 1 - r : fdr > 0 ? r : fdc > 0 ? c : cols - 1 - c;
      }
      goalBonus += progress * 35;
    }
    if (hasLocTriggers) {
      const [fdr, fdc] = getForwardDirection(state, p.side);
      for (const trig of rules.locationTriggers) {
        if (trig.outcome.kind === 'forbid_entry') continue;
        if (!doesPieceMatchFilter(p.pieceId, trig.pieceFilter, p.side)) continue;
        const d = distanceToLocationZone(trig.zone, r, c, rows, cols, fdr, fdc);
        if (trig.outcome.kind === 'win') {
          goalBonus += Math.max(0, 10 - d) * 34;
        } else if (
          trig.outcome.kind === 'promote' ||
          trig.outcome.kind === 'double_action' ||
          trig.outcome.kind === 'duplicate' ||
          trig.outcome.kind === 'grant_moves' ||
          trig.outcome.kind === 'shield'
        ) {
          goalBonus += Math.max(0, 6 - d) * 14;
        }
      }
      if (p.grantedMoveIds && p.grantedMoveIds.length > 0) {
        goalBonus += p.grantedMoveIds.length * 90;
      }
      if (p.forcedImmobile) {
        goalBonus -= 120;
      }
    }

    const total =
      baseVal + centerBonus + shieldBonus + frozenPenalty + specialBonus + positionalBonus + goalBonus;
    const allied = isAllied(p.side);

    if (isReverse) {
      if (allied) score -= total;
      else score += total;
    } else {
      if (allied) score += total;
      else score -= total;
    }
  }

  if (totalPieceCount > 10 && !isHillMode) {
    // Mild king safety adjustment compensated cleanly
    score += 0;
  }

  if (rules?.bareKingLoses) {
    for (const s of state.activeSides) {
      if (state.eliminatedSides.includes(s)) continue;
      const nk = sideNonKingCounts[s] || 0;
      if (nk <= 1) {
        const delta = nk === 0 ? 1200 : 350;
        if (isAllied(s)) score -= delta;
        else score += delta;
      }
    }
  }

  if (rules?.loseAllPawnsLoses) {
    for (const s of state.activeSides) {
      if (state.eliminatedSides.includes(s)) continue;
      const pc = sidePawnCounts[s] || 0;
      const pawnBonus = pc <= 1 ? -650 : pc * 110;
      if (isAllied(s)) score += pawnBonus;
      else score -= pawnBonus;
    }
  }

  if (loseTypeFilters.length > 0) {
    for (const s of state.activeSides) {
      if (state.eliminatedSides.includes(s)) continue;
      const counts = sideTypeCounts[s];
      for (let ti = 0; ti < loseTypeFilters.length; ti++) {
        const c = counts ? counts[ti] : 0;
        const delta = c === 0 ? -1400 : c === 1 ? -320 : c * 60;
        if (isAllied(s)) score += delta;
        else score -= delta;
      }
    }
  }

  if (rules?.allowPieceDrops && state.capturedReserve) {
    for (const s of state.activeSides) {
      const reserve = state.capturedReserve[s] || [];
      if (reserve.length === 0) continue;
      const allied = isAllied(s);
      let reserveVal = 0;
      for (const pid of reserve) {
        reserveVal += getPieceValue(pid, state.customPieceMap) * 0.72;
      }
      if (isReverse) {
        if (allied) score -= reserveVal;
        else score += reserveVal;
      } else {
        if (allied) score += reserveVal;
        else score -= reserveVal;
      }
    }
  }

  if (state.variant.victoryType === 'capture_count' || (rules?.captureTargetOverride || 0) > 0) {
    for (const s of state.activeSides) {
      const capScore = (state.capturesCount[s] || 0) * 180;
      if (isAllied(s)) score += capScore;
      else score -= capScore;
    }
  }

  if ((rules?.pointsTarget || 0) > 0) {
    for (const s of state.activeSides) {
      const ptScore = getCapturePointsForSide(state, s) * 145;
      if (isAllied(s)) score += ptScore;
      else score -= ptScore;
    }
  }

  if (rules?.checksTarget && rules.checksTarget > 0) {
    for (const s of state.activeSides) {
      const chkScore = (state.checksDelivered?.[s] || 0) * 220;
      if (isAllied(s)) score += chkScore;
      else score -= chkScore;
    }
  }

  if (!rules?.noCheckRestriction && !rules?.eliminateAllOverride) {
    for (const s of state.inCheckSides) {
      if (!isAllied(s)) score += 48;
      else score -= 54;
    }
  }

  return score;
}

function scoreMoveOrdering(state: GameState, move: LegalMove): number {
  let s = 0;
  if (move.isDrop && move.dropPieceId) {
    const rows = state.board.rows;
    const cols = state.board.cols;
    const r = Math.floor(move.to / cols);
    const c = move.to % cols;
    const centerScore =
      Math.max(0, 4 - (Math.abs(r - (rows - 1) / 2) + Math.abs(c - (cols - 1) / 2))) * 10;
    s += getPieceValue(move.dropPieceId, state.customPieceMap) * 0.45 + 60 + centerScore;
  }
  if (move.captureIndex !== undefined && state.pieces[move.captureIndex]) {
    const victim = state.pieces[move.captureIndex];
    const attacker = move.from >= 0 ? state.pieces[move.from] : undefined;
    s +=
      10 * getPieceValue(victim.pieceId, state.customPieceMap) -
      (attacker ? getPieceValue(attacker.pieceId, state.customPieceMap) : 0);
    if (move.isRifleCapture) s += 140;
  }
  if (move.isSwap) s += 25;
  if (move.promotionPieceId) s += 800;
  if (state.board.special?.includes(move.to)) s += 90;
  if (move.isPower) s += 40;
  const rules = state.compiledRules;
  if (!move.isPower && (rules?.locationTriggers?.length || 0) > 0) {
    const mover = move.from >= 0 ? state.pieces[move.from] : undefined;
    const pid = move.isDrop ? move.dropPieceId : mover?.pieceId;
    const side = mover?.side || getCurrentTurnSide(state);
    if (pid) {
      const fwd = getForwardDirection(state, side);
      for (const trig of rules.locationTriggers) {
        if (trig.outcome.kind === 'forbid_entry') continue;
        if (!doesPieceMatchFilter(pid, trig.pieceFilter, side)) continue;
        if (!doesSquareMatchLocationZone(trig.zone, move.to, state.board, side, fwd)) continue;
        switch (trig.outcome.kind) {
          case 'win':
            s += 950;
            break;
          case 'promote':
          case 'duplicate':
          case 'double_action':
          case 'grant_moves':
            s += 320;
            break;
          case 'shield':
          case 'teleport_to':
            s += 140;
            break;
          case 'lose':
            s -= 900;
            break;
          case 'destroy':
          case 'explode':
          case 'freeze':
          case 'become_immobile':
          case 'convert_side':
            s -= 260;
            break;
        }
      }
    }
  }
  return s;
}

function checkDeadline(ctx: SearchContext): boolean {
  ctx.nodes += 1;
  if ((ctx.nodes & 63) === 0 && Date.now() > ctx.deadline) {
    ctx.aborted = true;
  }
  return ctx.aborted;
}

function terminalScore(state: GameState, ply: number, rootSide: PlayerSide): number {
  const base = evaluateState(state, rootSide);
  const mateBias = Math.max(0, 80 - ply) * 25;
  return base > 0 ? base + mateBias : base < 0 ? base - mateBias : 0;
}

function quiescenceSearch(
  state: GameState,
  qDepth: number,
  ply: number,
  alpha: number,
  beta: number,
  ctx: SearchContext
): number {
  if (ctx.aborted || checkDeadline(ctx)) return 0;
  if (state.winner) {
    return terminalScore(state, ply, ctx.rootSide);
  }

  const standPat = evaluateState(state, ctx.rootSide);
  if (qDepth <= 0) return standPat;

  const turnSide = getCurrentTurnSide(state);
  const maximizing = areSidesAllied(state.compiledRules, turnSide, ctx.rootSide);

  if (maximizing) {
    if (standPat >= beta) return beta;
    if (standPat > alpha) alpha = standPat;
  } else {
    if (standPat <= alpha) return alpha;
    if (standPat < beta) beta = standPat;
  }

  const allLegal = getAllLegalMovesForSide(state, turnSide, true);
  const scoredTactical: { m: LegalMove; s: number }[] = [];
  for (let i = 0; i < allLegal.length; i++) {
    const m = allLegal[i];
    const s = scoreMoveOrdering(state, m);
    if (m.captureIndex !== undefined || m.promotionPieceId !== undefined || s >= 500) {
      scoredTactical.push({ m, s });
    }
  }
  if (scoredTactical.length === 0) return standPat;
  scoredTactical.sort((a, b) => b.s - a.s);
  const limit = Math.min(14, scoredTactical.length);

  if (maximizing) {
    let best = standPat;
    for (let i = 0; i < limit; i++) {
      const next = applyMove(state, scoredTactical[i].m);
      const val = quiescenceSearch(next, qDepth - 1, ply + 1, alpha, beta, ctx);
      if (ctx.aborted) return 0;
      if (val > best) best = val;
      if (best > alpha) alpha = best;
      if (alpha >= beta) break;
    }
    return best;
  }

  let best = standPat;
  for (let i = 0; i < limit; i++) {
    const next = applyMove(state, scoredTactical[i].m);
    const val = quiescenceSearch(next, qDepth - 1, ply + 1, alpha, beta, ctx);
    if (ctx.aborted) return 0;
    if (val < best) best = val;
    if (best < beta) beta = best;
    if (alpha >= beta) break;
  }
  return best;
}

function alphabetaTeam(
  state: GameState,
  depth: number,
  ply: number,
  alpha: number,
  beta: number,
  ctx: SearchContext
): number {
  if (ctx.aborted || checkDeadline(ctx)) return 0;
  if (state.winner) {
    return terminalScore(state, ply, ctx.rootSide);
  }
  if (depth <= 0) {
    return ctx.quiescenceDepth > 0
      ? quiescenceSearch(state, ctx.quiescenceDepth, ply, alpha, beta, ctx)
      : evaluateState(state, ctx.rootSide);
  }

  const hash = hashGameState(state);
  const ttEntry = ctx.tt.get(hash);
  const alphaOrig = alpha;
  const betaOrig = beta;

  if (ttEntry && ttEntry.depth >= depth) {
    if (ttEntry.flag === 'EXACT') return ttEntry.value;
    if (ttEntry.flag === 'LOWER' && ttEntry.value > alpha) alpha = ttEntry.value;
    else if (ttEntry.flag === 'UPPER' && ttEntry.value < beta) beta = ttEntry.value;
    if (alpha >= beta) return ttEntry.value;
  }

  const turnSide = getCurrentTurnSide(state);
  const allMoves = getAllLegalMovesForSide(state, turnSide, true);
  if (allMoves.length === 0) {
    return evaluateState(state, ctx.rootSide);
  }

  const ttBestKey = ttEntry?.bestMoveKey;
  const killerPair = ctx.killers.get(ply);
  const ordered = allMoves
    .map((m) => {
      const k = getMoveKey(m);
      let ord = scoreMoveOrdering(state, m);
      if (k === ttBestKey) ord += 1_000_000;
      else if (killerPair && k === killerPair[0]) ord += 15_000;
      else if (killerPair && k === killerPair[1]) ord += 12_000;
      else {
        const hist = ctx.history.get(k);
        if (hist) ord += Math.min(8_000, hist);
      }
      return { m, k, ord };
    })
    .sort((a, b) => b.ord - a.ord)
    .slice(0, 36);

  const maximizing = areSidesAllied(state.compiledRules, turnSide, ctx.rootSide);
  const canNullWindow = depth >= 2 && Number.isFinite(alpha) && Number.isFinite(beta);
  let best = maximizing ? -Infinity : Infinity;
  let bestMoveKey: string | undefined;

  for (let i = 0; i < ordered.length; i++) {
    const { m, k } = ordered[i];
    const next = applyMove(state, m);
    const isQuiet =
      m.captureIndex === undefined &&
      !m.promotionPieceId &&
      k !== ttBestKey &&
      (!killerPair || (k !== killerPair[0] && k !== killerPair[1]));

    let val: number;
    if (i === 0 || !canNullWindow) {
      val = alphabetaTeam(next, depth - 1, ply + 1, alpha, beta, ctx);
    } else if (maximizing) {
      if (i >= 4 && depth >= 3 && isQuiet) {
        val = alphabetaTeam(next, depth - 2, ply + 1, alpha, alpha + 1, ctx);
        if (!ctx.aborted && val > alpha) {
          val = alphabetaTeam(next, depth - 1, ply + 1, alpha, alpha + 1, ctx);
        }
      } else {
        val = alphabetaTeam(next, depth - 1, ply + 1, alpha, alpha + 1, ctx);
      }
      if (!ctx.aborted && val > alpha && val < beta) {
        val = alphabetaTeam(next, depth - 1, ply + 1, alpha, beta, ctx);
      }
    } else {
      if (i >= 4 && depth >= 3 && isQuiet) {
        val = alphabetaTeam(next, depth - 2, ply + 1, beta - 1, beta, ctx);
        if (!ctx.aborted && val < beta) {
          val = alphabetaTeam(next, depth - 1, ply + 1, beta - 1, beta, ctx);
        }
      } else {
        val = alphabetaTeam(next, depth - 1, ply + 1, beta - 1, beta, ctx);
      }
      if (!ctx.aborted && val < beta && val > alpha) {
        val = alphabetaTeam(next, depth - 1, ply + 1, alpha, beta, ctx);
      }
    }

    if (ctx.aborted) return 0;

    if (maximizing) {
      if (val > best) {
        best = val;
        bestMoveKey = k;
      }
      if (best > alpha) alpha = best;
    } else {
      if (val < best) {
        best = val;
        bestMoveKey = k;
      }
      if (best < beta) beta = best;
    }

    if (alpha >= beta) {
      if (m.captureIndex === undefined && !m.promotionPieceId) {
        const prevKillers = ctx.killers.get(ply);
        if (!prevKillers || prevKillers[0] !== k) {
          ctx.killers.set(ply, [k, prevKillers?.[0]]);
        }
        const prevHist = ctx.history.get(k) || 0;
        ctx.history.set(k, Math.min(32000, prevHist + depth * depth));
      }
      break;
    }
  }

  if (ctx.tt.size >= MAX_TT_ENTRIES) {
    ctx.tt.clear();
  }
  const flag: TTEntry['flag'] =
    best <= alphaOrig ? 'UPPER' : best >= betaOrig ? 'LOWER' : 'EXACT';
  ctx.tt.set(hash, {
    depth,
    flag,
    value: best,
    bestMoveKey,
  });

  return best;
}

export async function computeVariantAiMove(
  state: GameState,
  level: AiDifficultyLevel,
  yieldBetweenMoves = true
): Promise<LegalMove | null> {
  const side = getCurrentTurnSide(state);
  const moves = getAllLegalMovesForSide(state, side, true);
  if (moves.length === 0) return null;

  const tuning = getAiTuning(level);
  if (tuning.varRandomChance > 0 && Math.random() < tuning.varRandomChance) {
    return moves[Math.floor(Math.random() * moves.length)];
  }

  const shuffled = [...moves];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  const scoredRoot = shuffled.map((m) => ({ m, s: scoreMoveOrdering(state, m) }));
  scoredRoot.sort((a, b) => b.s - a.s);
  const deadline = Date.now() + tuning.varMoveTime;

  const candidateLimit = level >= 15 ? 48 : level >= 8 ? 40 : 28;
  let candidates = scoredRoot.slice(0, candidateLimit).map((e) => e.m);
  const inOpening = state.moveHistory.length < 12;

  let pieceCount = 0;
  for (const _k in state.pieces) {
    void _k;
    pieceCount++;
  }
  const maxDepth =
    level >= 18 && pieceCount <= 16 ? Math.max(tuning.varDepth, 6) : tuning.varDepth;

  const ctx: SearchContext = {
    rootSide: side,
    deadline,
    tt: new Map<number, TTEntry>(),
    killers: new Map<number, [string | undefined, string | undefined]>(),
    history: new Map<string, number>(),
    nodes: 0,
    aborted: false,
    quiescenceDepth: level >= 12 ? 3 : level >= 7 ? 2 : 0,
  };

  let completedScores: { item: LegalMove; score: number }[] = [];
  let lastYield = Date.now();

  if (maxDepth <= 1) {
    for (const m of candidates) {
      const next = applyMove(state, m);
      const val = next.winner ? terminalScore(next, 1, side) : evaluateState(next, side);
      const jitterAmp = inOpening ? tuning.varJitter * 1.2 : tuning.varJitter;
      const jitter = jitterAmp > 0 ? (Math.random() - 0.5) * jitterAmp : 0;
      completedScores.push({ item: m, score: val + jitter });
      if (Date.now() > deadline) break;
    }
  } else {
    const rootTolMargin = inOpening ? tuning.varTolerance * 1.25 : tuning.varTolerance;
    for (let iterDepth = 1; iterDepth <= maxDepth; iterDepth++) {
      ctx.aborted = false;
      const prevBest = completedScores[0]?.score;
      let useAspiration =
        iterDepth >= 3 &&
        level >= 7 &&
        prevBest !== undefined &&
        Math.abs(prevBest) < 50000;
      const aspMargin = Math.max(180, rootTolMargin + 40);
      let rootAlpha = useAspiration ? prevBest! - aspMargin : -Infinity;
      let rootBeta = useAspiration ? prevBest! + 180 : Infinity;
      let bestSoFar = -Infinity;
      const iterScores: { item: LegalMove; score: number }[] = [];
      let iterFailed = false;

      for (let idx = 0; idx < candidates.length; idx++) {
        const m = candidates[idx];
        const next = applyMove(state, m);
        let val: number;
        if (next.winner) {
          val = terminalScore(next, 1, side);
        } else if (iterDepth === 1) {
          val = evaluateState(next, side);
        } else {
          val = alphabetaTeam(next, iterDepth - 1, 1, rootAlpha, rootBeta, ctx);
          if (
            !ctx.aborted &&
            useAspiration &&
            ((idx === 0 && val <= rootAlpha) || val >= rootBeta)
          ) {
            useAspiration = false;
            rootAlpha = bestSoFar > -Infinity ? bestSoFar - (rootTolMargin > 0 ? rootTolMargin + 20 : 1) : -Infinity;
            rootBeta = Infinity;
            val = alphabetaTeam(next, iterDepth - 1, 1, rootAlpha, Infinity, ctx);
          }
        }

        if (ctx.aborted) {
          iterFailed = true;
          break;
        }
        iterScores.push({ item: m, score: val });
        if (val > bestSoFar) {
          bestSoFar = val;
          if (!useAspiration) {
            rootAlpha = bestSoFar - (rootTolMargin > 0 ? rootTolMargin + 20 : 1);
          }
        }

        if (iterDepth > 1 && Date.now() > deadline) {
          if (idx < candidates.length - 1) {
            iterFailed = true;
            break;
          }
        }
        if (yieldBetweenMoves && Date.now() - lastYield >= 12) {
          await new Promise((r) => setTimeout(r, 0));
          lastYield = Date.now();
        }
      }

      if (!iterFailed || completedScores.length === 0) {
        const orderedScores = iterScores.sort((a, b) => b.score - a.score);
        completedScores = orderedScores;
        candidates = orderedScores.map((e) => e.item);
      }

      if (iterFailed || Date.now() > deadline) {
        break;
      }
      // Early stop on forced mate
      if (completedScores[0] && completedScores[0].score >= 95000) {
        break;
      }
    }

    if (tuning.varJitter > 0 && completedScores.length > 0) {
      const jitterAmp = inOpening ? tuning.varJitter * 1.2 : tuning.varJitter;
      completedScores = completedScores.map((entry) => ({
        item: entry.item,
        score: entry.score + (Math.random() - 0.5) * jitterAmp,
      }));
    }
  }

  completedScores.sort((a, b) => b.score - a.score);
  if (completedScores.length === 0) return moves[0];

  const tolerance = inOpening ? tuning.varTolerance * 1.25 : tuning.varTolerance;
  if (tolerance <= 0 || completedScores.length === 1) {
    return completedScores[0].item;
  }

  const bestScore = completedScores[0].score;
  const pool = completedScores.filter((s) => s.score >= bestScore - tolerance);
  return sampleWeightedCandidate(
    pool.length > 0 ? pool : completedScores.slice(0, 1),
    bestScore,
    tuning.varTemp
  );
}
