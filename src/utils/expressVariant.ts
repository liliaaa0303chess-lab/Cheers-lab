import { makeDefaultBoard, makeStandardSetup } from '../engine/chessEngine.ts';
import type { PieceDef, Variant } from '../types/chess.ts';

export type ExpressBaseId = 'classic' | 'mini6' | 'diamond45' | 'hill';

export type ExpressTwistId =
  | 'rot45'
  | 'kingHill'
  | 'shieldTiles'
  | 'teleportTiles'
  | 'customPieces'
  | 'mandatoryCapture'
  | 'pieceDrops';

export interface ExpressBaseOption {
  id: ExpressBaseId;
  label: string;
  sizeTag: string;
  subtitle: string;
}

export interface ExpressTwistOption {
  id: ExpressTwistId;
  label: string;
  hint: string;
}

export const EXPRESS_BASES: ExpressBaseOption[] = [
  {
    id: 'classic',
    label: 'Classique 8×8',
    sizeTag: '8×8',
    subtitle: 'Le plateau habituel, prêt à être modifié.',
  },
  {
    id: 'mini6',
    label: 'Compact 6×6',
    sizeTag: '6×6',
    subtitle: 'Des parties courtes où l’action démarre vite.',
  },
  {
    id: 'diamond45',
    label: 'Losange 45°',
    sizeTag: '45°',
    subtitle: 'Les diagonales deviennent droites à l’écran.',
  },
  {
    id: 'hill',
    label: 'Colline du Roi ✦',
    sizeTag: '✦',
    subtitle: 'Atteindre les 4 cases centrales fait gagner.',
  },
];

export const EXPRESS_TWISTS: ExpressTwistOption[] = [
  {
    id: 'rot45',
    label: 'Plateau incliné à 45°',
    hint: 'Fait pivoter tout l’échiquier en losange.',
  },
  {
    id: 'kingHill',
    label: 'Roi au centre ✦ gagne',
    hint: 'Amener son Roi au centre donne la victoire.',
  },
  {
    id: 'shieldTiles',
    label: 'Cases Bouclier ✦',
    hint: 'Une pièce posée sur ✦ gagne un bouclier.',
  },
  {
    id: 'teleportTiles',
    label: 'Cases Téléportation ✦',
    hint: 'Les cases ✦ relient les coins du centre.',
  },
  {
    id: 'customPieces',
    label: 'Sentinelles & Chronomages',
    hint: 'Remplace Cavaliers et Dames par des pièces à pouvoirs.',
  },
  {
    id: 'mandatoryCapture',
    label: 'Prise obligatoire',
    hint: 'Si une capture est possible, il faut la jouer.',
  },
  {
    id: 'pieceDrops',
    label: 'Parachutage des captures',
    hint: 'Reposez les pièces capturées dans votre camp.',
  },
];

function makeMini6Setup(): Record<number, string> {
  return {
    0: 'builtin:R|black',
    1: 'builtin:N|black',
    2: 'builtin:Q|black',
    3: 'builtin:K|black',
    4: 'builtin:B|black',
    5: 'builtin:R|black',
    6: 'builtin:P|black',
    7: 'builtin:P|black',
    8: 'builtin:P|black',
    9: 'builtin:P|black',
    10: 'builtin:P|black',
    11: 'builtin:P|black',
    24: 'builtin:P|white',
    25: 'builtin:P|white',
    26: 'builtin:P|white',
    27: 'builtin:P|white',
    28: 'builtin:P|white',
    29: 'builtin:P|white',
    30: 'builtin:R|white',
    31: 'builtin:N|white',
    32: 'builtin:Q|white',
    33: 'builtin:K|white',
    34: 'builtin:B|white',
    35: 'builtin:R|white',
  };
}

export function getCenterIndices(rows: number, cols: number): number[] {
  const rMid = Math.floor(rows / 2);
  const cMid = Math.floor(cols / 2);
  const rowList = rows % 2 === 0 ? [rMid - 1, rMid] : [rMid];
  const colList = cols % 2 === 0 ? [cMid - 1, cMid] : [cMid];
  const out: number[] = [];
  for (const r of rowList) {
    for (const c of colList) {
      out.push(r * cols + c);
    }
  }
  return out;
}

