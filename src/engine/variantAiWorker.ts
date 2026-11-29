import type { AiDifficultyLevel } from '../types/chess';
import type { GameState, LegalMove } from './chessEngine';
import { computeVariantAiMove } from './variantAiCore';

interface VariantAiRequest {
  id: number;
  state: GameState;
  level: AiDifficultyLevel;
}

interface VariantAiResponse {
  id: number;
  move: LegalMove | null;
}

const workerScope = globalThis as unknown as {
  addEventListener: (
    type: 'message',
    listener: (ev: MessageEvent<VariantAiRequest>) => void
  ) => void;
  postMessage: (message: VariantAiResponse) => void;
};

workerScope.addEventListener('message', async (ev: MessageEvent<VariantAiRequest>) => {
  const { id, state, level } = ev.data;
  try {
    const move = await computeVariantAiMove(state, level, false);
    workerScope.postMessage({ id, move });
  } catch {
    workerScope.postMessage({ id, move: null });
  }
});
