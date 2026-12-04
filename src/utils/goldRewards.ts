import { makeDefaultBoard } from '../engine/chessEngine';
import type {
  BattleCardGoldDecorations,
  BattleCardStyle,
  BoardConfig,
  BoardTexture,
  PieceDef,
  PieceTexture,
  Profile,
  Variant,
} from '../types/chess';

export type GoldEffectCategory =
  | 'visual'
  | 'sound'
  | 'victory'
  | 'emblem'
  | 'battle_card'
  | 'piece'
  | 'design'
  | 'variant';

export interface PieceFinishPreset {
  texture: PieceTexture;
  light: string;
  dark: string;
  label: string;
}

export interface DesignPreset {
  label: string;
  accent?: string;
  boardTexture?: BoardTexture;
  boardLight?: string;
  boardDark?: string;
  pieceTexture?: PieceTexture;
  pieceLight?: string;
  pieceDark?: string;
}

export interface GoldEffectMilestone {
  id: string;
  coinsRequired: number;
  category: GoldEffectCategory;
  label: string;
  description: string;
  emblemSymbol?: string;
  confettiColor?: string;
  pieceDef?: PieceDef;
  pieceFinish?: PieceFinishPreset;
  designPreset?: DesignPreset;
  variantId?: string;
  variantName?: string;
  battleCardBadge?: string;
}

export type BigGoldCategory =
  | 'piece'
  | 'variant'
  | 'board'
  | 'battle_card'
  | 'design'
  | 'sound_pack'
  | 'prestige';

export interface BigGoldReward {
  id: string;
  coinsRequired: number;
  category: BigGoldCategory;
  label: string;
  description: string;
  pieceDef?: PieceDef;
  pieceFinish?: PieceFinishPreset;
  boardThemeId?: string;
  designPreset?: DesignPreset;
  variantId?: string;
  variantName?: string;
  battleCardBadge?: string;
}

export interface PrestigeBoardTheme {
  id: string;
  name: string;
  light: string;
  dark: string;
  coinsRequired: number;
}

// ---------- Nouvelles pièces (Petites récompenses 10..1000) ----------
export const SMALL_GOLD_PIECES: { coinsRequired: number; piece: PieceDef }[] = [
  {
    coinsRequired: 280,
    piece: {
      id: 'gold:eclaireur_agile',
      name: 'L’Éclaireur Agile',
      symbol: '🦋',
      visibility: 'private',
      moves: {
        rook: false,
        bishop: true,
        knight: true,
        king: false,
        pawn: false,
        maxRange: 2,
        canJump: true,
      },
      customMoves: 'Diagonales portée 2 + saut de Cavalier',
      powerType: 'shield',
      powers: 'Bouclier agile (1 utilisation par partie).',
      conditions: 'Petite récompense · 280 Éclats d’or',
      limits: 1,
      limitsText: '1 bouclier',
      texture: 'marble',
      light: '#e0f2fe',
      dark: '#0369a1',
      description: 'Pièce vive débloquée à 280 éclats d’or : diagonales courtes et saut de Cavalier.',
    },
  },
  {
    coinsRequired: 560,
    piece: {
      id: 'gold:sentinel',
      name: 'Le Sentinel',
      symbol: '🗼',
      visibility: 'private',
      moves: {
        rook: true,
        bishop: false,
        knight: false,
        king: true,
        pawn: false,
        maxRange: 3,
        canJump: false,
      },
      customMoves: 'Tour portée 3 + pas du Roi',
      powerType: 'shield',
      powers: 'Garde renforcée (1 bouclier par partie).',
      conditions: 'Petite récompense · 560 Éclats d’or',
      limits: 1,
      limitsText: '1 bouclier',
      texture: 'stone',
      light: '#f1f5f9',
      dark: '#334155',
      description: 'Tour tactique compacte débloquée à 560 éclats d’or.',
    },
  },
  {
    coinsRequired: 780,
    piece: {
      id: 'gold:fleche_dor',
      name: 'La Flèche d’Or',
      symbol: '🏹',
      visibility: 'private',
      moves: {
        rook: false,
        bishop: true,
        knight: true,
        king: false,
        pawn: false,
        maxRange: 3,
        canJump: true,
      },
      customMoves: 'Fou portée 3 + saut de Cavalier',
      powerType: 'teleport',
      powers: 'Bond rapide vers une case libre (1 fois par partie).',
      conditions: 'Petite récompense · 780 Éclats d’or',
      limits: 1,
      limitsText: '1 téléportation',
      texture: 'metal',
      light: '#fef3c7',
      dark: '#92400e',
      description: 'Tireur d’élite diagonal débloqué à 780 éclats d’or.',
    },
  },
];

// ---------- Nouvelles pièces mythiques (Grosses récompenses 100..10000) ----------
export const BIG_GOLD_MYTHIC_PIECES: { coinsRequired: number; piece: PieceDef }[] = [
  {
    coinsRequired: 500,
    piece: {
      id: 'gold:phoenix',
      name: 'Le Phénix',
      symbol: '🔥',
      visibility: 'private',
      moves: { rook: true, bishop: true, knight: true, king: false, pawn: false, maxRange: 2, canJump: true },
      customMoves: 'Glissade portée 2 + saut de Cavalier',
      powerType: 'shield',
      powers: 'Bouclier de flammes (2 fois par partie).',
      conditions: 'Palier 500 Éclats d’or',
      limits: 2,
      limitsText: '2 boucliers',
      texture: 'metal',
      light: '#fed7aa',
      dark: '#7c2d12',
      description: 'Grosse récompense des 500 Éclats d’or : pièce agile protégée par un bouclier.',
    },
  },
  {
    coinsRequired: 700,
    piece: {
      id: 'gold:griffon_boreal',
      name: 'Le Griffon Boréal',
      symbol: '🦅',
      visibility: 'private',
      moves: { rook: false, bishop: true, knight: true, king: true, pawn: false, maxRange: 4, canJump: true },
      customMoves: 'Fou portée 4 + Cavalier + Roi',
      powerType: 'teleport',
      powers: 'Piqué aérien sur case libre (1 fois par partie).',
      conditions: 'Palier 700 Éclats d’or',
      limits: 1,
      limitsText: '1 piqué',
      texture: 'marble',
      light: '#cffafe',
      dark: '#155e75',
      description: 'Grosse récompense des 700 Éclats d’or : chasseur rapide des airs.',
    },
  },
  {
    coinsRequired: 1000,
    piece: {
      id: 'gold:archimage',
      name: 'L’Archimage',
      symbol: '🔮',
      visibility: 'private',
      moves: { rook: false, bishop: true, knight: true, king: false, pawn: false, maxRange: 0, canJump: true },
      customMoves: 'Fou + saut de Cavalier',
      powerType: 'teleport',
      powers: 'Téléportation arcanique sur toute case libre (2 fois).',
      conditions: 'Palier 1 000 Éclats d’or',
      limits: 2,
      limitsText: '2 téléportations',
      texture: 'marble',
      light: '#e9d5ff',
      dark: '#3b0764',
      description: 'Grosse récompense des 1 000 Éclats d’or : maître des diagonales et des portails.',
    },
  },
  {
    coinsRequired: 1500,
    piece: {
      id: 'gold:titan',
      name: 'Le Titan d’Or',
      symbol: '🛡️',
      visibility: 'private',
      moves: { rook: true, bishop: false, knight: false, king: true, pawn: false, maxRange: 4, canJump: false },
      customMoves: 'Tour portée 4 + pas du Roi',
      powerType: 'shield',
      powers: 'Blindage d’or (3 boucliers par partie).',
      conditions: 'Palier 1 500 Éclats d’or',
      limits: 3,
      limitsText: '3 boucliers',
      texture: 'metal',
      light: '#fef08a',
      dark: '#713f12',
      description: 'Grosse récompense des 1 500 Éclats d’or : bastion royal ultra-résistant.',
    },
  },
  {
    coinsRequired: 1800,
    piece: {
      id: 'gold:valkyrie_dor',
      name: 'La Valkyrie d’Or',
      symbol: '⚔️',
      visibility: 'private',
      moves: { rook: true, bishop: true, knight: true, king: false, pawn: false, maxRange: 3, canJump: true },
      customMoves: 'Dame portée 3 + saut de Cavalier',
      powerType: 'shield',
      powers: 'Égide de combat (2 boucliers par partie).',
      conditions: 'Palier 1 800 Éclats d’or',
      limits: 2,
      limitsText: '2 boucliers',
      texture: 'metal',
      light: '#fecdd3',
      dark: '#881337',
      description: 'Grosse récompense des 1 800 Éclats d’or : guerrière polyvalente.',
    },
  },
  {
    coinsRequired: 2500,
    piece: {
      id: 'gold:dragon_celeste',
      name: 'Le Dragon Céleste',
      symbol: '🐉',
      visibility: 'private',
      moves: { rook: true, bishop: true, knight: true, king: false, pawn: false, maxRange: 4, canJump: true },
      customMoves: 'Dame portée 4 + saut de Cavalier',
      powerType: 'teleport',
      powers: 'Vol céleste : téléportation sur toute case libre (2 utilisations).',
      conditions: 'Palier 2 500 Éclats d’or',
      limits: 2,
      limitsText: '2 vols',
      texture: 'stone',
      light: '#bbf7d0',
      dark: '#14532d',
      description: 'Grosse récompense des 2 500 Éclats d’or : terreur des cieux.',
    },
  },
  {
    coinsRequired: 3600,
    piece: {
      id: 'gold:paladin_solaire',
      name: 'Le Paladin Solaire',
      symbol: '☀️',
      visibility: 'private',
      moves: { rook: true, bishop: false, knight: true, king: true, pawn: false, maxRange: 0, canJump: true },
      customMoves: 'Tour + Cavalier + pas du Roi',
      powerType: 'shield',
      powers: 'Bouclier solaire (3 fois par partie).',
      conditions: 'Palier 3 600 Éclats d’or',
      limits: 3,
      limitsText: '3 boucliers',
      texture: 'metal',
      light: '#fef08a',
      dark: '#92400e',
      description: 'Grosse récompense des 3 600 Éclats d’or : chancelier lumineux indomptable.',
    },
  },
  {
    coinsRequired: 5000,
    piece: {
      id: 'gold:empereur_astral',
      name: 'L’Empereur Astral',
      symbol: '👑',
      visibility: 'private',
      moves: { rook: true, bishop: true, knight: true, king: false, pawn: false, maxRange: 0, canJump: true },
      customMoves: 'Dame complète + saut de Cavalier',
      powerType: 'teleport',
      powers: 'Téléportation impériale (3 fois par partie).',
      conditions: 'Palier 5 000 Éclats d’or',
      limits: 3,
      limitsText: '3 téléportations',
      texture: 'metal',
      light: '#fde68a',
      dark: '#451a03',
      description: 'Grosse récompense des 5 000 Éclats d’or : souverain absolu de l’échiquier.',
    },
  },
  {
    coinsRequired: 6200,
    piece: {
      id: 'gold:ombre_stellaire',
      name: 'L’Ombre Stellaire',
      symbol: '🌑',
      visibility: 'private',
      moves: { rook: false, bishop: true, knight: true, king: false, pawn: false, maxRange: 0, canJump: true },
      customMoves: 'Fou complet + saut de Cavalier',
      powerType: 'invisibility',
      powers: 'Furtivité astrale (2 utilisations par partie).',
      conditions: 'Palier 6 200 Éclats d’or',
      limits: 2,
      limitsText: '2 furtivités',
      texture: 'stone',
      light: '#cbd5e1',
      dark: '#0f172a',
      description: 'Grosse récompense des 6 200 Éclats d’or : frappe depuis l’ombre.',
    },
  },
  {
    coinsRequired: 7500,
    piece: {
      id: 'gold:chronomancien',
      name: 'Le Chronomancien',
      symbol: '⏳',
      visibility: 'private',
      moves: { rook: true, bishop: true, knight: false, king: false, pawn: false, maxRange: 3, canJump: false },
      customMoves: 'Dame portée 3',
      powerType: 'invisibility',
      powers: 'Voile temporel invisible pendant 2 tours (2 utilisations).',
      conditions: 'Palier 7 500 Éclats d’or',
      limits: 2,
      limitsText: '2 voiles',
      texture: 'marble',
      light: '#cffafe',
      dark: '#164e63',
      description: 'Grosse récompense des 7 500 Éclats d’or : maîtrise le temps et l’ombre.',
    },
  },
  {
    coinsRequired: 8800,
    piece: {
      id: 'gold:seraphin_celeste',
      name: 'Le Séraphin Céleste',
      symbol: '🪽',
      visibility: 'private',
      moves: { rook: true, bishop: true, knight: true, king: false, pawn: false, maxRange: 5, canJump: true },
      customMoves: 'Dame portée 5 + saut de Cavalier',
      powerType: 'teleport',
      powers: 'Téléportation radieuse (3 utilisations par partie).',
      conditions: 'Palier 8 800 Éclats d’or',
      limits: 3,
      limitsText: '3 téléportations',
      texture: 'marble',
      light: '#f0fdf4',
      dark: '#065f46',
      description: 'Grosse récompense des 8 800 Éclats d’or : gardien ailé suprême.',
    },
  },
  {
    coinsRequired: 10000,
    piece: {
      id: 'gold:omega_supreme',
      name: 'L’Oméga Suprême',
      symbol: '♾️',
      visibility: 'private',
      moves: { rook: true, bishop: true, knight: true, king: true, pawn: false, maxRange: 0, canJump: true },
      customMoves: 'Tous mouvements + saut de Cavalier',
      powerType: 'shield',
      powers: 'Bouclier éternel (3 fois par partie) — Trophée des 10 000 Éclats d’or.',
      conditions: 'Palier final 10 000 Éclats d’or',
      limits: 3,
      limitsText: '3 boucliers',
      texture: 'metal',
      light: '#f5d0fe',
      dark: '#4a044e',
      description: 'Grosse récompense ultime des 10 000 Éclats d’or.',
    },
  },
];

