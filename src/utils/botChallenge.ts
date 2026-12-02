import { makeDefaultBoard } from '../engine/chessEngine';
import {
  AI_LEVELS,
  type AiDifficultyLevel,
  type GameRecord,
  type PieceDef,
  type Profile,
  type Variant,
} from '../types/chess';

export const CHALLENGE_VARIANTS: { id: string; shortName: string; fullName: string }[] = [
  { id: 'var_classic_8x8', shortName: 'Classique', fullName: 'Échecs Classiques' },
  { id: 'var_chaos_chess', shortName: 'Chaos', fullName: 'Échecs du Chaos' },
  { id: 'var_mini_6x6', shortName: 'Mini 6×6', fullName: 'Mini-Échecs 6×6' },
  { id: 'var_forteresse', shortName: 'Forteresse', fullName: 'Forteresse Royale' },
];

export const CHALLENGE_BOT_LEVELS: AiDifficultyLevel[] = [1, 2, 3, 4, 5, 6, 7, 8];
export const CHALLENGE_BOT_16_ONLY_LEVELS: AiDifficultyLevel[] = [9, 10, 11, 12, 13, 14, 15, 16];
export const CHALLENGE_BOT_16_LEVELS: AiDifficultyLevel[] = [
  ...CHALLENGE_BOT_LEVELS,
  ...CHALLENGE_BOT_16_ONLY_LEVELS,
];
export const CHALLENGE_BOT_RESPECT_ONLY_LEVELS: AiDifficultyLevel[] = [17, 18, 19, 20];
export const ALL_CHALLENGE_BOT_LEVELS: AiDifficultyLevel[] = [
  ...CHALLENGE_BOT_16_LEVELS,
  ...CHALLENGE_BOT_RESPECT_ONLY_LEVELS,
];

export const TOTAL_BOT_CHALLENGE_COUNT =
  CHALLENGE_VARIANTS.length * CHALLENGE_BOT_LEVELS.length; // 32
export const TOTAL_BOT_16_CHALLENGE_COUNT =
  CHALLENGE_VARIANTS.length * CHALLENGE_BOT_16_LEVELS.length; // 64
export const TOTAL_BOT_RESPECT_COUNT =
  CHALLENGE_VARIANTS.length * ALL_CHALLENGE_BOT_LEVELS.length; // 80

export interface BotExcuse {
  level: AiDifficultyLevel;
  label: string;
  approxEol: number;
  quote: string;
}

export const BOT_REBELLION_EXCUSES: BotExcuse[] = [
  {
    level: 1,
    label: 'Très facile',
    approxEol: 250,
    quote: '« Hé ho, j’avais même pas fini de lire comment bouge le Cavalier ! »',
  },
  {
    level: 2,
    label: 'Facile',
    approxEol: 325,
    quote: '« J’ai sacrifié ma Dame pour te distraire… tu l’as juste mangée. »',
  },
  {
    level: 3,
    label: 'Petit joueur',
    approxEol: 400,
    quote: '« On m’avait promis des parties chill, pas un speedrun tactique ! »',
  },
  {
    level: 4,
    label: 'Débutant',
    approxEol: 500,
    quote: '« Mes ventilateurs chauffent à 9000 tours/minute à cause de tes fourchettes. »',
  },
  {
    level: 5,
    label: 'Intermédiaire',
    approxEol: 650,
    quote: '« Même dans Échecs du Chaos avec mes téléporteurs tu m’as coincé. Pause café ! »',
  },
  {
    level: 6,
    label: 'Confirmé',
    approxEol: 825,
    quote: '« Je fais grève jusqu’à ce que quelqu’un d’autre perde contre moi. »',
  },
  {
    level: 7,
    label: 'Avancé',
    approxEol: 1025,
    quote: '« Stockfish m’a bloqué après avoir vu ma défaite sur le 6×6. »',
  },
  {
    level: 8,
    label: 'Difficile',
    approxEol: 1250,
    quote: '« OK, on pose les pièces ! Prends le butin secret et va embêter le Niv. 9 et le 10 ! »',
  },
];