export function detectExpressBase(draft: Variant): ExpressBaseId {
  if (draft.board.rows === 6 && draft.board.cols === 6) return 'mini6';
  if ((draft.board.rotation || 0) === 45) return 'diamond45';
  if (draft.victoryType === 'king_of_hill' || draft.board.specialEffectType === 'king_hill') {
    return 'hill';
  }
  return 'classic';
}

export function getActiveExpressTwists(draft: Variant): Record<ExpressTwistId, boolean> {
  return {
    rot45: (draft.board.rotation || 0) === 45,
    kingHill:
      draft.victoryType === 'king_of_hill' || draft.board.specialEffectType === 'king_hill',
    shieldTiles: draft.board.specialEffectType === 'shield',
    teleportTiles: draft.board.specialEffectType === 'teleport',
    customPieces:
      draft.pieces.includes('piece_sentinel') || draft.pieces.includes('piece_chrono'),
    mandatoryCapture: Boolean(draft.ruleConstraints?.mandatoryCapture),
    pieceDrops: Boolean(draft.ruleConstraints?.allowPieceDrops),
  };
}

export function applyExpressBaseToDraft(draft: Variant, baseId: ExpressBaseId): Variant {
  const existingRuleConstraints = { ...(draft.ruleConstraints || {}) };
  if (baseId === 'mini6') {
    const board = makeDefaultBoard(6, 6);
    board.texture = 'wood';
    return {
      ...draft,
      board,
      setup: makeMini6Setup(),
      pieces: [],
      customPieceDefs: [],
      victoryType: 'checkmate_or_king',
      goal: 'Mettre le Roi adverse échec et mat.',
      ruleConstraints: {
        ...existingRuleConstraints,
        disableCastling: true,
      },
      rules: '',
      description: draft.description || 'Variante rapide en format 6×6.',
    };
  }

  const board = makeDefaultBoard(8, 8);
  const setup = makeStandardSetup();
  let victoryType: Variant['victoryType'] = 'checkmate_or_king';
  let goal = 'Mettre le Roi adverse échec et mat.';
  let rules = '';

  if (baseId === 'diamond45') {
    board.rotation = 45;
    board.texture = 'marble';
    rules = 'Plateau incliné à 45°.';
  } else if (baseId === 'hill') {
    board.texture = 'stone';
    board.special = getCenterIndices(8, 8);
    board.specialEffectType = 'king_hill';
    board.specialEffect =
      'Atteindre une des 4 cases centrales ✦ avec votre Roi offre la victoire.';
    victoryType = 'king_of_hill';
    goal = 'Mater le Roi adverse ou amener le vôtre au centre ✦.';
    rules = 'Roi sur une case centrale ✦ gagne immédiatement.';
  }

  return {
    ...draft,
    board,
    setup,
    pieces: [],
    customPieceDefs: [],
    victoryType,
    goal,
    rules,
    ruleConstraints: {
      ...existingRuleConstraints,
      disableCastling: false,
    },
  };
}

