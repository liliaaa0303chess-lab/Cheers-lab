import type { AiDifficultyLevel } from '../types/chess';
import {
  getAllLegalMovesForSide,
  getCurrentTurnSide,
  isStandardChessCompatible,
  toFen,
  uciToSquare,
  type GameState,
  type LegalMove,
} from './chessEngine';
import {
  computeVariantAiMove,
  getAiTuning,
  sampleWeightedCandidate,
} from './variantAiCore';

let sfWorker: Worker | null = null;
let sfReady = false;
let sfSerialQueue: Promise<void> = Promise.resolve();

let variantWorker: Worker | null = null;
let variantReqCounter = 1;
const variantPending = new Map<number, (move: LegalMove | null) => void>();

function getStockfishWorker(): Worker | null {
  if (typeof Worker === 'undefined') return null;
  if (sfWorker) return sfWorker;
  try {
    sfWorker = new Worker('/stockfish/stockfish.js');
    sfWorker.addEventListener('error', () => {
      try {
        sfWorker?.terminate();
      } catch {
        // ignore
      }
      sfWorker = null;
      sfReady = false;
    });
    sfWorker.addEventListener('messageerror', () => {
      try {
        sfWorker?.terminate();
      } catch {
        // ignore
      }
      sfWorker = null;
      sfReady = false;
    });
    sfWorker.postMessage('uci');
    sfWorker.addEventListener('message', (ev) => {
      if (typeof ev.data === 'string' && ev.data.includes('uciok')) {
        sfReady = true;
      }
    });
    return sfWorker;
  } catch {
    sfWorker = null;
    sfReady = false;
    return null;
  }
}

function getVariantAiWorker(): Worker | null {
  if (typeof Worker === 'undefined') return null;
  if (variantWorker) return variantWorker;
  try {
    const w = new Worker(new URL('./variantAiWorker.ts', import.meta.url), {
      type: 'module',
    });
    w.addEventListener('message', (ev: MessageEvent<{ id: number; move: LegalMove | null }>) => {
      const { id, move } = ev.data || {};
      const resolver = variantPending.get(id);
      if (resolver) {
        variantPending.delete(id);
        resolver(move ?? null);
      }
    });
    const resetWorker = () => {
      for (const [, resolver] of variantPending) {
        resolver(null);
      }
      variantPending.clear();
      try {
        w.terminate();
      } catch {
        // ignore
      }
      if (variantWorker === w) {
        variantWorker = null;
      }
    };
    w.addEventListener('error', resetWorker);
    w.addEventListener('messageerror', resetWorker);
    variantWorker = w;
    return variantWorker;
  } catch {
    variantWorker = null;
    return null;
  }
}

async function queryVariantAiWorker(
  state: GameState,
  level: AiDifficultyLevel
): Promise<LegalMove | null> {
  const worker = getVariantAiWorker();
  if (!worker) {
    return computeVariantAiMove(state, level, true);
  }
  const tuning = getAiTuning(level);
  const reqId = variantReqCounter++;

  return new Promise<LegalMove | null>((resolve) => {
    const timeout = setTimeout(() => {
      if (variantPending.has(reqId)) {
        variantPending.delete(reqId);
        resolve(null);
      }
    }, tuning.varMoveTime + 2600);

    variantPending.set(reqId, (move) => {
      clearTimeout(timeout);
      resolve(move);
    });

    try {
      worker.postMessage({ id: reqId, state, level });
    } catch {
      variantPending.delete(reqId);
      clearTimeout(timeout);
      computeVariantAiMove(state, level, true).then(resolve, () => resolve(null));
    }
  });
}