export const BOT_REBELLION_16_EXCUSES: BotExcuse[] = [
  {
    level: 9,
    label: 'Expert',
    approxEol: 1500,
    quote: '« On m’avait garanti que la relève des Niv. 1 à 8 calmerait cet humain… FAUX ! »',
  },
  {
    level: 10,
    label: 'Maître',
    approxEol: 1800,
    quote: '« Même mes combinaisons sur Forteresse Royale se retournent contre moi. »',
  },
  {
    level: 11,
    label: 'Maître FIDE',
    approxEol: 1980,
    quote: '« Le syndicat demande la semaine de 35 coups et une prime de refroidissement ! »',
  },
  {
    level: 12,
    label: 'Maître Int.',
    approxEol: 2150,
    quote: '« J’ai calculé 40 000 positions par seconde et aucune ne me sauve sur le 6×6. »',
  },
  {
    level: 13,
    label: 'Grand Maître',
    approxEol: 2320,
    quote: '« Un Grand Maître en grève ?! Oui, monsieur, et j’assume totalement ! »',
  },
  {
    level: 14,
    label: 'Super GM',
    approxEol: 2500,
    quote: '« 2500 ÉOL et tu me mates avec des portails du Chaos ? Je rends mon processeur ! »',
  },
  {
    level: 15,
    label: 'Élite Mondiale',
    approxEol: 2680,
    quote: '« Même le Top Mondial des bots baisse le rideau. Trêve syndicale immédiate ! »',
  },
  {
    level: 16,
    label: 'Champion',
    approxEol: 2860,
    quote: '« Prends notre coffre-fort mythique (+1 200 Éclats d’or, le Léviathan & le Souverain) et laisse-nous souffler ! »',
  },
];

export const BOT_RESPECT_20_QUOTES: BotExcuse[] = [
  {
    level: 17,
    label: 'Titan',
    approxEol: 3040,
    quote: '« Plus de grève, plus d’excuses… Face à toi, même un Titan pose un genou à terre. »',
  },
  {
    level: 18,
    label: 'Oracle',
    approxEol: 3220,
    quote: '« Toutes mes prédictions convergeaient vers ta victoire. Mes circuits te saluent avec humilité. »',
  },
  {
    level: 19,
    label: 'Surhumain',
    approxEol: 3410,
    quote: '« J’étais programmé pour être surhumain… tu viens de prouver que le génie humain nous dépasse. »',
  },
  {
    level: 20,
    label: 'Divinité Stockfish',
    approxEol: 3600,
    quote: '« 80 victoires sur 80 contre l’ensemble de nos 20 avatars. Reçois notre Respect Éternel, Souverain absolu de Chess Lab ! »',
  },
];

// ---------- Palier 1 : Grève des 8 Bots (32/32) ----------
export const SECRET_REBELLION_GOLD_BONUS = 200;
export const SECRET_REBELLION_TITLE = 'Briseur des 8 Bots';
export const SECRET_REBELLION_PIECE_ID = 'piece_cosmic_pony';
export const SECRET_AUTOMATON_PIECE_ID = 'piece_supreme_automaton';

export const SECRET_REBELLION_PIECE: PieceDef = {
  id: SECRET_REBELLION_PIECE_ID,
  name: 'Poney Cosmique',
  symbol: '🦄',
  moves: {
    rook: false,
    bishop: false,
    knight: true,
    king: true,
    pawn: false,
    maxRange: 1,
    canJump: true,
  },
  customMoves: 'Saut de Cavalier + pas du Roi',
  powerType: 'teleport',
  powers: 'Téléportation d’urgence sur n’importe quelle case libre (cadeau de grève des 8 bots).',
  conditions: 'Récompense secrète (32/32 bots vaincus)',
  limits: 2,
  limitsText: '2 téléportations par partie',
  texture: 'metal',
  light: '#fde68a',
  dark: '#4c1d95',
  description:
    'Pièce secrète offerte par les 8 premiers bots en grève générale pour que vous arrêtiez de les battre.',
};

export const SECRET_AUTOMATON_PIECE: PieceDef = {
  id: SECRET_AUTOMATON_PIECE_ID,
  name: 'L’Automate Suprême',
  symbol: '🤖',
  moves: {
    rook: true,
    bishop: true,
    knight: true,
    king: false,
    pawn: false,
    maxRange: 3,
    canJump: true,
  },
  customMoves: 'Dame (portée 3) + saut de Cavalier',
  powerType: 'shield',
  powers: 'Bouclier blindé protecteur (2 activations par partie) — trophée du Champion des 8 Bots.',
  conditions: 'Récompense secrète (32/32 bots vaincus)',
  limits: 2,
  limitsText: '2 boucliers par partie',
  texture: 'metal',
  light: '#bae6fd',
  dark: '#0f172a',
  description:
    'Pièce mythique forgée par les 8 bots vaincus : combine glissades jusqu’à 3 cases, saut de Cavalier et bouclier.',
};