function buildPieceMapById(): Map<string, PieceDef> {
  const m = new Map<string, PieceDef>();
  for (const x of SMALL_GOLD_PIECES) m.set(x.piece.id, x.piece);
  for (const x of BIG_GOLD_MYTHIC_PIECES) m.set(x.piece.id, x.piece);
  return m;
}

// ---------- Petites récompenses (10 → 1 000 éclats, exactement 100 récompenses) ----------
const CORE_SMALL_REWARDS: GoldEffectMilestone[] = [
  {
    id: 'confetti_win',
    coinsRequired: 10,
    category: 'victory',
    label: 'Confettis de victoire',
    description: 'Une pluie de confettis colorés éclate lorsque vous remportez une partie (normal & grand écran).',
  },
  {
    id: 'gold_last_move',
    coinsRequired: 20,
    category: 'visual',
    label: 'Halo doré du dernier coup',
    description: 'Met en valeur votre dernier coup joué avec un liseré doré.',
  },
  {
    id: 'capture_sparks',
    coinsRequired: 30,
    category: 'visual',
    label: 'Étincelles de capture',
    description: 'Affiche un éclat vif sur la case lorsqu’une pièce est capturée.',
  },
  {
    id: 'check_pulse',
    coinsRequired: 40,
    category: 'visual',
    label: 'Onde d’échec',
    description: 'Anneau lumineux renforcé autour du Roi menacé.',
  },
  {
    id: 'power_shimmer',
    coinsRequired: 50,
    category: 'visual',
    label: 'Lueur des pouvoirs',
    description: 'Reflet brillant sur les cases ciblées par un pouvoir spécial.',
  },
  {
    id: 'victory_crown_frame',
    coinsRequired: 60,
    category: 'victory',
    label: 'Cadre de victoire royal',
    description: 'Bordure dorée autour de l’échiquier au moment de la victoire.',
  },
  {
    id: 'board_gold_sheen',
    coinsRequired: 70,
    category: 'visual',
    label: 'Reflet doré d’échiquier',
    description: 'Subtile bordure ambrée sur l’ensemble de votre plateau.',
  },
  {
    id: 'turn_aura',
    coinsRequired: 80,
    category: 'visual',
    label: 'Aura de tour actif',
    description: 'Halo émeraude et or plus marqué quand c’est à vous de jouer.',
  },
  {
    id: 'starburst_checkmate',
    coinsRequired: 90,
    category: 'victory',
    label: 'Pluie d’étoiles sur mat',
    description: 'Ajoute des étoiles dorées aux confettis lors d’une victoire.',
  },
  {
    id: 'piece_finish_110',
    coinsRequired: 110,
    category: 'piece',
    label: 'Finition Pièces « Ivoire & Ébène »',
    description: 'Applique une texture marbre nacré et ébène raffinée à vos pièces.',
    pieceFinish: { texture: 'marble', light: '#fefce8', dark: '#1e293b', label: 'Ivoire & Ébène' },
  },
  {
    id: 'sound_crystal_move',
    coinsRequired: 120,
    category: 'sound',
    label: 'Son « Cristal Tactile »',
    description: 'Son cristallin clair et raffiné à chaque déplacement de pièce.',
  },
  {
    id: 'bc_badge_spark',
    coinsRequired: 130,
    category: 'battle_card',
    label: 'Carte de combat : Badge « ⚡ »',
    description: 'Ajoute l’éclair tactique doré ⚡ à côté de votre pseudo sur votre carte de combat.',
    battleCardBadge: '⚡',
  },
  {
    id: 'sound_bamboo_move',
    coinsRequired: 140,
    category: 'sound',
    label: 'Son « Bambou Zen »',
    description: 'Percussion boisée chaleureuse et apaisante lors des déplacements.',
  },
  {
    id: 'design_accent_amber',
    coinsRequired: 150,
    category: 'design',
    label: 'Design Interface « Or Impérial »',
    description: 'Habille les boutons et accents de l’application d’un or lumineux.',
    designPreset: { label: 'Or Impérial', accent: '#fbbf24' },
  },
  {
    id: 'move_trail_cyan',
    coinsRequired: 160,
    category: 'visual',
    label: 'Lueur de trajectoire',
    description: 'Illumine les cases de départ et d’arrivée du dernier coup avec un reflet cyan-or.',
  },
  {
    id: 'sound_imperial_capture',
    coinsRequired: 200,
    category: 'sound',
    label: 'Son « Frappe Impériale »',
    description: 'Impact profond et harmonique percutante lorsque vous capturez une pièce.',
  },
  {
    id: 'piece_finish_210',
    coinsRequired: 210,
    category: 'piece',
    label: 'Finition Pièces « Bois de Cèdre »',
    description: 'Donne à toutes vos pièces un rendu bois sculpté chaleureux.',
    pieceFinish: { texture: 'wood', light: '#fde68a', dark: '#78350f', label: 'Bois de Cèdre' },
  },
  {
    id: 'bc_border_sky',
    coinsRequired: 230,
    category: 'battle_card',
    label: 'Carte de combat : Liseré Azur',
    description: 'Entoure votre carte de combat d’un halo lumineux bleu ciel.',
  },
  {
    id: 'sound_retro_move',
    coinsRequired: 240,
    category: 'sound',
    label: 'Son « Arcade 8-bit »',
    description: 'Bip rétro précis inspiré des consoles classiques.',
  },
  {
    id: 'design_board_slate',
    coinsRequired: 250,
    category: 'design',
    label: 'Design Plateau « Ardoise Boréale »',
    description: 'Palette d’échiquier ardoise contrastée et moderne.',
    designPreset: { label: 'Ardoise Boréale', boardTexture: 'plain', boardLight: '#cbd5e1', boardDark: '#1e293b' },
  },
  {
    id: 'sound_royal_check',
    coinsRequired: 260,
    category: 'sound',
    label: 'Son « Alerte Royale »',
    description: 'Accord dramatique à 3 notes lorsqu’un Roi est mis en échec.',
  },
  {
    id: 'small_piece_280',
    coinsRequired: 280,
    category: 'piece',
    label: 'Nouvelle pièce « L’Éclaireur Agile » (🦋)',
    description: 'Débloque une pièce maniable combinant diagonales portée 2, saut de Cavalier et 1 bouclier.',
    pieceDef: SMALL_GOLD_PIECES[0].piece,
  },
  {
    id: 'small_variant_300',
    coinsRequired: 300,
    category: 'variant',
    label: 'Variante « Sprint 6×6 Éclair »',
    description: 'Débloque une variante 6×6 nerveuse avec L’Éclaireur Agile (🦋) et portails centraux.',
    variantId: 'var_gold_sprint_6x6',
    variantName: 'Sprint 6×6 Éclair',
  },
  {
    id: 'aurora_border',
    coinsRequired: 320,
    category: 'visual',
    label: 'Bordure Aurore Boréale',
    description: 'Contour lumineux émeraude et ciel autour de l’échiquier pendant vos parties.',
  },
  {
    id: 'sound_thunder_capture',
    coinsRequired: 340,
    category: 'sound',
    label: 'Son « Coup de Tonnerre »',
    description: 'Résonance grave et puissante à chaque capture décisive.',
  },
  {
    id: 'bc_shimmer_gold',
    coinsRequired: 350,
    category: 'battle_card',
    label: 'Carte de combat : Reflet Doré',
    description: 'Ajoute un voile brillant diagonal doré sur le fond de votre carte de combat.',
  },
  {
    id: 'design_accent_emerald',
    coinsRequired: 370,
    category: 'design',
    label: 'Design Interface « Émeraude Néon »',
    description: 'Couleur d’accentuation émeraude vive dans toute l’interface.',
    designPreset: { label: 'Émeraude Néon', accent: '#34d399' },
  },
  {
    id: 'sound_fanfare_win',
    coinsRequired: 380,
    category: 'sound',
    label: 'Fanfare de Victoire',
    description: 'Arpège musical triomphal en 5 notes quand vous remportez la partie.',
  },
  {
    id: 'piece_finish_410',
    coinsRequired: 410,
    category: 'piece',
    label: 'Finition Pièces « Pierre Lunaire »',
    description: 'Aspect pierre minérale gris argenté et anthracite.',
    pieceFinish: { texture: 'stone', light: '#e2e8f0', dark: '#334155', label: 'Pierre Lunaire' },
  },
  {
    id: 'sound_bell_check',
    coinsRequired: 440,
    category: 'sound',
    label: 'Son « Carillon d’Échec »',
    description: 'Carillon pur à haute résonance dès qu’un Roi est menacé.',
  },
  {
    id: 'sound_power_arcane',
    coinsRequired: 450,
    category: 'sound',
    label: 'Son « Sortilège Arcane »',
    description: 'Carillon magique ascendant lors de l’activation d’un pouvoir spécial.',
  },
  {
    id: 'bc_badge_flame',
    coinsRequired: 470,
    category: 'battle_card',
    label: 'Carte de combat : Badge « 🔥 »',
    description: 'Affiche une flamme d’élite 🔥 sur votre carte de combat.',
    battleCardBadge: '🔥',
  },
  {
    id: 'design_board_desert',
    coinsRequired: 490,
    category: 'design',
    label: 'Design Plateau « Sable du Désert »',
    description: 'Échiquier chaleureux sable doré et acajou.',
    designPreset: { label: 'Sable du Désert', boardTexture: 'wood', boardLight: '#fef3c7', boardDark: '#b45309' },
  },
  {
    id: 'fireworks_win',
    coinsRequired: 520,
    category: 'victory',
    label: 'Feux d’artifice de victoire',
    description: 'Gerbes lumineuses qui éclatent en plus des confettis en normal et en grand écran.',
  },
  {
    id: 'sound_promo_chime',
    coinsRequired: 540,
    category: 'sound',
    label: 'Son « Couronnement »',
    description: 'Mélodie ascendante exclusive jouée lors d’une promotion de pion.',
  },
  {
    id: 'small_piece_560',
    coinsRequired: 560,
    category: 'piece',
    label: 'Nouvelle pièce « Le Sentinel » (🗼)',
    description: 'Débloque Le Sentinel : Tour portée 3 + pas du Roi + 1 bouclier.',
    pieceDef: SMALL_GOLD_PIECES[1].piece,
  },
  {
    id: 'bc_border_emerald',
    coinsRequired: 590,
    category: 'battle_card',
    label: 'Carte de combat : Halo Émeraude',
    description: 'Contour émeraude brillant et ombre tactique sur votre carte.',
  },
  {
    id: 'golden_trophy_rain',
    coinsRequired: 600,
    category: 'victory',
    label: 'Pluie de Couronnes & Trophées',
    description: 'Ajoute des couronnes (👑) et trophées (🏆) dorés dans la célébration de victoire.',
  },
  {
    id: 'design_accent_ruby',
    coinsRequired: 610,
    category: 'design',
    label: 'Design Interface « Rubis Vif »',
    description: 'Accentuation rubis intense dans toute l’application.',
    designPreset: { label: 'Rubis Vif', accent: '#fb7185' },
  },
  {
    id: 'small_variant_620',
    coinsRequired: 620,
    category: 'variant',
    label: 'Variante « Duel des Sentinelles »',
    description: 'Variante 8×8 stratégique intégrant Le Sentinel (🗼) et des cases bouclier.',
    variantId: 'var_gold_sentinelles',
    variantName: 'Duel des Sentinelles',
  },
  {
    id: 'sound_clock_tick',
    coinsRequired: 640,
    category: 'sound',
    label: 'Son « Tic-Tac Tactique »',
    description: 'Signal sonore discret quand votre pendule passe sous les 10 secondes.',
  },
  {
    id: 'piece_finish_670',
    coinsRequired: 670,
    category: 'piece',
    label: 'Finition Pièces « Acier Chromé »',
    description: 'Rendu métallisé brillant blanc glacé et acier sombre.',
    pieceFinish: { texture: 'metal', light: '#f1f5f9', dark: '#0f172a', label: 'Acier Chromé' },
  },
  {
    id: 'neon_legal_dots',
    coinsRequired: 700,
    category: 'visual',
    label: 'Repères de coups lumineux',
    description: 'Rend les cases de coups possibles plus nettes et éclatantes.',
  },
  {
    id: 'bc_badge_diamond',
    coinsRequired: 710,
    category: 'battle_card',
    label: 'Carte de combat : Sceau « 💎 »',
    description: 'Ajoute le sceau diamant 💎 sur votre carte de combat.',
    battleCardBadge: '💎',
  },
  {
    id: 'design_board_marble',
    coinsRequired: 730,
    category: 'design',
    label: 'Design Plateau « Marbre Nocturne »',
    description: 'Plateau en marbre gris perle et encre profonde.',
    designPreset: { label: 'Marbre Nocturne', boardTexture: 'marble', boardLight: '#e2e8f0', boardDark: '#0f172a' },
  },
  {
    id: 'sound_draw_harp',
    coinsRequired: 740,
    category: 'sound',
    label: 'Son « Harpe d’Égalité »',
    description: 'Accord de harpe apaisant lorsque la partie se termine par une nulle.',
  },
  {
    id: 'small_piece_780',
    coinsRequired: 780,
    category: 'piece',
    label: 'Nouvelle pièce « La Flèche d’Or » (🏹)',
    description: 'Débloque La Flèche d’Or : Fou portée 3 + saut de Cavalier + téléportation.',
    pieceDef: SMALL_GOLD_PIECES[2].piece,
  },
  {
    id: 'banner_golden_glory',
    coinsRequired: 800,
    category: 'victory',
    label: 'Pancarte « Gloire Dorée »',
    description: 'Pare la pancarte de fin de partie gagnée d’un liseré doré royal.',
  },
  {
    id: 'bc_glow_royal',
    coinsRequired: 830,
    category: 'battle_card',
    label: 'Carte de combat : Aura Royale',
    description: 'Entoure la carte de combat d’une lueur dorée prestigieuse.',
  },
  {
    id: 'sound_start_gong',
    coinsRequired: 840,
    category: 'sound',
    label: 'Son « Gong de Duel »',
    description: 'Résonance solennelle jouée au coup d’envoi d’une partie.',
  },
  {
    id: 'design_accent_amethyst',
    coinsRequired: 850,
    category: 'design',
    label: 'Design Interface « Améthyste Royale »',
    description: 'Couleur d’accentuation violette améthyste pour l’interface.',
    designPreset: { label: 'Améthyste Royale', accent: '#c084fc' },
  },
  {
    id: 'piece_finish_890',
    coinsRequired: 890,
    category: 'piece',
    label: 'Finition Pièces « Or & Obsidienne »',
    description: 'Contraste luxueux or clair et obsidienne noire.',
    pieceFinish: { texture: 'metal', light: '#fef08a', dark: '#18181b', label: 'Or & Obsidienne' },
  },
  {
    id: 'mythic_checkmate_flash',
    coinsRequired: 900,
    category: 'victory',
    label: 'Éclat de Mat Mythique',
    description: 'Halo doré radial spectaculaire derrière les confettis lors de la victoire.',
  },
  {
    id: 'sound_grand_finale',
    coinsRequired: 940,
    category: 'sound',
    label: 'Son « Final Symphonique »',
    description: 'Accord symphonique grandiose ajouté à la victoire.',
  },
  {
    id: 'bc_badge_crown',
    coinsRequired: 950,
    category: 'battle_card',
    label: 'Carte de combat : Couronne « 👑 »',
    description: 'Couronne honorifique 👑 affichée directement sur votre carte de combat.',
    battleCardBadge: '👑',
  },
  {
    id: 'small_variant_960',
    coinsRequired: 960,
    category: 'variant',
    label: 'Variante « Couronne Rapide »',
    description: 'Variante Roi de la Colline 8×8 avec La Flèche d’Or (🏹) au cœur du duel.',
    variantId: 'var_gold_couronne_rapide',
    variantName: 'Couronne Rapide',
  },
  {
    id: 'design_accent_cyan',
    coinsRequired: 970,
    category: 'design',
    label: 'Design Interface « Cyan Cosmique »',
    description: 'Couleur d’accentuation cyan électrique.',
    designPreset: { label: 'Cyan Cosmique', accent: '#22d3ee' },
  },
  {
    id: 'imperial_victory_aura',
    coinsRequired: 1000,
    category: 'victory',
    label: 'Aura Impériale (1 000 éclats)',
    description: 'Célébration maximale : double pluie dorée et halo royal en normal comme en grand écran.',
  },
];

