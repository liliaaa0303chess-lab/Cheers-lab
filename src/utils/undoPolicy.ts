import type { GameMode } from '../types/chess';

export type ChallengeKind = 'standard' | 'daily' | 'chaos';

export interface UndoPolicy {
  unlimited: boolean;
  maxUndos: number;
  penaltyStartsAfter: number;
  challengeNoFault: boolean;
  label: string;
}

export function getUndoPolicy(input: {
  mode: GameMode;
  activeCompetitive: boolean;
  challengeKind: ChallengeKind;
}): UndoPolicy {
  const { mode, activeCompetitive, challengeKind } = input;

  if (mode === 'online') {
    return {
      unlimited: false,
      maxUndos: 0,
      penaltyStartsAfter: 0,
      challengeNoFault: true,
      label: 'En ligne : annulation désactivée',
    };
  }

  if (challengeKind === 'daily') {
    return {
      unlimited: false,
      maxUndos: 1,
      penaltyStartsAfter: 1,
      challengeNoFault: true,
      label: 'Défi du jour : 1 annulation anti-faux-clic max',
    };
  }

  if (challengeKind === 'chaos') {
    return {
      unlimited: false,
      maxUndos: 2,
      penaltyStartsAfter: 1,
      challengeNoFault: false,
      label: 'Tour du Chaos : 1re annulation gratuite, 2e = éclats d’or ÷ 2',
    };
  }

  if (activeCompetitive) {
    return {
      unlimited: false,
      maxUndos: 2,
      penaltyStartsAfter: 1,
      challengeNoFault: false,
      label: 'Compétitif : 1re annulation gratuite, 2e = gains ÉOL ÷ 2 (défi bot bloqué)',
    };
  }

  return {
    unlimited: true,
    maxUndos: Number.POSITIVE_INFINITY,
    penaltyStartsAfter: Number.POSITIVE_INFINITY,
    challengeNoFault: false,
    label: 'Mode Amical / Local : annulation illimitée',
  };
}

export function canUseUndo(undosUsed: number, policy: UndoPolicy): boolean {
  if (policy.unlimited) return true;
  return undosUsed < policy.maxUndos;
}

export function isUndoPenaltyActive(undosUsed: number, policy: UndoPolicy): boolean {
  if (policy.unlimited) return false;
  return undosUsed > policy.penaltyStartsAfter;
}

export function applyUndoGoldMultiplier(
  gold: number,
  undosUsed: number,
  policy: UndoPolicy
): number {
  const safeGold = Math.max(0, Math.trunc(gold || 0));
  if (safeGold === 0) return 0;
  if (!isUndoPenaltyActive(undosUsed, policy)) return safeGold;
  return Math.max(1, Math.floor(safeGold / 2));
}

export function isBotChallengeValidWithUndos(undosUsed: number): boolean {
  return (undosUsed || 0) <= 1;
}

export function formatUndoButtonText(undosUsed: number, policy: UndoPolicy): string {
  if (policy.unlimited) return 'Annuler';
  const remaining = Math.max(0, policy.maxUndos - undosUsed);
  if (remaining > 0 && undosUsed >= policy.penaltyStartsAfter) {
    return `Annuler (${remaining}/${policy.maxUndos} · ÷2)`;
  }
  return `Annuler (${remaining}/${policy.maxUndos})`;
}