async function queryStockfishMove(
  state: GameState,
  level: AiDifficultyLevel
): Promise<LegalMove | null> {
  const fen = toFen(state);
  if (!fen) return null;
  const worker = getStockfishWorker();
  if (!worker) return null;

  const tuning = getAiTuning(level);
  const inOpening = state.moveHistory.length < 14;
  const legalMoves = getAllLegalMovesForSide(state, getCurrentTurnSide(state), false);
  if (legalMoves.length === 0) return null;

  if (tuning.sfRandomLegalChance > 0 && Math.random() < tuning.sfRandomLegalChance) {
    return legalMoves[Math.floor(Math.random() * legalMoves.length)];
  }

  const requestedMultiPv =
    level >= 15
      ? 1
      : level >= 12
        ? inOpening
          ? 2
          : 1
        : tuning.sfMultiPv;
  const multiPv = Math.max(1, Math.min(requestedMultiPv, legalMoves.length));

  const runSerialized = (): Promise<LegalMove | null> =>
    new Promise((resolve) => {
      const matchUciToLegal = (uci: string): LegalMove | undefined => {
        if (!uci || uci === '(none)' || uci.length < 4) return undefined;
        const from = uciToSquare(uci.slice(0, 2), 8, 8);
        const to = uciToSquare(uci.slice(2, 4), 8, 8);
        const promoChar = uci[4]?.toUpperCase();
        const promoMap: Record<string, string> = {
          Q: 'builtin:Q',
          R: 'builtin:R',
          B: 'builtin:B',
          N: 'builtin:N',
        };
        const matched =
          legalMoves.find(
            (m) => m.from === from && m.to === to && (!promoChar || m.promotionPieceId === promoMap[promoChar])
          ) || legalMoves.find((m) => m.from === from && m.to === to);
        if (
          matched &&
          promoChar &&
          promoMap[promoChar] &&
          matched.promotionPieceId &&
          !state.compiledRules?.promoteToPieceId
        ) {
          return { ...matched, promotionPieceId: promoMap[promoChar] };
        }
        return matched;
      };

      const pvLines = new Map<number, { uci: string; cp: number }>();
      let settled = false;
      let searchStarted = false;
      const timeout = setTimeout(() => {
        if (!settled) {
          settled = true;
          worker.removeEventListener('message', onMsg);
          try {
            worker.postMessage('stop');
          } catch {
            // ignore
          }
          resolve(null);
        }
      }, tuning.sfMoveTime + 2200);

      const onMsg = (ev: MessageEvent<string>) => {
        const line = String(ev.data || '');
        if (!searchStarted) {
          if (line.includes('readyok')) {
            searchStarted = true;
            try {
              worker.postMessage(`setoption name Skill Level value ${tuning.sfSkill}`);
              worker.postMessage(`setoption name MultiPV value ${multiPv}`);
              worker.postMessage(`position fen ${fen}`);
              worker.postMessage(`go depth ${tuning.sfDepth} movetime ${tuning.sfMoveTime}`);
            } catch {
              if (!settled) {
                settled = true;
                clearTimeout(timeout);
                worker.removeEventListener('message', onMsg);
                resolve(null);
              }
            }
          }
          return;
        }
        if (line.startsWith('info') && line.includes(' pv ')) {
          const mpvMatch = line.match(/\bmultipv\s+(\d+)/);
          const mpvIdx = mpvMatch ? Number(mpvMatch[1]) : 1;
          const cpMatch = line.match(/\bscore cp\s+(-?\d+)/);
          const mateMatch = line.match(/\bscore mate\s+(-?\d+)/);
          const pvMatch = line.match(/\bpv\s+([a-h][1-8][a-h][1-8][qrbn]?)/i);
          if (pvMatch) {
            let cp = cpMatch ? Number(cpMatch[1]) : 0;
            if (mateMatch) {
              const m = Number(mateMatch[1]);
              cp = m > 0 ? 30000 - m * 10 : -30000 - m * 10;
            }
            pvLines.set(mpvIdx, { uci: pvMatch[1], cp });
          }
        } else if (line.startsWith('bestmove')) {
          if (settled) return;
          settled = true;
          clearTimeout(timeout);
          worker.removeEventListener('message', onMsg);

          const parts = line.split(/\s+/);
          const bestUci = parts[1];

          const candidates = Array.from(pvLines.values())
            .map((item) => ({ item: matchUciToLegal(item.uci), cp: item.cp }))
            .filter((x): x is { item: LegalMove; cp: number } => Boolean(x.item))
            .sort((a, b) => b.cp - a.cp);

          if (candidates.length > 1) {
            const bestCp = candidates[0].cp;

            if (tuning.sfBlunderRate > 0 && Math.random() < tuning.sfBlunderRate) {
              const blunderPool = candidates.filter(
                (c, idx) => idx > 0 && c.cp >= bestCp - tuning.sfBlunderCapCp && c.cp > -20000
              );
              if (blunderPool.length > 0) {
                resolve(blunderPool[Math.floor(Math.random() * blunderPool.length)].item);
                return;
              }
              if (level <= 5 && legalMoves.length > 1) {
                resolve(legalMoves[Math.floor(Math.random() * legalMoves.length)]);
                return;
              }
            }

            const tolerance = inOpening ? tuning.sfOpeningToleranceCp : tuning.sfToleranceCp;
            const forceMate = level >= 10 && bestCp >= 29000;
            if (!forceMate && tolerance > 0) {
              let pool = candidates.filter((c) => c.cp >= bestCp - tolerance);
              if (pool.length > 1 && tuning.sfAvoidBestChance > 0 && Math.random() < tuning.sfAvoidBestChance) {
                pool = pool.slice(1);
              }
              if (pool.length > 0) {
                const chosen = sampleWeightedCandidate(
                  pool.map((c) => ({ item: c.item, score: c.cp })),
                  pool[0].cp,
                  tuning.sfTempCp
                );
                resolve(chosen);
                return;
              }
            }
          }

          const matched = matchUciToLegal(bestUci);
          resolve(matched || null);
        }
      };

      worker.addEventListener('message', onMsg);
      try {
        if (!sfReady) {
          worker.postMessage('uci');
        }
        worker.postMessage('stop');
        worker.postMessage('isready');
      } catch {
        if (!settled) {
          settled = true;
          clearTimeout(timeout);
          worker.removeEventListener('message', onMsg);
          resolve(null);
        }
      }
    });

  const resultPromise = sfSerialQueue.then(runSerialized, runSerialized);
  sfSerialQueue = resultPromise.then(
    () => undefined,
    () => undefined
  );
  return resultPromise;
}

export async function chooseBestAiMove(
  state: GameState,
  level: AiDifficultyLevel
): Promise<{ move: LegalMove | null; engineUsed: 'stockfish' | 'variant' }> {
  if (isStandardChessCompatible(state.variant)) {
    const sfMove = await queryStockfishMove(state, level);
    if (sfMove) {
      return { move: sfMove, engineUsed: 'stockfish' };
    }
  }
  let variantMove = await queryVariantAiWorker(state, level);
  if (!variantMove) {
    variantMove = await computeVariantAiMove(state, level, true);
  }
  return { move: variantMove, engineUsed: 'variant' };
}