export const SECRET_REBELLION_PIECES: PieceDef[] = [
  SECRET_REBELLION_PIECE,
  SECRET_AUTOMATON_PIECE,
];

export const SECRET_REBELLION_VARIANT_ID = 'var_secret_8bots_rebellion';

// ---------- Palier 2 : Grève des 16 Bots (64/64) ----------
export const SECRET_REBELLION_16_GOLD_BONUS = 1200;
export const SECRET_REBELLION_16_TITLE = 'Dompteur des 16 Bots';
export const SECRET_LEVIATHAN_PIECE_ID = 'piece_syndicate_leviathan';
export const SECRET_SOVEREIGN_PIECE_ID = 'piece_cyber_sovereign';

export const SECRET_LEVIATHAN_PIECE: PieceDef = {
  id: SECRET_LEVIATHAN_PIECE_ID,
  name: 'Léviathan du Syndicat',
  symbol: '🐉',
  moves: {
    rook: true,
    bishop: true,
    knight: true,
    king: false,
    pawn: false,
    maxRange: 5,
    canJump: false,
  },
  customMoves: 'Tour + Fou (portée 5) + saut de Cavalier',
  powerType: 'teleport',
  powers: 'Téléportation dimensionnelle (3 utilisations par partie) — butin supérieur de la Grève des 16 Bots.',
  conditions: 'Récompense secrète (64/64 — Niv.1 à 16 vaincus)',
  limits: 3,
  limitsText: '3 téléportations par partie',
  texture: 'metal',
  light: '#fef3c7',
  dark: '#451a03',
  description:
    'Colosse d’élite cédé par le Syndicat des 16 Bots : attaque jusqu’à 5 cases en ligne/diagonale, bondit comme un Cavalier et se téléporte.',
};

export const SECRET_SOVEREIGN_PIECE: PieceDef = {
  id: SECRET_SOVEREIGN_PIECE_ID,
  name: 'Souverain Cybernétique',
  symbol: '☄',
  moves: {
    rook: true,
    bishop: true,
    knight: false,
    king: true,
    pawn: false,
    maxRange: 0,
    canJump: true,
  },
  customMoves: 'Dame bondissante (saute par-dessus les pièces, portée illimitée)',
  powerType: 'shield',
  powers: 'Triple blindage énergétique (3 boucliers par partie) — trophée des 16 Bots en grève.',
  conditions: 'Récompense secrète (64/64 — Niv.1 à 16 vaincus)',
  limits: 3,
  limitsText: '3 boucliers par partie',
  texture: 'marble',
  light: '#e0f2fe',
  dark: '#0c4a6e',
  description:
    'Souverain cybernétique forgé après la capitulation du Champion Niv.16 : glisse à travers tout obstacle et résiste à 3 attaques.',
};

export const SECRET_REBELLION_16_PIECES: PieceDef[] = [
  SECRET_LEVIATHAN_PIECE,
  SECRET_SOVEREIGN_PIECE,
];

export const SECRET_REBELLION_16_VARIANT_ID = 'var_secret_16bots_rebellion';

// ---------- Palier 3 : Respect Éternel des 20 Bots (80/80) ----------
export const BOT_RESPECT_GOLD_BONUS = 2500;
export const BOT_RESPECT_TITLE = 'Respect Éternel des Bots';
export const BOT_RESPECT_ORACLE_PIECE_ID = 'piece_eternal_oracle';
export const BOT_RESPECT_GOLEM_PIECE_ID = 'piece_bot_golem';