const EMBLEM_REWARDS_POOL: { symbol: string; name: string }[] = [
  { symbol: '⚡', name: 'Éclair Tactique' },
  { symbol: '🔥', name: 'Flamme du Mat' },
  { symbol: '💎', name: 'Diamant Pur' },
  { symbol: '🌟', name: 'Étoile Polaire' },
  { symbol: '🦊', name: 'Renard Rusé' },
  { symbol: '🐉', name: 'Dragon d’Or' },
  { symbol: '⚔️', name: 'Lames Croisées' },
  { symbol: '🛡️', name: 'Égide Royale' },
  { symbol: '🎯', name: 'Cible Parfaite' },
  { symbol: '🏆', name: 'Coupe d’Or' },
  { symbol: '🌌', name: 'Nébuleuse' },
  { symbol: '🦅', name: 'Aigle Impérial' },
  { symbol: '🔱', name: 'Trident Céleste' },
  { symbol: '☄️', name: 'Comète' },
  { symbol: '🎭', name: 'Stratège Masqué' },
  { symbol: '👑', name: 'Couronne Suprême' },
];

const VISUAL_ACCENT_TEMPLATES = [
  { label: 'Éclat d’Ambre', desc: 'Reflet chaleureux sur les cases clés du plateau.' },
  { label: 'Liseré Céleste', desc: 'Contour azur fin sur la sélection active.' },
  { label: 'Brillance Émeraude', desc: 'Touche émeraude vive sur les repères de jeu.' },
  { label: 'Poussière d’Étoiles', desc: 'Accent stellaire subtil sur les cases spéciales.' },
  { label: 'Aura Rubis', desc: 'Contraste rubis net sur les menaces tactiques.' },
  { label: 'Reflet Diamant', desc: 'Éclat cristallin discret sur les bordures du plateau.' },
];

const CONFETTI_PALETTE_TEMPLATES = [
  { label: 'Confettis Émeraude & Or', color: '#10b981' },
  { label: 'Confettis Saphir Royal', color: '#3b82f6' },
  { label: 'Confettis Rubis Ardent', color: '#f43f5e' },
  { label: 'Confettis Améthyste', color: '#a855f7' },
  { label: 'Confettis Solaire', color: '#f59e0b' },
  { label: 'Confettis Cyan Boréal', color: '#06b6d4' },
];

const SOUND_NUANCE_TEMPLATES = [
  { label: 'Résonance Douce', desc: 'Harmonique subtile ajoutée aux coups rapides.' },
  { label: 'Écho Cristallin', desc: 'Brillance acoustique légère sur les captures.' },
  { label: 'Timbre Doré', desc: 'Chaleur sonore enrichie sur l’échiquier.' },
];

const SMALL_DESIGN_CYCLE: DesignPreset[] = [
  { label: 'Bleu Nébuleuse', accent: '#60a5fa' },
  { label: 'Corail Vif', accent: '#fb923c' },
  { label: 'Jade Pastel', accent: '#4ade80' },
  { label: 'Rose Néon', accent: '#f472b6' },
];

function buildAllSmallGoldRewards(): GoldEffectMilestone[] {
  const byCoins = new Map<number, GoldEffectMilestone>();
  for (const item of CORE_SMALL_REWARDS) {
    byCoins.set(item.coinsRequired, item);
  }

  let emblemIdx = 0;
  let visualIdx = 0;
  let confettiIdx = 0;
  let soundIdx = 0;
  let designIdx = 0;

  // Every 10 coins from 10 to 1000 (exactly 100 small rewards)
  for (let coins = 10; coins <= 1000; coins += 10) {
    if (byCoins.has(coins)) continue;
    const step = coins / 10;
    if (step % 6 === 1 && emblemIdx < EMBLEM_REWARDS_POOL.length) {
      const emb = EMBLEM_REWARDS_POOL[emblemIdx++];
      byCoins.set(coins, {
        id: `emblem_${coins}`,
        coinsRequired: coins,
        category: 'emblem',
        label: `Emblème « ${emb.name} » (${emb.symbol})`,
        description: `Débloque le symbole d’avatar exclusif ${emb.symbol} pour votre profil.`,
        emblemSymbol: emb.symbol,
      });
    } else if (step % 7 === 2) {
      const d = SMALL_DESIGN_CYCLE[designIdx % SMALL_DESIGN_CYCLE.length];
      designIdx++;
      byCoins.set(coins, {
        id: `design_accent_${coins}`,
        coinsRequired: coins,
        category: 'design',
        label: `Design « ${d.label} » (${coins} éclats)`,
        description: `Couleur d’interface ${d.label.toLowerCase()} applicable en un clic.`,
        designPreset: d,
      });
    } else if (step % 3 === 0) {
      const pal = CONFETTI_PALETTE_TEMPLATES[confettiIdx % CONFETTI_PALETTE_TEMPLATES.length];
      confettiIdx++;
      byCoins.set(coins, {
        id: `victory_palette_${coins}`,
        coinsRequired: coins,
        category: 'victory',
        label: `${pal.label} (${coins} éclats)`,
        description: `Ajoute la teinte festive ${pal.label.toLowerCase()} aux célébrations de victoire.`,
        confettiColor: pal.color,
      });
    } else if (step % 5 === 0) {
      const snd = SOUND_NUANCE_TEMPLATES[soundIdx % SOUND_NUANCE_TEMPLATES.length];
      soundIdx++;
      byCoins.set(coins, {
        id: `sound_nuance_${coins}`,
        coinsRequired: coins,
        category: 'sound',
        label: `Audio « ${snd.label} » (${coins} éclats)`,
        description: snd.desc,
      });
    } else {
      const vis = VISUAL_ACCENT_TEMPLATES[visualIdx % VISUAL_ACCENT_TEMPLATES.length];
      visualIdx++;
      byCoins.set(coins, {
        id: `visual_accent_${coins}`,
        coinsRequired: coins,
        category: 'visual',
        label: `${vis.label} (${coins} éclats)`,
        description: vis.desc,
      });
    }
  }

  return Array.from(byCoins.values()).sort((a, b) => a.coinsRequired - b.coinsRequired);
}

export const GOLD_EFFECT_MILESTONES: GoldEffectMilestone[] = buildAllSmallGoldRewards();

export const GOLD_100_OPTIONS: {
  id: 'board_piece' | 'signature_mate';
  title: string;
  description: string;
}[] = [
  {
    id: 'board_piece',
    title: 'Plateau « Nuit d’Or » + Pièce « L’Étincelle » (✦)',
    description:
      'Débloque le thème d’échiquier Nuit d’Or et la pièce mythique L’Étincelle utilisable dans vos variantes.',
  },
  {
    id: 'signature_mate',
    title: 'Animation « Échec & Mat Signature »',
    description:
      'Déclenche une explosion dorée spectaculaire sur tout l’échiquier quand vous gagnez par mat.',
  },
];

export const PRESTIGE_BOARD_THEMES: PrestigeBoardTheme[] = [
  { id: 'prestige_emerald', name: 'Émeraude Royale', light: '#d1fae5', dark: '#064e3b', coinsRequired: 300 },
  { id: 'prestige_sapphire', name: 'Saphir Céleste', light: '#dbeafe', dark: '#1e3a8a', coinsRequired: 800 },
  { id: 'prestige_ruby', name: 'Rubis Impérial', light: '#ffe4e6', dark: '#881337', coinsRequired: 1400 },
  { id: 'prestige_obsidian', name: 'Obsidienne & Or', light: '#fde68a', dark: '#18181b', coinsRequired: 2200 },
  { id: 'prestige_glacier', name: 'Glacier Boréal', light: '#ecfeff', dark: '#164e63', coinsRequired: 3200 },
  { id: 'prestige_jade', name: 'Jade Impérial', light: '#dcfce7', dark: '#14532d', coinsRequired: 4200 },
  { id: 'prestige_nebula', name: 'Nébuleuse Cosmique', light: '#ede9fe', dark: '#3b0764', coinsRequired: 5500 },
  { id: 'prestige_amber', name: 'Ambre Solaire', light: '#fef3c7', dark: '#78350f', coinsRequired: 6800 },
  { id: 'prestige_diamond', name: 'Diamant Éternel', light: '#f8fafc', dark: '#334155', coinsRequired: 8200 },
  { id: 'prestige_throne', name: 'Trône d’Or', light: '#fef08a', dark: '#451a03', coinsRequired: 9600 },
];

