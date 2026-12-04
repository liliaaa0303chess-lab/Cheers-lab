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
  attemptedDates?: string[];
  startedDates?: string[];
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
  lastRunDate?: string;
  completedDates?: string[];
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

export type DailyQuestTier = 'simple' | 'medium' | 'extreme' | 'ultra';
export type DailyQuestRewardKind = 'gold' | 'ultra_box';
export type DailyQuestTargetAction = 'play' | 'create' | 'daily' | 'chaos' | 'discover';

export interface DailyQuestStats {
  gamesPlayed: number;
  wins: number;
  captures: number;
  checks: number;
  rankedGames: number;
  rankedWins: number;
  aiWinsLevel8Plus: number;
  aiWinsLevel10Plus: number;
  aiWinsLevel10NoUndo: number;
  aiWinsLevel12Plus: number;
  aiWinsLevel13Plus: number;
  aiWinsLevel15NoUndo: number;
  aiWinsLevel17NoUndo: number;
  fastWins25: number;
  noUndoWins: number;
  dailyChallengeWins: number;
  chaosStagesWon: number;
  chaosFullRuns: number;
  communityGames: number;
  variantsCreated: number;
  distinctVariantIds: string[];
}

export type DailyQuestMetric =
  | 'gamesPlayed'
  | 'wins'
  | 'captures'
  | 'checks'
  | 'rankedGames'
  | 'rankedWins'
  | 'aiWinsLevel8Plus'
  | 'aiWinsLevel10Plus'
  | 'aiWinsLevel10NoUndo'
  | 'aiWinsLevel12Plus'
  | 'aiWinsLevel13Plus'
  | 'aiWinsLevel15NoUndo'
  | 'aiWinsLevel17NoUndo'
  | 'fastWins25'
  | 'noUndoWins'
  | 'dailyChallengeWins'
  | 'chaosStagesWon'
  | 'chaosFullRuns'
  | 'communityGames'
  | 'variantsCreated'
  | 'distinctVariantsCount';

export interface DailyQuestTemplate {
  id: string;
  tier: DailyQuestTier;
  title: string;
  hint: string;
  metric: DailyQuestMetric;
  target: number;
  rewardGold: number;
  actionLabel: string;
  targetAction: DailyQuestTargetAction;
}

export interface DailyQuestInstance {
  id: string;
  tier: DailyQuestTier;
  title: string;
  hint: string;
  metric: DailyQuestMetric;
  target: number;
  progress: number;
  rewardGold: number;
  rewardKind: DailyQuestRewardKind;
  rewardBoxCount?: number;
  completed: boolean;
  actionLabel: string;
  targetAction: DailyQuestTargetAction;
}

export interface DailyQuestsDayState {
  dateKey: string;
  revealed: boolean;
  revealedQuestIds?: string[];
  quests: DailyQuestInstance[];
  stats: DailyQuestStats;
}

export interface WeeklyQuestWeekState {
  weekKey: string;
  revealed: boolean;
  quest: DailyQuestInstance;
  stats: DailyQuestStats;
}

export interface WinStreakState {
  count: number;
  best: number;
  totalBonusGold: number;
}

export const WIN_STREAK_MILESTONE = 3;

export const DAILY_QUEST_COUNT = 5;
export const DAILY_QUEST_TIER_WEIGHTS = {
  simple: 0.93,
  medium: 0.05,
  extreme: 0.015,
  ultra: 0.005,
} as const;
export const DAILY_QUEST_REWARD_BY_TIER: Record<DailyQuestTier, 1 | 18 | 62 | 186> = {
  simple: 1,
  medium: 18,
  extreme: 62,
  ultra: 186,
};
export const WEEKLY_QUEST_REWARD_BY_TIER: Record<DailyQuestTier, 3 | 36 | 100 | 372> = {
  simple: 3,
  medium: 36,
  extreme: 100,
  ultra: 372,
};
export const WEEKLY_QUEST_ULTRA_BOX_COUNT = 3;