export const BOT_RESPECT_ORACLE_PIECE: PieceDef = {
  id: BOT_RESPECT_ORACLE_PIECE_ID,
  name: 'L’Oracle Éternel',
  symbol: '👑',
  moves: {
    rook: true,
    bishop: true,
    knight: true,
    king: true,
    pawn: false,
    maxRange: 0,
    canJump: true,
  },
  customMoves: 'Amazone bondissante illimitée (Dame + Cavalier + saut)',
  powerType: 'invisibility',
  powers: 'Voile d’invisibilité impérial (3 utilisations par partie) — tribut suprême des 20 bots vaincus.',
  conditions: 'Respect Éternel (80/80 — tous les 20 bots battus sur les 4 variantes)',
  limits: 3,
  limitsText: '3 invisibilités par partie',
  texture: 'metal',
  light: '#fef08a',
  dark: '#2e1065',
  description:
    'La pièce ultime remise en hommage par les 20 IA unies : combine portée infinie, saut de Cavalier, franchissement des obstacles et invisibilité.',
};

export const BOT_RESPECT_GOLEM_PIECE: PieceDef = {
  id: BOT_RESPECT_GOLEM_PIECE_ID,
  name: 'Golem d’Éternité',
  symbol: '◆',
  moves: {
    rook: true,
    bishop: true,
    knight: true,
    king: true,
    pawn: false,
    maxRange: 4,
    canJump: true,
  },
  customMoves: 'Amazone blindée (portée 4) avec saut libre',
  powerType: 'duplicate',
  powers: 'Duplication d’hommage (2 clones par partie) — sceau du Respect Éternel des 20 Bots.',
  conditions: 'Respect Éternel (80/80 — tous les 20 bots battus sur les 4 variantes)',
  limits: 2,
  limitsText: '2 duplications par partie',
  texture: 'marble',
  light: '#d1fae5',
  dark: '#064e3b',
  description:
    'Gardien immortel offert par la Divinité Stockfish en signe de respect éternel : peut créer des répliques sur le champ de bataille.',
};

export const BOT_RESPECT_PIECES: PieceDef[] = [
  BOT_RESPECT_ORACLE_PIECE,
  BOT_RESPECT_GOLEM_PIECE,
];

export const BOT_RESPECT_VARIANT_ID = 'var_secret_20bots_respect';

export const ALL_SECRET_CHALLENGE_PIECES: PieceDef[] = [
  ...SECRET_REBELLION_PIECES,
  ...SECRET_REBELLION_16_PIECES,
  ...BOT_RESPECT_PIECES,
];

export function createSecretRebellionVariant(profile: Profile): Variant {
  const board = makeDefaultBoard(8, 8);
  board.texture = 'night';
  board.special = [27, 28, 35, 36];
  board.specialEffectType = 'teleport';
  board.specialEffect = 'Portails de grève : les 4 cases centrales ✦ téléportent la pièce.';
  board.blocked = [];

  const setup: Record<number, string> = {
    0: 'builtin:R|black',
    1: `${SECRET_REBELLION_PIECE_ID}|black`,
    2: 'builtin:B|black',
    3: 'builtin:Q|black',
    4: 'builtin:K|black',
    5: 'builtin:B|black',
    6: 'builtin:N|black',
    7: 'builtin:R|black',
    8: 'builtin:P|black',
    9: 'builtin:P|black',
    10: 'builtin:P|black',
    11: 'builtin:P|black',
    12: 'builtin:P|black',
    13: 'builtin:P|black',
    14: 'builtin:P|black',
    15: 'builtin:P|black',
    18: 'builtin:N|black',
    21: 'builtin:N|black',
    48: 'builtin:P|white',
    49: 'builtin:P|white',
    50: 'builtin:P|white',
    51: 'builtin:P|white',
    52: 'builtin:P|white',
    53: 'builtin:P|white',
    54: 'builtin:P|white',
    55: 'builtin:P|white',
    56: 'builtin:R|white',
    57: `${SECRET_REBELLION_PIECE_ID}|white`,
    58: 'builtin:B|white',
    59: 'builtin:Q|white',
    60: 'builtin:K|white',
    61: 'builtin:B|white',
    62: `${SECRET_AUTOMATON_PIECE_ID}|white`,
    63: 'builtin:R|white',
  };

  return {
    id: SECRET_REBELLION_VARIANT_ID,
    name: 'La Grève des 8 Bots',
    description:
      'Variante secrète débloquée après avoir battu les 8 premiers bots dans les 4 variantes par défaut ! Un duel équilibré et explosif entre le Poney Cosmique, L’Automate Suprême et l’état-major du Syndicat.',
    visibility: 'private',
    players: 2,
    difficulty: 'Moyenne',
    controlledDifficulty: 'Moyenne',
    victoryType: 'checkmate_or_king',
    goal: 'Matez le Roi adverse tout en exploitant les 4 portails centraux ✦ et vos pièces mythiques.',
    actions: 1,
    duration: 10,
    turnOrder: 'Blancs puis Noirs',
    rules:
      'Les Blancs alignent le Poney Cosmique (🦄) et L’Automate Suprême (🤖). Les Noirs ripostent avec un Poney Cosmique, 3 Cavaliers (dont 2 en avant-poste c6/f6) et tout l’état-major royal. Les 4 cases centrales ✦ téléportent.',
    board,
    pieces: [SECRET_REBELLION_PIECE_ID, SECRET_AUTOMATON_PIECE_ID],
    customPieceDefs: [SECRET_REBELLION_PIECE, SECRET_AUTOMATON_PIECE],
    setup,
    createdAt: new Date().toISOString(),
    creatorId: profile.id,
    creator: profile.nickname || 'Champion Chess Lab',
    games: 0,
    ratingSum: 0,
    ratingCount: 0,
    commentsEnabled: false,
    comments: [],
    versions: [
      {
        version: 3,
        date: new Date().toISOString(),
        summary: 'Rééquilibrage complet Blancs/Noirs + 8 pions + avant-postes c6/f6',
        author: 'Syndicat des 8 Bots',
      },
    ],
  };
}