// ---------- Variantes exclusives débloquables par Éclats d'or ----------
export const GOLD_VARIANT_MILESTONES: {
  coinsRequired: number;
  id: string;
  name: string;
  description: string;
}[] = [
  {
    coinsRequired: 300,
    id: 'var_gold_sprint_6x6',
    name: 'Sprint 6×6 Éclair',
    description: 'Échiquier compact 6×6 avec L’Éclaireur Agile (🦋) et 2 portails centraux.',
  },
  {
    coinsRequired: 400,
    id: 'var_gold_arene_phoenix',
    name: 'L’Arène du Phénix',
    description: 'Duel 8×8 enflammé avec L’Éclaireur Agile (🦋) et des cases bouclier.',
  },
  {
    coinsRequired: 620,
    id: 'var_gold_sentinelles',
    name: 'Duel des Sentinelles',
    description: 'Bataille 8×8 autour de Le Sentinel (🗼) et d’avant-postes fortifiés.',
  },
  {
    coinsRequired: 960,
    id: 'var_gold_couronne_rapide',
    name: 'Couronne Rapide',
    description: 'Roi de la Colline 8×8 accompagné de La Flèche d’Or (🏹).',
  },
  {
    coinsRequired: 1200,
    id: 'var_gold_citadelle_archimages',
    name: 'Citadelle des Archimages',
    description: 'Plateau 8×8 à 4 portails avec L’Archimage (🔮) et Le Phénix (🔥).',
  },
  {
    coinsRequired: 2000,
    id: 'var_gold_titans_10x10',
    name: 'Échiquier des Titans',
    description: 'Grand champ de bataille 10×10 avec Le Titan d’Or (🛡️) et La Valkyrie d’Or (⚔️).',
  },
  {
    coinsRequired: 3500,
    id: 'var_gold_vol_dragons',
    name: 'Vol des Dragons Célestes',
    description: 'Conquête du sommet 8×8 dominée par Le Dragon Céleste (🐉) et Le Griffon Boréal (🦅).',
  },
  {
    coinsRequired: 5200,
    id: 'var_gold_bastion_empereur',
    name: 'Bastion de l’Empereur Astral',
    description: 'Affrontement royal 8×8 avec L’Empereur Astral (👑) et Le Paladin Solaire (☀️).',
  },
  {
    coinsRequired: 7800,
    id: 'var_gold_faille_chrono',
    name: 'Faille du Chronomancien',
    description: 'Duel temporel 8×8 entre Le Chronomancien (⏳) et L’Ombre Stellaire (🌑).',
  },
  {
    coinsRequired: 9800,
    id: 'var_gold_sanctuaire_omega',
    name: 'Sanctuaire Oméga 10×10',
    description: 'Échiquier ultime 10×10 réunissant L’Oméga Suprême (♾️), Le Séraphin (🪽) et L’Empereur (👑).',
  },
];

// ---------- Grosses récompenses Cartes de combat ----------
const BIG_BATTLE_CARD_REWARDS: {
  coinsRequired: number;
  id: string;
  label: string;
  description: string;
  badge?: string;
}[] = [
  {
    coinsRequired: 200,
    id: 'big_bc_silver_gold',
    label: 'Carte de combat : Cadre Argent & Or',
    description: 'Double bordure lumineuse or et argent autour de votre carte de combat.',
  },
  {
    coinsRequired: 900,
    id: 'big_bc_emerald_aura',
    label: 'Carte de combat : Aura Émeraude Tactique',
    description: 'Halo émeraude intense autour de votre carte en duel et sur votre profil.',
  },
  {
    coinsRequired: 1600,
    id: 'big_bc_ruby_crest',
    label: 'Carte de combat : Liseré Rubis Impérial',
    description: 'Bordure rubis éclatante et reflet royal sur votre carte.',
  },
  {
    coinsRequired: 2600,
    id: 'big_bc_fleur_badge',
    label: 'Carte de combat : Blason « ⚜️ »',
    description: 'Affiche le blason royal ⚜️ sur votre carte de combat.',
    badge: '⚜️',
  },
  {
    coinsRequired: 3800,
    id: 'big_bc_azure_halo',
    label: 'Carte de combat : Halo de Cristal Azur',
    description: 'Rayonnement bleu azur et bordure prismatique.',
  },
  {
    coinsRequired: 4800,
    id: 'big_bc_obsidian_armor',
    label: 'Carte de combat : Armure d’Obsidienne',
    description: 'Contour sombre métallisé cerclé d’or pur.',
  },
  {
    coinsRequired: 5800,
    id: 'big_bc_dragon_seal',
    label: 'Carte de combat : Sceau « 🐉 »',
    description: 'Orne votre carte de combat du sceau du Dragon 🐉.',
    badge: '🐉',
  },
  {
    coinsRequired: 7000,
    id: 'big_bc_galactic_violet',
    label: 'Carte de combat : Aura Galactique',
    description: 'Halo violet cosmique vibrant sur votre carte VS.',
  },
  {
    coinsRequired: 8400,
    id: 'big_bc_crown_light',
    label: 'Carte de combat : Couronne de Lumière',
    description: 'Double cadre doré rayonnant et reflet stellaire.',
  },
  {
    coinsRequired: 9400,
    id: 'big_bc_omega_frame',
    label: 'Carte de combat : Cadre Infini « ♾️ »',
    description: 'Le cadre ultime des maîtres avec le sceau ♾️.',
    badge: '♾️',
  },
];

// ---------- Grosses récompenses Design Complet (Studio Themes) ----------
const BIG_DESIGN_THEMES: {
  coinsRequired: number;
  id: string;
  preset: DesignPreset;
}[] = [
  {
    coinsRequired: 600,
    id: 'big_design_sapphire',
    preset: {
      label: 'Studio Saphir',
      accent: '#38bdf8',
      boardTexture: 'marble',
      boardLight: '#e0f2fe',
      boardDark: '#0c4a6e',
      pieceTexture: 'marble',
      pieceLight: '#f8fafc',
      pieceDark: '#0f172a',
    },
  },
  {
    coinsRequired: 1100,
    id: 'big_design_gold_night',
    preset: {
      label: 'Studio Or & Nuit',
      accent: '#fbbf24',
      boardTexture: 'night',
      boardLight: '#fde68a',
      boardDark: '#1e1b4b',
      pieceTexture: 'metal',
      pieceLight: '#fef08a',
      pieceDark: '#18181b',
    },
  },
  {
    coinsRequired: 1700,
    id: 'big_design_emerald',
    preset: {
      label: 'Studio Émeraude',
      accent: '#34d399',
      boardTexture: 'stone',
      boardLight: '#d1fae5',
      boardDark: '#064e3b',
      pieceTexture: 'stone',
      pieceLight: '#ecfdf5',
      pieceDark: '#064e3b',
    },
  },
  {
    coinsRequired: 2300,
    id: 'big_design_amethyst',
    preset: {
      label: 'Studio Améthyste',
      accent: '#c084fc',
      boardTexture: 'marble',
      boardLight: '#f3e8ff',
      boardDark: '#3b0764',
      pieceTexture: 'marble',
      pieceLight: '#faf5ff',
      pieceDark: '#2e1065',
    },
  },
  {
    coinsRequired: 2900,
    id: 'big_design_ruby',
    preset: {
      label: 'Studio Rubis',
      accent: '#fb7185',
      boardTexture: 'wood',
      boardLight: '#ffe4e6',
      boardDark: '#881337',
      pieceTexture: 'wood',
      pieceLight: '#fff1f2',
      pieceDark: '#4c0519',
    },
  },
  {
    coinsRequired: 3900,
    id: 'big_design_glacier',
    preset: {
      label: 'Studio Glacier',
      accent: '#22d3ee',
      boardTexture: 'marble',
      boardLight: '#ecfeff',
      boardDark: '#164e63',
      pieceTexture: 'metal',
      pieceLight: '#f0fdfa',
      pieceDark: '#083344',
    },
  },
  {
    coinsRequired: 4600,
    id: 'big_design_jade',
    preset: {
      label: 'Studio Jade Impérial',
      accent: '#4ade80',
      boardTexture: 'stone',
      boardLight: '#dcfce7',
      boardDark: '#14532d',
      pieceTexture: 'marble',
      pieceLight: '#f0fdf4',
      pieceDark: '#052e16',
    },
  },
  {
    coinsRequired: 5600,
    id: 'big_design_nebula',
    preset: {
      label: 'Studio Nébuleuse',
      accent: '#a78bfa',
      boardTexture: 'night',
      boardLight: '#ede9fe',
      boardDark: '#1e1b4b',
      pieceTexture: 'metal',
      pieceLight: '#f5f3ff',
      pieceDark: '#1e1b4b',
    },
  },
  {
    coinsRequired: 6600,
    id: 'big_design_amber',
    preset: {
      label: 'Studio Ambre Royal',
      accent: '#f59e0b',
      boardTexture: 'wood',
      boardLight: '#fef3c7',
      boardDark: '#78350f',
      pieceTexture: 'wood',
      pieceLight: '#fffbeb',
      pieceDark: '#451a03',
    },
  },
  {
    coinsRequired: 7400,
    id: 'big_design_diamond',
    preset: {
      label: 'Studio Diamant',
      accent: '#e2e8f0',
      boardTexture: 'marble',
      boardLight: '#f8fafc',
      boardDark: '#334155',
      pieceTexture: 'metal',
      pieceLight: '#ffffff',
      pieceDark: '#0f172a',
    },
  },
  {
    coinsRequired: 8600,
    id: 'big_design_coral',
    preset: {
      label: 'Studio Corail Solaire',
      accent: '#fb923c',
      boardTexture: 'wood',
      boardLight: '#ffedd5',
      boardDark: '#7c2d12',
      pieceTexture: 'marble',
      pieceLight: '#fff7ed',
      pieceDark: '#431407',
    },
  },
  {
    coinsRequired: 9200,
    id: 'big_design_throne',
    preset: {
      label: 'Studio Trône d’Or',
      accent: '#facc15',
      boardTexture: 'metal',
      boardLight: '#fef08a',
      boardDark: '#451a03',
      pieceTexture: 'metal',
      pieceLight: '#fef9c3',
      pieceDark: '#1c1917',
    },
  },
];

function buildAllBigGoldRewards(): BigGoldReward[] {
  const rewards: BigGoldReward[] = [];
  const pieceByCoins = new Map(BIG_GOLD_MYTHIC_PIECES.map((p) => [p.coinsRequired, p.piece]));
  const boardByCoins = new Map(PRESTIGE_BOARD_THEMES.map((b) => [b.coinsRequired, b]));
  const variantByCoins = new Map(
    GOLD_VARIANT_MILESTONES.filter((v) => v.coinsRequired % 100 === 0 && v.coinsRequired !== 300).map(
      (v) => [v.coinsRequired, v]
    )
  );
  const bcByCoins = new Map(BIG_BATTLE_CARD_REWARDS.map((b) => [b.coinsRequired, b]));
  const designByCoins = new Map(BIG_DESIGN_THEMES.map((d) => [d.coinsRequired, d]));

  const soundPackNames = [
    'Orchestre Royal',
    'Synthé Cosmique',
    'Cloches de Cathédrale',
    'Tambours Impériaux',
    'Harpe Stellaire',
    'Symphonie d’Or',
  ];
  const prestigeNames = [
    'Cadre d’Honneur',
    'Pluie de Météores',
    'Ondes Dorées',
    'Sceau du Champion',
    'Couronne de Lumière',
    'Halo Galactique',
  ];
  const pieceFinishPool: PieceFinishPreset[] = [
    { texture: 'metal', light: '#fef08a', dark: '#451a03', label: 'Bronze & Or' },
    { texture: 'marble', light: '#e0f2fe', dark: '#0c4a6e', label: 'Marbre Saphir' },
    { texture: 'stone', light: '#ffe4e6', dark: '#4c0519', label: 'Granit Rubis' },
    { texture: 'wood', light: '#fef3c7', dark: '#78350f', label: 'Noyer Impérial' },
  ];

  let finishIdx = 0;

  // Every 100 coins from 100 to 10000 (exactly 100 big rewards)
  for (let coins = 100; coins <= 10000; coins += 100) {
    if (coins === 100) {
      rewards.push({
        id: 'big_100',
        coinsRequired: 100,
        category: 'prestige',
        label: 'Choix Spécial des 100 éclats',
        description:
          'Débloque le Plateau « Nuit d’Or » + Pièce « L’Étincelle » OU l’Animation Échec & Mat Signature.',
      });
      continue;
    }
    const pieceDef = pieceByCoins.get(coins);
    if (pieceDef) {
      rewards.push({
        id: `big_piece_${coins}`,
        coinsRequired: coins,
        category: 'piece',
        label: `Pièce Mythique « ${pieceDef.name} » (${pieceDef.symbol})`,
        description: pieceDef.description,
        pieceDef,
      });
      continue;
    }
    const board = boardByCoins.get(coins);
    if (board) {
      rewards.push({
        id: `big_board_${coins}`,
        coinsRequired: coins,
        category: 'board',
        label: `Échiquier Prestige « ${board.name} »`,
        description: `Débloque le thème de plateau exclusif ${board.name} pour vos parties.`,
        boardThemeId: board.id,
      });
      continue;
    }
    const gv = variantByCoins.get(coins);
    if (gv) {
      rewards.push({
        id: `big_variant_${coins}`,
        coinsRequired: coins,
        category: 'variant',
        label: `Variante Exclusive « ${gv.name} »`,
        description: `${gv.description} Ajoutée automatiquement à votre Bibliothèque.`,
        variantId: gv.id,
        variantName: gv.name,
      });
      continue;
    }
    const bc = bcByCoins.get(coins);
    if (bc) {
      rewards.push({
        id: bc.id,
        coinsRequired: coins,
        category: 'battle_card',
        label: bc.label,
        description: bc.description,
        battleCardBadge: bc.badge,
      });
      continue;
    }
    const des = designByCoins.get(coins);
    if (des) {
      rewards.push({
        id: des.id,
        coinsRequired: coins,
        category: 'design',
        label: `Design « ${des.preset.label} »`,
        description: `Thème complet (interface + plateau + pièces) « ${des.preset.label} » applicable en 1 clic.`,
        designPreset: des.preset,
      });
      continue;
    }

    const idx = coins / 100;
    if (idx % 5 === 0) {
      const pf = pieceFinishPool[finishIdx % pieceFinishPool.length];
      finishIdx++;
      rewards.push({
        id: `big_piece_style_${coins}`,
        coinsRequired: coins,
        category: 'piece',
        label: `Finition Pièces Prestige « ${pf.label} » (${coins.toLocaleString('fr-FR')} éclats)`,
        description: `Texture ${pf.label.toLowerCase()} appliquable sur toutes vos pièces.`,
        pieceFinish: pf,
      });
    } else if (idx % 2 === 0) {
      const sName = soundPackNames[(idx / 2) % soundPackNames.length];
      rewards.push({
        id: `big_sound_${coins}`,
        coinsRequired: coins,
        category: 'sound_pack',
        label: `Pack Audio Majeur « ${sName} » (${coins.toLocaleString('fr-FR')} éclats)`,
        description: `Enrichit la profondeur acoustique des victoires et captures (${coins.toLocaleString('fr-FR')} éclats d’or).`,
      });
    } else {
      const pName = prestigeNames[idx % prestigeNames.length];
      rewards.push({
        id: `big_prestige_${coins}`,
        coinsRequired: coins,
        category: 'prestige',
        label: `Distinction Prestige « ${pName} » (${coins.toLocaleString('fr-FR')} éclats)`,
        description: `Distinction de prestige débloquée à ${coins.toLocaleString('fr-FR')} éclats d’or.`,
      });
    }
  }
  return rewards;
}

