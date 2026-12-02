import type { GameState } from '../engine/chessEngine';
import { INITIAL_EOL } from '../engine/eol';
import type {
  AiDifficultyLevel,
  AppSettings,
  AppState,
  BoardConfig,
  GameRecord,
  PieceDef,
  PlayerSide,
  Profile,
  ReplayMove,
  Variant,
} from '../types/chess';
import { getStarterVariants, STARTER_PIECES } from './defaultVariants';
import { safeUuid } from './safeId';

const STORAGE_KEY = 'chesslab_app_v2';

type StorageLike = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

function getSafeLocalStorage(override?: StorageLike): StorageLike | null {
  if (override) return override;
  try {
    if (typeof localStorage !== 'undefined') return localStorage;
  } catch {
    // ignore restricted environment
  }
  return null;
}

function getSafeSessionStorage(): StorageLike | null {
  try {
    if (typeof sessionStorage !== 'undefined') return sessionStorage;
  } catch {
    // ignore restricted environment
  }
  return null;
}

export function createDefaultProfile(): Profile {
  return {
    id: `usr_${safeUuid().slice(0, 12)}`,
    nickname: '',
    avatarColor: '#7ebcff',
    avatarSymbol: '♔',
    eol: INITIAL_EOL,
    gamesPlayed: 0,
    wins: 0,
    draws: 0,
    losses: 0,
    discoveredVariants: [],
    variantPlayCounts: {},
    loginStreak: 0,
    bestLoginStreak: 0,
    lastStreakDate: '',
    goldCoins: 0,
    goldEffectIds: undefined,
    gold100Choice: null,
    gold1000Choice: undefined,
    customGoldTitle: '',
    equippedTitle: undefined,
    equippedStreakPiece: '♙',
    battleCardStyle: 'classic',
    showBattleIntro: true,
    friends: [],
    botChallenges: {},
    botRebellionUnlocked: false,
    botRebellionGoldAwarded: false,
    botRebellion16Unlocked: false,
    botRebellion16GoldAwarded: false,
    botRespectUnlocked: false,
    botRespectGoldAwarded: false,
    createdAt: new Date().toISOString(),
  };
}

export function createDefaultSettings(): AppSettings {
  return {
    accent: '#7ebcff',
    theme: 'dark',
    sound: true,
    volume: 70,
    showOpponentTheme: false,
    pieceTexture: 'plain',
    boardTexture: 'plain',
    boardLight: '#dce5ef',
    boardDark: '#788ba2',
    pieceLight: '#f8f9fc',
    pieceDark: '#181d26',
    savedThemes: [],
  };
}

export function createBlankState(): AppState {
  return {
    profile: createDefaultProfile(),
    variants: getStarterVariants(),
    boards: [],
    pieces: [...STARTER_PIECES],
    history: [],
    ratings: {},
    settings: createDefaultSettings(),
  };
}

