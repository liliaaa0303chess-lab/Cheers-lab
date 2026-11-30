import type { GameState, LegalMove } from '../engine/chessEngine';
import type { PlayerSide, ReplayMove, SpecialCellEffectType } from '../types/chess';

export const VALID_SIDES: PlayerSide[] = ['white', 'black', 'red', 'blue', 'green', 'gold'];

export const SIDE_SWATCH: Record<PlayerSide, string> = {
  white: 'bg-slate-100 border-slate-400',
  black: 'bg-slate-900 border-slate-500',
  red: 'bg-rose-500 border-rose-300',
  blue: 'bg-sky-500 border-sky-300',
  green: 'bg-emerald-500 border-emerald-300',
  gold: 'bg-amber-400 border-amber-200',
};

export function parsePlayerSide(raw: unknown, fallback: PlayerSide = 'white'): PlayerSide {
  return typeof raw === 'string' && VALID_SIDES.includes(raw as PlayerSide)
    ? (raw as PlayerSide)
    : fallback;
}

export function formatClock(sec: number): string {
  const m = Math.floor(Math.max(0, sec) / 60);
  const s = Math.floor(Math.max(0, sec) % 60);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function formatMinSec(sec: number): string {
  const clamped = Math.max(0, Math.floor(sec));
  const m = Math.floor(clamped / 60);
  const s = clamped % 60;
  return `${m} min et ${String(s).padStart(2, '0')} sec`;
}

export function toReplayMove(m: LegalMove): ReplayMove {
  return {
    from: m.from,
    to: m.to,
    ...(m.captureIndex !== undefined ? { captureIndex: m.captureIndex } : {}),
    ...(m.promotionPieceId ? { promotionPieceId: m.promotionPieceId } : {}),
    ...(m.isCastle ? { isCastle: m.isCastle } : {}),
    ...(m.castleRookFrom !== undefined ? { castleRookFrom: m.castleRookFrom } : {}),
    ...(m.castleRookTo !== undefined ? { castleRookTo: m.castleRookTo } : {}),
    ...(m.isEnPassant ? { isEnPassant: m.isEnPassant } : {}),
    ...(m.isDrop ? { isDrop: m.isDrop } : {}),
    ...(m.dropPieceId ? { dropPieceId: m.dropPieceId } : {}),
    ...(m.isPower ? { isPower: m.isPower } : {}),
    ...(m.powerTarget !== undefined ? { powerTarget: m.powerTarget } : {}),
    ...(m.description ? { description: m.description } : {}),
  };
}

export const SPECIAL_EFFECT_BADGE_LABELS: Record<SpecialCellEffectType, string> = {
  none: 'Aucun effet',
  teleport: 'Téléportation',
  promote: 'Promotion instantanée',
  shield: 'Bouclier',
  double_action: 'Double action',
  freeze: 'Gel (1 tour)',
  trap: 'Piège',
  king_hill: 'Zone de victoire',
};

export function formatEndCondition(gs: GameState): string {
  const reason = (gs.endReason || '').trim();
  if (!reason) return 'fin de partie';
  const low = reason.toLowerCase();
  if (low.includes('échec et mat')) return 'échec et mat';
  if (low.includes('pat fait gagner')) return 'pat victorieux';
  if (low.includes('pat')) return 'pat';
  if (low.includes('déconnexion')) return 'abandon automatique après déconnexion';
  if (low.includes('abandon')) return 'abandon';
  if (low.includes('temps écoulé')) return 'temps écoulé';
  if (low.includes('match nul accepté') || low.includes('match nul convenu')) return 'accord mutuel';
  if (low.includes('50 coups')) return 'règle des 50 coups';
  if (low.includes('case royale')) return 'occupation de la case royale';
  if (low.includes('case spéciale')) return 'occupation d’une case spéciale';
  if (low.includes('dernière rangée')) return 'atteinte de la dernière rangée';
  if (low.includes('captures')) {
    const m = reason.match(/atteignent\s+(\d+)\s+captures/i);
    return m ? `objectif de ${m[1]} captures atteint` : 'objectif de captures atteint';
  }
  if (low.includes('échecs')) {
    const m = reason.match(/avec\s+(\d+)\s+échecs/i);
    return m ? `${m[1]} échecs délivrés` : 'échecs cumulés';
  }
  if (low.includes('qui-perd-gagne')) return 'règle Qui-perd-gagne';
  if (low.includes('aucun coup légal')) return 'blocage complet';
  if (low.includes('remportent la partie')) return 'capture du roi / élimination';
  return reason.replace(/[.!]+$/, '').replace(/^[A-ZÀÂÉÈÊËÎÏÔÙÛÇ]/, (c) => c.toLowerCase());
}