export const BIG_GOLD_REWARDS: BigGoldReward[] = buildAllBigGoldRewards();

// ---------- Génération des variantes jouables débloquées par Éclats d'or ----------
function make8x8BackRank(
  whiteLeft: string,
  whiteRight: string,
  blackLeft: string,
  blackRight: string
): Record<number, string> {
  const setup: Record<number, string> = {
    0: 'builtin:R|black',
    1: `${blackLeft}|black`,
    2: 'builtin:B|black',
    3: 'builtin:Q|black',
    4: 'builtin:K|black',
    5: 'builtin:B|black',
    6: `${blackRight}|black`,
    7: 'builtin:R|black',
    56: 'builtin:R|white',
    57: `${whiteLeft}|white`,
    58: 'builtin:B|white',
    59: 'builtin:Q|white',
    60: 'builtin:K|white',
    61: 'builtin:B|white',
    62: `${whiteRight}|white`,
    63: 'builtin:R|white',
  };
  for (let c = 0; c < 8; c++) {
    setup[8 + c] = 'builtin:P|black';
    setup[48 + c] = 'builtin:P|white';
  }
  return setup;
}

function make10x10Setup(
  whiteExtras: [string, string],
  blackExtras: [string, string]
): Record<number, string> {
  // 10 columns: a..j (0..9), 10 rows (0..9)
  // Row 0 = black back rank (0..9), Row 1 = black pawns (10..19)
  // Row 8 = white pawns (80..89), Row 9 = white back rank (90..99)
  const setup: Record<number, string> = {
    0: 'builtin:R|black',
    1: 'builtin:N|black',
    2: `${blackExtras[0]}|black`,
    3: 'builtin:B|black',
    4: 'builtin:Q|black',
    5: 'builtin:K|black',
    6: 'builtin:B|black',
    7: `${blackExtras[1]}|black`,
    8: 'builtin:N|black',
    9: 'builtin:R|black',
    90: 'builtin:R|white',
    91: 'builtin:N|white',
    92: `${whiteExtras[0]}|white`,
    93: 'builtin:B|white',
    94: 'builtin:Q|white',
    95: 'builtin:K|white',
    96: 'builtin:B|white',
    97: `${whiteExtras[1]}|white`,
    98: 'builtin:N|white',
    99: 'builtin:R|white',
  };
  for (let c = 0; c < 10; c++) {
    setup[10 + c] = 'builtin:P|black';
    setup[80 + c] = 'builtin:P|white';
  }
  return setup;
}

export function createGoldRewardVariants(profile: Profile): Variant[] {
  const coins = Math.max(0, Math.trunc(profile.goldCoins || 0));
  const pieceMap = buildPieceMapById();
  const creator = profile.nickname || 'Champion Chess Lab';
  const now = new Date().toISOString();
  const out: Variant[] = [];

  const pushVariant = (opts: {
    coinsRequired: number;
    id: string;
    name: string;
    description: string;
    difficulty: Variant['difficulty'];
    victoryType: Variant['victoryType'];
    goal: string;
    rules: string;
    rows: number;
    cols: number;
    texture: BoardTexture;
    light: string;
    dark: string;
    special?: number[];
    specialEffectType?: Variant['board']['specialEffectType'];
    specialEffect?: string;
    pieceIds: string[];
    setup: Record<number, string>;
  }) => {
    if (coins < opts.coinsRequired) return;
    const board = makeDefaultBoard(opts.rows, opts.cols);
    board.texture = opts.texture;
    board.light = opts.light;
    board.dark = opts.dark;
    board.special = opts.special || [];
    board.specialEffectType = opts.specialEffectType || 'none';
    board.specialEffect = opts.specialEffect || '';
    const customPieceDefs = opts.pieceIds
      .map((id) => pieceMap.get(id))
      .filter((p): p is PieceDef => Boolean(p));

    out.push({
      id: opts.id,
      name: opts.name,
      description: opts.description,
      visibility: 'private',
      players: 2,
      difficulty: opts.difficulty,
      controlledDifficulty: opts.difficulty,
      victoryType: opts.victoryType,
      goal: opts.goal,
      actions: 1,
      duration: 10,
      turnOrder: 'Blancs puis Noirs',
      rules: opts.rules,
      board,
      pieces: opts.pieceIds,
      customPieceDefs,
      setup: opts.setup,
      createdAt: now,
      creatorId: profile.id,
      creator,
      games: 0,
      ratingSum: 0,
      ratingCount: 0,
      commentsEnabled: false,
      comments: [],
      versions: [{ version: 1, date: now, summary: `Récompense ${opts.coinsRequired} éclats d’or`, author: 'Chess Lab' }],
    });
  };

  // 1. 300 éclats — Sprint 6x6 Éclair
  pushVariant({
    coinsRequired: 300,
    id: 'var_gold_sprint_6x6',
    name: 'Sprint 6×6 Éclair',
    description: 'Variante 6×6 nerveuse débloquée à 300 éclats d’or avec L’Éclaireur Agile (🦋) et portails centraux.',
    difficulty: 'Simple',
    victoryType: 'checkmate_or_king',
    goal: 'Matez rapidement sur un petit échiquier 6×6 grâce à L’Éclaireur Agile.',
    rules: 'Échiquier 6×6 avec 2 portails au centre et L’Éclaireur Agile (🦋) en flanc.',
    rows: 6,
    cols: 6,
    texture: 'plain',
    light: '#e0f2fe',
    dark: '#0369a1',
    special: [14, 21],
    specialEffectType: 'teleport',
    specialEffect: 'Portails éclair : les 2 cases ✦ téléportent.',
    pieceIds: ['gold:eclaireur_agile'],
    setup: {
      0: 'builtin:R|black',
      1: 'gold:eclaireur_agile|black',
      2: 'builtin:Q|black',
      3: 'builtin:K|black',
      4: 'builtin:N|black',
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
      31: 'gold:eclaireur_agile|white',
      32: 'builtin:Q|white',
      33: 'builtin:K|white',
      34: 'builtin:N|white',
      35: 'builtin:R|white',
    },
  });

  // 2. 400 éclats — L'Arène du Phénix
  pushVariant({
    coinsRequired: 400,
    id: 'var_gold_arene_phoenix',
    name: 'L’Arène du Phénix',
    description: 'Variante 8×8 débloquée à 400 éclats d’or avec boucliers sacrés et L’Éclaireur Agile (🦋).',
    difficulty: 'Moyenne',
    victoryType: 'checkmate_or_king',
    goal: 'Utilisez les cases bouclier centrales pour protéger votre percée vers le Roi adverse.',
    rules: 'Les deux camps alignent L’Éclaireur Agile (🦋). Les 4 cases centrales accordent un bouclier.',
    rows: 8,
    cols: 8,
    texture: 'stone',
    light: '#fed7aa',
    dark: '#7c2d12',
    special: [27, 28, 35, 36],
    specialEffectType: 'shield',
    specialEffect: 'Cases bouclier : protègent la pièce qui s’y pose.',
    pieceIds: ['gold:eclaireur_agile'],
    setup: make8x8BackRank('gold:eclaireur_agile', 'builtin:N', 'gold:eclaireur_agile', 'builtin:N'),
  });

  // 3. 620 éclats — Duel des Sentinelles
  pushVariant({
    coinsRequired: 620,
    id: 'var_gold_sentinelles',
    name: 'Duel des Sentinelles',
    description: 'Variante 8×8 débloquée à 620 éclats d’or avec Le Sentinel (🗼) en garde rapprochée.',
    difficulty: 'Moyenne',
    victoryType: 'checkmate_or_king',
    goal: 'Brisez les lignes fortifiées par Le Sentinel (🗼) et matez le Roi adverse.',
    rules: 'Le Sentinel remplace un Cavalier dans chaque camp et protège le centre.',
    rows: 8,
    cols: 8,
    texture: 'marble',
    light: '#e2e8f0',
    dark: '#334155',
    special: [26, 29, 34, 37],
    specialEffectType: 'shield',
    specialEffect: 'Avant-postes fortifiés : confèrent un bouclier.',
    pieceIds: ['gold:sentinel'],
    setup: make8x8BackRank('gold:sentinel', 'builtin:N', 'gold:sentinel', 'builtin:N'),
  });

  // 4. 960 éclats — Couronne Rapide
  pushVariant({
    coinsRequired: 960,
    id: 'var_gold_couronne_rapide',
    name: 'Couronne Rapide',
    description: 'Mode Roi de la Colline 8×8 débloqué à 960 éclats d’or avec La Flèche d’Or (🏹).',
    difficulty: 'Moyenne',
    victoryType: 'king_of_hill',
    goal: 'Amenez votre Roi sur l’une des 4 cases centrales (d4, e4, d5, e5) ou matez l’adversaire.',
    rules: 'Roi de la Colline + La Flèche d’Or (🏹) dans les deux camps.',
    rows: 8,
    cols: 8,
    texture: 'wood',
    light: '#fef3c7',
    dark: '#92400e',
    special: [27, 28, 35, 36],
    specialEffectType: 'king_hill',
    specialEffect: 'Trône central : atteindre ces cases avec le Roi donne la victoire.',
    pieceIds: ['gold:fleche_dor'],
    setup: make8x8BackRank('gold:fleche_dor', 'builtin:N', 'gold:fleche_dor', 'builtin:N'),
  });

  // 5. 1200 éclats — Citadelle des Archimages
  pushVariant({
    coinsRequired: 1200,
    id: 'var_gold_citadelle_archimages',
    name: 'Citadelle des Archimages',
    description: 'Duel arcanique 8×8 débloqué à 1 200 éclats d’or avec L’Archimage (🔮) et Le Phénix (🔥).',
    difficulty: 'Complexe',
    victoryType: 'checkmate_or_king',
    goal: 'Maîtrisez les 4 portails arcaniques grâce à L’Archimage et au Phénix.',
    rules: 'Les Cavaliers laissent place à L’Archimage (🔮) et au Phénix (🔥). Les 4 cases centrales téléportent.',
    rows: 8,
    cols: 8,
    texture: 'night',
    light: '#ede9fe',
    dark: '#3b0764',
    special: [27, 28, 35, 36],
    specialEffectType: 'teleport',
    specialEffect: 'Portails arcaniques : téléportent sur une case libre.',
    pieceIds: ['gold:archimage', 'gold:phoenix'],
    setup: make8x8BackRank('gold:archimage', 'gold:phoenix', 'gold:archimage', 'gold:phoenix'),
  });

  // 6. 2000 éclats — Échiquier des Titans 10x10
  pushVariant({
    coinsRequired: 2000,
    id: 'var_gold_titans_10x10',
    name: 'Échiquier des Titans',
    description: 'Grande bataille 10×10 débloquée à 2 000 éclats d’or avec Le Titan d’Or (🛡️) et La Valkyrie d’Or (⚔️).',
    difficulty: 'Complexe',
    victoryType: 'checkmate_or_king',
    goal: 'Déployez votre armée sur 100 cases et terrassez le Roi ennemi.',
    rules: 'Plateau 10×10 : 10 pions, Le Titan d’Or (🛡️) et La Valkyrie d’Or (⚔️) renforcent les flancs.',
    rows: 10,
    cols: 10,
    texture: 'metal',
    light: '#fde68a',
    dark: '#18181b',
    special: [44, 45, 54, 55],
    specialEffectType: 'double_action',
    specialEffect: 'Cœur des Titans : offre une action bonus.',
    pieceIds: ['gold:titan', 'gold:valkyrie_dor'],
    setup: make10x10Setup(['gold:titan', 'gold:valkyrie_dor'], ['gold:titan', 'gold:valkyrie_dor']),
  });

  // 7. 3500 éclats — Vol des Dragons Célestes
  pushVariant({
    coinsRequired: 3500,
    id: 'var_gold_vol_dragons',
    name: 'Vol des Dragons Célestes',
    description: 'Roi de la Colline 8×8 débloqué à 3 500 éclats d’or avec Le Dragon Céleste (🐉) et Le Griffon Boréal (🦅).',
    difficulty: 'Complexe',
    victoryType: 'king_of_hill',
    goal: 'Conquérez les cieux centraux avec votre Roi ou matez sous l’assaut des Dragons.',
    rules: 'Le Dragon Céleste (🐉) et Le Griffon Boréal (🦅) mènent l’escorte royale.',
    rows: 8,
    cols: 8,
    texture: 'marble',
    light: '#dcfce7',
    dark: '#14532d',
    special: [27, 28, 35, 36],
    specialEffectType: 'king_hill',
    specialEffect: 'Sommet céleste : victoire immédiate si votre Roi l’atteint.',
    pieceIds: ['gold:dragon_celeste', 'gold:griffon_boreal'],
    setup: make8x8BackRank('gold:griffon_boreal', 'gold:dragon_celeste', 'gold:griffon_boreal', 'gold:dragon_celeste'),
  });

  // 8. 5200 éclats — Bastion de l'Empereur Astral
  pushVariant({
    coinsRequired: 5200,
    id: 'var_gold_bastion_empereur',
    name: 'Bastion de l’Empereur Astral',
    description: 'Duel impérial 8×8 débloqué à 5 200 éclats d’or avec L’Empereur Astral (👑) et Le Paladin Solaire (☀️).',
    difficulty: 'Extrême',
    victoryType: 'checkmate_or_king',
    goal: 'Commandez L’Empereur Astral et Le Paladin Solaire pour briser la garde adverse.',
    rules: 'Deux pièces souveraines (👑 & ☀️) dans chaque armée, soutenues par 4 cases bouclier.',
    rows: 8,
    cols: 8,
    texture: 'gold_night',
    light: '#fef08a',
    dark: '#451a03',
    special: [27, 28, 35, 36],
    specialEffectType: 'shield',
    specialEffect: 'Bastion impérial : accorde un bouclier royal.',
    pieceIds: ['gold:empereur_astral', 'gold:paladin_solaire'],
    setup: make8x8BackRank('gold:paladin_solaire', 'gold:empereur_astral', 'gold:paladin_solaire', 'gold:empereur_astral'),
  });

  // 9. 7800 éclats — Faille du Chronomancien
  pushVariant({
    coinsRequired: 7800,
    id: 'var_gold_faille_chrono',
    name: 'Faille du Chronomancien',
    description: 'Duel furtif 8×8 débloqué à 7 800 éclats d’or avec Le Chronomancien (⏳) et L’Ombre Stellaire (🌑).',
    difficulty: 'Extrême',
    victoryType: 'checkmate_or_king',
    goal: 'Anticipez les coups invisibles et utilisez la faille centrale pour mater le Roi.',
    rules: 'Le Chronomancien (⏳) et L’Ombre Stellaire (🌑) jouent sur des portails spatio-temporels.',
    rows: 8,
    cols: 8,
    texture: 'night',
    light: '#cffafe',
    dark: '#164e63',
    special: [19, 20, 43, 44],
    specialEffectType: 'teleport',
    specialEffect: 'Faille temporelle : téléportation vers une case libre.',
    pieceIds: ['gold:chronomancien', 'gold:ombre_stellaire'],
    setup: make8x8BackRank('gold:chronomancien', 'gold:ombre_stellaire', 'gold:chronomancien', 'gold:ombre_stellaire'),
  });

  // 10. 9800 éclats — Sanctuaire Oméga 10x10
  pushVariant({
    coinsRequired: 9800,
    id: 'var_gold_sanctuaire_omega',
    name: 'Sanctuaire Oméga 10×10',
    description: 'Variante suprême 10×10 débloquée à 9 800 éclats d’or avec L’Oméga Suprême (♾️) et Le Séraphin (🪽).',
    difficulty: 'Extrême',
    victoryType: 'checkmate_or_king',
    goal: 'Remportez le choc des légendes sur 100 cases.',
    rules: 'Échiquier 10×10 avec L’Oméga Suprême (♾️), Le Séraphin Céleste (🪽) et cases de double action.',
    rows: 10,
    cols: 10,
    texture: 'gold_night',
    light: '#f5d0fe',
    dark: '#3b0764',
    special: [44, 45, 54, 55],
    specialEffectType: 'double_action',
    specialEffect: 'Sanctuaire Oméga : offre une action bonus au centre.',
    pieceIds: ['gold:omega_supreme', 'gold:seraphin_celeste'],
    setup: make10x10Setup(['gold:seraphin_celeste', 'gold:omega_supreme'], ['gold:seraphin_celeste', 'gold:omega_supreme']),
  });

  return out;
}