export interface EngagementState {
  daily: DailyChallengeProgress;
  chaos: ChaosRunState;
  variantRecords: Record<string, VariantRecordEntry>;
  showHomeWidget: boolean;
  quests: Partial<Record<DiscoveryQuestId, boolean>>;
  hideQuestsCard: boolean;
  dailyQuests?: DailyQuestsDayState;
  weeklyQuest?: WeeklyQuestWeekState;
  hideDailyQuestsCard?: boolean;
  recentDailyQuestIds?: string[];
  recentWeeklyQuestIds?: string[];
  pendingUltraBoxes?: number;
  ultraBoxesOpened?: number;
  ultra100kBoxAwarded?: boolean;
  pendingSmallUltraBoxes?: number;
  smallUltraBoxesOpened?: number;
  installSmallUltraBoxAwarded?: boolean;
  winStreak?: WinStreakState;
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

/** Retourne la clé YYYY-MM-DD du lundi de la semaine en cours (réinitialisation hebdomadaire chaque lundi). */
export function getLocalWeekMondayKey(dateOrKey: Date | string = new Date()): string {
  let dt: Date;
  if (typeof dateOrKey === 'string') {
    const [y, m, d] = dateOrKey.split('-').map((n) => Number(n));
    dt = y && m && d ? new Date(y, m - 1, d) : new Date();
  } else {
    dt = new Date(dateOrKey.getFullYear(), dateOrKey.getMonth(), dateOrKey.getDate());
  }
  const daysSinceMonday = (dt.getDay() + 6) % 7;
  dt.setDate(dt.getDate() - daysSinceMonday);
  return getLocalDateKey(dt);
}

export function getDaysUntilMondayReset(dateKey: string = getLocalDateKey()): number {
  const [y, m, d] = dateKey.split('-').map((n) => Number(n));
  const dt = y && m && d ? new Date(y, m - 1, d) : new Date();
  const daysSinceMonday = (dt.getDay() + 6) % 7;
  return 7 - daysSinceMonday;
}

export function hashDateKey(dateKey: string): number {
  let hash = 2166136261;
  for (let i = 0; i < dateKey.length; i++) {
    hash ^= dateKey.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

export function createEmptyDailyQuestStats(): DailyQuestStats {
  return {
    gamesPlayed: 0,
    wins: 0,
    captures: 0,
    checks: 0,
    rankedGames: 0,
    rankedWins: 0,
    aiWinsLevel8Plus: 0,
    aiWinsLevel10Plus: 0,
    aiWinsLevel10NoUndo: 0,
    aiWinsLevel12Plus: 0,
    aiWinsLevel13Plus: 0,
    aiWinsLevel15NoUndo: 0,
    aiWinsLevel17NoUndo: 0,
    fastWins25: 0,
    noUndoWins: 0,
    dailyChallengeWins: 0,
    chaosStagesWon: 0,
    chaosFullRuns: 0,
    communityGames: 0,
    variantsCreated: 0,
    distinctVariantIds: [],
  };
}

export const DAILY_QUEST_TEMPLATES: DailyQuestTemplate[] = [
  // Commun — Très simple (1 éclat · 93%)
  {
    id: 'dq_s_play_1',
    tier: 'simple',
    title: 'Jouer 1 partie aujourd’hui',
    hint: 'Contre l’IA, un ami ou en face à face.',
    metric: 'gamesPlayed',
    target: 1,
    rewardGold: 1,
    actionLabel: 'Jouer',
    targetAction: 'play',
  },
  {
    id: 'dq_s_play_2',
    tier: 'simple',
    title: 'Disputer 2 parties',
    hint: 'Enchaînez deux parties dans la journée.',
    metric: 'gamesPlayed',
    target: 2,
    rewardGold: 1,
    actionLabel: 'Jouer',
    targetAction: 'play',
  },
  {
    id: 'dq_s_win_1',
    tier: 'simple',
    title: 'Remporter 1 victoire',
    hint: 'Gagnez une partie dans le mode de votre choix.',
    metric: 'wins',
    target: 1,
    rewardGold: 1,
    actionLabel: 'Jouer',
    targetAction: 'play',
  },
  {
    id: 'dq_s_captures_4',
    tier: 'simple',
    title: 'Capturer 4 pièces',
    hint: 'Prenez 4 pièces adverses aujourd’hui.',
    metric: 'captures',
    target: 4,
    rewardGold: 1,
    actionLabel: 'Jouer',
    targetAction: 'play',
  },
  {
    id: 'dq_s_captures_6',
    tier: 'simple',
    title: 'Capturer 6 pièces',
    hint: 'Cumulez 6 prises sur vos parties du jour.',
    metric: 'captures',
    target: 6,
    rewardGold: 1,
    actionLabel: 'Jouer',
    targetAction: 'play',
  },
  {
    id: 'dq_s_checks_2',
    tier: 'simple',
    title: 'Donner 2 échecs au roi',
    hint: 'Mettez le roi adverse sous pression à 2 reprises.',
    metric: 'checks',
    target: 2,
    rewardGold: 1,
    actionLabel: 'Jouer',
    targetAction: 'play',
  },
  {
    id: 'dq_s_checks_4',
    tier: 'simple',
    title: 'Donner 4 échecs au roi',
    hint: 'Attaquez directement le roi adverse 4 fois.',
    metric: 'checks',
    target: 4,
    rewardGold: 1,
    actionLabel: 'Jouer',
    targetAction: 'play',
  },
  {
    id: 'dq_s_ranked_1',
    tier: 'simple',
    title: 'Jouer 1 partie classée ÉOL',
    hint: 'Disputez une rencontre avec classement ÉOL actif.',
    metric: 'rankedGames',
    target: 1,
    rewardGold: 1,
    actionLabel: 'Classé',
    targetAction: 'play',
  },
  {
    id: 'dq_s_community_1',
    tier: 'simple',
    title: 'Tester 1 variante communautaire',
    hint: 'Jouez une création d’un autre joueur.',
    metric: 'communityGames',
    target: 1,
    rewardGold: 1,
    actionLabel: 'Découvrir',
    targetAction: 'discover',
  },
  {
    id: 'dq_s_variant_1',
    tier: 'simple',
    title: 'Créer 1 nouvelle variante',
    hint: 'Enregistrez une variante perso dans l’atelier.',
    metric: 'variantsCreated',
    target: 1,
    rewardGold: 1,
    actionLabel: 'Créer',
    targetAction: 'create',
  },
  {
    id: 'dq_s_distinct_2',
    tier: 'simple',
    title: 'Explorer 2 variantes différentes',
    hint: 'Jouez sur deux variantes distinctes aujourd’hui.',
    metric: 'distinctVariantsCount',
    target: 2,
    rewardGold: 1,
    actionLabel: 'Découvrir',
    targetAction: 'discover',
  },

  // Super — Moyenne, vraiment dure (18 éclats · 5%)
  {
    id: 'dq_m_wins_5',
    tier: 'medium',
    title: 'Signer 5 victoires aujourd’hui',
    hint: 'Enchaînez cinq victoires solides dans la journée.',
    metric: 'wins',
    target: 5,
    rewardGold: 18,
    actionLabel: 'Jouer',
    targetAction: 'play',
  },
  {
    id: 'dq_m_ai10_2',
    tier: 'medium',
    title: 'Battre 2 fois un Bot Niv. 10+',
    hint: 'Surpassez une IA Maître (niveau 10+) à deux reprises.',
    metric: 'aiWinsLevel10Plus',
    target: 2,
    rewardGold: 18,
    actionLabel: 'Défier IA',
    targetAction: 'play',
  },
  {
    id: 'dq_m_ai10_noundo_2',
    tier: 'medium',
    title: '2× Bot Niv. 10+ sans annuler',
    hint: 'Vaincre deux fois l’IA niveau 10+ avec 0 retour en arrière.',
    metric: 'aiWinsLevel10NoUndo',
    target: 2,
    rewardGold: 18,
    actionLabel: 'Défier IA',
    targetAction: 'play',
  },
  {
    id: 'dq_m_captures_30',
    tier: 'medium',
    title: 'Grande rafle : 30 captures',
    hint: 'Capturez 30 pièces adverses au cours de la journée.',
    metric: 'captures',
    target: 30,
    rewardGold: 18,
    actionLabel: 'Jouer',
    targetAction: 'play',
  },
  {
    id: 'dq_m_ranked_wins_4',
    tier: 'medium',
    title: '4 victoires classées ÉOL',
    hint: 'Remportez 4 parties comptant pour votre classement ÉOL.',
    metric: 'rankedWins',
    target: 4,
    rewardGold: 18,
    actionLabel: 'Classé',
    targetAction: 'play',
  },
  {
    id: 'dq_m_fast_wins_3',
    tier: 'medium',
    title: '3 victoires éclair (< 25 coups)',
    hint: 'Concluez trois parties gagnantes en 25 coups ou moins.',
    metric: 'fastWins25',
    target: 3,
    rewardGold: 18,
    actionLabel: 'Jouer',
    targetAction: 'play',
  },
  {
    id: 'dq_m_chaos_3',
    tier: 'medium',
    title: '3 manches du Tour du Chaos',
    hint: 'Remportez 3 manches complètes dans le Tour du Chaos.',
    metric: 'chaosStagesWon',
    target: 3,
    rewardGold: 18,
    actionLabel: 'Chaos',
    targetAction: 'chaos',
  },

  // Impressionnant — Extrême, vraiment très dure (62 éclats · 1,5%)
  {
    id: 'dq_e_ai15_noundo_2',
    tier: 'extreme',
    title: 'Double exploit : 2× Bot Niv. 15+ sans annuler',
    hint: 'Dominez deux fois l’IA Élite (15+) sans aucune annulation.',
    metric: 'aiWinsLevel15NoUndo',
    target: 2,
    rewardGold: 62,
    actionLabel: 'Défier IA',
    targetAction: 'play',
  },
  {
    id: 'dq_e_chaos_full',
    tier: 'extreme',
    title: 'Conquérir un Tour du Chaos (3/3)',
    hint: 'Triomphez des 3 manches jusqu’au Boss du Chaos.',
    metric: 'chaosFullRuns',
    target: 1,
    rewardGold: 62,
    actionLabel: 'Chaos',
    targetAction: 'chaos',
  },
  {
    id: 'dq_e_ranked_wins_6',
    tier: 'extreme',
    title: 'Série royale : 6 victoires ÉOL',
    hint: 'Gagnez 6 rencontres classées ÉOL aujourd’hui.',
    metric: 'rankedWins',
    target: 6,
    rewardGold: 62,
    actionLabel: 'Classé',
    targetAction: 'play',
  },
  {
    id: 'dq_e_wins_9',
    tier: 'extreme',
    title: 'Domination : 9 victoires du jour',
    hint: 'Accumulez 9 victoires aujourd’hui.',
    metric: 'wins',
    target: 9,
    rewardGold: 62,
    actionLabel: 'Jouer',
    targetAction: 'play',
  },
  {
    id: 'dq_e_ai13_3',
    tier: 'extreme',
    title: 'Tacticien d’élite : 3× Bot Niv. 13+',
    hint: 'Battez trois fois un Bot Grand Maître (13+) ou plus.',
    metric: 'aiWinsLevel13Plus',
    target: 3,
    rewardGold: 62,
    actionLabel: 'Défier IA',
    targetAction: 'play',
  },
  {
    id: 'dq_e_captures_45',
    tier: 'extreme',
    title: 'Moisson totale : 45 captures',
    hint: 'Capturez 45 pièces adverses dans la journée.',
    metric: 'captures',
    target: 45,
    rewardGold: 62,
    actionLabel: 'Jouer',
    targetAction: 'play',
  },

  // Prodigieux — Ultra, hyper dur mais pas impossible (186 éclats ou Boîte Mystère Ultra · 0,5%)
  {
    id: 'dq_u_ai17_noundo',
    tier: 'ultra',
    title: 'Prodige : battre le Bot Niv. 17+ sans annuler',
    hint: 'Terrassez l’IA Légende (niveau 17+) sans aucune annulation.',
    metric: 'aiWinsLevel17NoUndo',
    target: 1,
    rewardGold: 186,
    actionLabel: 'Défier IA',
    targetAction: 'play',
  },
  {
    id: 'dq_u_ai15_noundo_3',
    tier: 'ultra',
    title: 'Triplé impérial : 3× Bot Niv. 15+ sans annuler',
    hint: 'Trois victoires sans annulation contre l’IA Élite (15+).',
    metric: 'aiWinsLevel15NoUndo',
    target: 3,
    rewardGold: 186,
    actionLabel: 'Défier IA',
    targetAction: 'play',
  },
  {
    id: 'dq_u_chaos_full_2',
    tier: 'ultra',
    title: 'Double conquête du Tour du Chaos (2× 3/3)',
    hint: 'Bouclez deux Tours du Chaos complets (3/3) dans la journée.',
    metric: 'chaosFullRuns',
    target: 2,
    rewardGold: 186,
    actionLabel: 'Chaos',
    targetAction: 'chaos',
  },
  {
    id: 'dq_u_ranked_wins_8',
    tier: 'ultra',
    title: 'Suprématie : 8 victoires classées ÉOL',
    hint: 'Gagnez 8 parties classées ÉOL dans la même journée.',
    metric: 'rankedWins',
    target: 8,
    rewardGold: 186,
    actionLabel: 'Classé',
    targetAction: 'play',
  },
  {
    id: 'dq_u_wins_12',
    tier: 'ultra',
    title: 'Marathon légendaire : 12 victoires',
    hint: 'Remportez 12 parties aujourd’hui sans relâche.',
    metric: 'wins',
    target: 12,
    rewardGold: 186,
    actionLabel: 'Jouer',
    targetAction: 'play',
  },
];

export const WEEKLY_QUEST_TEMPLATES: DailyQuestTemplate[] = [
  // Commun — Semaine accessible mais nettement plus longue (×3 = 3 éclats · 93%)
  {
    id: 'wq_s_play_10',
    tier: 'simple',
    title: 'Jouer 10 parties cette semaine',
    hint: 'Cumulez 10 parties avant lundi prochain, quel que soit le mode.',
    metric: 'gamesPlayed',
    target: 10,
    rewardGold: 3,
    actionLabel: 'Jouer',
    targetAction: 'play',
  },
  {
    id: 'wq_s_wins_6',
    tier: 'simple',
    title: 'Remporter 6 victoires dans la semaine',
    hint: 'Gagnez 6 parties entre lundi et dimanche.',
    metric: 'wins',
    target: 6,
    rewardGold: 3,
    actionLabel: 'Jouer',
    targetAction: 'play',
  },
  {
    id: 'wq_s_captures_35',
    tier: 'simple',
    title: 'Capturer 35 pièces adverses',
    hint: 'Prenez 35 pièces au fil de vos parties de la semaine.',
    metric: 'captures',
    target: 35,
    rewardGold: 3,
    actionLabel: 'Jouer',
    targetAction: 'play',
  },
  {
    id: 'wq_s_checks_20',
    tier: 'simple',
    title: 'Donner 20 échecs au roi',
    hint: 'Mettez le roi adverse sous pression 20 fois cette semaine.',
    metric: 'checks',
    target: 20,
    rewardGold: 3,
    actionLabel: 'Jouer',
    targetAction: 'play',
  },
  {
    id: 'wq_s_ranked_6',
    tier: 'simple',
    title: 'Disputer 6 parties classées ÉOL',
    hint: 'Complétez 6 rencontres avec classement ÉOL actif.',
    metric: 'rankedGames',
    target: 6,
    rewardGold: 3,
    actionLabel: 'Classé',
    targetAction: 'play',
  },
  {
    id: 'wq_s_community_5',
    tier: 'simple',
    title: 'Jouer 5 parties sur la communauté',
    hint: 'Testez 5 fois des variantes créées par d’autres joueurs.',
    metric: 'communityGames',
    target: 5,
    rewardGold: 3,
    actionLabel: 'Découvrir',
    targetAction: 'discover',
  },
  {
    id: 'wq_s_variants_3',
    tier: 'simple',
    title: 'Créer 3 nouvelles variantes perso',
    hint: 'Enregistrez trois créations originales dans votre atelier.',
    metric: 'variantsCreated',
    target: 3,
    rewardGold: 3,
    actionLabel: 'Créer',
    targetAction: 'create',
  },
  {
    id: 'wq_s_distinct_5',
    tier: 'simple',
    title: 'Explorer 5 variantes différentes',
    hint: 'Jouez sur au moins 5 variantes distinctes cette semaine.',
    metric: 'distinctVariantsCount',
    target: 5,
    rewardGold: 3,
    actionLabel: 'Découvrir',
    targetAction: 'discover',
  },
  {
    id: 'wq_s_daily_3',
    tier: 'simple',
    title: 'Réussir 3 Défis du jour',
    hint: 'Validez trois Défis du jour différents sur la semaine.',
    metric: 'dailyChallengeWins',
    target: 3,
    rewardGold: 3,
    actionLabel: 'Défi',
    targetAction: 'daily',
  },
  {
    id: 'wq_s_chaos_4',
    tier: 'simple',
    title: 'Gagner 4 manches du Tour du Chaos',
    hint: 'Avancez sur 4 manches gagnantes du Tour du Chaos.',
    metric: 'chaosStagesWon',
    target: 4,
    rewardGold: 3,
    actionLabel: 'Chaos',
    targetAction: 'chaos',
  },

  // Super — Semaine difficile et soutenue (×2 = 36 éclats · 5%)
  {
    id: 'wq_m_wins_18',
    tier: 'medium',
    title: 'Signer 18 victoires cette semaine',
    hint: 'Maintenez un rythme gagnant avec 18 succès avant lundi.',
    metric: 'wins',
    target: 18,
    rewardGold: 36,
    actionLabel: 'Jouer',
    targetAction: 'play',
  },
  {
    id: 'wq_m_captures_90',
    tier: 'medium',
    title: 'Grande offensive : 90 captures',
    hint: 'Accumulez 90 prises adverses tout au long de la semaine.',
    metric: 'captures',
    target: 90,
    rewardGold: 36,
    actionLabel: 'Jouer',
    targetAction: 'play',
  },
  {
    id: 'wq_m_ranked_wins_14',
    tier: 'medium',
    title: '14 victoires classées ÉOL',
    hint: 'Grimpez au classement grâce à 14 succès ÉOL hebdomadaires.',
    metric: 'rankedWins',
    target: 14,
    rewardGold: 36,
    actionLabel: 'Classé',
    targetAction: 'play',
  },
  {
    id: 'wq_m_ai10_noundo_6',
    tier: 'medium',
    title: '6× Bot Niv. 10+ sans annuler',
    hint: 'Battez six fois une IA Maître (10+) avec zéro retour arrière.',
    metric: 'aiWinsLevel10NoUndo',
    target: 6,
    rewardGold: 36,
    actionLabel: 'Défier IA',
    targetAction: 'play',
  },
  {
    id: 'wq_m_fast_wins_8',
    tier: 'medium',
    title: '8 victoires éclair (< 25 coups)',
    hint: 'Pliez 8 parties gagnantes en 25 coups ou moins cette semaine.',
    metric: 'fastWins25',
    target: 8,
    rewardGold: 36,
    actionLabel: 'Jouer',
    targetAction: 'play',
  },
  {
    id: 'wq_m_chaos_full_3',
    tier: 'medium',
    title: 'Boucler 3 Tours du Chaos (3/3)',
    hint: 'Vainquez trois Boss finaux du Tour du Chaos dans la semaine.',
    metric: 'chaosFullRuns',
    target: 3,
    rewardGold: 36,
    actionLabel: 'Chaos',
    targetAction: 'chaos',
  },
  {
    id: 'wq_m_daily_5',
    tier: 'medium',
    title: 'Assiduité : 5 Défis du jour',
    hint: 'Remportez cinq Défis du jour sur les sept jours de la semaine.',
    metric: 'dailyChallengeWins',
    target: 5,
    rewardGold: 36,
    actionLabel: 'Défi',
    targetAction: 'daily',
  },

  // Impressionnant — Campagne extrême sur la semaine (100 éclats · 1,5%)
  {
    id: 'wq_e_wins_30',
    tier: 'extreme',
    title: 'Campagne hebdo : 30 victoires',
    hint: 'Trente victoires complètes à décrocher avant la réinitialisation.',
    metric: 'wins',
    target: 30,
    rewardGold: 100,
    actionLabel: 'Jouer',
    targetAction: 'play',
  },
  {
    id: 'wq_e_ai15_noundo_5',
    tier: 'extreme',
    title: '5× Bot Niv. 15+ sans annuler',
    hint: 'Dominez cinq fois l’IA Élite (15+) sans aucune annulation.',
    metric: 'aiWinsLevel15NoUndo',
    target: 5,
    rewardGold: 100,
    actionLabel: 'Défier IA',
    targetAction: 'play',
  },
  {
    id: 'wq_e_ranked_wins_22',
    tier: 'extreme',
    title: 'Maîtrise classée : 22 victoires ÉOL',
    hint: 'Remportez 22 parties classées ÉOL dans la semaine.',
    metric: 'rankedWins',
    target: 22,
    rewardGold: 100,
    actionLabel: 'Classé',
    targetAction: 'play',
  },
  {
    id: 'wq_e_captures_160',
    tier: 'extreme',
    title: 'Siège total : 160 captures',
    hint: 'Capturez 160 pièces adverses avant lundi matin.',
    metric: 'captures',
    target: 160,
    rewardGold: 100,
    actionLabel: 'Jouer',
    targetAction: 'play',
  },
  {
    id: 'wq_e_chaos_full_5',
    tier: 'extreme',
    title: '5 conquêtes du Tour du Chaos (3/3)',
    hint: 'Terminez cinq Tours du Chaos complets cette semaine.',
    metric: 'chaosFullRuns',
    target: 5,
    rewardGold: 100,
    actionLabel: 'Chaos',
    targetAction: 'chaos',
  },
  {
    id: 'wq_e_ai13_8',
    tier: 'extreme',
    title: 'Stratège infatigable : 8× Bot Niv. 13+',
    hint: 'Surclassez huit fois un Bot Grand Maître (niveau 13+).',
    metric: 'aiWinsLevel13Plus',
    target: 8,
    rewardGold: 100,
    actionLabel: 'Défier IA',
    targetAction: 'play',
  },

  // Prodigieux — Épreuve ultra hebdomadaire (×2 = 372 éclats ou ×3 = 3 Boîtes Mystère Ultra · 0,5%)
  {
    id: 'wq_u_wins_45',
    tier: 'ultra',
    title: 'Odyssée hebdomadaire : 45 victoires',
    hint: 'Un exploit d’endurance : décrocher 45 victoires en une semaine.',
    metric: 'wins',
    target: 45,
    rewardGold: 372,
    actionLabel: 'Jouer',
    targetAction: 'play',
  },
  {
    id: 'wq_u_ai17_noundo_3',
    tier: 'ultra',
    title: 'Triple Prodige : 3× Bot Niv. 17+ sans annuler',
    hint: 'Terrassez trois fois l’IA Légende (17+) avec 0 annulation.',
    metric: 'aiWinsLevel17NoUndo',
    target: 3,
    rewardGold: 372,
    actionLabel: 'Défier IA',
    targetAction: 'play',
  },
  {
    id: 'wq_u_ai15_noundo_8',
    tier: 'ultra',
    title: 'Grand Maître Absolu : 8× Bot Niv. 15+ sans annuler',
    hint: 'Huit victoires parfaites contre l’IA Élite (15+) sans annuler.',
    metric: 'aiWinsLevel15NoUndo',
    target: 8,
    rewardGold: 372,
    actionLabel: 'Défier IA',
    targetAction: 'play',
  },
  {
    id: 'wq_u_ranked_wins_32',
    tier: 'ultra',
    title: 'Trône ÉOL : 32 victoires classées',
    hint: 'Trente-deux victoires classées ÉOL accumulées avant lundi.',
    metric: 'rankedWins',
    target: 32,
    rewardGold: 372,
    actionLabel: 'Classé',
    targetAction: 'play',
  },
  {
    id: 'wq_u_chaos_full_7',
    tier: 'ultra',
    title: 'Seigneur du Chaos : 7 Tours du Chaos (3/3)',
    hint: 'Bouclez sept Tours du Chaos complets au cours de la semaine.',
    metric: 'chaosFullRuns',
    target: 7,
    rewardGold: 372,
    actionLabel: 'Chaos',
    targetAction: 'chaos',
  },
];

export function rollDailyQuestTier(rng: () => number = Math.random): DailyQuestTier {
  const r = rng();
  if (r < 0.93) return 'simple';
  if (r < 0.98) return 'medium';
  if (r < 0.995) return 'extreme';
  return 'ultra';
}

function pickNonRepeatingFromPool(
  candidates: DailyQuestTemplate[],
  rng: () => number,
  recentIds: string[]
): DailyQuestTemplate {
  const recentIndexMap = new Map<string, number>();
  recentIds.forEach((id, idx) => {
    recentIndexMap.set(id, idx);
  });
  const fresh = candidates.filter((t) => !recentIndexMap.has(t.id));
  if (fresh.length > 0) {
    return fresh[Math.floor(rng() * fresh.length) % fresh.length];
  }
  const sortedOldestFirst = [...candidates].sort(
    (a, b) => (recentIndexMap.get(a.id) ?? -1) - (recentIndexMap.get(b.id) ?? -1)
  );
  const oldestRank = recentIndexMap.get(sortedOldestFirst[0].id) ?? -1;
  const oldestGroup = sortedOldestFirst.filter(
    (t) => (recentIndexMap.get(t.id) ?? -1) === oldestRank
  );
  return oldestGroup[Math.floor(rng() * oldestGroup.length) % oldestGroup.length];
}

export function generateDailyQuestsForDate(
  dateKey: string = getLocalDateKey(),
  rng: () => number = Math.random,
  recentIds: string[] = []
): DailyQuestsDayState {
  const usedIds = new Set<string>();
  const quests: DailyQuestInstance[] = [];

  for (let slot = 0; slot < DAILY_QUEST_COUNT; slot++) {
    const rolledTier = rollDailyQuestTier(rng);
    let pool = DAILY_QUEST_TEMPLATES.filter((t) => t.tier === rolledTier && !usedIds.has(t.id));
    if (pool.length === 0) {
      pool = DAILY_QUEST_TEMPLATES.filter((t) => !usedIds.has(t.id));
    }
    const pick = pickNonRepeatingFromPool(pool, rng, recentIds);
    usedIds.add(pick.id);
    const rewardKind: DailyQuestRewardKind =
      pick.tier === 'ultra' && rng() < 0.5 ? 'ultra_box' : 'gold';
    quests.push({
      id: pick.id,
      tier: pick.tier,
      title: pick.title,
      hint: pick.hint,
      metric: pick.metric,
      target: pick.target,
      progress: 0,
      rewardGold: rewardKind === 'ultra_box' ? 0 : pick.rewardGold,
      rewardKind,
      completed: false,
      actionLabel: pick.actionLabel,
      targetAction: pick.targetAction,
    });
  }

  return {
    dateKey,
    revealed: false,
    revealedQuestIds: [],
    quests,
    stats: createEmptyDailyQuestStats(),
  };
}

export function generateWeeklyQuestForDate(
  dateKey: string = getLocalDateKey(),
  rng: () => number = Math.random,
  recentIds: string[] = []
): WeeklyQuestWeekState {
  const weekKey = getLocalWeekMondayKey(dateKey);
  const rolledTier = rollDailyQuestTier(rng);
  const tierPool = WEEKLY_QUEST_TEMPLATES.filter((t) => t.tier === rolledTier);
  const pool = tierPool.length > 0 ? tierPool : WEEKLY_QUEST_TEMPLATES;
  const pick = pickNonRepeatingFromPool(pool, rng, recentIds);
  const rewardKind: DailyQuestRewardKind =
    pick.tier === 'ultra' && rng() < 0.5 ? 'ultra_box' : 'gold';

  return {
    weekKey,
    revealed: false,
    quest: {
      id: pick.id,
      tier: pick.tier,
      title: pick.title,
      hint: pick.hint,
      metric: pick.metric,
      target: pick.target,
      progress: 0,
      rewardGold: rewardKind === 'ultra_box' ? 0 : WEEKLY_QUEST_REWARD_BY_TIER[pick.tier],
      rewardKind,
      ...(rewardKind === 'ultra_box' ? { rewardBoxCount: WEEKLY_QUEST_ULTRA_BOX_COUNT } : {}),
      completed: false,
      actionLabel: pick.actionLabel,
      targetAction: pick.targetAction,
    },
    stats: createEmptyDailyQuestStats(),
  };
}

function getDailyMetricValue(stats: DailyQuestStats, metric: DailyQuestMetric): number {
  if (metric === 'distinctVariantsCount') {
    return Array.isArray(stats.distinctVariantIds) ? stats.distinctVariantIds.length : 0;
  }
  return Math.max(0, Number(stats[metric] || 0));
}

function sanitizeQuestStats(rawStatsInput: unknown): DailyQuestStats {
  const emptyStats = createEmptyDailyQuestStats();
  const rawStats = (
    rawStatsInput && typeof rawStatsInput === 'object' ? rawStatsInput : {}
  ) as Partial<DailyQuestStats>;
  return {
    gamesPlayed: Math.max(0, Number(rawStats.gamesPlayed || 0)),
    wins: Math.max(0, Number(rawStats.wins || 0)),
    captures: Math.max(0, Number(rawStats.captures || 0)),
    checks: Math.max(0, Number(rawStats.checks || 0)),
    rankedGames: Math.max(0, Number(rawStats.rankedGames || 0)),
    rankedWins: Math.max(0, Number(rawStats.rankedWins || 0)),
    aiWinsLevel8Plus: Math.max(0, Number(rawStats.aiWinsLevel8Plus || 0)),
    aiWinsLevel10Plus: Math.max(0, Number(rawStats.aiWinsLevel10Plus || 0)),
    aiWinsLevel10NoUndo: Math.max(0, Number(rawStats.aiWinsLevel10NoUndo || 0)),
    aiWinsLevel12Plus: Math.max(0, Number(rawStats.aiWinsLevel12Plus || 0)),
    aiWinsLevel13Plus: Math.max(0, Number(rawStats.aiWinsLevel13Plus || 0)),
    aiWinsLevel15NoUndo: Math.max(0, Number(rawStats.aiWinsLevel15NoUndo || 0)),
    aiWinsLevel17NoUndo: Math.max(0, Number(rawStats.aiWinsLevel17NoUndo || 0)),
    fastWins25: Math.max(0, Number(rawStats.fastWins25 || 0)),
    noUndoWins: Math.max(0, Number(rawStats.noUndoWins || 0)),
    dailyChallengeWins: Math.max(0, Number(rawStats.dailyChallengeWins || 0)),
    chaosStagesWon: Math.max(0, Number(rawStats.chaosStagesWon || 0)),
    chaosFullRuns: Math.max(0, Number(rawStats.chaosFullRuns || 0)),
    communityGames: Math.max(0, Number(rawStats.communityGames || 0)),
    variantsCreated: Math.max(0, Number(rawStats.variantsCreated || 0)),
    distinctVariantIds: Array.isArray(rawStats.distinctVariantIds)
      ? rawStats.distinctVariantIds.map(String).slice(0, 100)
      : emptyStats.distinctVariantIds,
  };
}

function sanitizeQuestInstance(
  raw: unknown,
  scope: 'daily' | 'weekly' = 'daily'
): DailyQuestInstance | null {
  if (!raw || typeof raw !== 'object') return null;
  const q = raw as Partial<DailyQuestInstance>;
  if (!q.id || !q.title) return null;
  const tier: DailyQuestTier =
    q.tier === 'medium' || q.tier === 'extreme' || q.tier === 'ultra' ? q.tier : 'simple';
  const rewardKind: DailyQuestRewardKind =
    tier === 'ultra' && q.rewardKind === 'ultra_box' ? 'ultra_box' : 'gold';
  const target = Math.max(1, Math.trunc(Number(q.target || 1)));
  const progress = Math.max(0, Math.min(target, Math.trunc(Number(q.progress || 0))));
  const goldAmount =
    scope === 'weekly' ? WEEKLY_QUEST_REWARD_BY_TIER[tier] : DAILY_QUEST_REWARD_BY_TIER[tier];
  const boxCount =
    rewardKind === 'ultra_box'
      ? scope === 'weekly'
        ? WEEKLY_QUEST_ULTRA_BOX_COUNT
        : 1
      : undefined;
  return {
    id: String(q.id),
    tier,
    title: String(q.title),
    hint: String(q.hint || ''),
    metric: q.metric || 'gamesPlayed',
    target,
    progress,
    rewardGold: rewardKind === 'ultra_box' ? 0 : goldAmount,
    rewardKind,
    ...(typeof boxCount === 'number' ? { rewardBoxCount: boxCount } : {}),
    completed: Boolean(q.completed),
    actionLabel: String(q.actionLabel || 'Jouer'),
    targetAction:
      q.targetAction === 'create' ||
      q.targetAction === 'daily' ||
      q.targetAction === 'chaos' ||
      q.targetAction === 'discover'
        ? q.targetAction
        : 'play',
  };
}

function sanitizeDailyQuestsDayState(
  raw: unknown,
  dateKey: string,
  rng: () => number = Math.random
): DailyQuestsDayState | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Partial<DailyQuestsDayState>;
  if (obj.dateKey !== dateKey || !Array.isArray(obj.quests) || obj.quests.length !== DAILY_QUEST_COUNT) {
    return null;
  }
  const stats = sanitizeQuestStats(obj.stats);
  const quests: DailyQuestInstance[] = [];
  for (const rawQ of obj.quests) {
    const clean = sanitizeQuestInstance(rawQ, 'daily');
    if (!clean) return null;
    quests.push(clean);
  }

  void rng;
  const questIdSet = new Set(quests.map((q) => q.id));
  const revealedQuestIds = Array.isArray(obj.revealedQuestIds)
    ? Array.from(new Set(obj.revealedQuestIds.map(String))).filter((id) => questIdSet.has(id))
    : obj.revealed === true
      ? quests.map((q) => q.id)
      : [];
  const allRevealed = quests.length > 0 && quests.every((q) => revealedQuestIds.includes(q.id));
  return {
    dateKey,
    revealed: allRevealed || obj.revealed === true,
    revealedQuestIds: obj.revealed === true ? quests.map((q) => q.id) : revealedQuestIds,
    quests,
    stats,
  };
}

function sanitizeWeeklyQuestWeekState(
  raw: unknown,
  weekKey: string
): WeeklyQuestWeekState | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Partial<WeeklyQuestWeekState>;
  if (obj.weekKey !== weekKey) return null;
  const quest = sanitizeQuestInstance(obj.quest, 'weekly');
  if (!quest) return null;
  return {
    weekKey,
    revealed: Boolean(obj.revealed),
    quest,
    stats: sanitizeQuestStats(obj.stats),
  };
}

function appendRecentQuestIds(prev: string[] | undefined, nextIds: string[]): string[] {
  const nextSet = new Set(nextIds);
  const kept = (Array.isArray(prev) ? prev : []).filter((id) => !nextSet.has(id));
  return [...kept, ...nextIds].slice(-25);
}

export function createDefaultEngagementState(
  dateKey: string = getLocalDateKey(),
  rng: () => number = Math.random
): EngagementState {
  const initialDaily = generateDailyQuestsForDate(dateKey, rng);
  const initialWeekly = generateWeeklyQuestForDate(dateKey, rng);
  return {
    daily: {
      completedDates: [],
      attemptedDates: [],
      startedDates: [],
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
      lastRunDate: '',
      completedDates: [],
      winStreakDays: 0,
      bestWinStreakDays: 0,
      lastWinDate: '',
    },
    variantRecords: {},
    showHomeWidget: true,
    quests: {},
    hideQuestsCard: false,
    dailyQuests: initialDaily,
    weeklyQuest: initialWeekly,
    hideDailyQuestsCard: false,
    recentDailyQuestIds: initialDaily.quests.map((q) => q.id),
    recentWeeklyQuestIds: [initialWeekly.quest.id],
    pendingUltraBoxes: 0,
    ultraBoxesOpened: 0,
    ultra100kBoxAwarded: false,
    pendingSmallUltraBoxes: 0,
    smallUltraBoxesOpened: 0,
    installSmallUltraBoxAwarded: false,
    winStreak: {
      count: 0,
      best: 0,
      totalBonusGold: 0,
    },
  };
}

export function loadEngagementState(): EngagementState {
  const todayKey = getLocalDateKey();
  const weekKey = getLocalWeekMondayKey(todayKey);
  try {
    const raw = localStorage.getItem(ENGAGEMENT_STORAGE_KEY);
    if (!raw) {
      const fresh = createDefaultEngagementState(todayKey);
      saveEngagementState(fresh);
      return fresh;
    }
    const parsed = JSON.parse(raw) as Partial<EngagementState>;
    const rawQuests =
      parsed.quests && typeof parsed.quests === 'object' ? parsed.quests : {};
    const prevRecentIds = Array.isArray(parsed.recentDailyQuestIds)
      ? parsed.recentDailyQuestIds.map(String).slice(-25)
      : [];
    const parsedDailyQuests = sanitizeDailyQuestsDayState(parsed.dailyQuests, todayKey);
    const resolvedDailyQuests =
      parsedDailyQuests || generateDailyQuestsForDate(todayKey, Math.random, prevRecentIds);
    const nextRecentIds = parsedDailyQuests
      ? prevRecentIds
      : appendRecentQuestIds(
          prevRecentIds,
          resolvedDailyQuests.quests.map((q) => q.id)
        );

    const prevRecentWeeklyIds = Array.isArray(parsed.recentWeeklyQuestIds)
      ? parsed.recentWeeklyQuestIds.map(String).slice(-25)
      : [];
    const parsedWeeklyQuest = sanitizeWeeklyQuestWeekState(parsed.weeklyQuest, weekKey);
    const resolvedWeeklyQuest =
      parsedWeeklyQuest ||
      generateWeeklyQuestForDate(todayKey, Math.random, prevRecentWeeklyIds);
    const nextRecentWeeklyIds = parsedWeeklyQuest
      ? prevRecentWeeklyIds
      : appendRecentQuestIds(prevRecentWeeklyIds, [resolvedWeeklyQuest.quest.id]);

    const result: EngagementState = {
      daily: {
        completedDates: Array.isArray(parsed.daily?.completedDates)
          ? parsed.daily!.completedDates.slice(-60)
          : [],
        attemptedDates: Array.isArray(parsed.daily?.attemptedDates)
          ? parsed.daily!.attemptedDates.slice(-60)
          : [],
        startedDates: Array.isArray(parsed.daily?.startedDates)
          ? parsed.daily!.startedDates.slice(-60)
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
        lastRunDate: String(
          parsed.chaos?.lastRunDate ||
            (parsed.chaos?.startedAt ? String(parsed.chaos.startedAt).slice(0, 10) : '')
        ),
        completedDates: Array.isArray(parsed.chaos?.completedDates)
          ? parsed.chaos!.completedDates.map(String).slice(-60)
          : [],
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
      dailyQuests: resolvedDailyQuests,
      weeklyQuest: resolvedWeeklyQuest,
      hideDailyQuestsCard: Boolean(parsed.hideDailyQuestsCard),
      recentDailyQuestIds: nextRecentIds,
      recentWeeklyQuestIds: nextRecentWeeklyIds,
      pendingUltraBoxes: Math.max(0, Math.trunc(Number(parsed.pendingUltraBoxes || 0))),
      ultraBoxesOpened: Math.max(0, Math.trunc(Number(parsed.ultraBoxesOpened || 0))),
      ultra100kBoxAwarded: Boolean(parsed.ultra100kBoxAwarded),
      pendingSmallUltraBoxes: Math.max(0, Math.trunc(Number(parsed.pendingSmallUltraBoxes || 0))),
      smallUltraBoxesOpened: Math.max(0, Math.trunc(Number(parsed.smallUltraBoxesOpened || 0))),
      installSmallUltraBoxAwarded: Boolean(parsed.installSmallUltraBoxAwarded),
      winStreak: {
        count: Math.max(0, Math.trunc(Number(parsed.winStreak?.count || 0))),
        best: Math.max(0, Math.trunc(Number(parsed.winStreak?.best || 0))),
        totalBonusGold: Math.max(0, Math.trunc(Number(parsed.winStreak?.totalBonusGold || 0))),
      },
    };
    if (!parsedDailyQuests || !parsedWeeklyQuest) {
      saveEngagementState(result);
    }
    return result;
  } catch {
    return createDefaultEngagementState(todayKey);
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

export function isDailyChallengePlayedToday(
  state: EngagementState,
  dateKey: string = getLocalDateKey()
): boolean {
  return (
    state.daily.completedDates.includes(dateKey) ||
    Boolean(state.daily.attemptedDates?.includes(dateKey)) ||
    Boolean(state.daily.startedDates?.includes(dateKey))
  );
}

export function markDailyChallengeStarted(
  current: EngagementState,
  dateKey: string = getLocalDateKey(),
  options?: { persist?: boolean }
): EngagementState {
  const prevStarted = Array.isArray(current.daily.startedDates)
    ? current.daily.startedDates
    : [];
  if (prevStarted.includes(dateKey)) {
    return current;
  }
  const nextState: EngagementState = {
    ...current,
    daily: {
      ...current.daily,
      startedDates: [...prevStarted, dateKey].slice(-60),
    },
  };
  if (options?.persist !== false) {
    saveEngagementState(nextState);
  }
  return nextState;
}

export function recordDailyChallengeAttempt(
  current: EngagementState,
  dateKey: string = getLocalDateKey()
): EngagementState {
  const prevAttempts = Array.isArray(current.daily.attemptedDates)
    ? current.daily.attemptedDates
    : [];
  const prevStarted = Array.isArray(current.daily.startedDates)
    ? current.daily.startedDates
    : [];
  if (prevAttempts.includes(dateKey) && prevStarted.includes(dateKey)) {
    return current;
  }
  const nextState: EngagementState = {
    ...current,
    daily: {
      ...current.daily,
      attemptedDates: prevAttempts.includes(dateKey)
        ? prevAttempts
        : [...prevAttempts, dateKey].slice(-60),
      startedDates: prevStarted.includes(dateKey)
        ? prevStarted
        : [...prevStarted, dateKey].slice(-60),
    },
  };
  saveEngagementState(nextState);
  return nextState;
}

export function completeDailyChallenge(
  current: EngagementState,
  dateKey: string = getLocalDateKey()
): { nextState: EngagementState; awardedGold: number; alreadyDone: boolean } {
  if (
    current.daily.completedDates.includes(dateKey) ||
    Boolean(current.daily.attemptedDates?.includes(dateKey))
  ) {
    return { nextState: current, awardedGold: 0, alreadyDone: true };
  }
  const yesterday = getYesterdayDateKey(dateKey);
  const nextStreak =
    current.daily.lastCompletedDate === yesterday ? current.daily.streak + 1 : 1;
  const nextDates = [...current.daily.completedDates, dateKey].slice(-60);
  const prevAttempts = Array.isArray(current.daily.attemptedDates)
    ? current.daily.attemptedDates
    : [];
  const nextAttempts = prevAttempts.includes(dateKey)
    ? prevAttempts
    : [...prevAttempts, dateKey].slice(-60);
  const prevStarted = Array.isArray(current.daily.startedDates)
    ? current.daily.startedDates
    : [];
  const nextStarted = prevStarted.includes(dateKey)
    ? prevStarted
    : [...prevStarted, dateKey].slice(-60);
  const nextState: EngagementState = {
    ...current,
    daily: {
      completedDates: nextDates,
      attemptedDates: nextAttempts,
      startedDates: nextStarted,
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

export function isChaosRunLockedToday(
  state: EngagementState,
  dateKey: string = getLocalDateKey()
): boolean {
  const completed = Array.isArray(state.chaos.completedDates) ? state.chaos.completedDates : [];
  if (completed.includes(dateKey)) return true;
  if (!state.chaos.active && state.chaos.lastRunDate === dateKey && Boolean(state.chaos.startedAt)) {
    return true;
  }
  return false;
}

export function startNewChaosRun(
  current: EngagementState,
  availableVariants: Variant[],
  seed: number = Date.now(),
  dateKey: string = getLocalDateKey()
): EngagementState {
  if (isChaosRunLockedToday(current, dateKey)) {
    return current;
  }
  const variantIds = createChaosRunVariants(availableVariants, seed);
  const nextState: EngagementState = {
    ...current,
    chaos: {
      ...current.chaos,
      active: variantIds.length > 0,
      stage: 0,
      variantIds,
      startedAt: new Date().toISOString(),
      lastRunDate: dateKey,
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

  const prevCompleted = Array.isArray(current.chaos.completedDates)
    ? current.chaos.completedDates
    : [];
  const alreadyPlayedToday = prevCompleted.includes(dateKey);
  const nextCompletedWithToday = alreadyPlayedToday
    ? prevCompleted
    : [...prevCompleted, dateKey].slice(-60);

  const stage = Math.max(0, Math.min(2, current.chaos.stage));
  if (!won) {
    const nextState: EngagementState = {
      ...current,
      chaos: {
        ...current.chaos,
        active: false,
        stage: 0,
        lastRunDate: dateKey,
        completedDates: nextCompletedWithToday,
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
  const rawAwardedGold =
    stage === 1
      ? CHAOS_STAGE2_REWARD_GOLD
      : stage === 2
        ? CHAOS_FINAL_REWARD_GOLD
        : 0;
  const awardedGold = alreadyPlayedToday ? 0 : rawAwardedGold;

  let nextWinStreak = activeStreak;
  let nextLastWinDate = current.chaos.lastWinDate || '';
  let nextBestWinStreak = current.chaos.bestWinStreakDays || 0;
  if (isFinal && !alreadyPlayedToday) {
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
      stagesClearedTotal: current.chaos.stagesClearedTotal + (alreadyPlayedToday ? 0 : 1),
      fullRunsCleared: current.chaos.fullRunsCleared + (isFinal && !alreadyPlayedToday ? 1 : 0),
      bestStageReached: Math.max(current.chaos.bestStageReached, clearedStageNumber),
      lastRunDate: dateKey,
      completedDates: isFinal ? nextCompletedWithToday : prevCompleted,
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

export function setDailyQuestsCardVisibility(
  current: EngagementState,
  visible: boolean
): EngagementState {
  const nextState: EngagementState = {
    ...current,
    hideDailyQuestsCard: !visible,
  };
  saveEngagementState(nextState);
  return nextState;
}

export function ensureDailyQuestsForDate(
  current: EngagementState,
  dateKey: string = getLocalDateKey(),
  rng: () => number = Math.random,
  options?: { persist?: boolean }
): { nextState: EngagementState; resetOccurred: boolean } {
  const valid = sanitizeDailyQuestsDayState(current.dailyQuests, dateKey, rng);
  if (valid) {
    return {
      nextState: current.dailyQuests === valid ? current : { ...current, dailyQuests: valid },
      resetOccurred: false,
    };
  }
  const seededRecentIds = appendRecentQuestIds(
    current.recentDailyQuestIds,
    Array.isArray(current.dailyQuests?.quests)
      ? current.dailyQuests!.quests.map((q) => q.id)
      : []
  );
  const nextDaily = generateDailyQuestsForDate(dateKey, rng, seededRecentIds);
  const nextState: EngagementState = {
    ...current,
    dailyQuests: nextDaily,
    recentDailyQuestIds: appendRecentQuestIds(
      seededRecentIds,
      nextDaily.quests.map((q) => q.id)
    ),
  };
  if (options?.persist !== false) {
    saveEngagementState(nextState);
  }
  return { nextState, resetOccurred: true };
}

export function revealDailyQuests(
  current: EngagementState,
  dateKey: string = getLocalDateKey(),
  options?: { persist?: boolean }
): EngagementState {
  const ensured = ensureDailyQuestsForDate(current, dateKey, Math.random, {
    persist: options?.persist,
  }).nextState;
  const allIds = (ensured.dailyQuests?.quests || []).map((q) => q.id);
  if (
    ensured.dailyQuests?.revealed &&
    (ensured.dailyQuests.revealedQuestIds?.length || 0) >= allIds.length
  ) {
    return ensured;
  }
  const nextState: EngagementState = {
    ...ensured,
    dailyQuests: {
      ...ensured.dailyQuests!,
      revealed: true,
      revealedQuestIds: allIds,
    },
  };
  if (options?.persist !== false) {
    saveEngagementState(nextState);
  }
  return nextState;
}

export function revealDailyQuestById(
  current: EngagementState,
  questId: string,
  dateKey: string = getLocalDateKey(),
  options?: { persist?: boolean }
): EngagementState {
  const ensured = ensureDailyQuestsForDate(current, dateKey, Math.random, {
    persist: options?.persist,
  }).nextState;
  const day = ensured.dailyQuests!;
  const existing = Array.isArray(day.revealedQuestIds)
    ? day.revealedQuestIds
    : day.revealed
      ? day.quests.map((q) => q.id)
      : [];
  if (existing.includes(questId)) return ensured;
  const validIds = new Set(day.quests.map((q) => q.id));
  const nextRevealedIds = validIds.has(questId) ? [...existing, questId] : existing;
  const allRevealed = day.quests.length > 0 && day.quests.every((q) => nextRevealedIds.includes(q.id));
  const nextState: EngagementState = {
    ...ensured,
    dailyQuests: {
      ...day,
      revealed: allRevealed,
      revealedQuestIds: nextRevealedIds,
    },
  };
  if (options?.persist !== false) {
    saveEngagementState(nextState);
  }
  return nextState;
}

export function grantUltraMysteryBoxes(
  current: EngagementState,
  count: number,
  options?: { mark100kAwarded?: boolean; persist?: boolean }
): EngagementState {
  const add = Math.max(0, Math.trunc(count));
  const nextState: EngagementState = {
    ...current,
    pendingUltraBoxes: Math.max(0, (current.pendingUltraBoxes || 0) + add),
    ...(options?.mark100kAwarded ? { ultra100kBoxAwarded: true } : {}),
  };
  if (options?.persist !== false) {
    saveEngagementState(nextState);
  }
  return nextState;
}

export function consumeUltraMysteryBox(
  current: EngagementState,
  options?: { persist?: boolean }
): { nextState: EngagementState; consumed: boolean } {
  const pending = Math.max(0, Math.trunc(current.pendingUltraBoxes || 0));
  if (pending <= 0) {
    return { nextState: current, consumed: false };
  }
  const nextState: EngagementState = {
    ...current,
    pendingUltraBoxes: pending - 1,
    ultraBoxesOpened: Math.max(0, Math.trunc(current.ultraBoxesOpened || 0)) + 1,
  };
  if (options?.persist !== false) {
    saveEngagementState(nextState);
  }
  return { nextState, consumed: true };
}

export function grantSmallInstallUltraBox(
  current: EngagementState,
  options?: { persist?: boolean }
): { nextState: EngagementState; granted: boolean } {
  if (current.installSmallUltraBoxAwarded) {
    return { nextState: current, granted: false };
  }
  const nextState: EngagementState = {
    ...current,
    installSmallUltraBoxAwarded: true,
    pendingSmallUltraBoxes: Math.max(0, Math.trunc(current.pendingSmallUltraBoxes || 0)) + 1,
  };
  if (options?.persist !== false) {
    saveEngagementState(nextState);
  }
  return { nextState, granted: true };
}

export function consumeSmallUltraMysteryBox(
  current: EngagementState,
  options?: { persist?: boolean }
): { nextState: EngagementState; consumed: boolean } {
  const pending = Math.max(0, Math.trunc(current.pendingSmallUltraBoxes || 0));
  if (pending <= 0) {
    return { nextState: current, consumed: false };
  }
  const nextState: EngagementState = {
    ...current,
    pendingSmallUltraBoxes: pending - 1,
    smallUltraBoxesOpened: Math.max(0, Math.trunc(current.smallUltraBoxesOpened || 0)) + 1,
  };
  if (options?.persist !== false) {
    saveEngagementState(nextState);
  }
  return { nextState, consumed: true };
}

export function isCompetitiveWinStreakEligibleGame(
  record: GameRecord,
  playerEolBefore: number
): boolean {
  if (record.mode === 'analysis' || record.type === 'Variante créée' || record.result === 'saved') {
    return false;
  }
  if (record.mode === 'online') {
    return true;
  }
  if (record.mode === 'ai') {
    const requiredLevel = getClosestAiLevelForEol(playerEolBefore);
    const playedLevel = Math.max(0, Math.trunc(Number(record.aiLevel || 0)));
    return playedLevel >= requiredLevel;
  }
  return false;
}

export function recordCompetitiveWinStreakOutcome(
  current: EngagementState,
  record: GameRecord,
  playerEolBefore: number,
  options?: { persist?: boolean }
): {
  nextState: EngagementState;
  eligible: boolean;
  newCount: number;
  best: number;
  awardedGold: number;
  hitMilestone: boolean;
} {
  const prev = current.winStreak || { count: 0, best: 0, totalBonusGold: 0 };
  if (!isCompetitiveWinStreakEligibleGame(record, playerEolBefore)) {
    return {
      nextState: current,
      eligible: false,
      newCount: prev.count,
      best: prev.best,
      awardedGold: 0,
      hitMilestone: false,
    };
  }
  const won = record.result === 'win';
  const nextCount = won ? prev.count + 1 : 0;
  const hitMilestone = won && nextCount > 0 && nextCount % WIN_STREAK_MILESTONE === 0;
  const awardedGold = hitMilestone ? 1 : 0;
  const nextBest = Math.max(prev.best, nextCount);
  const nextState: EngagementState = {
    ...current,
    winStreak: {
      count: nextCount,
      best: nextBest,
      totalBonusGold: prev.totalBonusGold + awardedGold,
    },
  };
  if (options?.persist !== false) {
    saveEngagementState(nextState);
  }
  return {
    nextState,
    eligible: true,
    newCount: nextCount,
    best: nextBest,
    awardedGold,
    hitMilestone,
  };
}

function applyDailyQuestStatsUpdate(
  current: EngagementState,
  nextStats: DailyQuestStats,
  dateKey: string,
  options?: { persist?: boolean }
): {
  nextState: EngagementState;
  newlyCompleted: DailyQuestInstance[];
  awardedGold: number;
  awardedUltraBoxes: number;
} {
  const baseDay = current.dailyQuests!;
  const newlyCompleted: DailyQuestInstance[] = [];
  let awardedGold = 0;
  let awardedUltraBoxes = 0;

  const updatedQuests = baseDay.quests.map((q) => {
    const rawVal = getDailyMetricValue(nextStats, q.metric);
    const nextProgress = Math.min(q.target, rawVal);
    if (!q.completed && nextProgress >= q.target) {
      const doneQuest: DailyQuestInstance = {
        ...q,
        progress: q.target,
        completed: true,
      };
      newlyCompleted.push(doneQuest);
      if (q.rewardKind === 'ultra_box') {
        awardedUltraBoxes += 1;
      } else {
        awardedGold += q.rewardGold;
      }
      return doneQuest;
    }
    return {
      ...q,
      progress: q.completed ? q.target : nextProgress,
    };
  });

  const nextState: EngagementState = {
    ...current,
    pendingUltraBoxes: Math.max(0, (current.pendingUltraBoxes || 0) + awardedUltraBoxes),
    dailyQuests: {
      dateKey,
      revealed: baseDay.revealed,
      revealedQuestIds:
        baseDay.revealedQuestIds || (baseDay.revealed ? baseDay.quests.map((q) => q.id) : []),
      quests: updatedQuests,
      stats: nextStats,
    },
  };
  if (options?.persist !== false) {
    saveEngagementState(nextState);
  }
  return { nextState, newlyCompleted, awardedGold, awardedUltraBoxes };
}

function accumulateQuestStatsFromGame(
  prevStats: DailyQuestStats,
  record: GameRecord,
  context?: {
    playerId?: string;
    playerNickname?: string;
    variants?: Variant[];
    chaosFullRunCleared?: boolean;
  }
): DailyQuestStats {
  const won = record.result === 'win';
  const ranked =
    (record.mode === 'ai' || record.mode === 'online' || record.mode === 'local') &&
    record.competitive !== false;
  const captures = Math.max(0, Math.trunc(record.capturesByPlayer || 0));
  const checks = Math.max(0, Math.trunc(record.checksByPlayer || 0));
  const undos = Math.max(0, Math.trunc(record.undosUsed || 0));
  const moves = Math.max(0, Math.trunc(record.movesCount || 0));
  const aiLvl = record.mode === 'ai' ? Number(record.aiLevel || 0) : 0;

  let isCommunity = false;
  if (
    record.variantId &&
    record.variantId !== 'var_classic_8x8' &&
    record.variantId !== 'var_mini_6x6' &&
    !record.variantId.startsWith('daily_')
  ) {
    const matched = context?.variants?.find((v) => v.id === record.variantId);
    if (matched) {
      isCommunity = Boolean(context?.playerId && matched.creatorId !== context.playerId);
    } else {
      const creator = (record.creatorName || '').trim();
      isCommunity =
        creator !== '' &&
        creator !== (context?.playerNickname || '').trim() &&
        creator !== 'Chess Lab';
    }
  }

  const isDailyChallenge =
    record.challengeKind === 'daily' || Boolean(record.variantId?.startsWith('daily_'));
  const isChaos =
    record.challengeKind === 'chaos' || record.variantName.includes('Tour du Chaos');
  const isChaosFinal =
    Boolean(context?.chaosFullRunCleared) ||
    (isChaos && won && record.variantName.includes('(3/3)'));

  const nextDistinct =
    record.variantId && !prevStats.distinctVariantIds.includes(record.variantId)
      ? [...prevStats.distinctVariantIds, record.variantId]
      : prevStats.distinctVariantIds;

  return {
    ...prevStats,
    gamesPlayed: prevStats.gamesPlayed + 1,
    wins: prevStats.wins + (won ? 1 : 0),
    captures: prevStats.captures + captures,
    checks: prevStats.checks + checks,
    rankedGames: prevStats.rankedGames + (ranked ? 1 : 0),
    rankedWins: prevStats.rankedWins + (ranked && won ? 1 : 0),
    aiWinsLevel8Plus: prevStats.aiWinsLevel8Plus + (won && aiLvl >= 8 ? 1 : 0),
    aiWinsLevel10Plus: prevStats.aiWinsLevel10Plus + (won && aiLvl >= 10 ? 1 : 0),
    aiWinsLevel10NoUndo:
      prevStats.aiWinsLevel10NoUndo + (won && aiLvl >= 10 && undos === 0 ? 1 : 0),
    aiWinsLevel12Plus: prevStats.aiWinsLevel12Plus + (won && aiLvl >= 12 ? 1 : 0),
    aiWinsLevel13Plus: prevStats.aiWinsLevel13Plus + (won && aiLvl >= 13 ? 1 : 0),
    aiWinsLevel15NoUndo:
      prevStats.aiWinsLevel15NoUndo + (won && aiLvl >= 15 && undos === 0 ? 1 : 0),
    aiWinsLevel17NoUndo:
      prevStats.aiWinsLevel17NoUndo + (won && aiLvl >= 17 && undos === 0 ? 1 : 0),
    fastWins25: prevStats.fastWins25 + (won && moves > 0 && moves <= 25 ? 1 : 0),
    noUndoWins: prevStats.noUndoWins + (won && undos === 0 ? 1 : 0),
    dailyChallengeWins:
      prevStats.dailyChallengeWins + (won && isDailyChallenge ? 1 : 0),
    chaosStagesWon: prevStats.chaosStagesWon + (won && isChaos ? 1 : 0),
    chaosFullRuns: prevStats.chaosFullRuns + (won && isChaosFinal ? 1 : 0),
    communityGames: prevStats.communityGames + (isCommunity ? 1 : 0),
    distinctVariantIds: nextDistinct,
  };
}

export function recordDailyQuestGameOutcome(
  current: EngagementState,
  record: GameRecord,
  context?: {
    dateKey?: string;
    playerId?: string;
    playerNickname?: string;
    variants?: Variant[];
    chaosFullRunCleared?: boolean;
    persist?: boolean;
  }
): {
  nextState: EngagementState;
  newlyCompleted: DailyQuestInstance[];
  awardedGold: number;
  awardedUltraBoxes: number;
} {
  const dateKey = context?.dateKey || getLocalDateKey();
  const ensured = ensureDailyQuestsForDate(current, dateKey, Math.random, {
    persist: context?.persist,
  }).nextState;

  if (
    record.mode === 'analysis' ||
    record.type === 'Variante créée' ||
    record.result === 'saved'
  ) {
    return { nextState: ensured, newlyCompleted: [], awardedGold: 0, awardedUltraBoxes: 0 };
  }

  const nextStats = accumulateQuestStatsFromGame(ensured.dailyQuests!.stats, record, context);
  return applyDailyQuestStatsUpdate(ensured, nextStats, dateKey, {
    persist: context?.persist,
  });
}

export function recordDailyQuestVariantCreated(
  current: EngagementState,
  dateKey: string = getLocalDateKey(),
  options?: { persist?: boolean }
): {
  nextState: EngagementState;
  newlyCompleted: DailyQuestInstance[];
  awardedGold: number;
  awardedUltraBoxes: number;
} {
  const ensured = ensureDailyQuestsForDate(current, dateKey, Math.random, options).nextState;
  const prevStats = ensured.dailyQuests!.stats;
  const nextStats: DailyQuestStats = {
    ...prevStats,
    variantsCreated: prevStats.variantsCreated + 1,
  };
  return applyDailyQuestStatsUpdate(ensured, nextStats, dateKey, options);
}

export function ensureWeeklyQuestForDate(
  current: EngagementState,
  dateKey: string = getLocalDateKey(),
  rng: () => number = Math.random,
  options?: { persist?: boolean }
): { nextState: EngagementState; resetOccurred: boolean } {
  const weekKey = getLocalWeekMondayKey(dateKey);
  const valid = sanitizeWeeklyQuestWeekState(current.weeklyQuest, weekKey);
  if (valid) {
    return {
      nextState: current.weeklyQuest === valid ? current : { ...current, weeklyQuest: valid },
      resetOccurred: false,
    };
  }
  const seededRecentIds = appendRecentQuestIds(
    current.recentWeeklyQuestIds,
    current.weeklyQuest?.quest?.id ? [current.weeklyQuest.quest.id] : []
  );
  const nextWeekly = generateWeeklyQuestForDate(dateKey, rng, seededRecentIds);
  const nextState: EngagementState = {
    ...current,
    weeklyQuest: nextWeekly,
    recentWeeklyQuestIds: appendRecentQuestIds(seededRecentIds, [nextWeekly.quest.id]),
  };
  if (options?.persist !== false) {
    saveEngagementState(nextState);
  }
  return { nextState, resetOccurred: true };
}

export function revealWeeklyQuest(
  current: EngagementState,
  dateKey: string = getLocalDateKey(),
  options?: { persist?: boolean }
): EngagementState {
  const ensured = ensureWeeklyQuestForDate(current, dateKey, Math.random, {
    persist: options?.persist,
  }).nextState;
  const weekly = ensured.weeklyQuest!;
  if (weekly.revealed) return ensured;
  const nextState: EngagementState = {
    ...ensured,
    weeklyQuest: {
      ...weekly,
      revealed: true,
    },
  };
  if (options?.persist !== false) {
    saveEngagementState(nextState);
  }
  return nextState;
}

function applyWeeklyQuestStatsUpdate(
  current: EngagementState,
  nextStats: DailyQuestStats,
  options?: { persist?: boolean }
): {
  nextState: EngagementState;
  newlyCompleted: DailyQuestInstance | null;
  awardedGold: number;
  awardedUltraBoxes: number;
} {
  const baseWeek = current.weeklyQuest!;
  const q = baseWeek.quest;
  const rawVal = getDailyMetricValue(nextStats, q.metric);
  const nextProgress = Math.min(q.target, rawVal);

  let newlyCompleted: DailyQuestInstance | null = null;
  let awardedGold = 0;
  let awardedUltraBoxes = 0;
  let updatedQuest: DailyQuestInstance;

  if (!q.completed && nextProgress >= q.target) {
    updatedQuest = {
      ...q,
      progress: q.target,
      completed: true,
    };
    newlyCompleted = updatedQuest;
    if (q.rewardKind === 'ultra_box') {
      awardedUltraBoxes = Math.max(1, q.rewardBoxCount || WEEKLY_QUEST_ULTRA_BOX_COUNT);
    } else {
      awardedGold = q.rewardGold;
    }
  } else {
    updatedQuest = {
      ...q,
      progress: q.completed ? q.target : nextProgress,
    };
  }

  const nextState: EngagementState = {
    ...current,
    pendingUltraBoxes: Math.max(0, (current.pendingUltraBoxes || 0) + awardedUltraBoxes),
    weeklyQuest: {
      weekKey: baseWeek.weekKey,
      revealed: baseWeek.revealed,
      quest: updatedQuest,
      stats: nextStats,
    },
  };
  if (options?.persist !== false) {
    saveEngagementState(nextState);
  }
  return { nextState, newlyCompleted, awardedGold, awardedUltraBoxes };
}

export function recordWeeklyQuestGameOutcome(
  current: EngagementState,
  record: GameRecord,
  context?: {
    dateKey?: string;
    playerId?: string;
    playerNickname?: string;
    variants?: Variant[];
    chaosFullRunCleared?: boolean;
    persist?: boolean;
  }
): {
  nextState: EngagementState;
  newlyCompleted: DailyQuestInstance | null;
  awardedGold: number;
  awardedUltraBoxes: number;
} {
  const dateKey = context?.dateKey || getLocalDateKey();
  const ensured = ensureWeeklyQuestForDate(current, dateKey, Math.random, {
    persist: context?.persist,
  }).nextState;

  if (
    record.mode === 'analysis' ||
    record.type === 'Variante créée' ||
    record.result === 'saved'
  ) {
    return { nextState: ensured, newlyCompleted: null, awardedGold: 0, awardedUltraBoxes: 0 };
  }

  const nextStats = accumulateQuestStatsFromGame(ensured.weeklyQuest!.stats, record, context);
  return applyWeeklyQuestStatsUpdate(ensured, nextStats, {
    persist: context?.persist,
  });
}

export function recordWeeklyQuestVariantCreated(
  current: EngagementState,
  dateKey: string = getLocalDateKey(),
  options?: { persist?: boolean }
): {
  nextState: EngagementState;
  newlyCompleted: DailyQuestInstance | null;
  awardedGold: number;
  awardedUltraBoxes: number;
} {
  const ensured = ensureWeeklyQuestForDate(current, dateKey, Math.random, options).nextState;
  const prevStats = ensured.weeklyQuest!.stats;
  const nextStats: DailyQuestStats = {
    ...prevStats,
    variantsCreated: prevStats.variantsCreated + 1,
  };
  return applyWeeklyQuestStatsUpdate(ensured, nextStats, options);
}