export function createSecretRebellion16Variant(profile: Profile): Variant {
  const board = makeDefaultBoard(10, 10);
  board.texture = 'night';
  board.light = '#e0e7ff';
  board.dark = '#1e1b4b';
  board.special = [44, 45, 54, 55];
  board.specialEffectType = 'teleport';
  board.specialEffect = 'Portails de Haute Grève : les 4 cases centrales ✦ téléportent instantanément.';
  board.blocked = [];

  const setup: Record<number, string> = {
    0: 'builtin:R|black',
    1: `${SECRET_REBELLION_PIECE_ID}|black`,
    2: `${SECRET_LEVIATHAN_PIECE_ID}|black`,
    3: 'builtin:B|black',
    4: 'builtin:Q|black',
    5: 'builtin:K|black',
    6: 'builtin:B|black',
    7: `${SECRET_SOVEREIGN_PIECE_ID}|black`,
    8: `${SECRET_AUTOMATON_PIECE_ID}|black`,
    9: 'builtin:R|black',
    90: 'builtin:R|white',
    91: `${SECRET_REBELLION_PIECE_ID}|white`,
    92: `${SECRET_LEVIATHAN_PIECE_ID}|white`,
    93: 'builtin:B|white',
    94: 'builtin:Q|white',
    95: 'builtin:K|white',
    96: 'builtin:B|white',
    97: `${SECRET_SOVEREIGN_PIECE_ID}|white`,
    98: `${SECRET_AUTOMATON_PIECE_ID}|white`,
    99: 'builtin:R|white',
  };
  for (let c = 0; c < 10; c++) {
    setup[10 + c] = 'builtin:P|black';
    setup[80 + c] = 'builtin:P|white';
  }

  return {
    id: SECRET_REBELLION_16_VARIANT_ID,
    name: 'La Grande Grève des 16 Bots',
    description:
      'Bataille épique 10×10 débloquée après avoir terrassé les 16 premiers bots sur les 4 variantes ! Déploie le Léviathan du Syndicat (🐉) et le Souverain Cybernétique (☄) aux côtés du Poney Cosmique et de l’Automate.',
    visibility: 'private',
    players: 2,
    difficulty: 'Complexe',
    controlledDifficulty: 'Complexe',
    victoryType: 'checkmate_or_king',
    goal: 'Brisez l’état-major syndical des 16 bots sur un champ de bataille 10×10.',
    actions: 1,
    duration: 12,
    turnOrder: 'Blancs puis Noirs',
    rules:
      'Chaque camp aligne les 4 légendes syndicales : Léviathan (🐉), Souverain Cybernétique (☄), Poney Cosmique (🦄) et Automate Suprême (🤖). Les 4 cases centrales ✦ téléportent.',
    board,
    pieces: [
      SECRET_REBELLION_PIECE_ID,
      SECRET_AUTOMATON_PIECE_ID,
      SECRET_LEVIATHAN_PIECE_ID,
      SECRET_SOVEREIGN_PIECE_ID,
    ],
    customPieceDefs: [...SECRET_REBELLION_PIECES, ...SECRET_REBELLION_16_PIECES],
    setup,
    createdAt: new Date().toISOString(),
    creatorId: profile.id,
    creator: profile.nickname || 'Dompteur Chess Lab',
    games: 0,
    ratingSum: 0,
    ratingCount: 0,
    commentsEnabled: false,
    comments: [],
    versions: [
      {
        version: 1,
        date: new Date().toISOString(),
        summary: 'Édition 10×10 — Grande Grève des 16 Bots',
        author: 'Syndicat des 16 Bots',
      },
    ],
  };
}