export function ensureUnlockedGoldVariants(variants: Variant[], profile: Profile): Variant[] {
  const unlocked = createGoldRewardVariants(profile);
  if (unlocked.length === 0) return variants;
  const existingIds = new Set(variants.map((v) => v.id));
  const missing = unlocked.filter((v) => !existingIds.has(v.id));
  if (missing.length === 0) return variants;
  return [...variants, ...missing];
}

// ---------- Titres honorifiques (1 000 → ∞) ----------
export const GOLD_1000_TITLES = [
  'Maître du Premier Coup',
  'Légende de Chess Lab',
] as const;

const CURATED_THOUSAND_TITLES: string[] = [
  'Maître du Premier Coup',
  'Grand Stratège d’Or',
  'Souverain de l’Échiquier',
  'Gardien des Variantes',
  'Architecte Éternel',
  'Seigneur des Portails',
  'Conquérant Stellaire',
  'Oracle du Mat',
  'Empereur des Tactiques',
  'Titan de l’Infini',
  'Héraut de la Couronne',
  'Vainqueur Céleste',
  'Commandeur d’Obsidienne',
  'Maître des Millénaires',
  'Souverain du Zénith',
  'Chevalier de l’Éclipse',
  'Stratège Galactique',
  'Gardien du Trône',
  'Avatar du Grand Maître',
  'Légende Immortelle',
];

const INFINITE_TITLE_PREFIXES = [
  'Archonte',
  'Souverain',
  'Monarque',
  'Stratège',
  'Conquérant',
  'Empereur',
  'Seigneur',
  'Champion',
  'Gardien',
  'Oracle',
];

const INFINITE_TITLE_SUFFIXES = [
  'Astral',
  'Galactique',
  'Éternel',
  'Impérial',
  'Céleste',
  'de l’Infini',
  'Doré',
  'Mythique',
];

export function getTitleForThousandTier(tierNumber: number, gold1000Choice?: string): string {
  const k = Math.max(1, Math.trunc(tierNumber));
  if (k === 1) {
    return gold1000Choice && (GOLD_1000_TITLES as readonly string[]).includes(gold1000Choice)
      ? gold1000Choice
      : GOLD_1000_TITLES[0];
  }
  if (k <= CURATED_THOUSAND_TITLES.length) {
    return CURATED_THOUSAND_TITLES[k - 1];
  }
  const offset = k - CURATED_THOUSAND_TITLES.length - 1;
  const pref = INFINITE_TITLE_PREFIXES[offset % INFINITE_TITLE_PREFIXES.length];
  const suff = INFINITE_TITLE_SUFFIXES[Math.floor(offset / INFINITE_TITLE_PREFIXES.length) % INFINITE_TITLE_SUFFIXES.length];
  return `${pref} ${suff} · ${k}k`;
}

export function getNextThousandTitleInfo(goldCoins: number): {
  threshold: number;
  title: string;
} {
  const safe = Math.max(0, Math.trunc(goldCoins || 0));
  const nextTier = Math.floor(safe / 1000) + 1;
  return {
    threshold: nextTier * 1000,
    title: getTitleForThousandTier(nextTier),
  };
}

export const BATTLE_CARD_STYLES: {
  id: BattleCardStyle;
  label: string;
  bgClass: string;
  borderClass: string;
  accentClass: string;
}[] = [
  {
    id: 'classic',
    label: 'Ardoise classique',
    bgClass: 'bg-[#121923]',
    borderClass: 'border-slate-700',
    accentClass: 'text-sky-400',
  },
  {
    id: 'emerald',
    label: 'Émeraude tactique',
    bgClass: 'bg-[#0b1f1a]',
    borderClass: 'border-emerald-500/45',
    accentClass: 'text-emerald-400',
  },
  {
    id: 'crimson',
    label: 'Rubis duel',
    bgClass: 'bg-[#211015]',
    borderClass: 'border-rose-500/45',
    accentClass: 'text-rose-400',
  },
  {
    id: 'imperial',
    label: 'Or impérial',
    bgClass: 'bg-[#1d180c]',
    borderClass: 'border-amber-400/55',
    accentClass: 'text-amber-300',
  },
  {
    id: 'cosmic',
    label: 'Nuit céleste',
    bgClass: 'bg-[#0e1326]',
    borderClass: 'border-indigo-400/50',
    accentClass: 'text-indigo-300',
  },
];

export function getBattleCardGoldDecorations(profile: Profile): BattleCardGoldDecorations {
  const active = (id: string) => isGoldEffectActive(profile, id);

  let frameClass = '';
  if (active('big_bc_omega_frame')) {
    frameClass = 'ring-2 ring-amber-300/80 shadow-[0_0_28px_rgba(251,191,36,0.45)]';
  } else if (active('big_bc_crown_light')) {
    frameClass = 'ring-2 ring-amber-400/65 shadow-[0_0_22px_rgba(245,158,11,0.35)]';
  } else if (active('big_bc_galactic_violet')) {
    frameClass = 'ring-2 ring-purple-400/65 shadow-[0_0_20px_rgba(168,85,247,0.35)]';
  } else if (active('big_bc_obsidian_armor')) {
    frameClass = 'ring-2 ring-amber-500/60 shadow-[0_0_18px_rgba(245,158,11,0.28)]';
  } else if (active('big_bc_azure_halo')) {
    frameClass = 'ring-2 ring-cyan-400/60 shadow-[0_0_18px_rgba(34,211,238,0.3)]';
  } else if (active('big_bc_ruby_crest')) {
    frameClass = 'ring-1 ring-rose-400/65 shadow-[0_0_16px_rgba(244,63,94,0.28)]';
  } else if (active('big_bc_emerald_aura') || active('bc_border_emerald')) {
    frameClass = 'ring-1 ring-emerald-400/65 shadow-[0_0_16px_rgba(52,211,153,0.28)]';
  } else if (active('big_bc_silver_gold') || active('bc_glow_royal')) {
    frameClass = 'ring-1 ring-amber-300/60 shadow-[0_0_14px_rgba(251,191,36,0.25)]';
  } else if (active('bc_border_sky')) {
    frameClass = 'ring-1 ring-sky-400/60 shadow-[0_0_12px_rgba(56,189,248,0.25)]';
  }

  let badgeSymbol: string | undefined;
  if (active('big_bc_omega_frame')) badgeSymbol = '♾️';
  else if (active('big_bc_dragon_seal')) badgeSymbol = '🐉';
  else if (active('big_bc_fleur_badge')) badgeSymbol = '⚜️';
  else if (active('bc_badge_crown')) badgeSymbol = '👑';
  else if (active('bc_badge_diamond')) badgeSymbol = '💎';
  else if (active('bc_badge_flame')) badgeSymbol = '🔥';
  else if (active('bc_badge_spark')) badgeSymbol = '⚡';
  else if (profile.botRespectUnlocked) badgeSymbol = '👑';
  else if (profile.botRebellion16Unlocked) badgeSymbol = '🐉';

  const shimmer =
    active('bc_shimmer_gold') ||
    active('big_bc_crown_light') ||
    active('big_bc_omega_frame') ||
    Boolean(profile.botRespectUnlocked);

  let auraClass = '';
  if (active('big_bc_galactic_violet')) {
    auraClass = 'bg-gradient-to-br from-purple-500/15 via-transparent to-amber-400/10';
  } else if (active('big_bc_omega_frame') || active('bc_shimmer_gold') || profile.botRespectUnlocked) {
    auraClass = 'bg-gradient-to-br from-amber-400/15 via-transparent to-sky-400/10';
  } else if (active('big_bc_emerald_aura')) {
    auraClass = 'bg-gradient-to-br from-emerald-400/15 via-transparent to-transparent';
  }

  return {
    frameClass,
    auraClass,
    badgeSymbol,
    cornerLabel: profile.botRespectUnlocked ? 'Respect Éternel des 20 Bots' : undefined,
    shimmer,
  };
}