export function loadLocalState(storageOverride?: StorageLike): AppState {
  const store = getSafeLocalStorage(storageOverride);
  if (!store) return createBlankState();
  try {
    const raw = store.getItem(STORAGE_KEY);
    if (!raw) return createBlankState();
    const parsed = JSON.parse(raw) as Partial<AppState>;
    const blank = createBlankState();

    try {
      store.removeItem('chesslab_demo_friend_v1');
    } catch {
      // ignore
    }

    // Validate & sanitize stored variants/pieces/boards/history so a malformed record never crashes render
    const validVariants = Array.isArray(parsed.variants)
      ? parsed.variants.filter(
          (v): v is Variant =>
            Boolean(
              v &&
                typeof v.id === 'string' &&
                v.id !== 'demo_var_lucas' &&
                v.creatorId !== 'demo_friend_lucas' &&
                v.board &&
                typeof v.board.rows === 'number' &&
                v.board.rows >= 2 &&
                typeof v.board.cols === 'number' &&
                v.board.cols >= 2 &&
                Array.isArray(v.board.cells) &&
                v.board.cells.length > 0 &&
                v.setup &&
                typeof v.setup === 'object' &&
                Array.isArray(v.pieces)
            )
        )
      : [];
    const validPieces = Array.isArray(parsed.pieces)
      ? parsed.pieces.filter(
          (p): p is PieceDef =>
            Boolean(p && typeof p.id === 'string' && p.id !== 'demo_piece_paladin' && p.name)
        )
      : [];
    const validBoards = Array.isArray(parsed.boards)
      ? parsed.boards.filter(
          (b): b is BoardConfig =>
            Boolean(
              b &&
                typeof b.rows === 'number' &&
                b.rows >= 2 &&
                typeof b.cols === 'number' &&
                b.cols >= 2 &&
                Array.isArray(b.cells) &&
                b.cells.length > 0
            )
        )
      : [];
    const validHistory = Array.isArray(parsed.history)
      ? parsed.history.filter(
          (h): h is GameRecord =>
            Boolean(
              h &&
                typeof h.id === 'string' &&
                h.id !== 'demo_hist_lucas_1' &&
                h.opponentUid !== 'demo_friend_lucas'
            )
        )
      : [];

    const mergedVariants = validVariants.length > 0 ? validVariants : blank.variants;
    const mergedPieces = validPieces.length > 0 ? validPieces : blank.pieces;

    const rawProfile = parsed.profile;
    const validCardStyles = ['classic', 'emerald', 'crimson', 'imperial', 'cosmic'] as const;
    const normalizedDisabledGoldEffects = Array.isArray(rawProfile?.disabledGoldEffects)
      ? Array.from(
          new Set(
            rawProfile.disabledGoldEffects.filter((id): id is string => typeof id === 'string')
          )
        )
      : undefined;
    const normalizedGoldEffectIds =
      normalizedDisabledGoldEffects !== undefined
        ? undefined
        : Array.isArray(rawProfile?.goldEffectIds) && rawProfile.goldEffectIds.length > 0
          ? Array.from(
              new Set(
                rawProfile.goldEffectIds.filter((id): id is string => typeof id === 'string')
              )
            )
          : undefined;

    const mergedProfile: Profile = {
      ...blank.profile,
      ...(rawProfile || {}),
      goldCoins: Math.max(0, Math.trunc(Number(rawProfile?.goldCoins) || 0)),
      disabledGoldEffects: normalizedDisabledGoldEffects,
      goldEffectIds: normalizedGoldEffectIds,
      gold100Choice:
        rawProfile?.gold100Choice === 'board_piece' ||
        rawProfile?.gold100Choice === 'signature_mate'
          ? rawProfile.gold100Choice
          : null,
      gold1000Choice:
        typeof rawProfile?.gold1000Choice === 'string' && rawProfile.gold1000Choice.length > 0
          ? rawProfile.gold1000Choice
          : undefined,
      customGoldTitle:
        typeof rawProfile?.customGoldTitle === 'string' ? rawProfile.customGoldTitle : '',
      equippedTitle:
        typeof rawProfile?.equippedTitle === 'string' && rawProfile.equippedTitle.length > 0
          ? rawProfile.equippedTitle
          : undefined,
      equippedStreakPiece:
        typeof rawProfile?.equippedStreakPiece === 'string' &&
        rawProfile.equippedStreakPiece.length > 0
          ? rawProfile.equippedStreakPiece
          : blank.profile.equippedStreakPiece,
      battleCardStyle: validCardStyles.includes(
        rawProfile?.battleCardStyle as (typeof validCardStyles)[number]
      )
        ? rawProfile?.battleCardStyle
        : 'classic',
      showBattleIntro: rawProfile?.showBattleIntro !== false,
      friends: Array.isArray(rawProfile?.friends)
        ? rawProfile.friends.filter((f) => f && f.uid !== 'demo_friend_lucas')
        : [],
      botChallenges:
        rawProfile?.botChallenges && typeof rawProfile.botChallenges === 'object'
          ? rawProfile.botChallenges
          : {},
    };

    const mergedSettings: AppSettings = {
      ...blank.settings,
      ...(parsed.settings || {}),
      theme: parsed.settings?.theme === 'light' ? 'light' : 'dark',
    };

    return {
      profile: mergedProfile,
      variants: mergedVariants,
      boards: validBoards,
      pieces: mergedPieces,
      history: validHistory,
      ratings: parsed.ratings && typeof parsed.ratings === 'object' ? parsed.ratings : {},
      settings: mergedSettings,
    };
  } catch {
    return createBlankState();
  }
}