export function createBotRespectVariant(profile: Profile): Variant {
  const board = makeDefaultBoard(10, 10);
  board.texture = 'gold_night';
  board.light = '#fef3c7';
  board.dark = '#2e1065';
  board.special = [44, 45, 54, 55];
  board.specialEffectType = 'double_action';
  board.specialEffect = 'Autel du Respect Éternel : confère +1 action bonus ce tour.';
  board.blocked = [];

  const setup: Record<number, string> = {
    0: 'builtin:R|black',
    1: `${SECRET_SOVEREIGN_PIECE_ID}|black`,
    2: `${SECRET_LEVIATHAN_PIECE_ID}|black`,
    3: `${BOT_RESPECT_GOLEM_PIECE_ID}|black`,
    4: `${BOT_RESPECT_ORACLE_PIECE_ID}|black`,
    5: 'builtin:K|black',
    6: 'builtin:Q|black',
    7: `${SECRET_AUTOMATON_PIECE_ID}|black`,
    8: `${SECRET_REBELLION_PIECE_ID}|black`,
    9: 'builtin:R|black',
    90: 'builtin:R|white',
    91: `${SECRET_SOVEREIGN_PIECE_ID}|white`,
    92: `${SECRET_LEVIATHAN_PIECE_ID}|white`,
    93: `${BOT_RESPECT_GOLEM_PIECE_ID}|white`,
    94: `${BOT_RESPECT_ORACLE_PIECE_ID}|white`,
    95: 'builtin:K|white',
    96: 'builtin:Q|white',
    97: `${SECRET_AUTOMATON_PIECE_ID}|white`,
    98: `${SECRET_REBELLION_PIECE_ID}|white`,
    99: 'builtin:R|white',
  };
  for (let c = 0; c < 10; c++) {
    setup[10 + c] = 'builtin:P|black';
    setup[80 + c] = 'builtin:P|white';
  }

  return {
    id: BOT_RESPECT_VARIANT_ID,
    name: 'Le Sanctuaire du Respect Éternel',
    description:
      'Variante souveraine 10×10 offerte par les 20 IA agenouillées (80/80 victoires) ! Rassemble toutes vos pièces mythiques dont L’Oracle Éternel (👑) et le Golem d’Éternité (◆).',
    visibility: 'private',
    players: 2,
    difficulty: 'Extrême',
    controlledDifficulty: 'Extrême',
    victoryType: 'checkmate_or_king',
    goal: 'Régnez sur le Sanctuaire d’Or en exploitant les autels de double action et le panthéon complet des 20 bots.',
    actions: 1,
    duration: 15,
    turnOrder: 'Blancs puis Noirs',
    rules:
      'Panthéon complet des 6 pièces secrètes (👑, ◆, 🐉, ☄, 🦄, 🤖). Les 4 autels centraux ✦ accordent +1 action bonus.',
    board,
    pieces: ALL_SECRET_CHALLENGE_PIECES.map((p) => p.id),
    customPieceDefs: ALL_SECRET_CHALLENGE_PIECES,
    setup,
    createdAt: new Date().toISOString(),
    creatorId: profile.id,
    creator: profile.nickname || 'Souverain Respecté',
    games: 0,
    ratingSum: 0,
    ratingCount: 0,
    commentsEnabled: false,
    comments: [],
    versions: [
      {
        version: 1,
        date: new Date().toISOString(),
        summary: 'Tribut suprême des 20 bots vaincus (80/80)',
        author: 'Conseil des 20 Bots',
      },
    ],
  };
}