export const STREAK_BONUS_PIECES: { minDays: number; piece: PieceDef }[] = [
  {
    minDays: 30,
    piece: {
      id: 'streak:dame_eclipse',
      name: 'Dame Éclipse',
      symbol: '♕',
      visibility: 'private',
      moves: {
        rook: true,
        bishop: true,
        knight: false,
        king: false,
        pawn: false,
        maxRange: 0,
        canJump: false,
      },
      customMoves: '',
      powerType: 'shield',
      powers: 'Bouclier protecteur une fois par partie.',
      conditions: '',
      limits: 1,
      limitsText: '1 utilisation',
      texture: 'marble',
      light: '#fff1f2',
      dark: '#4c0519',
      description: 'Pièce bonus débloquée au 30e jour de série (Dame impériale).',
    },
  },
  {
    minDays: 60,
    piece: {
      id: 'streak:roi_fantome',
      name: 'Roi Fantôme',
      symbol: '♔',
      visibility: 'private',
      moves: {
        rook: false,
        bishop: false,
        knight: true,
        king: true,
        pawn: false,
        maxRange: 2,
        canJump: true,
      },
      customMoves: '',
      powerType: 'invisibility',
      powers: 'Peut devenir invisible pendant 2 tours.',
      conditions: '',
      limits: 1,
      limitsText: '1 utilisation',
      texture: 'metal',
      light: '#fefce8',
      dark: '#422006',
      description: 'Pièce bonus débloquée au 60e jour de série (Roi éternel).',
    },
  },
];

export const GOLD_100_MYTHIC_PIECE: PieceDef = {
  id: 'gold:etincelle',
  name: 'L’Étincelle',
  symbol: '✦',
  visibility: 'private',
  moves: {
    rook: true,
    bishop: true,
    knight: true,
    king: false,
    pawn: false,
    maxRange: 3,
    canJump: true,
  },
  customMoves: '',
  powerType: 'teleport',
  powers: 'Téléportation courte vers n’importe quelle case libre.',
  conditions: '',
  limits: 2,
  limitsText: '2 utilisations',
  texture: 'metal',
  light: '#fef3c7',
  dark: '#78350f',
  description: 'Pièce mythique choisie au palier des 100 Éclats d’or.',
};

export function getUnlockedGoldEffects(goldCoins: number): GoldEffectMilestone[] {
  const safe = Math.max(0, Math.trunc(goldCoins || 0));
  return GOLD_EFFECT_MILESTONES.filter((m) => safe >= m.coinsRequired);
}

export function getUnlockedBigGoldRewards(goldCoins: number): BigGoldReward[] {
  const safe = Math.max(0, Math.trunc(goldCoins || 0));
  return BIG_GOLD_REWARDS.filter((m) => safe >= m.coinsRequired);
}

export function getUnlockedEmblemSymbols(goldCoins: number): string[] {
  const safe = Math.max(0, Math.trunc(goldCoins || 0));
  return GOLD_EFFECT_MILESTONES.filter(
    (m) => m.category === 'emblem' && m.emblemSymbol && safe >= m.coinsRequired
  ).map((m) => m.emblemSymbol!);
}

export function getUnlockedConfettiColors(profile: Profile): string[] {
  const safe = Math.max(0, Math.trunc(profile.goldCoins || 0));
  return GOLD_EFFECT_MILESTONES.filter(
    (m) =>
      m.confettiColor &&
      safe >= m.coinsRequired &&
      isGoldEffectActive(profile, m.id)
  ).map((m) => m.confettiColor!);
}

export interface GoldSoundPacks {
  crystalMove?: boolean;
  bambooMove?: boolean;
  retroMove?: boolean;
  imperialCapture?: boolean;
  thunderCapture?: boolean;
  royalCheck?: boolean;
  bellCheck?: boolean;
  fanfareWin?: boolean;
  grandFinale?: boolean;
  powerArcane?: boolean;
  drawHarp?: boolean;
}

export function isGoldEffectActive(profile: Profile, effectId: string): boolean {
  const coins = profile.goldCoins || 0;
  const milestone =
    GOLD_EFFECT_MILESTONES.find((m) => m.id === effectId) ||
    BIG_GOLD_REWARDS.find((m) => m.id === effectId);
  if (!milestone || coins < milestone.coinsRequired) return false;
  if (Array.isArray(profile.disabledGoldEffects) && profile.disabledGoldEffects.includes(effectId)) {
    return false;
  }
  if (Array.isArray(profile.goldEffectIds) && !profile.goldEffectIds.includes(effectId)) {
    return false;
  }
  return true;
}

export function getGoldSoundPacks(profile: Profile): GoldSoundPacks {
  return {
    crystalMove: isGoldEffectActive(profile, 'sound_crystal_move'),
    bambooMove: isGoldEffectActive(profile, 'sound_bamboo_move'),
    retroMove: isGoldEffectActive(profile, 'sound_retro_move'),
    imperialCapture: isGoldEffectActive(profile, 'sound_imperial_capture'),
    thunderCapture: isGoldEffectActive(profile, 'sound_thunder_capture'),
    royalCheck: isGoldEffectActive(profile, 'sound_royal_check'),
    bellCheck: isGoldEffectActive(profile, 'sound_bell_check'),
    fanfareWin: isGoldEffectActive(profile, 'sound_fanfare_win'),
    grandFinale: isGoldEffectActive(profile, 'sound_grand_finale'),
    powerArcane: isGoldEffectActive(profile, 'sound_power_arcane'),
    drawHarp: isGoldEffectActive(profile, 'sound_draw_harp'),
  };
}

export function isUltraChestTitle(title?: string): boolean {
  if (!title) return false;
  return ULTRA_MYSTERY_TITLES.some((item) => item.title === title.trim());
}

export function getUnlockedGoldTitlesForProfile(profile: Profile): string[] {
  const coins = Math.max(0, Math.trunc(profile.goldCoins || 0));
  const titles: string[] = [];
  if (profile.botRebellionUnlocked) {
    titles.push('Briseur des 8 Bots');
  }
  if (profile.botRebellion16Unlocked) {
    titles.push('Dompteur des 16 Bots');
  }
  if (profile.botRespectUnlocked) {
    titles.push('Respect Éternel des Bots');
  }
  const maxTier = Math.floor(coins / 1000);
  const safeDisplayTiers = Math.min(maxTier, 500);
  for (let tier = 1; tier <= safeDisplayTiers; tier++) {
    titles.push(getTitleForThousandTier(tier, profile.gold1000Choice));
  }
  if (maxTier > safeDisplayTiers) {
    titles.push(getTitleForThousandTier(maxTier, profile.gold1000Choice));
  }
  if (coins >= 5000 && profile.customGoldTitle?.trim()) {
    titles.push(profile.customGoldTitle.trim());
  }
  return Array.from(new Set(titles));
}

export function getUnlockedUltraTitlesForProfile(profile: Profile): string[] {
  const ownedUltra = new Set(profile.ultraRewardIds || []);
  const titles: string[] = [];
  for (const item of ULTRA_MYSTERY_TITLES) {
    if (ownedUltra.has(item.rewardId)) {
      titles.push(item.title);
    }
  }
  return Array.from(new Set(titles));
}

export function getUnlockedTitlesForProfile(profile: Profile): string[] {
  return Array.from(
    new Set([
      ...getUnlockedGoldTitlesForProfile(profile),
      ...getUnlockedUltraTitlesForProfile(profile),
    ])
  );
}

export function resolveEquippedTitle(profile: Profile): string | undefined {
  if (profile.equippedTitle === '__none__') return undefined;
  const unlockedGold = getUnlockedGoldTitlesForProfile(profile);
  if (unlockedGold.length === 0) return undefined;
  if (profile.equippedTitle && unlockedGold.includes(profile.equippedTitle)) {
    return profile.equippedTitle;
  }
  return unlockedGold[0];
}

export function resolveEquippedUltraTitle(profile: Profile): string | undefined {
  if (profile.equippedUltraTitle === '__none__') return undefined;
  const unlockedUltra = getUnlockedUltraTitlesForProfile(profile);
  if (unlockedUltra.length === 0) return undefined;
  if (profile.equippedUltraTitle && unlockedUltra.includes(profile.equippedUltraTitle)) {
    return profile.equippedUltraTitle;
  }
  if (profile.equippedTitle && unlockedUltra.includes(profile.equippedTitle)) {
    return profile.equippedTitle;
  }
  return unlockedUltra[0];
}

export interface NewlyUnlockedGoldRewardItem {
  id: string;
  tier: 'small' | 'big' | 'title';
  coinsRequired: number;
  categoryLabel: string;
  label: string;
  description: string;
}

const SMALL_GOLD_CATEGORY_LABELS: Record<GoldEffectCategory, string> = {
  visual: 'Effet de plateau',
  sound: 'Effet sonore',
  victory: 'Effet de victoire',
  emblem: 'Emblème',
  battle_card: 'Carte de combat',
  piece: 'Pièce & finition',
  design: 'Design',
  variant: 'Variante',
};

const BIG_GOLD_CATEGORY_LABELS: Record<BigGoldCategory, string> = {
  piece: 'Pièce mythique',
  variant: 'Variante spéciale',
  board: 'Plateau prestige',
  battle_card: 'Carte de combat',
  design: 'Design prestige',
  sound_pack: 'Pack audio',
  prestige: 'Bonus spécial',
};

export function getNewlyUnlockedGoldRewards(
  prevCoins: number,
  nextCoins: number,
  gold1000Choice?: string
): NewlyUnlockedGoldRewardItem[] {
  const prev = Math.max(0, Math.trunc(prevCoins || 0));
  const next = Math.max(0, Math.trunc(nextCoins || 0));
  if (next <= prev) return [];

  const unlocked: NewlyUnlockedGoldRewardItem[] = [];

  for (const eff of GOLD_EFFECT_MILESTONES) {
    if (eff.coinsRequired > prev && eff.coinsRequired <= next) {
      unlocked.push({
        id: eff.id,
        tier: 'small',
        coinsRequired: eff.coinsRequired,
        categoryLabel: SMALL_GOLD_CATEGORY_LABELS[eff.category] || 'Récompense',
        label: eff.label,
        description: eff.description,
      });
    }
  }

  for (const big of BIG_GOLD_REWARDS) {
    if (big.coinsRequired > prev && big.coinsRequired <= next) {
      unlocked.push({
        id: big.id,
        tier: 'big',
        coinsRequired: big.coinsRequired,
        categoryLabel: BIG_GOLD_CATEGORY_LABELS[big.category] || 'Grande récompense',
        label: big.label,
        description: big.description,
      });
    }
  }

  const prevTier = Math.floor(prev / 1000);
  const nextTier = Math.floor(next / 1000);
  if (nextTier > prevTier) {
    const startTier = Math.max(prevTier + 1, nextTier - 19);
    for (let tier = startTier; tier <= nextTier; tier++) {
      const title = getTitleForThousandTier(tier, gold1000Choice);
      unlocked.push({
        id: `gold_title_${tier}`,
        tier: 'title',
        coinsRequired: tier * 1000,
        categoryLabel: 'Titre honorifique',
        label: `Titre « ${title} »`,
        description: 'Nouveau titre débloqué pour votre carte de combat et votre profil.',
      });
    }
  }

  return unlocked.sort((a, b) => a.coinsRequired - b.coinsRequired);
}

// ---------- Boîte Mystère Ultra (Quêtes Prodigieuses & Palier 100 000 Éclats) ----------
export const GOLD_100K_BOX_THRESHOLD = 100_000;

