import { makeDefaultBoard, makeStandardSetup } from '../engine/chessEngine.ts';
import {
  getClosestAiLevelForEol,
  type AiDifficultyLevel,
  type GameRecord,
  type PlayerSide,
  type Variant,
} from '../types/chess.ts';
import { STARTER_PIECES } from './defaultVariants.ts';

const ENGAGEMENT_STORAGE_KEY = 'chesslab_engagement_v1';

export type DiscoveryQuestId =
  | 'first_game'
  | 'create_variant'
  | 'daily_win'
  | 'community_play';

export interface DiscoveryQuestMeta {
  id: DiscoveryQuestId;
  title: string;
  hint: string;
  rewardGold: number;
  actionLabel: string;
  targetAction: 'play' | 'create' | 'daily' | 'discover';
}

export const DISCOVERY_QUESTS: DiscoveryQuestMeta[] = [
  {
    id: 'first_game',
    title: 'Jouer votre première partie',
    hint: 'Contre l’ordi, un ami ou en face à face.',
    rewardGold: 2,
    actionLabel: 'Jouer',
    targetAction: 'play',
  },
  {
    id: 'create_variant',
    title: 'Créer une variante perso',
    hint: 'Essayez le mode Express en 3 étapes puis enregistrez.',
    rewardGold: 3,
    actionLabel: 'Créer',
    targetAction: 'create',
  },
  {
    id: 'daily_win',
    title: 'Réussir un Défi du jour',
    hint: 'Un petit défi différent chaque matin.',
    rewardGold: 3,
    actionLabel: 'Défi du jour',
    targetAction: 'daily',
  },
  {
    id: 'community_play',
    title: 'Tester la variante d’un autre joueur',
    hint: 'Piochez une création dans Découvrir et lancez une partie.',
    rewardGold: 3,
    actionLabel: 'Découvrir',
    targetAction: 'discover',
  },
];

export interface DailyChallengeProgress {
  completedDates: string[];
  streak: number;
  bestStreak: number;
  lastCompletedDate: string;
}

export interface ChaosRunState {
  active: boolean;
  stage: number; // 0, 1, 2
  variantIds: string[];
  stagesClearedTotal: number;
  fullRunsCleared: number;
  bestStageReached: number; // 0..3
  startedAt: string;
  winStreakDays?: number;
  bestWinStreakDays?: number;
  lastWinDate?: string;
}

export interface VariantRecordEntry {
  wins: number;
  games: number;
  currentStreak: number;
  bestStreak: number;
  highestBotLevel: number;
  fastestWinMoves?: number;
  lastPlayedAt: string;
}

export interface EngagementState {
  daily: DailyChallengeProgress;
  chaos: ChaosRunState;
  variantRecords: Record<string, VariantRecordEntry>;
  showHomeWidget: boolean;
  quests: Partial<Record<DiscoveryQuestId, boolean>>;
  hideQuestsCard: boolean;
}

export interface DailyChallengeSpec {
  dateKey: string;
  title: string;
  tagline: string;
  hint: string;
  variant: Variant;
  botLevel: AiDifficultyLevel;
  playerSide: PlayerSide;
  rewardGold: number;
}

export interface ChaosStageMeta {
  stageIndex: number;
  title: string;
  botLevel: AiDifficultyLevel;
  rewardGold: number;
  streakBonus?: number;
}

export const DAILY_REWARD_GOLD = 4;
export const CHAOS_STAGE2_REWARD_GOLD = 2;
export const CHAOS_FINAL_REWARD_GOLD = 5;