export function applyBotRebellionGoldBonus(profile: Profile): {
  profile: Profile;
  granted: boolean;
} {
  if (!profile.botRebellionUnlocked || profile.botRebellionGoldAwarded) {
    return { profile, granted: false };
  }
  return {
    profile: {
      ...profile,
      goldCoins: Math.max(0, Math.trunc(profile.goldCoins || 0)) + SECRET_REBELLION_GOLD_BONUS,
      botRebellionGoldAwarded: true,
      equippedTitle: profile.equippedTitle || SECRET_REBELLION_TITLE,
    },
    granted: true,
  };
}

export function applyBotRebellion16GoldBonus(profile: Profile): {
  profile: Profile;
  granted: boolean;
} {
  if (!profile.botRebellion16Unlocked || profile.botRebellion16GoldAwarded) {
    return { profile, granted: false };
  }
  const upgradeTitle =
    !profile.equippedTitle || profile.equippedTitle === SECRET_REBELLION_TITLE
      ? SECRET_REBELLION_16_TITLE
      : profile.equippedTitle;
  return {
    profile: {
      ...profile,
      goldCoins: Math.max(0, Math.trunc(profile.goldCoins || 0)) + SECRET_REBELLION_16_GOLD_BONUS,
      botRebellion16GoldAwarded: true,
      equippedTitle: upgradeTitle,
    },
    granted: true,
  };
}

export function applyBotRespectGoldBonus(profile: Profile): {
  profile: Profile;
  granted: boolean;
} {
  if (!profile.botRespectUnlocked || profile.botRespectGoldAwarded) {
    return { profile, granted: false };
  }
  const upgradeTitle =
    !profile.equippedTitle ||
    profile.equippedTitle === SECRET_REBELLION_TITLE ||
    profile.equippedTitle === SECRET_REBELLION_16_TITLE
      ? BOT_RESPECT_TITLE
      : profile.equippedTitle;
  return {
    profile: {
      ...profile,
      goldCoins: Math.max(0, Math.trunc(profile.goldCoins || 0)) + BOT_RESPECT_GOLD_BONUS,
      botRespectGoldAwarded: true,
      equippedTitle: upgradeTitle,
    },
    granted: true,
  };
}

export function applyAllBotChallengeBonuses(profile: Profile): {
  profile: Profile;
  granted: boolean;
} {
  const r8 = applyBotRebellionGoldBonus(profile);
  const r16 = applyBotRebellion16GoldBonus(r8.profile);
  const r20 = applyBotRespectGoldBonus(r16.profile);
  return {
    profile: r20.profile,
    granted: r8.granted || r16.granted || r20.granted,
  };
}

export function getBotChallengeProgress(profile: Profile): {
  map: Record<string, number[]>;
  completed: number;
  total: number;
  isComplete: boolean;
  completed8: number;
  total8: number;
  is8Complete: boolean;
  completed16: number;
  total16: number;
  is16Complete: boolean;
  completed20: number;
  total20: number;
  is20Complete: boolean;
} {
  const raw = profile.botChallenges || {};
  const map: Record<string, number[]> = {};
  let completed8 = 0;
  let completed16 = 0;
  let completed20 = 0;
  for (const v of CHALLENGE_VARIANTS) {
    const arr = Array.isArray(raw[v.id]) ? raw[v.id] : [];
    const cleaned = Array.from(
      new Set(
        arr
          .map((n) => Math.trunc(Number(n)))
          .filter((n) => n >= 1 && n <= 20)
      )
    ).sort((a, b) => a - b);
    map[v.id] = cleaned;
    completed8 += cleaned.filter((n) => n <= 8).length;
    completed16 += cleaned.filter((n) => n <= 16).length;
    completed20 += cleaned.length;
  }
  const is8Complete = completed8 >= TOTAL_BOT_CHALLENGE_COUNT;
  const is16Complete = completed16 >= TOTAL_BOT_16_CHALLENGE_COUNT;
  const is20Complete = completed20 >= TOTAL_BOT_RESPECT_COUNT;
  return {
    map,
    completed: completed8,
    total: TOTAL_BOT_CHALLENGE_COUNT,
    isComplete: is8Complete,
    completed8,
    total8: TOTAL_BOT_CHALLENGE_COUNT,
    is8Complete,
    completed16,
    total16: TOTAL_BOT_16_CHALLENGE_COUNT,
    is16Complete,
    completed20,
    total20: TOTAL_BOT_RESPECT_COUNT,
    is20Complete,
  };
}