export function saveLocalState(state: AppState, storageOverride?: StorageLike): void {
  const store = getSafeLocalStorage(storageOverride);
  if (!store) return;
  try {
    store.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    try {
      // Fallback: preserve all records while stripping bulky replay payloads on older games
      const trimmed: AppState = {
        ...state,
        history: state.history.map((rec, idx) =>
          idx < 25 ? rec : { ...rec, replayMoves: undefined, variantSnapshot: undefined }
        ),
      };
      store.setItem(STORAGE_KEY, JSON.stringify(trimmed));
    } catch {
      // Ignore quota errors
    }
  }
}

export interface StoredOnlineSession {
  roomId: string;
  code: string;
  userId: string;
  variantId?: string;
  competitive?: boolean;
  savedAt: number;
}

const ONLINE_SESSION_KEY = 'chesslab_active_online_v1';

export function saveActiveOnlineSession(session: StoredOnlineSession): void {
  try {
    localStorage.setItem(ONLINE_SESSION_KEY, JSON.stringify(session));
  } catch {
    // ignore
  }
}

export function loadActiveOnlineSession(): StoredOnlineSession | null {
  try {
    const raw = localStorage.getItem(ONLINE_SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as StoredOnlineSession;
    // Expire after 6 minutes cleanly (matches 5-min server grace + margin)
    if (!parsed?.roomId || Date.now() - (parsed.savedAt || 0) > 6 * 60 * 1000) {
      localStorage.removeItem(ONLINE_SESSION_KEY);
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function clearActiveOnlineSession(): void {
  try {
    localStorage.removeItem(ONLINE_SESSION_KEY);
  } catch {
    // ignore
  }
}

export interface StoredNavSession {
  screen: string;
  selectedPlayVariantId: string | null;
  playInitialMode: 'ai' | 'local' | 'online' | 'analysis';
  playInitialCompetitive: boolean;
  playInitialRubric?: 'classic' | 'daily' | 'chaos';
  variantCreatorMode?: 'express' | 'full';
  variantDraft?: Variant;
}

const NAV_SESSION_KEY = 'chesslab_nav_session_v1';

export function saveSessionNav(nav: StoredNavSession, storageOverride?: StorageLike): void {
  const store = getSafeLocalStorage(storageOverride);
  if (!store) return;
  try {
    store.setItem(NAV_SESSION_KEY, JSON.stringify(nav));
  } catch {
    // Fallback without bulky draft if storage quota is tight
    try {
      const compact: StoredNavSession = {
        screen: nav.screen,
        selectedPlayVariantId: nav.selectedPlayVariantId,
        playInitialMode: nav.playInitialMode,
        playInitialCompetitive: nav.playInitialCompetitive,
        playInitialRubric: nav.playInitialRubric,
        variantCreatorMode: nav.variantCreatorMode,
      };
      store.setItem(NAV_SESSION_KEY, JSON.stringify(compact));
    } catch {
      // ignore quota / restricted webview
    }
  }
}

export function loadSessionNav(storageOverride?: StorageLike): StoredNavSession | null {
  const store = getSafeLocalStorage(storageOverride);
  const fallbackSession = storageOverride ? null : getSafeSessionStorage();
  try {
    const raw = store?.getItem(NAV_SESSION_KEY) ?? fallbackSession?.getItem(NAV_SESSION_KEY) ?? null;
    if (!raw) return null;
    const parsed = JSON.parse(raw) as StoredNavSession;
    if (!parsed || typeof parsed.screen !== 'string') return null;
    return parsed;
  } catch {
    return null;
  }
}

export function clearSessionNav(storageOverride?: StorageLike): void {
  try {
    getSafeLocalStorage(storageOverride)?.removeItem(NAV_SESSION_KEY);
    if (!storageOverride) {
      getSafeSessionStorage()?.removeItem(NAV_SESSION_KEY);
    }
  } catch {
    // ignore
  }
}

export type StoredChallengeContext =
  | { kind: 'standard' }
  | { kind: 'daily'; dateKey: string }
  | { kind: 'chaos'; stageIndex: number };

export interface StoredActiveGameSession {
  userId: string;
  mode: 'ai' | 'local' | 'analysis';
  phase: 'playing' | 'ended';
  variantId: string;
  variantSnapshot: Variant;
  competitive: boolean;
  rubric: 'classic' | 'daily' | 'chaos';
  challengeCtx: StoredChallengeContext;
  aiLevel: AiDifficultyLevel;
  aiSides: PlayerSide[];
  aiLevelsBySide: Partial<Record<PlayerSide, AiDifficultyLevel>>;
  myPlayerSide: PlayerSide;
  gameState: GameState;
  recordedMoves: ReplayMove[];
  undoStack: GameState[];
  undoMovesLenStack: number[];
  undosUsed?: number;
  clocks: Record<PlayerSide, number>;
  isFullscreen?: boolean;
  savedAt: number;
}

const ACTIVE_GAME_SESSION_KEY = 'chesslab_active_game_v1';
const ACTIVE_GAME_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;
const MAX_PERSISTED_UNDO_ENTRIES = 12;

export function saveActiveGameSession(
  session: StoredActiveGameSession,
  storageOverride?: StorageLike
): void {
  const store = getSafeLocalStorage(storageOverride);
  if (!store) return;
  const trimmedUndo = session.undoStack.slice(-MAX_PERSISTED_UNDO_ENTRIES);
  const trimmedUndoLens = session.undoMovesLenStack.slice(-MAX_PERSISTED_UNDO_ENTRIES);
  const payload: StoredActiveGameSession = {
    ...session,
    undoStack: trimmedUndo,
    undoMovesLenStack: trimmedUndoLens,
  };
  try {
    store.setItem(ACTIVE_GAME_SESSION_KEY, JSON.stringify(payload));
  } catch {
    // Fallback without undo snapshots if quota is tight
    try {
      store.setItem(
        ACTIVE_GAME_SESSION_KEY,
        JSON.stringify({
          ...payload,
          undoStack: [],
          undoMovesLenStack: [],
        })
      );
    } catch {
      // ignore quota / restricted webview
    }
  }
}

export function loadActiveGameSession(
  expectedUserId?: string,
  storageOverride?: StorageLike
): StoredActiveGameSession | null {
  const store = getSafeLocalStorage(storageOverride);
  if (!store) return null;
  try {
    const raw = store.getItem(ACTIVE_GAME_SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as StoredActiveGameSession;
    if (
      !parsed ||
      typeof parsed.userId !== 'string' ||
      (expectedUserId && parsed.userId !== expectedUserId) ||
      (parsed.mode !== 'ai' && parsed.mode !== 'local' && parsed.mode !== 'analysis') ||
      parsed.phase !== 'playing' ||
      !parsed.gameState ||
      parsed.gameState.winner ||
      !parsed.gameState.board ||
      !Array.isArray(parsed.gameState.board.cells) ||
      parsed.gameState.board.cells.length === 0 ||
      !parsed.gameState.pieces ||
      !Array.isArray(parsed.gameState.activeSides) ||
      Date.now() - (parsed.savedAt || 0) > ACTIVE_GAME_MAX_AGE_MS
    ) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function clearActiveGameSession(storageOverride?: StorageLike): void {
  try {
    getSafeLocalStorage(storageOverride)?.removeItem(ACTIVE_GAME_SESSION_KEY);
  } catch {
    // ignore
  }
}

const PIECE_DRAFT_KEY = 'chesslab_piece_draft_v1';

export function savePieceDraft(piece: PieceDef, storageOverride?: StorageLike): void {
  const store = getSafeLocalStorage(storageOverride);
  if (!store) return;
  try {
    store.setItem(PIECE_DRAFT_KEY, JSON.stringify(piece));
  } catch {
    // ignore quota
  }
}

export function loadPieceDraft(storageOverride?: StorageLike): PieceDef | null {
  const store = getSafeLocalStorage(storageOverride);
  if (!store) return null;
  try {
    const raw = store.getItem(PIECE_DRAFT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as PieceDef;
    if (!parsed || typeof parsed !== 'object' || !parsed.moves) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function clearPieceDraft(storageOverride?: StorageLike): void {
  try {
    getSafeLocalStorage(storageOverride)?.removeItem(PIECE_DRAFT_KEY);
  } catch {
    // ignore
  }
}

export async function syncProfileToServer(profile: Profile): Promise<Profile | null> {
  try {
    const res = await fetch('/api/profile', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(profile),
    });
    if (!res.ok) return null;
    return (await res.json()) as Profile;
  } catch {
    return null;
  }
}

export async function fetchPublicVariants(query = ''): Promise<Variant[]> {
  try {
    const q = encodeURIComponent(query.trim());
    const res = await fetch(`/api/variants?q=${q}`);
    if (!res.ok) return [];
    const data = (await res.json()) as { variants: Variant[] };
    return data.variants || [];
  } catch {
    return [];
  }
}

export async function fetchVariantById(id: string): Promise<Variant | null> {
  try {
    const res = await fetch(`/api/variants/${encodeURIComponent(id)}`);
    if (!res.ok) return null;
    const data = (await res.json()) as { variant: Variant };
    return data.variant || null;
  } catch {
    return null;
  }
}

export async function fetchVariantLineage(id: string): Promise<{
  ancestors: Variant[];
  branches: Variant[];
}> {
  try {
    const res = await fetch(`/api/variants/${encodeURIComponent(id)}/lineage`);
    if (!res.ok) return { ancestors: [], branches: [] };
    return (await res.json()) as { ancestors: Variant[]; branches: Variant[] };
  } catch {
    return { ancestors: [], branches: [] };
  }
}

export async function publishVariantToServer(variant: Variant): Promise<Variant | null> {
  try {
    const res = await fetch('/api/variants', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(variant),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { variant: Variant };
    return data.variant;
  } catch {
    return null;
  }
}

export async function rateVariantOnServer(
  variantId: string,
  userId: string,
  stars: number
): Promise<{ ratingSum: number; ratingCount: number } | null> {
  try {
    const res = await fetch(`/api/variants/${encodeURIComponent(variantId)}/rate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userId, stars }),
    });
    if (!res.ok) return null;
    return (await res.json()) as { ratingSum: number; ratingCount: number };
  } catch {
    return null;
  }
}

export async function addCommentOnServer(
  variantId: string,
  authorId: string,
  authorName: string,
  text: string
): Promise<Variant | null> {
  try {
    const res = await fetch(`/api/variants/${encodeURIComponent(variantId)}/comments`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ authorId, authorName, text }),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { variant: Variant };
    return data.variant;
  } catch {
    return null;
  }
}

export async function recordGameOnServer(record: {
  userId: string;
  variantId: string | null;
  playerEolAfter?: number;
  result: GameRecord['result'];
}): Promise<void> {
  try {
    await fetch('/api/games/record', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(record),
    });
  } catch {
    // Offline fallback handled locally
  }
}

export function cloneBoardConfig(b: BoardConfig): BoardConfig {
  return JSON.parse(JSON.stringify(b)) as BoardConfig;
}