export const ULTRA_MYSTERY_PIECES: PieceDef[] = [
  {
    id: 'ultra:sovereign_pearl',
    name: 'Souveraine Nacrée',
    symbol: '🐚',
    visibility: 'private',
    moves: {
      rook: true,
      bishop: true,
      knight: true,
      king: false,
      pawn: false,
      maxRange: 4,
      canJump: true,
    },
    customMoves: 'Tour + Fou portée 4 + saut de Cavalier',
    powerType: 'shield',
    powers: 'Armure nacrée (2 utilisations) : protège une pièce contre une capture.',
    conditions: 'Exclusivité Boîte Mystère Ultra',
    limits: 2,
    limitsText: '2 boucliers',
    texture: 'marble',
    light: '#fdf4ff',
    dark: '#701a75',
    description: 'Pièce rarissime issue d’une Boîte Mystère Ultra : allie portée royale et bouclier nacré.',
  },
  {
    id: 'ultra:astralis',
    name: 'Astralis',
    symbol: '🌠',
    visibility: 'private',
    moves: {
      rook: false,
      bishop: true,
      knight: true,
      king: true,
      pawn: false,
      maxRange: 5,
      canJump: true,
    },
    customMoves: 'Diagonales portée 5 + saut de Cavalier + pas royal',
    powerType: 'teleport',
    powers: 'Saut astral (2 utilisations) : téléportation vers une case libre.',
    conditions: 'Exclusivité Boîte Mystère Ultra',
    limits: 2,
    limitsText: '2 téléportations',
    texture: 'metal',
    light: '#ecfeff',
    dark: '#0e7490',
    description: 'Pièce cosmique exclusive des Boîtes Mystères Ultra, dotée de téléportation astrale.',
  },
  {
    id: 'ultra:prism_archon',
    name: 'Archonte du Prisme',
    symbol: '🔮',
    visibility: 'private',
    moves: {
      rook: true,
      bishop: true,
      knight: false,
      king: true,
      pawn: false,
      maxRange: 4,
      canJump: false,
    },
    customMoves: 'Lignes et diagonales portée 4',
    powerType: 'duplicate',
    powers: 'Réfraction (1 utilisation) : duplique l’Archonte sur une case adjacente libre.',
    conditions: 'Exclusivité Boîte Mystère Ultra',
    limits: 1,
    limitsText: '1 duplication',
    texture: 'marble',
    light: '#f5f3ff',
    dark: '#5b21b6',
    description: 'Pièce prismatique capable de se dédoubler dans les parties décisives.',
  },
  {
    id: 'ultra:lunar_specter',
    name: 'Spectre Lunaire',
    symbol: '🌒',
    visibility: 'private',
    moves: {
      rook: true,
      bishop: false,
      knight: true,
      king: true,
      pawn: false,
      maxRange: 3,
      canJump: true,
    },
    customMoves: 'Lignes portée 3 + saut de Cavalier',
    powerType: 'invisibility',
    powers: 'Voile lunaire (2 utilisations) : dissimule la pièce pendant 2 tours.',
    conditions: 'Exclusivité Boîte Mystère Ultra',
    limits: 2,
    limitsText: '2 camouflages',
    texture: 'stone',
    light: '#f1f5f9',
    dark: '#1e293b',
    description: 'Chasseur furtif des Boîtes Mystères Ultra qui frappe depuis l’ombre.',
  },
  {
    id: 'ultra:solaris_vanguard',
    name: 'Avant-Garde Solaris',
    symbol: '🌞',
    visibility: 'private',
    moves: {
      rook: true,
      bishop: true,
      knight: false,
      king: true,
      pawn: false,
      maxRange: 0,
      canJump: false,
    },
    customMoves: 'Dame complète',
    powerType: 'transform',
    powers: 'Transmutation solaire (1 utilisation) : transforme une pièce alliée proche.',
    conditions: 'Exclusivité Boîte Mystère Ultra',
    limits: 1,
    limitsText: '1 transmutation',
    texture: 'metal',
    light: '#fffbeb',
    dark: '#b45309',
    description: 'Pièce solaire souveraine débloquée uniquement via une Boîte Mystère Ultra.',
  },
];

export const ULTRA_MYSTERY_TITLES: { rewardId: string; title: string; description: string }[] = [
  {
    rewardId: 'ultra_title_prodigieux',
    title: 'Prodigieux de Chess Lab',
    description: 'Titre rare obtenu en ouvrant une Boîte Mystère Ultra.',
  },
  {
    rewardId: 'ultra_title_nacre',
    title: 'Gardien du Nacre',
    description: 'Distinction nacrée réservée aux vainqueurs de défis impossibles.',
  },
  {
    rewardId: 'ultra_title_coffre',
    title: 'Souverain du Coffre Ultra',
    description: 'Symbole de prestige tiré au hasard dans une Boîte Mystère Ultra.',
  },
  {
    rewardId: 'ultra_title_impossibles',
    title: 'Maître des Quêtes Impossibles',
    description: 'Prouve votre sang-froid face aux quêtes les plus extrêmes.',
  },
  {
    rewardId: 'ultra_title_legende',
    title: 'Légende Nacrée',
    description: 'Titre lumineux exclusif des récompenses Ultra.',
  },
];

function makeUltraBoardConfig(opts: {
  id: string;
  name: string;
  texture: BoardTexture;
  light: string;
  dark: string;
  special: number[];
  specialEffectType: BoardConfig['specialEffectType'];
  specialEffect: string;
}): BoardConfig {
  const board = makeDefaultBoard(8, 8);
  board.id = opts.id;
  board.name = opts.name;
  board.visibility = 'private';
  board.texture = opts.texture;
  board.light = opts.light;
  board.dark = opts.dark;
  board.special = opts.special;
  board.specialEffectType = opts.specialEffectType;
  board.specialEffect = opts.specialEffect;
  return board;
}

export const ULTRA_MYSTERY_BOARDS: {
  rewardId: string;
  name: string;
  description: string;
  board: BoardConfig;
}[] = [
  {
    rewardId: 'ultra:board_nacre',
    name: 'Échiquier Nacre Impérial',
    description: 'Marbre irisé nacre et améthyste avec sanctuaire protecteur central.',
    board: makeUltraBoardConfig({
      id: 'ultra:board_nacre',
      name: 'Échiquier Nacre Impérial',
      texture: 'marble',
      light: '#fdf4ff',
      dark: '#7e5a8d',
      special: [27, 28, 35, 36],
      specialEffectType: 'shield',
      specialEffect: 'Sanctuaire nacré : protège la pièce qui contrôle le centre.',
    }),
  },
  {
    rewardId: 'ultra:board_aurora',
    name: 'Sanctuaire Aurore Boréale',
    description: 'Cases nocturnes boréales équipées de 4 portails de téléportation.',
    board: makeUltraBoardConfig({
      id: 'ultra:board_aurora',
      name: 'Sanctuaire Aurore Boréale',
      texture: 'night',
      light: '#ecfeff',
      dark: '#0f4c5c',
      special: [18, 21, 42, 45],
      specialEffectType: 'teleport',
      specialEffect: 'Portails boréaux aux 4 angles intérieurs.',
    }),
  },
  {
    rewardId: 'ultra:board_opal',
    name: 'Cour d’Opale Solaire',
    description: 'Échiquier nuit dorée aux cases d’élan solaire double action.',
    board: makeUltraBoardConfig({
      id: 'ultra:board_opal',
      name: 'Cour d’Opale Solaire',
      texture: 'gold_night',
      light: '#fff7ed',
      dark: '#9a3412',
      special: [27, 36],
      specialEffectType: 'double_action',
      specialEffect: 'Cases solaires : offrent une action bonus en plein duel.',
    }),
  },
  {
    rewardId: 'ultra:board_prisme',
    name: 'Prisme Astral',
    description: 'Marbre stellaire avec nexus de promotion rapide au centre.',
    board: makeUltraBoardConfig({
      id: 'ultra:board_prisme',
      name: 'Prisme Astral',
      texture: 'marble',
      light: '#f5f3ff',
      dark: '#4c1d95',
      special: [28, 35],
      specialEffectType: 'promote',
      specialEffect: 'Nexus astral : accélère la promotion des pièces.',
    }),
  },
];

export function getUnlockedUltraPieces(profile: Profile): PieceDef[] {
  const owned = new Set(profile.ultraRewardIds || []);
  return ULTRA_MYSTERY_PIECES.filter((piece) => owned.has(piece.id));
}

export function getUnlockedUltraBoards(profile: Profile): typeof ULTRA_MYSTERY_BOARDS {
  const owned = new Set(profile.ultraRewardIds || []);
  return ULTRA_MYSTERY_BOARDS.filter((item) => owned.has(item.rewardId));
}

export type UltraMysteryBoxRewardKind = 'gold' | 'piece' | 'title' | 'board';

export interface UltraMysteryBoxReward {
  kind: UltraMysteryBoxRewardKind;
  rewardId?: string;
  goldAmount?: number;
  piece?: PieceDef;
  title?: string;
  board?: BoardConfig;
  label: string;
  description: string;
}

export function rollUltraMysteryBoxReward(
  profile: Profile,
  rng: () => number = Math.random
): UltraMysteryBoxReward {
  const owned = new Set(profile.ultraRewardIds || []);
  const availablePieces = ULTRA_MYSTERY_PIECES.filter((p) => !owned.has(p.id));
  const availableTitles = ULTRA_MYSTERY_TITLES.filter((t) => !owned.has(t.rewardId));
  const availableBoards = ULTRA_MYSTERY_BOARDS.filter((b) => !owned.has(b.rewardId));

  const categories: UltraMysteryBoxRewardKind[] = ['gold'];
  if (availablePieces.length > 0) categories.push('piece');
  if (availableTitles.length > 0) categories.push('title');
  if (availableBoards.length > 0) categories.push('board');

  const safePick = <T,>(arr: T[]): T => {
    const idx = Math.min(arr.length - 1, Math.max(0, Math.floor(rng() * arr.length)));
    return arr[idx];
  };

  const chosenKind = safePick(categories);

  if (chosenKind === 'piece' && availablePieces.length > 0) {
    const piece = safePick(availablePieces);
    return {
      kind: 'piece',
      rewardId: piece.id,
      piece,
      label: `Pièce spéciale : ${piece.symbol} ${piece.name}`,
      description: piece.description,
    };
  }

  if (chosenKind === 'title' && availableTitles.length > 0) {
    const titleObj = safePick(availableTitles);
    return {
      kind: 'title',
      rewardId: titleObj.rewardId,
      title: titleObj.title,
      label: `Titre exclusif : « ${titleObj.title} »`,
      description: titleObj.description,
    };
  }

  if (chosenKind === 'board' && availableBoards.length > 0) {
    const boardObj = safePick(availableBoards);
    return {
      kind: 'board',
      rewardId: boardObj.rewardId,
      board: { ...boardObj.board },
      label: `Plateau spécial : ${boardObj.name}`,
      description: boardObj.description,
    };
  }

  const goldAmount = 100 + Math.min(86, Math.max(0, Math.floor(rng() * 87)));
  return {
    kind: 'gold',
    goldAmount,
    label: `+${goldAmount} Éclats d’or`,
    description: 'Trésor aléatoire (entre 100 et 186 éclats d’or) extrait de la Boîte Mystère Ultra !',
  };
}

export function rollSmallUltraMysteryBoxReward(
  profile: Profile,
  rng: () => number = Math.random
): UltraMysteryBoxReward {
  const owned = new Set(profile.ultraRewardIds || []);
  const availablePieces = ULTRA_MYSTERY_PIECES.filter((p) => !owned.has(p.id));
  const availableTitles = ULTRA_MYSTERY_TITLES.filter((t) => !owned.has(t.rewardId));
  const availableBoards = ULTRA_MYSTERY_BOARDS.filter((b) => !owned.has(b.rewardId));

  const safePick = <T,>(arr: T[]): T => {
    const idx = Math.min(arr.length - 1, Math.max(0, Math.floor(rng() * arr.length)));
    return arr[idx];
  };

  // Le petit coffre offre moins de récompenses : principalement 25 à 55 éclats (72 %),
  // ou une chance bonus (28 %) de tirer un objet Ultra exclusif s'il en reste.
  if (rng() < 0.28) {
    const itemKinds: Exclude<UltraMysteryBoxRewardKind, 'gold'>[] = [];
    if (availableTitles.length > 0) itemKinds.push('title');
    if (availableBoards.length > 0) itemKinds.push('board');
    if (availablePieces.length > 0) itemKinds.push('piece');

    if (itemKinds.length > 0) {
      const pickedKind = safePick(itemKinds);
      if (pickedKind === 'title' && availableTitles.length > 0) {
        const titleObj = safePick(availableTitles);
        return {
          kind: 'title',
          rewardId: titleObj.rewardId,
          title: titleObj.title,
          label: `Titre nacré : « ${titleObj.title} »`,
          description: titleObj.description,
        };
      }
      if (pickedKind === 'board' && availableBoards.length > 0) {
        const boardObj = safePick(availableBoards);
        return {
          kind: 'board',
          rewardId: boardObj.rewardId,
          board: { ...boardObj.board },
          label: `Plateau spécial : ${boardObj.name}`,
          description: boardObj.description,
        };
      }
      if (pickedKind === 'piece' && availablePieces.length > 0) {
        const piece = safePick(availablePieces);
        return {
          kind: 'piece',
          rewardId: piece.id,
          piece,
          label: `Pièce spéciale : ${piece.symbol} ${piece.name}`,
          description: piece.description,
        };
      }
    }
  }

  const goldAmount = 25 + Math.min(30, Math.max(0, Math.floor(rng() * 31)));
  return {
    kind: 'gold',
    goldAmount,
    label: `+${goldAmount} Éclats d’or`,
    description:
      'Cadeau d’installation (25 à 55 éclats d’or) offert dans le Petit Coffre Mystère Ultra !',
  };
}