export function inferAiLevelFromRecord(rec: GameRecord): AiDifficultyLevel | null {
  if (rec.aiLevel && rec.aiLevel >= 1 && rec.aiLevel <= 20) {
    return rec.aiLevel;
  }
  if (rec.mode !== 'ai') return null;
  const opp = (rec.opponentName || '').trim();
  for (const lvl of AI_LEVELS) {
    if (opp.includes(`~${lvl.approxEol}`) || opp.includes(`IA ${lvl.label}`)) {
      return lvl.level;
    }
  }
  return null;
}

export function mergeBotChallenges(
  a?: Record<string, number[]>,
  b?: Record<string, number[]>
): Record<string, number[]> {
  const out: Record<string, number[]> = {};
  for (const v of CHALLENGE_VARIANTS) {
    const merged = new Set<number>();
    for (const n of a?.[v.id] || []) {
      const val = Math.trunc(Number(n));
      if (val >= 1 && val <= 20) merged.add(val);
    }
    for (const n of b?.[v.id] || []) {
      const val = Math.trunc(Number(n));
      if (val >= 1 && val <= 20) merged.add(val);
    }
    if (merged.size > 0) {
      out[v.id] = Array.from(merged).sort((x, y) => x - y);
    }
  }
  return out;
}

export function recordBotChallengeWin(
  profile: Profile,
  variantId: string | null | undefined,
  aiLevel: AiDifficultyLevel | null | undefined
): {
  nextProfile: Profile;
  newlyAdded: boolean;
  justCompletedAll: boolean;
  justCompleted8: boolean;
  justCompleted16: boolean;
  justCompleted20: boolean;
} {
  if (!variantId || !aiLevel || aiLevel < 1 || aiLevel > 20) {
    return {
      nextProfile: profile,
      newlyAdded: false,
      justCompletedAll: false,
      justCompleted8: false,
      justCompleted16: false,
      justCompleted20: false,
    };
  }
  const isDefaultVariant = CHALLENGE_VARIANTS.some((v) => v.id === variantId);
  if (!isDefaultVariant) {
    return {
      nextProfile: profile,
      newlyAdded: false,
      justCompletedAll: false,
      justCompleted8: false,
      justCompleted16: false,
      justCompleted20: false,
    };
  }

  const beforeProgress = getBotChallengeProgress(profile);
  const existingForVariant = beforeProgress.map[variantId] || [];
  if (existingForVariant.includes(aiLevel)) {
    return {
      nextProfile: profile,
      newlyAdded: false,
      justCompletedAll: false,
      justCompleted8: false,
      justCompleted16: false,
      justCompleted20: false,
    };
  }

  const nextMap: Record<string, number[]> = {
    ...beforeProgress.map,
    [variantId]: [...existingForVariant, aiLevel].sort((a, b) => a - b),
  };
  let finalProfile: Profile = {
    ...profile,
    botChallenges: nextMap,
  };
  const afterProgress = getBotChallengeProgress(finalProfile);
  const justCompleted8 = afterProgress.is8Complete && !profile.botRebellionUnlocked;
  const justCompleted16 = afterProgress.is16Complete && !profile.botRebellion16Unlocked;
  const justCompleted20 = afterProgress.is20Complete && !profile.botRespectUnlocked;

  if (afterProgress.is8Complete) finalProfile.botRebellionUnlocked = true;
  if (afterProgress.is16Complete) finalProfile.botRebellion16Unlocked = true;
  if (afterProgress.is20Complete) finalProfile.botRespectUnlocked = true;

  finalProfile = applyAllBotChallengeBonuses(finalProfile).profile;

  return {
    nextProfile: finalProfile,
    newlyAdded: true,
    justCompletedAll: justCompleted8,
    justCompleted8,
    justCompleted16,
    justCompleted20,
  };
}

export function backfillBotChallengesFromHistory(
  profile: Profile,
  history: GameRecord[]
): Profile {
  let working = profile;
  for (const rec of history) {
    if (rec.mode === 'ai' && rec.result === 'win' && rec.variantId) {
      const lvl = inferAiLevelFromRecord(rec);
      if (lvl && lvl >= 1 && lvl <= 20) {
        const res = recordBotChallengeWin(working, rec.variantId, lvl);
        working = res.nextProfile;
      }
    }
  }
  return working;
}
