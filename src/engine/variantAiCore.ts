import { AI_LEVELS, type AiDifficultyLevel, type PlayerSide } from '../types/chess';
import {
  applyMove,
  getAllLegalMovesForSide,
  getCurrentTurnSide,
  getPieceValue,
  type GameState,
  type LegalMove,
} from './chessEngine';
import { areSidesAllied } from './ruleParser';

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

  for (const [idxStr, p] of Object.entries(state.pieces)) {
    const idx = Number(idxStr);
    const r = Math.floor(idx / cols);
    const c = idx % cols;
    const baseVal = getPieceValue(p.pieceId, state.customPieceMap);
    const centerBonus =
      Math.max(0, 4 - (Math.abs(r - centerR) + Math.abs(c - centerC))) * 6;
    const shieldBonus = p.shielded ? 80 : 0;
    const specialBonus = state.board.special?.includes(idx)
      ? rules?.specialProtected
        ? 60
        : 25
      : 0;
    const total = baseVal + centerBonus + shieldBonus + specialBonus;
    const allied = areSidesAllied(rules, p.side, perspective);

    if (isReverse) {
      if (allied) score -= total;
      else score += total;
    } else {
      if (allied) score += total;
      else score -= total;
    }
  }

  if (rules?.allowPieceDrops && state.capturedReserve) {
    for (const s of state.activeSides) {
      const reserve = state.capturedReserve[s] || [];
      if (reserve.length === 0) continue;
      const allied = areSidesAllied(rules, s, perspective);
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
      if (areSidesAllied(rules, s, perspective)) score += capScore;
      else score -= capScore;
    }
  }

  if (rules?.checksTarget && rules.checksTarget > 0) {
    for (const s of state.activeSides) {
      const chkScore = (state.checksDelivered?.[s] || 0) * 220;
      if (areSidesAllied(rules, s, perspective)) score += chkScore;
      else score -= chkScore;
    }
  }

  if (!rules?.noCheckRestriction) {
    for (const s of state.inCheckSides) {
      if (!areSidesAllied(rules, s, perspective)) score += 45;
      else score -= 50;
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
  }
  if (move.promotionPieceId) s += 800;
  if (state.board.special?.includes(move.to)) s += 90;
  if (move.isPower) s += 40;
  return s;
}

function alphabetaTeam(
  state: GameState,
  depth: number,
  alpha: number,
  beta: number,
  rootSide: PlayerSide,
  deadline: number
): number {
  if (state.winner || depth <= 0 || Date.now() > deadline) {
    return evaluateState(state, rootSide);
  }

  const turnSide = getCurrentTurnSide(state);
  const moves = getAllLegalMovesForSide(state, turnSide, true)
    .sort((a, b) => scoreMoveOrdering(state, b) - scoreMoveOrdering(state, a))
    .slice(0, 32);

  if (moves.length === 0) {
    return evaluateState(state, rootSide);
  }

  const maximizing = areSidesAllied(state.compiledRules, turnSide, rootSide);

  if (maximizing) {
    let best = -Infinity;
    for (const m of moves) {
      const next = applyMove(state, m);
      const val = alphabetaTeam(next, depth - 1, alpha, beta, rootSide, deadline);
      if (val > best) best = val;
      if (best > alpha) alpha = best;
      if (alpha >= beta) break;
      if (Date.now() > deadline) break;
    }
    return best;
  }

  let best = Infinity;
  for (const m of moves) {
    const next = applyMove(state, m);
    const val = alphabetaTeam(next, depth - 1, alpha, beta, rootSide, deadline);
    if (val < best) best = val;
    if (best < beta) beta = best;
    if (alpha >= beta) break;
    if (Date.now() > deadline) break;
  }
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
  const sorted = shuffled.sort((a, b) => scoreMoveOrdering(state, b) - scoreMoveOrdering(state, a));
  const deadline = Date.now() + tuning.varMoveTime;

  const candidateLimit = level >= 15 ? 48 : level >= 8 ? 40 : 28;
  const candidates = sorted.slice(0, candidateLimit);
  const inOpening = state.moveHistory.length < 12;

  const scored: { item: LegalMove; score: number }[] = [];
  let lastYield = Date.now();
  for (const m of candidates) {
    const next = applyMove(state, m);
    const val =
      tuning.varDepth <= 1
        ? evaluateState(next, side)
        : alphabetaTeam(next, tuning.varDepth - 1, -Infinity, Infinity, side, deadline);
    const jitterAmp = inOpening ? tuning.varJitter * 1.2 : tuning.varJitter;
    const jitter = jitterAmp > 0 ? (Math.random() - 0.5) * jitterAmp : 0;
    scored.push({ item: m, score: val + jitter });
    if (Date.now() > deadline) break;
    if (yieldBetweenMoves && Date.now() - lastYield >= 10) {
      await new Promise((r) => setTimeout(r, 0));
      lastYield = Date.now();
    }
  }

  scored.sort((a, b) => b.score - a.score);
  if (scored.length === 0) return moves[0];

  const tolerance = inOpening ? tuning.varTolerance * 1.25 : tuning.varTolerance;
  if (tolerance <= 0 || scored.length === 1) {
    return scored[0].item;
  }

  const bestScore = scored[0].score;
  const pool = scored.filter((s) => s.score >= bestScore - tolerance);
  return sampleWeightedCandidate(pool.length > 0 ? pool : scored.slice(0, 1), bestScore, tuning.varTemp);
}