export function getLocalDateKey(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function getYesterdayDateKey(dateKey: string): string {
  const [y, m, d] = dateKey.split('-').map((n) => Number(n));
  if (!y || !m || !d) return '';
  const dt = new Date(y, m - 1, d);
  dt.setDate(dt.getDate() - 1);
  return getLocalDateKey(dt);
}

export function hashDateKey(dateKey: string): number {
  let hash = 2166136261;
  for (let i = 0; i < dateKey.length; i++) {
    hash ^= dateKey.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

export function createDefaultEngagementState(): EngagementState {
  return {
    daily: {
      completedDates: [],
      streak: 0,
      bestStreak: 0,
      lastCompletedDate: '',
    },
    chaos: {
      active: false,
      stage: 0,
      variantIds: [],
      stagesClearedTotal: 0,
      fullRunsCleared: 0,
      bestStageReached: 0,
      startedAt: '',
      winStreakDays: 0,
      bestWinStreakDays: 0,
      lastWinDate: '',
    },
    variantRecords: {},
    showHomeWidget: true,
    quests: {},
    hideQuestsCard: false,
  };
}

export function loadEngagementState(): EngagementState {
  try {
    const raw = localStorage.getItem(ENGAGEMENT_STORAGE_KEY);
    if (!raw) return createDefaultEngagementState();
    const parsed = JSON.parse(raw) as Partial<EngagementState>;
    const rawQuests =
      parsed.quests && typeof parsed.quests === 'object' ? parsed.quests : {};
    return {
      daily: {
        completedDates: Array.isArray(parsed.daily?.completedDates)
          ? parsed.daily!.completedDates.slice(-60)
          : [],
        streak: Math.max(0, Number(parsed.daily?.streak || 0)),
        bestStreak: Math.max(0, Number(parsed.daily?.bestStreak || 0)),
        lastCompletedDate: String(parsed.daily?.lastCompletedDate || ''),
      },
      chaos: {
        active: Boolean(parsed.chaos?.active),
        stage: Math.max(0, Math.min(2, Number(parsed.chaos?.stage || 0))),
        variantIds: Array.isArray(parsed.chaos?.variantIds)
          ? parsed.chaos!.variantIds.map(String).slice(0, 3)
          : [],
        stagesClearedTotal: Math.max(0, Number(parsed.chaos?.stagesClearedTotal || 0)),
        fullRunsCleared: Math.max(0, Number(parsed.chaos?.fullRunsCleared || 0)),
        bestStageReached: Math.max(0, Math.min(3, Number(parsed.chaos?.bestStageReached || 0))),
        startedAt: String(parsed.chaos?.startedAt || ''),
        winStreakDays: Math.max(0, Number(parsed.chaos?.winStreakDays || 0)),
        bestWinStreakDays: Math.max(0, Number(parsed.chaos?.bestWinStreakDays || 0)),
        lastWinDate: String(parsed.chaos?.lastWinDate || ''),
      },
      variantRecords:
        parsed.variantRecords && typeof parsed.variantRecords === 'object'
          ? (parsed.variantRecords as Record<string, VariantRecordEntry>)
          : {},
      showHomeWidget: parsed.showHomeWidget !== false,
      quests: {
        ...(rawQuests.first_game ? { first_game: true } : {}),
        ...(rawQuests.create_variant ? { create_variant: true } : {}),
        ...(rawQuests.daily_win ? { daily_win: true } : {}),
        ...(rawQuests.community_play ? { community_play: true } : {}),
      },
      hideQuestsCard: Boolean(parsed.hideQuestsCard),
    };
  } catch {
    return createDefaultEngagementState();
  }
}

export function saveEngagementState(next: EngagementState): void {
  try {
    localStorage.setItem(ENGAGEMENT_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // ignore storage quota errors
  }
}

export function isDailyChallengeDone(state: EngagementState, dateKey: string = getLocalDateKey()): boolean {
  return state.daily.completedDates.includes(dateKey);
}

export function completeDailyChallenge(
  current: EngagementState,
  dateKey: string = getLocalDateKey()
): { nextState: EngagementState; awardedGold: number; alreadyDone: boolean } {
  if (current.daily.completedDates.includes(dateKey)) {
    return { nextState: current, awardedGold: 0, alreadyDone: true };
  }
  const yesterday = getYesterdayDateKey(dateKey);
  const nextStreak =
    current.daily.lastCompletedDate === yesterday ? current.daily.streak + 1 : 1;
  const nextDates = [...current.daily.completedDates, dateKey].slice(-60);
  const nextState: EngagementState = {
    ...current,
    daily: {
      completedDates: nextDates,
      streak: nextStreak,
      bestStreak: Math.max(current.daily.bestStreak, nextStreak),
      lastCompletedDate: dateKey,
    },
  };
  saveEngagementState(nextState);
  return { nextState, awardedGold: DAILY_REWARD_GOLD, alreadyDone: false };
}

export function buildDailyChallenge(
  dateKey: string,
  playerEol: number
): DailyChallengeSpec {
  const hash = hashDateKey(dateKey);
  const templateIndex = hash % 6;
  const baseBot = getClosestAiLevelForEol(playerEol);
  const botLevel = Math.max(1, Math.min(20, baseBot + (hash % 2))) as AiDifficultyLevel;
  const playerSide: PlayerSide = hash % 3 === 0 ? 'black' : 'white';
  const starterCustom = STARTER_PIECES;

  if (templateIndex === 0) {
    const board = makeDefaultBoard(8, 8);
    board.rotation = 45;
    board.texture = 'marble';
    const setup = makeStandardSetup();
    setup[1] = 'piece_sentinel|black';
    setup[62] = 'piece_sentinel|white';
    return {
      dateKey,
      title: 'Échiquier en Losange (45°)',
      tagline: 'Tout le plateau pivote à 45 degrés, avec une Sentinelle de chaque côté.',
      hint: 'Les diagonales deviennent horizontales et verticales à l’écran — méfiez-vous des Fous.',
      botLevel,
      playerSide,
      rewardGold: DAILY_REWARD_GOLD,
      variant: {
        id: `daily_${dateKey}_tilted`,
        name: 'Défi du jour · Losange 45°',
        description: 'Échiquier incliné à 45° avec Sentinelles sur les flancs.',
        visibility: 'private',
        players: 2,
        difficulty: 'Moyenne',
        victoryType: 'checkmate_or_king',
        goal: 'Mettre le Roi adverse échec et mat.',
        actions: 1,
        duration: 8,
        incrementSec: 3,
        turnOrder: 'Blancs, Noirs',
        rules: 'Plateau incliné à 45° avec une Sentinelle à la place d’un Cavalier.',
        board,
        pieces: ['piece_sentinel'],
        customPieceDefs: starterCustom.filter((p) => p.id === 'piece_sentinel'),
        setup,
        createdAt: `${dateKey}T00:00:00.000Z`,
        creatorId: 'daily_challenge',
        creator: 'Défi du jour',
        games: 0,
        commentsEnabled: false,
      },
    };
  }

  if (templateIndex === 1) {
    const board = makeDefaultBoard(8, 8);
    board.texture = 'stone';
    board.special = [27, 28, 35, 36];
    board.specialEffectType = 'king_hill';
    board.specialEffect = 'Si votre Roi atteint une des 4 cases centrales ✦, vous gagnez tout de suite.';
    board.blocked = [18, 21, 42, 45];
    return {
      dateKey,
      title: 'Assaut de la Colline',
      tagline: 'Quatre piliers bloquent le passage, mais le centre donne la victoire immédiate.',
      hint: 'Faites monter votre Roi sous bonne garde ou matez pendant que l’ordi défend le centre.',
      botLevel,
      playerSide,
      rewardGold: DAILY_REWARD_GOLD,
      variant: {
        id: `daily_${dateKey}_hill`,
        name: 'Défi du jour · Assaut de la Colline',
        description: 'Roi de la colline avec piliers centraux.',
        visibility: 'private',
        players: 2,
        difficulty: 'Moyenne',
        victoryType: 'king_of_hill',
        goal: 'Atteindre une des 4 cases centrales ✦ avec votre Roi ou mater.',
        actions: 1,
        duration: 8,
        incrementSec: 2,
        turnOrder: 'Blancs, Noirs',
        rules: 'Les 4 cases centrales ✦ offrent la victoire au Roi qui s’y pose.',
        board,
        pieces: [],
        setup: makeStandardSetup(),
        createdAt: `${dateKey}T00:00:00.000Z`,
        creatorId: 'daily_challenge',
        creator: 'Défi du jour',
        games: 0,
        commentsEnabled: false,
      },
    };
  }

  if (templateIndex === 2) {
    const board = makeDefaultBoard(6, 6);
    board.texture = 'wood';
    const setup: Record<number, string> = {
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
    return {
      dateKey,
      title: 'Duel Express 6×6',
      tagline: 'Moins d’espace, du contact dès le deuxième coup et une pendule nerveuse.',
      hint: 'Ne laissez pas votre Dame sans défense : sur 6×6, la moindre erreur coûte cher.',
      botLevel,
      playerSide,
      rewardGold: DAILY_REWARD_GOLD,
      variant: {
        id: `daily_${dateKey}_sprint6`,
        name: 'Défi du jour · Duel Express 6×6',
        description: 'Partie nerveuse sur un échiquier 6×6.',
        visibility: 'private',
        players: 2,
        difficulty: 'Simple',
        victoryType: 'checkmate_or_king',
        goal: 'Mettre le Roi adverse échec et mat.',
        actions: 1,
        duration: 5,
        incrementSec: 2,
        turnOrder: 'Blancs, Noirs',
        rules: 'Format 6×6 rapide sans cases inutiles.',
        board,
        pieces: [],
        setup,
        createdAt: `${dateKey}T00:00:00.000Z`,
        creatorId: 'daily_challenge',
        creator: 'Défi du jour',
        games: 0,
        commentsEnabled: false,
      },
    };
  }

  if (templateIndex === 3) {
    const board = makeDefaultBoard(8, 8);
    board.texture = 'night';
    board.special = [27, 28, 35, 36];
    board.specialEffectType = 'teleport';
    board.specialEffect = 'Les 4 portails centraux ✦ téléportent la pièce vers une autre case ✦ libre.';
    const setup = makeStandardSetup();
    setup[3] = 'piece_chrono|black';
    setup[59] = 'piece_chrono|white';
    return {
      dateKey,
      title: 'Portails du Chronomage',
      tagline: 'Deux Chronomages remplacent les Dames et le centre devient un carrefour de téléportation.',
      hint: 'Guettez les cases ✦ : une pièce qui y entre peut réapparaître de l’autre côté.',
      botLevel,
      playerSide,
      rewardGold: DAILY_REWARD_GOLD,
      variant: {
        id: `daily_${dateKey}_portals`,
        name: 'Défi du jour · Portails du Chronomage',
        description: 'Les Dames cèdent leur place aux Chronomages autour de 4 portails centraux.',
        visibility: 'private',
        players: 2,
        difficulty: 'Complexe',
        victoryType: 'checkmate_or_king',
        goal: 'Mettre le Roi adverse échec et mat.',
        actions: 1,
        duration: 10,
        incrementSec: 2,
        turnOrder: 'Blancs, Noirs',
        rules: '4 portails ✦ au centre · Chronomages à la place des Dames.',
        board,
        pieces: ['piece_chrono'],
        customPieceDefs: starterCustom.filter((p) => p.id === 'piece_chrono'),
        setup,
        createdAt: `${dateKey}T00:00:00.000Z`,
        creatorId: 'daily_challenge',
        creator: 'Défi du jour',
        games: 0,
        commentsEnabled: false,
      },
    };
  }

  if (templateIndex === 4) {
    const board = makeDefaultBoard(8, 8);
    board.texture = 'metal';
    board.special = [19, 20, 43, 44];
    board.specialEffectType = 'shield';
    board.specialEffect = 'Toute pièce arrêtée sur une case ✦ gagne un bouclier temporaire.';
    const setup = makeStandardSetup();
    setup[1] = 'piece_sentinel|black';
    setup[6] = 'piece_sentinel|black';
    setup[57] = 'piece_sentinel|white';
    setup[62] = 'piece_sentinel|white';
    return {
      dateKey,
      title: 'Bastions d’Acier',
      tagline: 'Quatre avant-postes protègent vos pièces, épaulés par les Sentinelles.',
      hint: 'Occupez les cases ✦ tôt pour verrouiller les lignes d’attaque.',
      botLevel,
      playerSide,
      rewardGold: DAILY_REWARD_GOLD,
      variant: {
        id: `daily_${dateKey}_bastions`,
        name: 'Défi du jour · Bastions d’Acier',
        description: '4 avant-postes bouclier + Sentinelles sur les flancs.',
        visibility: 'private',
        players: 2,
        difficulty: 'Moyenne',
        victoryType: 'checkmate_or_king',
        goal: 'Mettre le Roi adverse échec et mat.',
        actions: 1,
        duration: 10,
        incrementSec: 0,
        turnOrder: 'Blancs, Noirs',
        rules: 'Cases spéciales ✦ = bouclier pour la pièce qui s’y arrête.',
        board,
        pieces: ['piece_sentinel'],
        customPieceDefs: starterCustom.filter((p) => p.id === 'piece_sentinel'),
        setup,
        createdAt: `${dateKey}T00:00:00.000Z`,
        creatorId: 'daily_challenge',
        creator: 'Défi du jour',
        games: 0,
        commentsEnabled: false,
      },
    };
  }

  // templateIndex === 5: Capture race on 7x7
  const board = makeDefaultBoard(7, 7);
  board.texture = 'wood';
  const setup: Record<number, string> = {
    0: 'builtin:R|black',
    1: 'builtin:N|black',
    2: 'builtin:B|black',
    3: 'builtin:K|black',
    4: 'builtin:Q|black',
    5: 'builtin:N|black',
    6: 'builtin:R|black',
    7: 'builtin:P|black',
    8: 'builtin:P|black',
    9: 'builtin:P|black',
    10: 'builtin:P|black',
    11: 'builtin:P|black',
    12: 'builtin:P|black',
    13: 'builtin:P|black',
    35: 'builtin:P|white',
    36: 'builtin:P|white',
    37: 'builtin:P|white',
    38: 'builtin:P|white',
    39: 'builtin:P|white',
    40: 'builtin:P|white',
    41: 'builtin:P|white',
    42: 'builtin:R|white',
    43: 'builtin:N|white',
    44: 'builtin:Q|white',
    45: 'builtin:K|white',
    46: 'builtin:B|white',
    47: 'builtin:N|white',
    48: 'builtin:R|white',
  };
  return {
    dateKey,
    title: 'Chasse aux 5 Prises',
    tagline: 'Plateau 7×7 : le premier camp qui capture 5 pièces gagne la partie.',
    hint: 'Chaque pion compte double ici — faites des échanges favorables, pas des cadeaux.',
    botLevel,
    playerSide,
    rewardGold: DAILY_REWARD_GOLD,
    variant: {
      id: `daily_${dateKey}_capture5`,
      name: 'Défi du jour · Chasse aux 5 Prises',
      description: 'Objectif 5 captures sur un échiquier 7×7.',
      visibility: 'private',
      players: 2,
      difficulty: 'Simple',
      victoryType: 'capture_count',
      captureTarget: 5,
      goal: 'Capturer 5 pièces adverses avant l’adversaire (ou mater).',
      actions: 1,
      duration: 6,
      incrementSec: 2,
      turnOrder: 'Blancs, Noirs',
      rules: 'Victoire à 5 captures ou par échec et mat.',
      board,
      pieces: [],
      setup,
      createdAt: `${dateKey}T00:00:00.000Z`,
      creatorId: 'daily_challenge',
      creator: 'Défi du jour',
      games: 0,
      commentsEnabled: false,
    },
  };
}

export function createChaosRunVariants(
  availableVariants: Variant[],
  seed: number = Date.now()
): string[] {
  const twoPlayerPool = availableVariants.filter((v) => (v.players || 2) === 2);
  const pool = twoPlayerPool.length >= 3 ? twoPlayerPool : availableVariants;
  if (pool.length === 0) return [];
  const copy = [...pool];
  // Deterministic-friendly Fisher-Yates using simple LCG from seed
  let state = (seed >>> 0) || 1337;
  for (let i = copy.length - 1; i > 0; i--) {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    const j = state % (i + 1);
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  const picked = copy.slice(0, 3).map((v) => v.id);
  while (picked.length < 3 && pool.length > 0) {
    picked.push(pool[picked.length % pool.length].id);
  }
  return picked;
}

export function getActiveChaosWinStreakDays(
  chaos: ChaosRunState,
  dateKey: string = getLocalDateKey()
): number {
  const rawStreak = Math.max(0, Math.trunc(chaos.winStreakDays || 0));
  const lastWin = (chaos.lastWinDate || '').trim();
  if (rawStreak <= 0 || !lastWin) return 0;
  if (lastWin === dateKey || lastWin === getYesterdayDateKey(dateKey)) {
    return rawStreak;
  }
  // Si la date système a reculé légèrement, conserver la série existante
  if (lastWin > dateKey) {
    return rawStreak;
  }
  return 0;
}

export function getChaosStageDifficultyBonus(
  stageIndex: number,
  streakDays: number
): number {
  const safeStreak = Math.max(0, Math.trunc(streakDays || 0));
  if (safeStreak <= 0) return 0;
  const clampedStage = Math.max(0, Math.min(2, stageIndex));
  // Progression très douce : chaque jour de série ajoute +1 niveau sur une manche de plus,
  // soit +1/3 de niveau en moyenne par jour, plafonné à +4.
  return Math.min(4, Math.floor((safeStreak + clampedStage) / 3));
}

export function getChaosStageMeta(
  stageIndex: number,
  recommendedBotLevel: AiDifficultyLevel,
  streakDays: number = 0
): ChaosStageMeta {
  const clamped = Math.max(0, Math.min(2, stageIndex));
  const streakBonus = getChaosStageDifficultyBonus(clamped, streakDays);
  if (clamped === 0) {
    return {
      stageIndex: 0,
      title: 'Manche 1 · Échauffement',
      botLevel: Math.min(20, Math.max(1, recommendedBotLevel - 1 + streakBonus)) as AiDifficultyLevel,
      rewardGold: 0,
      streakBonus,
    };
  }
  if (clamped === 1) {
    return {
      stageIndex: 1,
      title: 'Manche 2 · Montée en tension',
      botLevel: Math.min(20, recommendedBotLevel + streakBonus) as AiDifficultyLevel,
      rewardGold: CHAOS_STAGE2_REWARD_GOLD,
      streakBonus,
    };
  }
  return {
    stageIndex: 2,
    title: 'Manche 3 · Boss du Chaos',
    botLevel: Math.min(20, recommendedBotLevel + 2 + streakBonus) as AiDifficultyLevel,
    rewardGold: CHAOS_FINAL_REWARD_GOLD,
    streakBonus,
  };
}

export function startNewChaosRun(
  current: EngagementState,
  availableVariants: Variant[],
  seed: number = Date.now()
): EngagementState {
  const variantIds = createChaosRunVariants(availableVariants, seed);
  const nextState: EngagementState = {
    ...current,
    chaos: {
      ...current.chaos,
      active: variantIds.length > 0,
      stage: 0,
      variantIds,
      startedAt: new Date().toISOString(),
    },
  };
  saveEngagementState(nextState);
  return nextState;
}

export function advanceChaosRun(
  current: EngagementState,
  won: boolean,
  dateKey: string = getLocalDateKey()
): {
  nextState: EngagementState;
  awardedGold: number;
  clearedFullRun: boolean;
  endedByLoss: boolean;
  clearedStageNumber: number;
  winStreakDays: number;
} {
  const activeStreak = getActiveChaosWinStreakDays(current.chaos, dateKey);
  if (!current.chaos.active) {
    return {
      nextState: current,
      awardedGold: 0,
      clearedFullRun: false,
      endedByLoss: false,
      clearedStageNumber: 0,
      winStreakDays: activeStreak,
    };
  }

  const stage = Math.max(0, Math.min(2, current.chaos.stage));
  if (!won) {
    const nextState: EngagementState = {
      ...current,
      chaos: {
        ...current.chaos,
        active: false,
        stage: 0,
      },
    };
    saveEngagementState(nextState);
    return {
      nextState,
      awardedGold: 0,
      clearedFullRun: false,
      endedByLoss: true,
      clearedStageNumber: 0,
      winStreakDays: activeStreak,
    };
  }

  const clearedStageNumber = stage + 1;
  const isFinal = stage >= 2;
  const awardedGold =
    stage === 1
      ? CHAOS_STAGE2_REWARD_GOLD
      : stage === 2
        ? CHAOS_FINAL_REWARD_GOLD
        : 0;

  let nextWinStreak = activeStreak;
  let nextLastWinDate = current.chaos.lastWinDate || '';
  let nextBestWinStreak = current.chaos.bestWinStreakDays || 0;
  if (isFinal) {
    const yesterday = getYesterdayDateKey(dateKey);
    if (nextLastWinDate === dateKey) {
      nextWinStreak = Math.max(1, activeStreak);
    } else if (nextLastWinDate === yesterday) {
      nextWinStreak = activeStreak + 1;
    } else {
      nextWinStreak = 1;
    }
    nextLastWinDate = dateKey;
    nextBestWinStreak = Math.max(nextBestWinStreak, nextWinStreak);
  }

  const nextState: EngagementState = {
    ...current,
    chaos: {
      ...current.chaos,
      active: !isFinal,
      stage: isFinal ? 0 : stage + 1,
      variantIds: isFinal ? [] : current.chaos.variantIds,
      stagesClearedTotal: current.chaos.stagesClearedTotal + 1,
      fullRunsCleared: current.chaos.fullRunsCleared + (isFinal ? 1 : 0),
      bestStageReached: Math.max(current.chaos.bestStageReached, clearedStageNumber),
      winStreakDays: nextWinStreak,
      bestWinStreakDays: nextBestWinStreak,
      lastWinDate: nextLastWinDate,
    },
  };
  saveEngagementState(nextState);
  return {
    nextState,
    awardedGold,
    clearedFullRun: isFinal,
    endedByLoss: false,
    clearedStageNumber,
    winStreakDays: nextWinStreak,
  };
}

export function recordVariantMatchOutcome(
  current: EngagementState,
  variantId: string,
  outcome: {
    result: 'win' | 'loss' | 'draw' | 'saved';
    movesCount?: number;
    aiLevel?: AiDifficultyLevel;
  }
): EngagementState {
  if (!variantId || outcome.result === 'saved') return current;
  const prev = current.variantRecords[variantId] || {
    wins: 0,
    games: 0,
    currentStreak: 0,
    bestStreak: 0,
    highestBotLevel: 0,
    lastPlayedAt: '',
  };
  const won = outcome.result === 'win';
  const nextCurrentStreak = won ? prev.currentStreak + 1 : 0;
  const nextMoves =
    won && typeof outcome.movesCount === 'number' && outcome.movesCount > 0
      ? typeof prev.fastestWinMoves === 'number'
        ? Math.min(prev.fastestWinMoves, outcome.movesCount)
        : outcome.movesCount
      : prev.fastestWinMoves;
  const nextBot =
    won && typeof outcome.aiLevel === 'number'
      ? Math.max(prev.highestBotLevel, outcome.aiLevel)
      : prev.highestBotLevel;

  const nextState: EngagementState = {
    ...current,
    variantRecords: {
      ...current.variantRecords,
      [variantId]: {
        wins: prev.wins + (won ? 1 : 0),
        games: prev.games + 1,
        currentStreak: nextCurrentStreak,
        bestStreak: Math.max(prev.bestStreak, nextCurrentStreak),
        highestBotLevel: nextBot,
        ...(typeof nextMoves === 'number' ? { fastestWinMoves: nextMoves } : {}),
        lastPlayedAt: new Date().toISOString(),
      },
    },
  };
  saveEngagementState(nextState);
  return nextState;
}

export function setHomeWidgetVisibility(
  current: EngagementState,
  visible: boolean
): EngagementState {
  const nextState: EngagementState = {
    ...current,
    showHomeWidget: visible,
  };
  saveEngagementState(nextState);
  return nextState;
}

export function setQuestsCardVisibility(
  current: EngagementState,
  visible: boolean
): EngagementState {
  const nextState: EngagementState = {
    ...current,
    hideQuestsCard: !visible,
  };
  saveEngagementState(nextState);
  return nextState;
}

export function evaluateDiscoveryQuests(
  current: EngagementState,
  ctx: {
    playerId: string;
    playerNickname?: string;
    gamesPlayed: number;
    history: GameRecord[];
    variants: Variant[];
    dailyCompletedDates?: string[];
  },
  options?: { persist?: boolean }
): {
  nextState: EngagementState;
  newlyCompleted: DiscoveryQuestMeta[];
  awardedGold: number;
  changed: boolean;
} {
  const playedMatchRecords = ctx.history.filter(
    (g) => g.mode !== 'analysis' && g.type !== 'Variante créée'
  );
  const completedSet: Record<DiscoveryQuestId, boolean> = {
    first_game:
      Boolean(current.quests?.first_game) ||
      ctx.gamesPlayed > 0 ||
      playedMatchRecords.length > 0,
    create_variant:
      Boolean(current.quests?.create_variant) ||
      ctx.history.some((g) => g.type === 'Variante créée') ||
      ctx.variants.some(
        (v) =>
          Boolean(ctx.playerId) &&
          v.creatorId === ctx.playerId &&
          !v.id.startsWith('daily_') &&
          !v.id.startsWith('var_gold_') &&
          !v.id.startsWith('gold_var_') &&
          !v.id.startsWith('secret_') &&
          !v.id.startsWith('var_classic') &&
          !v.id.startsWith('var_chaos') &&
          !v.id.startsWith('var_mini') &&
          !v.id.startsWith('var_forteresse')
      ),
    daily_win:
      Boolean(current.quests?.daily_win) ||
      current.daily.completedDates.length > 0 ||
      (ctx.dailyCompletedDates?.length || 0) > 0,
    community_play:
      Boolean(current.quests?.community_play) ||
      playedMatchRecords.some((g) => {
        if (!g.variantId || g.variantId === 'var_classic_8x8' || g.variantId.startsWith('daily_')) {
          return false;
        }
        const matchedVar = ctx.variants.find((v) => v.id === g.variantId);
        if (matchedVar) {
          return (
            matchedVar.creatorId !== ctx.playerId &&
            matchedVar.id !== 'var_classic_8x8' &&
            matchedVar.id !== 'var_mini_6x6'
          );
        }
        const creator = (g.creatorName || '').trim();
        return creator !== '' && creator !== (ctx.playerNickname || '').trim() && creator !== 'Chess Lab';
      }),
  };

  const newlyCompleted: DiscoveryQuestMeta[] = [];
  let awardedGold = 0;

  for (const quest of DISCOVERY_QUESTS) {
    if (completedSet[quest.id] && !current.quests?.[quest.id]) {
      newlyCompleted.push(quest);
      awardedGold += quest.rewardGold;
    }
  }

  if (newlyCompleted.length === 0) {
    return {
      nextState: current,
      newlyCompleted: [],
      awardedGold: 0,
      changed: false,
    };
  }

  const nextState: EngagementState = {
    ...current,
    quests: {
      ...current.quests,
      ...(completedSet.first_game ? { first_game: true } : {}),
      ...(completedSet.create_variant ? { create_variant: true } : {}),
      ...(completedSet.daily_win ? { daily_win: true } : {}),
      ...(completedSet.community_play ? { community_play: true } : {}),
    },
  };
  if (options?.persist !== false) {
    saveEngagementState(nextState);
  }
  return {
    nextState,
    newlyCompleted,
    awardedGold,
    changed: true,
  };
}