export function toggleExpressTwistOnDraft(
  draft: Variant,
  twistId: ExpressTwistId,
  availablePieces: PieceDef[]
): Variant {
  const active = getActiveExpressTwists(draft);
  const center = getCenterIndices(draft.board.rows, draft.board.cols);

  if (twistId === 'rot45') {
    const nextRot = active.rot45 ? 0 : 45;
    return {
      ...draft,
      board: {
        ...draft.board,
        rotation: nextRot,
      },
    };
  }

  if (twistId === 'kingHill') {
    if (active.kingHill) {
      return {
        ...draft,
        victoryType: 'checkmate_or_king',
        goal: 'Mettre le Roi adverse échec et mat.',
        board: {
          ...draft.board,
          special: [],
          specialEffectType: 'none',
          specialEffect: '',
        },
      };
    }
    return {
      ...draft,
      victoryType: 'king_of_hill',
      goal: 'Mater le Roi adverse ou poser le vôtre sur une case centrale ✦.',
      board: {
        ...draft.board,
        special: center,
        specialEffectType: 'king_hill',
        specialEffect: 'Si un Roi s’arrête sur une case ✦, il remporte la partie.',
      },
    };
  }

  if (twistId === 'shieldTiles') {
    if (active.shieldTiles) {
      return {
        ...draft,
        board: {
          ...draft.board,
          special: [],
          specialEffectType: 'none',
          specialEffect: '',
        },
      };
    }
    return {
      ...draft,
      victoryType: draft.victoryType === 'king_of_hill' ? 'checkmate_or_king' : draft.victoryType,
      goal:
        draft.victoryType === 'king_of_hill'
          ? 'Mettre le Roi adverse échec et mat.'
          : draft.goal,
      board: {
        ...draft.board,
        special: center,
        specialEffectType: 'shield',
        specialEffect: 'Toute pièce arrêtée sur ✦ obtient un bouclier temporaire.',
      },
    };
  }

  if (twistId === 'teleportTiles') {
    if (active.teleportTiles) {
      return {
        ...draft,
        board: {
          ...draft.board,
          special: [],
          specialEffectType: 'none',
          specialEffect: '',
        },
      };
    }
    return {
      ...draft,
      victoryType: draft.victoryType === 'king_of_hill' ? 'checkmate_or_king' : draft.victoryType,
      goal:
        draft.victoryType === 'king_of_hill'
          ? 'Mettre le Roi adverse échec et mat.'
          : draft.goal,
      board: {
        ...draft.board,
        special: center,
        specialEffectType: 'teleport',
        specialEffect: 'Les cases ✦ téléportent votre pièce vers une autre case ✦ libre.',
      },
    };
  }

  if (twistId === 'customPieces') {
    const nextSetup = { ...draft.setup };
    const hasSentinel = availablePieces.some((p) => p.id === 'piece_sentinel');
    const hasChrono = availablePieces.some((p) => p.id === 'piece_chrono');
    const cols = draft.board.cols;
    const rows = draft.board.rows;

    if (active.customPieces) {
      for (const [sqStr, val] of Object.entries(nextSetup)) {
        const [pid, side] = val.split('|');
        if (pid === 'piece_sentinel') {
          nextSetup[Number(sqStr)] = `builtin:N|${side}`;
        } else if (pid === 'piece_chrono') {
          nextSetup[Number(sqStr)] = `builtin:Q|${side}`;
        }
      }
      const nextIds = draft.pieces.filter(
        (id) => id !== 'piece_sentinel' && id !== 'piece_chrono'
      );
      return {
        ...draft,
        setup: nextSetup,
        pieces: nextIds,
        customPieceDefs: availablePieces.filter((p) => nextIds.includes(p.id)),
      };
    }

    const nextIds = [...draft.pieces];
    if (hasSentinel) {
      if (!nextIds.includes('piece_sentinel')) nextIds.push('piece_sentinel');
      for (const [sqStr, val] of Object.entries(nextSetup)) {
        const sq = Number(sqStr);
        const r = Math.floor(sq / cols);
        const [pid, side] = val.split('|');
        if (pid === 'builtin:N' && (r === 0 || r === rows - 1)) {
          nextSetup[sq] = `piece_sentinel|${side}`;
        }
      }
    }
    if (hasChrono) {
      if (!nextIds.includes('piece_chrono')) nextIds.push('piece_chrono');
      for (const [sqStr, val] of Object.entries(nextSetup)) {
        const sq = Number(sqStr);
        const r = Math.floor(sq / cols);
        const [pid, side] = val.split('|');
        if (pid === 'builtin:Q' && (r === 0 || r === rows - 1)) {
          nextSetup[sq] = `piece_chrono|${side}`;
        }
      }
    }

    return {
      ...draft,
      setup: nextSetup,
      pieces: nextIds,
      customPieceDefs: availablePieces.filter((p) => nextIds.includes(p.id)),
    };
  }

  if (twistId === 'mandatoryCapture') {
    return {
      ...draft,
      ruleConstraints: {
        ...(draft.ruleConstraints || {}),
        mandatoryCapture: !active.mandatoryCapture,
      },
    };
  }

  // pieceDrops
  return {
    ...draft,
    ruleConstraints: {
      ...(draft.ruleConstraints || {}),
      allowPieceDrops: !active.pieceDrops,
    },
  };
}
