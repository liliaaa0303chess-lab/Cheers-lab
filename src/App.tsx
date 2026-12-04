import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
  Compass,
  Hammer,
  History,
  Home,
  Library,
  Play,
  Settings,
  X,
} from 'lucide-react';
import { BattleIntroOverlay, getBattleCardFromProfile } from './components/BattleCard';
import { BotRebellionModal, type BotChallengeTier } from './components/BotRebellionModal';
import { ChessPieceArtwork } from './components/ChessPieceArtwork';
import { ErrorBoundary } from './components/ErrorBoundary';
import { FriendRequestModal } from './components/FriendRequestModal';
import { GamePlay } from './components/GamePlay';
import { GoldRewardModal } from './components/GoldRewardModal';
import { UltraMysteryBoxModal } from './components/UltraMysteryBoxModal';
import { DiscoverView } from './components/DiscoverView';
import { HistoryView } from './components/HistoryView';
import { HomeView, type ScreenId } from './components/HomeView';
import { LibraryView } from './components/LibraryView';
import { PieceCreator } from './components/PieceCreator';
import { PlayerProfileModal } from './components/PlayerProfileModal';
import { type PlayRubricId } from './components/PlayRubrics';
import { SettingsView } from './components/SettingsView';
import { OfflineIndicator } from './components/OfflineIndicator';
import { PWAInstallButton } from './components/PWAInstallButton';
import { StreakAndChallengeModal } from './components/StreakAndChallengeModal';
import { TutorialModal } from './components/TutorialModal';
import { usePWAInstall } from './hooks/usePWAInstall';
import {
  createEmptyDraftVariant,
  VariantCreator,
} from './components/VariantCreator';
import {
  auth,
  createUserWithEmailAndPassword,
  getRedirectResult,
  googleProvider,
  onAuthStateChanged,
  reload,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signInWithRedirect,
  signOut,
  type User,
} from './firebase';
import type {
  AppSettings,
  AppState,
  AssetVisibility,
  BattleCardData,
  BoardConfig,
  FriendEntry,
  FriendRequestEntry,
  GameInviteEntry,
  GameMode,
  GameRecord,
  OnlineAiSeat,
  OnlineHumanSeat,
  PieceDef,
  PlayerSide,
  Profile,
  PublicPlayerProfile,
  SavedTheme,
  Variant,
} from './types/chess';
import {
  clearGameInviteFirestore,
  deleteVariantFromFirestore,
  fetchFullPlayerProfileFirestore,
  fetchVariantByIdFromFirestore,
  incrementVariantGamesInFirestore,
  loadUserProfileFromFirestore,
  publishVariantToFirestore,
  rateVariantInFirestore,
  recordGameInFirestore,
  removeFriendshipFirestore,
  respondFriendRequestFirestore,
  sendFriendRequestFirestore,
  sendGameInviteFirestore,
  subscribeFriendshipsFirestore,
  subscribeIncomingFriendRequestsFirestore,
  subscribeIncomingGameInvitesFirestore,
  subscribePublicVariantsFromFirestore,
  syncPublicBoardToFirestore,
  syncPublicPieceToFirestore,
  syncUserProfileToFirestore,
  updatePresenceInFirestore,
} from './utils/firestoreSync';
import {
  clearActiveGameSession,
  clearActiveOnlineSession,
  clearPieceDraft,
  clearSessionNav,
  createBlankState,
  fetchPublicVariants,
  fetchVariantById,
  loadActiveGameSession,
  loadActiveOnlineSession,
  loadLocalState,
  loadSessionNav,
  publishVariantToServer,
  rateVariantOnServer,
  recordGameOnServer,
  saveLocalState,
  saveSessionNav,
  syncProfileToServer,
} from './utils/storage';
import {
  generateGuestNickname,
  isContentFamilyFriendly,
  validateFamilyFriendlyText,
} from './utils/moderation';
import {
  applyAllBotChallengeBonuses,
  backfillBotChallengesFromHistory,
  BOT_RESPECT_PIECES,
  BOT_RESPECT_VARIANT_ID,
  createBotRespectVariant,
  createSecretRebellion16Variant,
  createSecretRebellionVariant,
  getBotChallengeProgress,
  inferAiLevelFromRecord,
  mergeBotChallenges,
  recordBotChallengeWin,
  SECRET_REBELLION_16_PIECES,
  SECRET_REBELLION_16_VARIANT_ID,
  SECRET_REBELLION_PIECES,
  SECRET_REBELLION_VARIANT_ID,
} from './utils/botChallenge';
import {
  BIG_GOLD_MYTHIC_PIECES,
  ensureUnlockedGoldVariants,
  getNewlyUnlockedGoldRewards,
  getUnlockedTitlesForProfile,
  getUnlockedUltraBoards,
  getUnlockedUltraPieces,
  GOLD_100K_BOX_THRESHOLD,
  GOLD_100_MYTHIC_PIECE,
  isUltraChestTitle,
  rollSmallUltraMysteryBoxReward,
  rollUltraMysteryBoxReward,
  SMALL_GOLD_PIECES,
  STREAK_BONUS_PIECES,
  type NewlyUnlockedGoldRewardItem,
  type UltraMysteryBoxReward,
} from './utils/goldRewards';
import { evaluateDailyStreak, getStreakRank } from './utils/streaks';
import {
  advanceChaosRun,
  consumeSmallUltraMysteryBox,
  consumeUltraMysteryBox,
  createDefaultEngagementState,
  ensureDailyQuestsForDate,
  ensureWeeklyQuestForDate,
  evaluateDiscoveryQuests,
  getLocalDateKey,
  grantSmallInstallUltraBox,
  grantUltraMysteryBoxes,
  isChaosRunLockedToday,
  isDailyChallengePlayedToday,
  loadEngagementState,
  recordCompetitiveWinStreakOutcome,
  recordDailyQuestGameOutcome,
  recordDailyQuestVariantCreated,
  recordWeeklyQuestGameOutcome,
  recordWeeklyQuestVariantCreated,
  revealDailyQuestById,
  revealWeeklyQuest,
  saveEngagementState,
  setDailyQuestsCardVisibility,
  setHomeWidgetVisibility,
  setQuestsCardVisibility,
  type DailyQuestTargetAction,
  type DiscoveryQuestMeta,
  type EngagementState,
} from './utils/dailyAndChaos';
import { safeUuid } from './utils/safeId';
import { extractRoomCodeInput } from './utils/appUrl';
import { isBotChallengeValidWithUndos } from './utils/undoPolicy';

const AVATAR_SYMBOLS = ['♔', '♕', '♖', '♗', '♘', '★', '⚡', '✦'];
const TUTORIAL_SEEN_KEY = 'chesslab_tutorial_v2_seen';
const PENDING_DEEP_LINK_KEY = 'chesslab_pending_deep_link';
const VALID_SCREENS: ScreenId[] = [
  'home',
  'create',
  'pieces',
  'discover',
  'play',
  'history',
  'library',
  'settings',
];

export default function App() {
  const [state, setState] = useState<AppState>(() => loadLocalState());
  const [screen, setScreen] = useState<ScreenId>(() => {
    const saved = loadSessionNav();
    if (saved && VALID_SCREENS.includes(saved.screen as ScreenId)) {
      return saved.screen as ScreenId;
    }
    return 'home';
  });
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [showTutorial, setShowTutorial] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [cloudConnecting, setCloudConnecting] = useState(false);
  const [cloudAuthError, setCloudAuthError] = useState<string | null>(null);
  const [challengeModalTab, setChallengeModalTab] = useState<'streak' | 'bots' | null>(null);
  const [botRebellionModalTier, setBotRebellionModalTier] = useState<BotChallengeTier | null>(null);
  const [pendingGoldRewards, setPendingGoldRewards] = useState<NewlyUnlockedGoldRewardItem[]>([]);
  const [ultraBoxModalOpen, setUltraBoxModalOpen] = useState(false);
  const [ultraBoxVariant, setUltraBoxVariant] = useState<'normal' | 'small'>('normal');
  const [ultraBoxRewardResult, setUltraBoxRewardResult] = useState<UltraMysteryBoxReward | null>(null);
  const [dismissedFriendReqIds, setDismissedFriendReqIds] = useState<string[]>([]);
  const [friendModalAllowed, setFriendModalAllowed] = useState<boolean>(true);
  const [justFinishedGame, setJustFinishedGame] = useState<boolean>(false);
  const [openSettingsGoldNonce, setOpenSettingsGoldNonce] = useState(0);
  const lastKnownGoldCoinsRef = useRef<number>(
    Math.max(0, Math.trunc(state.profile.goldCoins || 0))
  );
  const suppressNextGoldCelebrationRef = useRef<boolean>(false);
  const cloudMergedUidRef = useRef<string | null>(null);
  const cloudMergeInFlightRef = useRef<Promise<boolean> | null>(null);
  const lastSyncedProfileSigRef = useRef<string>('');
  const pendingStreakToastRef = useRef<{ key: string; message: string } | null>(null);
  const lastConsumedStreakToastKeyRef = useRef<string>('');
  const prevBotTierFlagsRef = useRef<{ r8: boolean; r16: boolean; r20: boolean }>({
    r8: Boolean(state.profile.botRebellionUnlocked),
    r16: Boolean(state.profile.botRebellion16Unlocked),
    r20: Boolean(state.profile.botRespectUnlocked),
  });
  const skipNextBotModalRef = useRef<boolean>(false);
  const [dismissedInstallBanner, setDismissedInstallBanner] = useState(false);
  const [incomingFriendRequests, setIncomingFriendRequests] = useState<FriendRequestEntry[]>([]);
  const [sentFriendRequestUids, setSentFriendRequestUids] = useState<string[]>([]);
  const [incomingGameInvites, setIncomingGameInvites] = useState<GameInviteEntry[]>([]);
  const [onlineStatusByUid, setOnlineStatusByUid] = useState<Record<string, boolean>>({});
  const [profileModalState, setProfileModalState] = useState<{
    open: boolean;
    loading: boolean;
    player: PublicPlayerProfile | null;
  }>({ open: false, loading: false, player: null });
  const [previewBattleIntro, setPreviewBattleIntro] = useState<{
    open: boolean;
    opponent: BattleCardData;
  } | null>(null);
  const [pendingFriendInvite, setPendingFriendInvite] = useState<{
    toUid: string;
    toNickname: string;
    variantId: string;
    nonce: number;
  } | null>(null);
  const [pendingFriendLink, setPendingFriendLink] = useState<{
    uid: string;
    name?: string;
  } | null>(() => {
    if (typeof window === 'undefined') return null;
    const params = new URLSearchParams(window.location.search);
    const friendUid = params.get('friend')?.trim();
    if (!friendUid) return null;
    return {
      uid: friendUid,
      name: params.get('name')?.trim() || undefined,
    };
  });

  const stateRef = useRef(state);
  stateRef.current = state;
  const presenceWsRef = useRef<WebSocket | null>(null);
  const {
    isInstallable: pwaInstallable,
    isInstalled: pwaInstalled,
    isInIframe: pwaInIframe,
  } = usePWAInstall();

  // Onboarding first-run pseudo
  const [onboardingNick, setOnboardingNick] = useState('');
  const [onboardingSymbol, setOnboardingSymbol] = useState('♔');
  const [onboardingColor, setOnboardingColor] = useState('#7ebcff');

  // Active editing/playing state (restored across unexpected browser reloads/OS discards)
  const [variantDraft, setVariantDraft] = useState<Variant>(() => {
    const saved = loadSessionNav();
    if (
      saved?.variantDraft &&
      typeof saved.variantDraft.board?.rows === 'number' &&
      saved.variantDraft.board.rows >= 2 &&
      typeof saved.variantDraft.board?.cols === 'number' &&
      saved.variantDraft.board.cols >= 2 &&
      Array.isArray(saved.variantDraft.board?.cells) &&
      saved.variantDraft.board.cells.length > 0 &&
      saved.variantDraft.setup &&
      typeof saved.variantDraft.setup === 'object' &&
      Array.isArray(saved.variantDraft.pieces)
    ) {
      return saved.variantDraft;
    }
    return createEmptyDraftVariant(loadLocalState().profile);
  });
  const [selectedPlayVariantId, setSelectedPlayVariantId] = useState<string | null>(() => {
    const saved = loadSessionNav();
    if (saved?.selectedPlayVariantId) return saved.selectedPlayVariantId;
    return loadLocalState().variants[0]?.id || null;
  });
  const [playInitialMode, setPlayInitialMode] = useState<GameMode>(() => {
    const saved = loadSessionNav();
    return saved?.playInitialMode || 'ai';
  });
  const [playInitialCompetitive, setPlayInitialCompetitive] = useState<boolean>(() => {
    const saved = loadSessionNav();
    return saved ? saved.playInitialCompetitive : true;
  });
  const [playInitialRubric, setPlayInitialRubric] = useState<PlayRubricId>(() => {
    const saved = loadSessionNav();
    const rub = saved?.playInitialRubric;
    return rub === 'daily' || rub === 'chaos' || rub === 'classic' ? rub : 'classic';
  });
  const [variantCreatorMode, setVariantCreatorMode] = useState<'express' | 'full'>(() => {
    const saved = loadSessionNav();
    if (saved?.variantCreatorMode === 'express' || saved?.variantCreatorMode === 'full') {
      return saved.variantCreatorMode;
    }
    return saved?.variantDraft?.id ? 'full' : 'express';
  });
  const [quickLaunchIntent, setQuickLaunchIntent] = useState<{
    action: 'quick' | 'daily' | 'chaos';
    nonce: number;
  } | null>(null);
  const [engagementState, setEngagementState] = useState<EngagementState>(() =>
    loadEngagementState()
  );
  const engagementRef = useRef<EngagementState>(engagementState);
  engagementRef.current = engagementState;

  const updateEngagementState = (
    nextOrFn: EngagementState | ((prev: EngagementState) => EngagementState)
  ) => {
    setEngagementState((prev) => {
      const next =
        typeof nextOrFn === 'function' ? nextOrFn(engagementRef.current || prev) : nextOrFn;
      engagementRef.current = next;
      return next;
    });
  };
  const [initialJoinRoomCode, setInitialJoinRoomCode] = useState<string>('');
  const [publicVariants, setPublicVariants] = useState<Variant[]>([]);
  const [matchedOnlineRoom, setMatchedOnlineRoom] = useState<{
    roomId: string;
    code: string;
    yourSide: PlayerSide;
    competitive?: boolean;
    opponent: {
      userId: string;
      nickname: string;
      eol: number;
      avatarColor?: string;
      avatarSymbol?: string;
      title?: string;
      ultraTitle?: string;
      streakPieceSymbol?: string;
      streakPieceLabel?: string;
      battleCardStyle?: Profile['battleCardStyle'];
      theme?: { boardTexture?: string; boardLight?: string; boardDark?: string };
    };
    participants?: OnlineHumanSeat[];
    aiSeats?: OnlineAiSeat[];
    hostUserId?: string;
    variant?: Variant;
    ws: WebSocket;
  } | null>(null);

  const notify = (msg: string) => {
    setToastMsg(msg);
  };

  const scrollToPageTop = () => {
    window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
    document.documentElement.scrollTop = 0;
    document.body.scrollTop = 0;
    requestAnimationFrame(() => {
      window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
      document.documentElement.scrollTop = 0;
      document.body.scrollTop = 0;
    });
  };

  const navigateToScreen = (next: ScreenId) => {
    setJustFinishedGame(false);
    if (next !== 'play') {
      setQuickLaunchIntent(null);
    }
    setScreen(next);
    scrollToPageTop();
  };

  const triggerQuickWidgetAction = (action: 'quick' | 'daily' | 'chaos') => {
    const today = getLocalDateKey();
    const savedActive = loadActiveGameSession(stateRef.current.profile.id);
    if (action === 'daily') {
      if (savedActive?.challengeCtx?.kind === 'daily') {
        setPlayInitialRubric('daily');
        setPlayInitialMode('ai');
        setPlayInitialCompetitive(false);
        setQuickLaunchIntent(null);
        navigateToScreen('play');
        return;
      }
      if (isDailyChallengePlayedToday(engagementRef.current, today)) {
        notify('Défi du jour déjà effectué aujourd’hui — revenez demain !');
        return;
      }
    }
    if (action === 'chaos') {
      if (isChaosRunLockedToday(engagementRef.current, today)) {
        notify('Tour du Chaos déjà terminé pour aujourd’hui — revenez demain !');
        return;
      }
      if (savedActive?.challengeCtx?.kind === 'chaos') {
        setPlayInitialRubric('chaos');
        setPlayInitialMode('ai');
        setPlayInitialCompetitive(false);
        setQuickLaunchIntent(null);
        navigateToScreen('play');
        return;
      }
    }
    if (action === 'quick' && savedActive?.challengeCtx?.kind === 'chaos') {
      updateEngagementState((prev) => advanceChaosRun(prev, false, today).nextState);
    }
    clearActiveGameSession();
    setPlayInitialRubric(action === 'quick' ? 'classic' : action);
    setPlayInitialMode('ai');
    setPlayInitialCompetitive(action === 'quick');
    setQuickLaunchIntent({ action, nonce: Date.now() });
    navigateToScreen('play');
  };

  const handleToggleHomeWidget = (visible: boolean) => {
    updateEngagementState((prev) => setHomeWidgetVisibility(prev, visible));
  };

  const handleToggleQuestsCard = (visible: boolean) => {
    updateEngagementState((prev) => setQuestsCardVisibility(prev, visible));
  };

  const handleToggleDailyQuestsCard = (visible: boolean) => {
    updateEngagementState((prev) => setDailyQuestsCardVisibility(prev, visible));
  };

  const handleRevealDailyQuest = (questId: string) => {
    updateEngagementState((prev) => revealDailyQuestById(prev, questId));
  };

  const handleRevealWeeklyQuest = () => {
    updateEngagementState((prev) => revealWeeklyQuest(prev));
  };

  const handleOpenUltraBoxModal = () => {
    setUltraBoxVariant('normal');
    setUltraBoxRewardResult(null);
    setUltraBoxModalOpen(true);
  };

  const handleOpenSmallUltraBoxModal = () => {
    setUltraBoxVariant('small');
    setUltraBoxRewardResult(null);
    setUltraBoxModalOpen(true);
  };

  const handleRollOpenUltraBox = () => {
    const isSmall = ultraBoxVariant === 'small';
    const res = isSmall
      ? consumeSmallUltraMysteryBox(engagementRef.current)
      : consumeUltraMysteryBox(engagementRef.current);
    if (!res.consumed) return;
    updateEngagementState(res.nextState);
    const prize = isSmall
      ? rollSmallUltraMysteryBoxReward(stateRef.current.profile)
      : rollUltraMysteryBoxReward(stateRef.current.profile);
    setUltraBoxRewardResult(prize);
    setState((prev) => {
      const nextUltraIds = prize.rewardId
        ? Array.from(new Set([...(prev.profile.ultraRewardIds || []), prize.rewardId]))
        : prev.profile.ultraRewardIds;
      const nextProfile: Profile = {
        ...prev.profile,
        goldCoins:
          Math.max(0, Math.trunc(prev.profile.goldCoins || 0)) +
          (prize.kind === 'gold' ? Math.max(0, Math.trunc(prize.goldAmount || 0)) : 0),
        ...(nextUltraIds ? { ultraRewardIds: nextUltraIds } : {}),
      };
      return {
        ...prev,
        profile: nextProfile,
        pieces: appendUnlockedBonusPieces(prev.pieces, nextProfile),
        boards: appendUnlockedUltraBoards(prev.boards, nextProfile),
      };
    });
  };

  const handleQuestAction = (target: DiscoveryQuestMeta['targetAction'] | DailyQuestTargetAction) => {
    if (target === 'daily') {
      triggerQuickWidgetAction('daily');
      return;
    }
    if (target === 'chaos') {
      triggerQuickWidgetAction('chaos');
      return;
    }
    if (target === 'play') {
      clearActiveGameSession();
      setPlayInitialRubric('classic');
      setPlayInitialMode('ai');
      setPlayInitialCompetitive(true);
      navigateToScreen('play');
      return;
    }
    navigateToScreen(target);
  };

  // Automatic rollover check: daily quests reset every day & weekly quest resets every Monday
  useEffect(() => {
    const syncQuestsRollover = () => {
      const dailyCheck = ensureDailyQuestsForDate(engagementRef.current);
      const weeklyCheck = ensureWeeklyQuestForDate(dailyCheck.nextState);
      if (dailyCheck.resetOccurred || weeklyCheck.resetOccurred) {
        updateEngagementState(weeklyCheck.nextState);
      }
    };
    syncQuestsRollover();
    const timer = window.setInterval(syncQuestsRollover, 60_000);
    const onVis = () => {
      if (document.visibilityState === 'visible') syncQuestsRollover();
    };
    document.addEventListener('visibilitychange', onVis);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', onVis);
    };
  }, []);

  const questsInitializedRef = useRef(false);
  useEffect(() => {
    if (!state.profile.nickname) return;
    const res = evaluateDiscoveryQuests(engagementState, {
      playerId: state.profile.id,
      playerNickname: state.profile.nickname,
      gamesPlayed: state.profile.gamesPlayed,
      history: state.history,
      variants: state.variants,
      dailyCompletedDates: engagementState.daily.completedDates,
    });
    if (res.changed) {
      setEngagementState(res.nextState);
      if (res.awardedGold > 0) {
        setState((prev) => ({
          ...prev,
          profile: {
            ...prev.profile,
            goldCoins: Math.max(0, Math.trunc(prev.profile.goldCoins || 0)) + res.awardedGold,
          },
        }));
        if (questsInitializedRef.current) {
          if (res.newlyCompleted.length === 1) {
            notify(
              `Objectif validé : « ${res.newlyCompleted[0].title} » (+${res.awardedGold} éclat${res.awardedGold > 1 ? 's' : ''} d’or) !`
            );
          } else {
            notify(
              `${res.newlyCompleted.length} objectifs validés (+${res.awardedGold} éclats d’or) !`
            );
          }
        }
      }
    }
    questsInitializedRef.current = true;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    state.profile.nickname,
    state.profile.gamesPlayed,
    state.history.length,
    state.variants.length,
    engagementState.daily.completedDates.length,
  ]);

  useEffect(() => {
    const currentCoins = Math.max(0, Math.trunc(state.profile.goldCoins || 0));
    const prevCoins = lastKnownGoldCoinsRef.current;
    lastKnownGoldCoinsRef.current = currentCoins;

    if (!state.profile.nickname) return;
    if (suppressNextGoldCelebrationRef.current) {
      suppressNextGoldCelebrationRef.current = false;
      return;
    }

    if (currentCoins > prevCoins) {
      const unlocked = getNewlyUnlockedGoldRewards(
        prevCoins,
        currentCoins,
        state.profile.gold1000Choice
      );
      if (unlocked.length > 0) {
        setPendingGoldRewards((prev) => {
          const existingIds = new Set(prev.map((x) => x.id));
          const fresh = unlocked.filter((x) => !existingIds.has(x.id));
          return fresh.length > 0 ? [...prev, ...fresh] : prev;
        });
      }
    }
  }, [state.profile.goldCoins, state.profile.nickname, state.profile.gold1000Choice]);

  useEffect(() => {
    const currentCoins = Math.max(0, Math.trunc(state.profile.goldCoins || 0));
    if (
      state.profile.nickname &&
      currentCoins >= GOLD_100K_BOX_THRESHOLD &&
      !engagementState.ultra100kBoxAwarded
    ) {
      updateEngagementState((prev) =>
        grantUltraMysteryBoxes(prev, 1, { mark100kAwarded: true })
      );
      setUltraBoxVariant('normal');
      setUltraBoxRewardResult(null);
      setUltraBoxModalOpen(true);
      notify('Palier 100 000 Éclats d’or atteint : vous avez débloqué une Boîte Mystère Ultra !');
    }
  }, [state.profile.goldCoins, state.profile.nickname, engagementState.ultra100kBoxAwarded]);

  const smallBoxAutoOpenedRef = useRef(false);

  // Petit Coffre Mystère Ultra offert à tous les joueurs qui installent ou ont déjà installé l’application PWA
  useEffect(() => {
    if (!state.profile.nickname) return;

    if (pwaInstalled && !engagementState.installSmallUltraBoxAwarded) {
      updateEngagementState((prev) => grantSmallInstallUltraBox(prev).nextState);
      notify('Petit Coffre Mystère Ultra offert pour l’installation de Chess Lab !');
    }

    const pendingSmall =
      pwaInstalled && !engagementState.installSmallUltraBoxAwarded
        ? 1
        : Math.max(0, engagementState.pendingSmallUltraBoxes || 0);

    if (
      pendingSmall > 0 &&
      !smallBoxAutoOpenedRef.current &&
      !ultraBoxModalOpen &&
      screen !== 'play' &&
      !showTutorial &&
      pendingGoldRewards.length === 0
    ) {
      smallBoxAutoOpenedRef.current = true;
      setUltraBoxVariant('small');
      setUltraBoxRewardResult(null);
      setUltraBoxModalOpen(true);
    }
  }, [
    pwaInstalled,
    state.profile.nickname,
    engagementState.installSmallUltraBoxAwarded,
    engagementState.pendingSmallUltraBoxes,
    ultraBoxModalOpen,
    screen,
    showTutorial,
    pendingGoldRewards.length,
  ]);

  useEffect(() => {
    scrollToPageTop();
  }, [screen, Boolean(state.profile.nickname)]);

  useEffect(() => {
    if (!toastMsg) return;
    const t = setTimeout(() => setToastMsg(null), 2800);
    return () => clearTimeout(t);
  }, [toastMsg]);

  // Debounced local persistence + flush on pagehide / visibilitychange
  const sessionNavRef = useRef({
    screen,
    selectedPlayVariantId,
    playInitialMode,
    playInitialCompetitive,
    playInitialRubric,
    variantCreatorMode,
    variantDraft,
  });
  sessionNavRef.current = {
    screen,
    selectedPlayVariantId,
    playInitialMode,
    playInitialCompetitive,
    playInitialRubric,
    variantCreatorMode,
    variantDraft,
  };
  const lastPublicFetchRef = useRef<number>(0);

  useLayoutEffect(() => {
    saveLocalState(state);
  }, [state]);

  useLayoutEffect(() => {
    saveSessionNav(sessionNavRef.current);
  }, [
    screen,
    selectedPlayVariantId,
    playInitialMode,
    playInitialCompetitive,
    playInitialRubric,
    variantCreatorMode,
    variantDraft,
  ]);

  useEffect(() => {
    const flushNow = () => {
      saveLocalState(stateRef.current);
      saveSessionNav(sessionNavRef.current);
    };
    const onVisibilityChange = () => {
      if (document.visibilityState === 'hidden') flushNow();
    };
    window.addEventListener('pagehide', flushNow);
    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => {
      window.removeEventListener('pagehide', flushNow);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      flushNow();
    };
  }, []);

  // Sync theme dark/light & accent color (keep html/body background matched to prevent white flash)
  useEffect(() => {
    const root = document.documentElement;
    if (state.settings.theme === 'dark') {
      root.classList.add('dark');
      root.style.backgroundColor = '#0d1118';
      document.body.style.backgroundColor = '#0d1118';
    } else {
      root.classList.remove('dark');
      root.style.backgroundColor = '#f8fafc';
      document.body.style.backgroundColor = '#f8fafc';
    }
    root.style.setProperty('--accent-color', state.settings.accent || '#7ebcff');
  }, [state.settings.theme, state.settings.accent]);

  const appendUnlockedBonusPieces = (pieces: PieceDef[], profile: Profile): PieceDef[] => {
    let next = pieces;
    const bestStreak = Math.max(profile.bestLoginStreak || 0, profile.loginStreak || 0);
    for (const bonus of STREAK_BONUS_PIECES) {
      if (bestStreak >= bonus.minDays && !next.some((p) => p.id === bonus.piece.id)) {
        next = [bonus.piece, ...next];
      }
    }
    if (
      (profile.goldCoins || 0) >= 100 &&
      profile.gold100Choice === 'board_piece' &&
      !next.some((p) => p.id === GOLD_100_MYTHIC_PIECE.id)
    ) {
      next = [GOLD_100_MYTHIC_PIECE, ...next];
    }
    for (const small of SMALL_GOLD_PIECES) {
      if ((profile.goldCoins || 0) >= small.coinsRequired && !next.some((p) => p.id === small.piece.id)) {
        next = [small.piece, ...next];
      }
    }
    for (const big of BIG_GOLD_MYTHIC_PIECES) {
      if ((profile.goldCoins || 0) >= big.coinsRequired && !next.some((p) => p.id === big.piece.id)) {
        next = [big.piece, ...next];
      }
    }
    if (profile.botRebellionUnlocked) {
      for (const secPiece of SECRET_REBELLION_PIECES) {
        if (!next.some((p) => p.id === secPiece.id)) {
          next = [secPiece, ...next];
        }
      }
    }
    if (profile.botRebellion16Unlocked) {
      for (const secPiece16 of SECRET_REBELLION_16_PIECES) {
        if (!next.some((p) => p.id === secPiece16.id)) {
          next = [secPiece16, ...next];
        }
      }
    }
    if (profile.botRespectUnlocked) {
      for (const respectPiece of BOT_RESPECT_PIECES) {
        if (!next.some((p) => p.id === respectPiece.id)) {
          next = [respectPiece, ...next];
        }
      }
    }
    for (const ultraPiece of getUnlockedUltraPieces(profile)) {
      if (!next.some((p) => p.id === ultraPiece.id)) {
        next = [ultraPiece, ...next];
      }
    }
    return next;
  };

  const appendUnlockedUltraBoards = (boards: BoardConfig[], profile: Profile): BoardConfig[] => {
    let next = boards;
    for (const item of getUnlockedUltraBoards(profile)) {
      if (!next.some((b) => b.id === item.board.id)) {
        next = [item.board, ...next];
      }
    }
    return next;
  };

  const ensureSecretRebellionVariant = (variants: Variant[], profile: Profile): Variant[] => {
    let nextVariants = ensureUnlockedGoldVariants(variants, profile);
    if (profile.botRebellionUnlocked) {
      const existing = nextVariants.find((v) => v.id === SECRET_REBELLION_VARIANT_ID);
      if (!existing) {
        nextVariants = [createSecretRebellionVariant(profile), ...nextVariants];
      } else {
        const ver = existing.versions?.[0]?.version ?? 1;
        if (ver < 3) {
          const upgraded = createSecretRebellionVariant(profile);
          nextVariants = nextVariants.map((v) =>
            v.id === SECRET_REBELLION_VARIANT_ID
              ? {
                  ...upgraded,
                  games: v.games || 0,
                  ratingSum: v.ratingSum || 0,
                  ratingCount: v.ratingCount || 0,
                }
              : v
          );
        }
      }
    }
    if (profile.botRebellion16Unlocked && !nextVariants.some((v) => v.id === SECRET_REBELLION_16_VARIANT_ID)) {
      nextVariants = [createSecretRebellion16Variant(profile), ...nextVariants];
    }
    if (profile.botRespectUnlocked && !nextVariants.some((v) => v.id === BOT_RESPECT_VARIANT_ID)) {
      nextVariants = [createBotRespectVariant(profile), ...nextVariants];
    }
    return nextVariants;
  };

  // Daily chess streak evaluation + backfill of past bot victories + bonus piece grants
  useEffect(() => {
    const syncDailyProgress = () => {
      if (!stateRef.current.profile.nickname) return;

      setState((prev) => {
        if (!prev.profile.nickname) return prev;

        const streakRes = evaluateDailyStreak(prev.profile);
        const backfilledProfile = backfillBotChallengesFromHistory(
          streakRes.nextProfile,
          prev.history
        );
        const prog = getBotChallengeProgress(backfilledProfile);
        const unlock8 = prog.is8Complete && !prev.profile.botRebellionUnlocked;
        const unlock16 = prog.is16Complete && !prev.profile.botRebellion16Unlocked;
        const unlock20 = prog.is20Complete && !prev.profile.botRespectUnlocked;
        const unlockedProfile: Profile = {
          ...backfilledProfile,
          botRebellionUnlocked: Boolean(backfilledProfile.botRebellionUnlocked || prog.is8Complete),
          botRebellion16Unlocked: Boolean(backfilledProfile.botRebellion16Unlocked || prog.is16Complete),
          botRespectUnlocked: Boolean(backfilledProfile.botRespectUnlocked || prog.is20Complete),
        };
        const bonusRes = applyAllBotChallengeBonuses(unlockedProfile);
        const finalProfile = bonusRes.profile;

        const withStreakBonusPieces = appendUnlockedBonusPieces(prev.pieces, finalProfile);
        const piecesMissingBonus = withStreakBonusPieces.length !== prev.pieces.length;
        const withUltraBoards = appendUnlockedUltraBoards(prev.boards, finalProfile);
        const boardsMissingUltra = withUltraBoards.length !== prev.boards.length;
        const existingRebellionVar = prev.variants.find(
          (v) => v.id === SECRET_REBELLION_VARIANT_ID
        );
        const variantNeedsUpgradeOrInsert = Boolean(
          (finalProfile.botRebellionUnlocked &&
            (!existingRebellionVar || (existingRebellionVar.versions?.[0]?.version ?? 1) < 3)) ||
            (finalProfile.botRebellion16Unlocked &&
              !prev.variants.some((v) => v.id === SECRET_REBELLION_16_VARIANT_ID)) ||
            (finalProfile.botRespectUnlocked &&
              !prev.variants.some((v) => v.id === BOT_RESPECT_VARIANT_ID))
        );

        const withUnlockedVariants = ensureSecretRebellionVariant(prev.variants, finalProfile);
        const variantsMissingGold = withUnlockedVariants.length !== prev.variants.length;

        const profileChanged =
          streakRes.changed ||
          unlock8 ||
          unlock16 ||
          unlock20 ||
          bonusRes.granted ||
          piecesMissingBonus ||
          boardsMissingUltra ||
          variantNeedsUpgradeOrInsert ||
          variantsMissingGold ||
          JSON.stringify(finalProfile.botChallenges || {}) !==
            JSON.stringify(prev.profile.botChallenges || {});

        if (!profileChanged) return prev;

        if (streakRes.promoted) {
          const rank = getStreakRank(finalProfile.loginStreak || 1).current;
          pendingStreakToastRef.current = {
            key: `${finalProfile.lastStreakDate}:${finalProfile.loginStreak}:promoted`,
            message: `Promotion quotidienne ! ${rank.symbol} ${rank.title} (${finalProfile.loginStreak} j)`,
          };
        } else if (streakRes.incremented) {
          const rank = getStreakRank(finalProfile.loginStreak || 1).current;
          pendingStreakToastRef.current = {
            key: `${finalProfile.lastStreakDate}:${finalProfile.loginStreak}:inc`,
            message: `Série d’échiquier : ${finalProfile.loginStreak} jours (${rank.symbol}) · +${streakRes.coinsEarned} éclat${streakRes.coinsEarned > 1 ? 's' : ''} d’or`,
          };
        }

        return {
          ...prev,
          profile: finalProfile,
          pieces: withStreakBonusPieces,
          boards: withUltraBoards,
          variants: withUnlockedVariants,
        };
      });
    };

    syncDailyProgress();
    const onVis = () => {
      if (document.visibilityState === 'visible') syncDailyProgress();
    };
    document.addEventListener('visibilitychange', onVis);
    return () => document.removeEventListener('visibilitychange', onVis);
  }, [Boolean(state.profile.nickname)]);

  useEffect(() => {
    const pending = pendingStreakToastRef.current;
    if (pending && lastConsumedStreakToastKeyRef.current !== pending.key) {
      lastConsumedStreakToastKeyRef.current = pending.key;
      pendingStreakToastRef.current = null;
      notify(pending.message);
    }
  }, [state.profile.lastStreakDate, state.profile.loginStreak]);

  useEffect(() => {
    const r8 = Boolean(state.profile.botRebellionUnlocked);
    const r16 = Boolean(state.profile.botRebellion16Unlocked);
    const r20 = Boolean(state.profile.botRespectUnlocked);
    const prev = prevBotTierFlagsRef.current;
    prevBotTierFlagsRef.current = { r8, r16, r20 };

    if (skipNextBotModalRef.current) {
      skipNextBotModalRef.current = false;
      return;
    }

    if (r20 && !prev.r20) {
      setBotRebellionModalTier('20respect');
    } else if (r16 && !prev.r16) {
      setBotRebellionModalTier('16bots');
    } else if (r8 && !prev.r8) {
      setBotRebellionModalTier('8bots');
    }
  }, [
    state.profile.botRebellionUnlocked,
    state.profile.botRebellion16Unlocked,
    state.profile.botRespectUnlocked,
  ]);

  // Ensure mythic 100-gold piece is automatically granted when player selects board_piece choice
  useEffect(() => {
    if ((state.profile.goldCoins || 0) >= 100 && state.profile.gold100Choice === 'board_piece') {
      if (!state.pieces.some((p) => p.id === GOLD_100_MYTHIC_PIECE.id)) {
        setState((prev) => ({
          ...prev,
          pieces: appendUnlockedBonusPieces(prev.pieces, prev.profile),
        }));
      }
    }
  }, [state.profile.goldCoins, state.profile.gold100Choice, state.pieces.length]);

  const getSyncedProfileSignature = (p: Profile): string =>
    JSON.stringify({
      nickname: p.nickname,
      avatarColor: p.avatarColor,
      avatarSymbol: p.avatarSymbol,
      eol: p.eol,
      gamesPlayed: p.gamesPlayed,
      wins: p.wins,
      draws: p.draws,
      losses: p.losses,
      discoveredVariants: p.discoveredVariants,
      loginStreak: p.loginStreak || 0,
      bestLoginStreak: p.bestLoginStreak || 0,
      lastStreakDate: p.lastStreakDate || '',
      botChallenges: p.botChallenges || {},
      botRebellionUnlocked: Boolean(p.botRebellionUnlocked),
      botRebellion16Unlocked: Boolean(p.botRebellion16Unlocked),
      botRespectUnlocked: Boolean(p.botRespectUnlocked),
      goldCoins: Math.max(0, Math.trunc(p.goldCoins || 0)),
      goldEffectIds: p.goldEffectIds ?? null,
      disabledGoldEffects: p.disabledGoldEffects ?? [],
      gold100Choice: p.gold100Choice ?? null,
      gold1000Choice: p.gold1000Choice ?? null,
      customGoldTitle: p.customGoldTitle ?? '',
      equippedTitle: p.equippedTitle ?? null,
      equippedUltraTitle: p.equippedUltraTitle ?? null,
      equippedStreakPiece: p.equippedStreakPiece ?? '♙',
      battleCardStyle: p.battleCardStyle ?? 'classic',
      showBattleIntro: p.showBattleIntro !== false,
      ultraRewardIds: Array.isArray(p.ultraRewardIds) ? [...p.ultraRewardIds].sort() : [],
    });

  const mergeRemoteProfileForUser = async (user: User): Promise<boolean> => {
    if (!user.emailVerified) {
      cloudMergedUidRef.current = null;
      return false;
    }
    if (cloudMergedUidRef.current === user.uid) return true;
    if (cloudMergeInFlightRef.current) {
      return cloudMergeInFlightRef.current;
    }

    const task = (async () => {
      try {
        const remote = await loadUserProfileFromFirestore(user);
        if (remote) {
          skipNextBotModalRef.current = true;
          setState((prev) => {
            const hasLocalAccount = Boolean(prev.profile.nickname);
            const isSameCloudUser = prev.profile.id === user.uid;
            const mergedChallenges = mergeBotChallenges(
              prev.profile.botChallenges,
              remote.botChallenges
            );
            const mergedProg = getBotChallengeProgress({
              ...prev.profile,
              botChallenges: mergedChallenges,
            });
            const mergedUnlocked = Boolean(
              prev.profile.botRebellionUnlocked ||
                remote.botRebellionUnlocked ||
                mergedProg.is8Complete
            );
            const merged16Unlocked = Boolean(
              prev.profile.botRebellion16Unlocked ||
                remote.botRebellion16Unlocked ||
                mergedProg.is16Complete
            );
            const mergedRespectUnlocked = Boolean(
              prev.profile.botRespectUnlocked ||
                remote.botRespectUnlocked ||
                mergedProg.is20Complete
            );
            const resolvedDisabledEffects =
              isSameCloudUser && hasLocalAccount && Array.isArray(prev.profile.disabledGoldEffects)
                ? prev.profile.disabledGoldEffects
                : (remote.disabledGoldEffects ?? prev.profile.disabledGoldEffects);

            const mergedProfile: Profile = {
              ...prev.profile,
              id: user.uid,
              nickname: prev.profile.nickname || remote.nickname || user.displayName || 'Joueur',
              avatarColor:
                isSameCloudUser && hasLocalAccount
                  ? prev.profile.avatarColor || remote.avatarColor || '#7ebcff'
                  : remote.avatarColor || prev.profile.avatarColor,
              avatarSymbol:
                isSameCloudUser && hasLocalAccount
                  ? prev.profile.avatarSymbol || remote.avatarSymbol || '♔'
                  : remote.avatarSymbol || prev.profile.avatarSymbol,
              eol: Math.max(prev.profile.eol, remote.eol ?? prev.profile.eol),
              gamesPlayed: Math.max(prev.profile.gamesPlayed, remote.gamesPlayed ?? 0),
              wins: Math.max(prev.profile.wins, remote.wins ?? 0),
              draws: Math.max(prev.profile.draws, remote.draws ?? 0),
              losses: Math.max(prev.profile.losses, remote.losses ?? 0),
              loginStreak: Math.max(prev.profile.loginStreak || 0, remote.loginStreak || 0),
              bestLoginStreak: Math.max(
                prev.profile.bestLoginStreak || 0,
                remote.bestLoginStreak || 0
              ),
              lastStreakDate:
                (prev.profile.lastStreakDate || '') >= (remote.lastStreakDate || '')
                  ? prev.profile.lastStreakDate
                  : remote.lastStreakDate,
              goldCoins: (() => {
                const localCoins = prev.profile.goldCoins || 0;
                const remoteCoins = remote.goldCoins || 0;
                if (remoteCoins > localCoins) {
                  suppressNextGoldCelebrationRef.current = true;
                }
                return Math.max(localCoins, remoteCoins);
              })(),
              goldEffectIds:
                resolvedDisabledEffects !== undefined
                  ? undefined
                  : (prev.profile.goldEffectIds ?? remote.goldEffectIds),
              disabledGoldEffects: resolvedDisabledEffects,
              gold100Choice:
                prev.profile.gold100Choice || remote.gold100Choice || null,
              gold1000Choice:
                prev.profile.gold1000Choice || remote.gold1000Choice,
              customGoldTitle:
                prev.profile.customGoldTitle?.trim()
                  ? prev.profile.customGoldTitle
                  : (remote.customGoldTitle || ''),
              equippedTitle:
                prev.profile.equippedTitle?.trim()
                  ? prev.profile.equippedTitle
                  : remote.equippedTitle,
              equippedUltraTitle:
                prev.profile.equippedUltraTitle?.trim()
                  ? prev.profile.equippedUltraTitle
                  : remote.equippedUltraTitle,
              equippedStreakPiece:
                !hasLocalAccount ||
                ((!prev.profile.equippedStreakPiece || prev.profile.equippedStreakPiece === '♙') &&
                  remote.equippedStreakPiece &&
                  remote.equippedStreakPiece !== '♙')
                  ? (remote.equippedStreakPiece || '♙')
                  : (prev.profile.equippedStreakPiece || remote.equippedStreakPiece || '♙'),
              battleCardStyle:
                !hasLocalAccount ||
                ((!prev.profile.battleCardStyle || prev.profile.battleCardStyle === 'classic') &&
                  remote.battleCardStyle &&
                  remote.battleCardStyle !== 'classic')
                  ? (remote.battleCardStyle || 'classic')
                  : (prev.profile.battleCardStyle || remote.battleCardStyle || 'classic'),
              showBattleIntro:
                isSameCloudUser && hasLocalAccount
                  ? (prev.profile.showBattleIntro ?? remote.showBattleIntro ?? true)
                  : (remote.showBattleIntro ?? prev.profile.showBattleIntro ?? true),
              botChallenges: mergedChallenges,
              botRebellionUnlocked: mergedUnlocked,
              botRebellion16Unlocked: merged16Unlocked,
              botRespectUnlocked: mergedRespectUnlocked,
              discoveredVariants: Array.from(
                new Set([
                  ...(prev.profile.discoveredVariants || []),
                  ...(remote.discoveredVariants || []),
                ])
              ),
              ultraRewardIds: Array.from(
                new Set([
                  ...(prev.profile.ultraRewardIds || []),
                  ...(remote.ultraRewardIds || []),
                ])
              ),
            };
            const finalMergedProfile = applyAllBotChallengeBonuses({
              ...mergedProfile,
              botRebellionGoldAwarded: Boolean(
                prev.profile.botRebellionGoldAwarded || remote.botRebellionUnlocked
              ),
              botRebellion16GoldAwarded: Boolean(
                prev.profile.botRebellion16GoldAwarded || remote.botRebellion16Unlocked
              ),
              botRespectGoldAwarded: Boolean(
                prev.profile.botRespectGoldAwarded || remote.botRespectUnlocked
              ),
            }).profile;
            const nextPieces = appendUnlockedBonusPieces(prev.pieces, finalMergedProfile);
            const nextBoards = appendUnlockedUltraBoards(prev.boards, finalMergedProfile);
            const nextVariants = ensureSecretRebellionVariant(prev.variants, finalMergedProfile);
            return {
              ...prev,
              profile: finalMergedProfile,
              pieces: nextPieces,
              boards: nextBoards,
              variants: nextVariants,
            };
          });
          lastSyncedProfileSigRef.current = '';
          cloudMergedUidRef.current = user.uid;
        } else {
          setState((prev) => ({
            ...prev,
            profile: { ...prev.profile, id: user.uid },
          }));
          lastSyncedProfileSigRef.current = '';
          cloudMergedUidRef.current = user.uid;
        }
        return true;
      } catch (err) {
        console.warn('Firestore profile sync skipped:', err);
        return false;
      } finally {
        cloudMergeInFlightRef.current = null;
      }
    })();

    cloudMergeInFlightRef.current = task;
    return task;
  };

  // Firebase Auth listener + redirect completion + cloud profile merge
  useEffect(() => {
    void getRedirectResult(auth)
      .then((cred) => {
        if (cred?.user) {
          setCloudAuthError(null);
          notify(`Cloud Firebase connecté (${cred.user.displayName || cred.user.email || 'Google'}).`);
        }
      })
      .catch((err: unknown) => {
        const code = (err as { code?: string })?.code;
        if (code && code !== 'auth/no-current-user') {
          console.warn('Redirect auth result warning:', code, err);
          if (code === 'auth/unauthorized-domain') {
            const host = typeof window !== 'undefined' ? window.location.hostname : '';
            setCloudAuthError(
              `Domaine (${host}) non autorisé dans Firebase Auth. Utilisez la connexion par e-mail ci-dessous ou ouvrez le domaine principal.`
            );
          }
        }
      });

    const unsub = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      if (user) {
        setCloudAuthError(null);
      } else {
        cloudMergedUidRef.current = null;
        lastSyncedProfileSigRef.current = '';
      }
      if (user && user.emailVerified) {
        await mergeRemoteProfileForUser(user);
      } else {
        cloudMergedUidRef.current = null;
      }
    });
    return () => unsub();
  }, []);

  // Automatic Firestore profile sync whenever goldCoins or reward choices change
  useEffect(() => {
    if (!firebaseUser || !firebaseUser.emailVerified) return;
    if (!state.profile.nickname) return;
    if (cloudMergedUidRef.current !== firebaseUser.uid) return;
    const sig = getSyncedProfileSignature(state.profile);
    if (sig === lastSyncedProfileSigRef.current) return;
    lastSyncedProfileSigRef.current = sig;
    void syncUserProfileToFirestore(firebaseUser, state.profile).catch((err) => {
      console.warn('Firestore profile auto-sync warning:', err);
    });
  }, [firebaseUser?.uid, firebaseUser?.emailVerified, state.profile]);

  // Firestore real-time subscriptions for incoming friend requests, friends list, and game invites + presence heartbeat
  useEffect(() => {
    if (!firebaseUser || !firebaseUser.emailVerified) return;

    void updatePresenceInFirestore(firebaseUser, true);
    const heartbeat = window.setInterval(() => {
      void updatePresenceInFirestore(firebaseUser, document.visibilityState === 'visible');
    }, 60_000);

    const onVis = () => {
      void updatePresenceInFirestore(firebaseUser, document.visibilityState === 'visible');
    };
    const onUnload = () => {
      void updatePresenceInFirestore(firebaseUser, false);
    };
    document.addEventListener('visibilitychange', onVis);
    window.addEventListener('beforeunload', onUnload);

    const unsubReqs = subscribeIncomingFriendRequestsFirestore(firebaseUser, (reqs) => {
      setIncomingFriendRequests(reqs);
    });
    const unsubFriends = subscribeFriendshipsFirestore(firebaseUser, (cloudFriends) => {
      setState((prev) => {
        const localMap = new Map<string, FriendEntry>();
        for (const f of prev.profile.friends || []) localMap.set(f.uid, f);
        for (const cf of cloudFriends) localMap.set(cf.uid, cf);
        const merged = Array.from(localMap.values());
        return {
          ...prev,
          profile: {
            ...prev.profile,
            friends: merged,
          },
        };
      });
    });
    const unsubInvites = subscribeIncomingGameInvitesFirestore(firebaseUser, (invites) => {
      setIncomingGameInvites(invites);
    });

    return () => {
      window.clearInterval(heartbeat);
      document.removeEventListener('visibilitychange', onVis);
      window.removeEventListener('beforeunload', onUnload);
      unsubReqs();
      unsubFriends();
      unsubInvites();
    };
  }, [firebaseUser?.uid, firebaseUser?.emailVerified]);

  // Background WebSocket connection for instant online presence dot, friend requests & rematch invites
  useEffect(() => {
    if (!state.profile.nickname || !state.profile.id) return;
    let active = true;
    let reconnectTimer: number | null = null;
    let queryTimer: number | null = null;

    const queryFriendsPresence = (ws: WebSocket | null) => {
      if (!ws || ws.readyState !== WebSocket.OPEN) return;
      const ids = (stateRef.current.profile.friends || []).map((f) => f.uid);
      if (ids.length > 0) {
        ws.send(JSON.stringify({ type: 'presence:query', userIds: ids }));
      }
    };

    const connect = () => {
      if (!active) return;
      try {
        const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
        const ws = new WebSocket(`${proto}//${window.location.host}/ws`);
        presenceWsRef.current = ws;

        ws.onopen = () => {
          ws.send(
            JSON.stringify({
              type: 'presence:hello',
              userId: stateRef.current.profile.id,
            })
          );
          queryFriendsPresence(ws);
        };

        ws.onmessage = (ev) => {
          try {
            const msg = JSON.parse(ev.data) as Record<string, unknown>;
            if (msg.type === 'presence:status' && msg.online && typeof msg.online === 'object') {
              setOnlineStatusByUid((prev) => ({
                ...prev,
                ...(msg.online as Record<string, boolean>),
              }));
            } else if (msg.type === 'friend:request_received' && msg.request) {
              const req = msg.request as FriendRequestEntry;
              setIncomingFriendRequests((prev) =>
                prev.some((r) => r.fromUid === req.fromUid) ? prev : [req, ...prev]
              );
              notify(`${req.fromNickname} vous demande en ami !`);
            } else if (msg.type === 'friend:response_received') {
              const fromUid = String(msg.fromUid || '');
              setSentFriendRequestUids((prev) => prev.filter((id) => id !== fromUid));
              if (msg.accepted && msg.friend) {
                const friend = msg.friend as FriendEntry;
                setState((prev) => {
                  const existing = prev.profile.friends || [];
                  if (existing.some((f) => f.uid === friend.uid)) return prev;
                  return {
                    ...prev,
                    profile: {
                      ...prev.profile,
                      friends: [friend, ...existing],
                    },
                  };
                });
                notify(`${friend.nickname} a accepté votre demande d’ami !`);
              }
            } else if (msg.type === 'friend:game_invite_received' && msg.invite) {
              const inv = msg.invite as GameInviteEntry;
              setIncomingGameInvites((prev) =>
                prev.some((i) => i.id === inv.id) ? prev : [inv, ...prev]
              );
              notify(`${inv.fromNickname} vous propose une partie (${inv.variantName}) !`);
            }
          } catch {
            // ignore malformed socket frame
          }
        };

        ws.onclose = () => {
          if (presenceWsRef.current === ws) {
            presenceWsRef.current = null;
          }
          if (active) {
            reconnectTimer = window.setTimeout(connect, 5000);
          }
        };
      } catch {
        // ignore offline WS error
      }
    };

    connect();
    queryTimer = window.setInterval(() => {
      const ws = presenceWsRef.current;
      if (ws && ws.readyState === WebSocket.OPEN) {
        try {
          ws.send(JSON.stringify({ type: 'ping' }));
        } catch {
          // ignore
        }
        queryFriendsPresence(ws);
      }
    }, 15_000);

    return () => {
      active = false;
      if (reconnectTimer) window.clearTimeout(reconnectTimer);
      if (queryTimer) window.clearInterval(queryTimer);
      if (presenceWsRef.current) {
        try {
          presenceWsRef.current.close();
        } catch {
          // ignore
        }
        presenceWsRef.current = null;
      }
    };
  }, [Boolean(state.profile.nickname), state.profile.id]);

  // Query live online presence immediately when opening Library or History
  useEffect(() => {
    if (screen === 'library' || screen === 'history') {
      const ws = presenceWsRef.current;
      if (ws && ws.readyState === WebSocket.OPEN) {
        const ids = (state.profile.friends || []).map((f) => f.uid);
        if (ids.length > 0) {
          ws.send(JSON.stringify({ type: 'presence:query', userIds: ids }));
        }
      }
    }
  }, [screen, state.profile.friends?.length]);

  const mergePublicIntoList = (incoming: Variant[]) => {
    if (!incoming.length) return;
    setPublicVariants((prev) => {
      const map = new Map<string, Variant>();
      for (const v of prev) map.set(v.id, v);
      for (const v of incoming) {
        if (
          v.visibility === 'public' &&
          isContentFamilyFriendly(`${v.name} ${v.description || ''} ${v.rules || ''} ${v.creator || ''}`, true)
        ) {
          map.set(v.id, v);
        }
      }
      return Array.from(map.values()).sort((a, b) => (b.games || 0) - (a.games || 0));
    });
  };

  // Sync profile + public variants globally (Firestore real-time + Express API) + ?variant=<id>
  useEffect(() => {
    if (state.profile.nickname) {
      syncProfileToServer(state.profile);
    }

    const isBuiltInOrSecret = (id: string) =>
      id.startsWith('var_classic') ||
      id.startsWith('var_chaos') ||
      id.startsWith('var_mini') ||
      id.startsWith('var_fortress') ||
      id.startsWith('var_forteresse') ||
      id.startsWith('var_gold_') ||
      id.startsWith('gold_var_') ||
      id === SECRET_REBELLION_VARIANT_ID ||
      id === SECRET_REBELLION_16_VARIANT_ID ||
      id === BOT_RESPECT_VARIANT_ID;

    // Re-publish locally authored public/link variants to the server on boot so restarts stay populated
    for (const v of state.variants) {
      if (v.visibility !== 'private' && !isBuiltInOrSecret(v.id)) {
        void publishVariantToServer(v).catch(() => {});
      }
    }

    void fetchPublicVariants('').then(mergePublicIntoList);

    const unsubPublic = subscribePublicVariantsFromFirestore(
      (cloudList) => mergePublicIntoList(cloudList),
      (err) => console.warn('Public variants Firestore subscription:', err)
    );

    const applyIncomingUrl = (rawUrl: string, allowAutoBootResume: boolean): boolean => {
      let parsed: URL;
      try {
        parsed = new URL(rawUrl, window.location.origin);
      } catch {
        return false;
      }
      const params = parsed.searchParams;
      const sharedRoom = params.get('room');
      const sharedFriend = params.get('friend');
      const sharedFriendName = params.get('name');
      const goTarget = params.get('go');
      const sharedId = params.get('variant');
      const hasDeepLink = Boolean(
        (sharedRoom && sharedRoom.trim()) ||
          (sharedFriend && sharedFriend.trim()) ||
          (goTarget && goTarget.trim()) ||
          (sharedId && sharedId.trim())
      );

      if (hasDeepLink && !stateRef.current.profile.nickname) {
        try {
          sessionStorage.setItem(
            PENDING_DEEP_LINK_KEY,
            JSON.stringify({
              room: sharedRoom?.trim() || '',
              friend: sharedFriend?.trim() || '',
              name: sharedFriendName?.trim() || '',
              go: goTarget?.trim() || '',
              variant: sharedId?.trim() || '',
            })
          );
        } catch {
          // ignore storage quota
        }
      }

      if (sharedFriend && sharedFriend.trim()) {
        setPendingFriendLink({
          uid: sharedFriend.trim(),
          name: sharedFriendName?.trim() || undefined,
        });
      }

      if (sharedRoom && sharedRoom.trim()) {
        clearActiveGameSession();
        const cleanCode = extractRoomCodeInput(sharedRoom).slice(0, 10);
        if (cleanCode) {
          setInitialJoinRoomCode(cleanCode);
          setMatchedOnlineRoom(null);
          setPlayInitialMode('online');
          setScreen('play');
          notify(`Code d’invitation détecté : ${cleanCode}`);
        }
        try {
          const cleanUrl = new URL(window.location.href);
          cleanUrl.searchParams.delete('room');
          window.history.replaceState({}, '', `${cleanUrl.pathname}${cleanUrl.search}${cleanUrl.hash}`);
        } catch {
          // ignore history errors
        }
      }

      if (goTarget === 'create') {
        setScreen('create');
      } else if (goTarget === 'quick' || goTarget === 'daily' || goTarget === 'chaos') {
        clearActiveGameSession();
        setPlayInitialRubric(goTarget === 'quick' ? 'classic' : goTarget);
        setPlayInitialMode('ai');
        setPlayInitialCompetitive(goTarget === 'quick');
        setQuickLaunchIntent({ action: goTarget, nonce: Date.now() });
        setScreen('play');
      }
      if (goTarget) {
        try {
          const cleanUrl = new URL(window.location.href);
          cleanUrl.searchParams.delete('go');
          window.history.replaceState({}, '', `${cleanUrl.pathname}${cleanUrl.search}${cleanUrl.hash}`);
        } catch {
          // ignore history errors
        }
      }

      if (sharedId && sharedId.trim()) {
        clearActiveGameSession();
        const cleanId = sharedId.trim();
        const localMatch = stateRef.current.variants.find((v) => v.id === cleanId);
        if (localMatch) {
          setSelectedPlayVariantId(localMatch.id);
          setPlayInitialMode('ai');
          setPlayInitialCompetitive(true);
          setScreen('play');
        } else {
          Promise.all([
            fetchVariantByIdFromFirestore(cleanId).catch(() => null),
            fetchVariantById(cleanId),
          ]).then(([cloudVariant, serverVariant]) => {
            const remote = cloudVariant || serverVariant;
            if (remote) {
              setState((prev) => ({
                ...prev,
                variants: [remote, ...prev.variants.filter((x) => x.id !== remote.id)],
              }));
              setSelectedPlayVariantId(remote.id);
              setPlayInitialMode('ai');
              setPlayInitialCompetitive(true);
              setScreen('play');
              notify(`Variante partagée chargée : ${remote.name}`);
            }
          });
        }
        try {
          const cleanUrl = new URL(window.location.href);
          cleanUrl.searchParams.delete('variant');
          window.history.replaceState({}, '', `${cleanUrl.pathname}${cleanUrl.search}${cleanUrl.hash}`);
        } catch {
          // ignore history errors
        }
      } else if (allowAutoBootResume && !hasDeepLink && stateRef.current.profile.nickname) {
        const pendingOnline = loadActiveOnlineSession();
        if (pendingOnline && pendingOnline.userId === stateRef.current.profile.id) {
          if (pendingOnline.variantId) {
            setSelectedPlayVariantId(pendingOnline.variantId);
          }
          setPlayInitialMode('online');
          setPlayInitialCompetitive(pendingOnline.competitive !== false);
          setScreen('play');
          notify('Reprise de votre partie en ligne en cours...');
        } else {
          try {
            if (localStorage.getItem(TUTORIAL_SEEN_KEY) !== '1') {
              localStorage.setItem(TUTORIAL_SEEN_KEY, '1');
              setScreen('home');
              setShowTutorial(true);
            }
          } catch {
            // ignore storage quota
          }
        }
      }

      return hasDeepLink;
    };

    applyIncomingUrl(window.location.href, true);

    const onUrlChange = () => {
      applyIncomingUrl(window.location.href, false);
    };
    window.addEventListener('popstate', onUrlChange);
    window.addEventListener('hashchange', onUrlChange);

    const winWithLaunch = window as Window & {
      launchQueue?: {
        setConsumer: (cb: (launchParams: { targetURL?: string }) => void) => void;
      };
    };
    if (winWithLaunch.launchQueue?.setConsumer) {
      winWithLaunch.launchQueue.setConsumer((launchParams) => {
        if (launchParams?.targetURL) {
          applyIncomingUrl(launchParams.targetURL, false);
        }
      });
    }

    return () => {
      unsubPublic();
      window.removeEventListener('popstate', onUrlChange);
      window.removeEventListener('hashchange', onUrlChange);
    };
  }, []);

  // Re-apply a deep link (?room=, ?friend=, ?variant=, ?go=) if the user arrived before completing onboarding
  useEffect(() => {
    if (!state.profile.nickname) return;
    try {
      const raw = sessionStorage.getItem(PENDING_DEEP_LINK_KEY);
      if (!raw) return;
      sessionStorage.removeItem(PENDING_DEEP_LINK_KEY);
      const saved = JSON.parse(raw) as {
        room?: string;
        friend?: string;
        name?: string;
        go?: string;
        variant?: string;
      };
      if (saved.friend) {
        setPendingFriendLink({ uid: saved.friend, name: saved.name || undefined });
      }
      if (saved.room) {
        const cleanCode = extractRoomCodeInput(saved.room).slice(0, 10);
        if (cleanCode) {
          clearActiveGameSession();
          setInitialJoinRoomCode(cleanCode);
          setMatchedOnlineRoom(null);
          setPlayInitialMode('online');
          setScreen('play');
        }
      } else if (saved.go === 'create') {
        setScreen('create');
      } else if (saved.go === 'quick' || saved.go === 'daily' || saved.go === 'chaos') {
        clearActiveGameSession();
        setPlayInitialRubric(saved.go === 'quick' ? 'classic' : saved.go);
        setPlayInitialMode('ai');
        setPlayInitialCompetitive(saved.go === 'quick');
        setQuickLaunchIntent({ action: saved.go, nonce: Date.now() });
        setScreen('play');
      } else if (saved.variant) {
        clearActiveGameSession();
        setSelectedPlayVariantId(saved.variant);
        setPlayInitialMode('ai');
        setPlayInitialCompetitive(true);
        setScreen('play');
      }
    } catch {
      // ignore storage errors
    }
  }, [state.profile.nickname]);

  // Refresh public variants when navigating to Home, Discover, or Play (throttled 15s)
  useEffect(() => {
    if (screen === 'discover' || screen === 'play' || screen === 'home') {
      const now = Date.now();
      if (now - lastPublicFetchRef.current > 15_000) {
        lastPublicFetchRef.current = now;
        void fetchPublicVariants('').then(mergePublicIntoList);
      }
    }
  }, [screen]);

  const enterWithProfile = (nick: string) => {
    const baseProfile: Profile = {
      ...state.profile,
      nickname: nick.slice(0, 32),
      avatarSymbol: onboardingSymbol,
      avatarColor: onboardingColor,
    };
    const updatedProfile = evaluateDailyStreak(baseProfile).nextProfile;
    setState((prev) => ({ ...prev, profile: updatedProfile }));
    setVariantDraft((d) => ({
      ...d,
      creatorId: updatedProfile.id,
      creator: updatedProfile.nickname,
    }));
    syncProfileToServer(updatedProfile);
    notify(`Bienvenue ${updatedProfile.nickname} ! Votre classement démarre à 400 ÉOL.`);
    try {
      localStorage.setItem(TUTORIAL_SEEN_KEY, '1');
    } catch {
      // ignore storage quota
    }
    const hasPendingLink =
      Boolean(initialJoinRoomCode) ||
      Boolean(pendingFriendLink) ||
      (() => {
        try {
          return Boolean(sessionStorage.getItem(PENDING_DEEP_LINK_KEY));
        } catch {
          return false;
        }
      })();
    if (!hasPendingLink) {
      setShowTutorial(true);
      navigateToScreen('home');
    } else {
      navigateToScreen(initialJoinRoomCode ? 'play' : pendingFriendLink ? 'library' : 'home');
    }
  };

  const handleCompleteOnboarding = (e: React.FormEvent) => {
    e.preventDefault();
    const nick = onboardingNick.trim();
    if (!nick) {
      notify('Veuillez choisir un pseudo.');
      return;
    }
    const mod = validateFamilyFriendlyText(nick, { blockLinks: true, label: 'Le pseudo' });
    if (!mod.ok) {
      notify(mod.reason || 'Pseudo refusé (charte tout public).');
      return;
    }
    enterWithProfile(nick);
  };

  const handleGuestEnter = () => {
    enterWithProfile(generateGuestNickname());
  };

  const { publicVariantPieceIds, publicVariantBoardIds } = useMemo(() => {
    const pieceIds = new Set<string>();
    const boardIds = new Set<string>();
    for (const v of state.variants) {
      if (v.visibility === 'public') {
        if (v.board?.id) boardIds.add(v.board.id);
        for (const pid of v.pieces || []) {
          if (pid && !pid.startsWith('builtin:')) pieceIds.add(pid);
        }
        for (const def of v.customPieceDefs || []) {
          if (def.id) pieceIds.add(def.id);
        }
        for (const val of Object.values(v.setup || {})) {
          const pid = String(val || '').split('|')[0];
          if (pid && !pid.startsWith('builtin:')) pieceIds.add(pid);
        }
      }
    }
    return {
      publicVariantPieceIds: Array.from(pieceIds),
      publicVariantBoardIds: Array.from(boardIds),
    };
  }, [state.variants]);

  const friendsWithOnlineStatus = useMemo<FriendEntry[]>(() => {
    return (state.profile.friends || []).map((f) => ({
      ...f,
      isOnline: onlineStatusByUid[f.uid] ?? f.isOnline,
    }));
  }, [state.profile.friends, onlineStatusByUid]);

  const collectVariantCustomPieceIds = (v: Variant): Set<string> => {
    const ids = new Set<string>();
    for (const pid of v.pieces || []) {
      if (pid && !pid.startsWith('builtin:')) ids.add(pid);
    }
    for (const def of v.customPieceDefs || []) {
      if (def.id) ids.add(def.id);
    }
    for (const val of Object.values(v.setup || {})) {
      const pid = String(val || '').split('|')[0];
      if (pid && !pid.startsWith('builtin:')) ids.add(pid);
    }
    return ids;
  };

  const enforcePublicVariantAssets = (
    variant: Variant
  ): {
    normalizedVariant: Variant;
    forcedBoardIds: Set<string>;
    forcedPieceIds: Set<string>;
  } => {
    if (variant.visibility !== 'public') {
      return {
        normalizedVariant: variant,
        forcedBoardIds: new Set<string>(),
        forcedPieceIds: new Set<string>(),
      };
    }
    const forcedBoardIds = new Set<string>();
    if (variant.board?.id) forcedBoardIds.add(variant.board.id);
    const forcedPieceIds = collectVariantCustomPieceIds(variant);

    const normalizedVariant: Variant = {
      ...variant,
      board: {
        ...variant.board,
        visibility: 'public',
      },
      customPieceDefs: (variant.customPieceDefs || []).map((p) => ({
        ...p,
        visibility: 'public',
      })),
    };
    return { normalizedVariant, forcedBoardIds, forcedPieceIds };
  };

  const handleSaveVariant = async (rawVariant: Variant) => {
    if (rawVariant.visibility !== 'private') {
      const checks = [
        validateFamilyFriendlyText(rawVariant.name, { blockLinks: true, label: 'Le nom' }),
        validateFamilyFriendlyText(rawVariant.description || '', {
          blockLinks: true,
          label: 'La description',
        }),
        validateFamilyFriendlyText(rawVariant.rules || '', { blockLinks: true, label: 'Les règles' }),
        validateFamilyFriendlyText(rawVariant.goal || '', { blockLinks: true, label: 'L’objectif' }),
      ];
      const failed = checks.find((c) => !c.ok);
      if (failed) {
        notify(failed.reason || 'Contenu refusé pour une variante publique.');
        return;
      }
    }

    const { normalizedVariant: variant, forcedBoardIds, forcedPieceIds } =
      enforcePublicVariantAssets(rawVariant);

    const updatedBoardsToSync: BoardConfig[] = [];
    const updatedPiecesToSync: PieceDef[] = [];

    const alreadyExisted = stateRef.current.variants.some((v) => v.id === variant.id);

    setState((prev) => {
      const exists = prev.variants.some((v) => v.id === variant.id);
      const nextVariants = exists
        ? prev.variants.map((v) => (v.id === variant.id ? variant : v))
        : [variant, ...prev.variants];

      const nextBoards =
        variant.visibility === 'public'
          ? prev.boards.map((b) => {
              if (b.id && forcedBoardIds.has(b.id)) {
                const pubBoard: BoardConfig = { ...b, visibility: 'public' };
                updatedBoardsToSync.push(pubBoard);
                return pubBoard;
              }
              return b;
            })
          : prev.boards;

      const nextPieces =
        variant.visibility === 'public'
          ? prev.pieces.map((p) => {
              if (forcedPieceIds.has(p.id)) {
                const pubPiece: PieceDef = { ...p, visibility: 'public' };
                updatedPiecesToSync.push(pubPiece);
                return pubPiece;
              }
              return p;
            })
          : prev.pieces;

      const nextHistory: GameRecord[] = exists
        ? prev.history
        : [
            {
              id: `cr_${safeUuid().slice(0, 8)}`,
              type: 'Variante créée',
              variantId: variant.id,
              variantName: variant.name,
              creatorName: variant.creator,
              opponentName: 'Création',
              result: 'saved',
              date: new Date().toISOString(),
            },
            ...prev.history,
          ];

      return {
        ...prev,
        variants: nextVariants,
        boards: nextBoards,
        pieces: nextPieces,
        history: nextHistory,
      };
    });

    if (!alreadyExisted) {
      const dqRes = recordDailyQuestVariantCreated(engagementRef.current);
      const wqRes = recordWeeklyQuestVariantCreated(dqRes.nextState);
      updateEngagementState(wqRes.nextState);
      const totalGold = dqRes.awardedGold + wqRes.awardedGold;
      const totalBoxes = dqRes.awardedUltraBoxes + wqRes.awardedUltraBoxes;
      if (totalBoxes > 0) {
        setUltraBoxRewardResult(null);
        setUltraBoxModalOpen(true);
      }
      if (totalGold > 0) {
        setState((prev) => ({
          ...prev,
          profile: {
            ...prev.profile,
            goldCoins: Math.max(0, Math.trunc(prev.profile.goldCoins || 0)) + totalGold,
          },
        }));
      }
      if (wqRes.newlyCompleted && dqRes.newlyCompleted.length > 0) {
        notify(
          `Quêtes du jour et hebdomadaire validées (+${totalGold} éclat${totalGold > 1 ? 's' : ''} d’or) !`
        );
      } else if (wqRes.newlyCompleted) {
        notify(
          `Quête hebdomadaire validée : « ${wqRes.newlyCompleted.title} » (${
            wqRes.newlyCompleted.rewardKind === 'ultra_box'
              ? '1 Boîte Mystère Ultra'
              : `+${wqRes.awardedGold} éclat${wqRes.awardedGold > 1 ? 's' : ''} d’or`
          }) !`
        );
      } else if (totalGold > 0) {
        notify(
          `Quête du jour validée (+${totalGold} éclat${totalGold > 1 ? 's' : ''} d’or) !`
        );
      }
    }

    setSelectedPlayVariantId(variant.id);
    if (variant.visibility === 'public') {
      mergePublicIntoList([variant]);
    }
    if (variant.visibility !== 'private') {
      await publishVariantToServer(variant);
    }
    if (firebaseUser) {
      try {
        await publishVariantToFirestore(firebaseUser, variant);
        if (variant.visibility === 'public') {
          const creatorName = stateRef.current.profile.nickname || 'Créateur';
          if (variant.board.id) {
            void syncPublicBoardToFirestore(firebaseUser, variant.board, creatorName).catch(() => {});
          }
          for (const b of updatedBoardsToSync) {
            void syncPublicBoardToFirestore(firebaseUser, b, creatorName).catch(() => {});
          }
          for (const cp of variant.customPieceDefs || []) {
            void syncPublicPieceToFirestore(firebaseUser, cp, creatorName).catch(() => {});
          }
          for (const p of updatedPiecesToSync) {
            void syncPublicPieceToFirestore(firebaseUser, p, creatorName).catch(() => {});
          }
        }
      } catch (err) {
        console.warn('Cloud variant publish warning:', err);
      }
    }
    notify(
      variant.visibility === 'public'
        ? firebaseUser
          ? 'Variante (et ses pièces/plateau publics) enregistrée et publiée sur Firebase !'
          : 'Variante enregistrée et publiée (pièces & plateau rendus publics) !'
        : 'Variante enregistrée dans votre bibliothèque.'
    );
    setVariantDraft(createEmptyDraftVariant(state.profile));
    setScreen('library');
  };

  const handleForkVariant = (source: Variant) => {
    const fork: Variant = {
      ...JSON.parse(JSON.stringify(source)),
      id: `var_${safeUuid().slice(0, 10)}`,
      name: `${source.name} (dérivée)`,
      visibility: 'private',
      creatorId: state.profile.id,
      creator: state.profile.nickname || 'Créateur local',
      parentId: source.id,
      parentName: source.name,
      rootId: source.rootId || source.id,
      games: 0,
      ratingSum: 0,
      ratingCount: 0,
      comments: [],
      createdAt: new Date().toISOString(),
      versions: [
        {
          version: 1,
          date: new Date().toISOString(),
          summary: `Dérivée de ${source.name}`,
          author: state.profile.nickname || 'Créateur local',
        },
      ],
    };
    const missingPieces = (source.customPieceDefs || []).filter(
      (cp) => !state.pieces.some((p) => p.id === cp.id)
    );
    setState((prev) => ({
      ...prev,
      pieces: [...missingPieces, ...prev.pieces],
      variants: [fork, ...prev.variants],
    }));
    setVariantDraft(fork);
    setScreen('create');
    notify(`Variante dérivée créée depuis « ${source.name} ».`);
  };

  const handleSavePiece = (rawPiece: PieceDef) => {
    const mustBePublic = publicVariantPieceIds.includes(rawPiece.id);
    const piece: PieceDef = mustBePublic
      ? { ...rawPiece, visibility: 'public' }
      : { ...rawPiece, visibility: rawPiece.visibility || 'private' };

    setState((prev) => {
      const exists = prev.pieces.some((p) => p.id === piece.id);
      const nextPieces = exists
        ? prev.pieces.map((p) => (p.id === piece.id ? piece : p))
        : [piece, ...prev.pieces];
      return { ...prev, pieces: nextPieces };
    });
    if (firebaseUser) {
      void syncPublicPieceToFirestore(
        firebaseUser,
        piece,
        stateRef.current.profile.nickname || 'Créateur'
      ).catch(() => {});
    }
  };

  const handleTogglePieceVisibility = (piece: PieceDef, vis: AssetVisibility) => {
    if (vis === 'private' && publicVariantPieceIds.includes(piece.id)) {
      notify('Impossible : cette pièce est utilisée dans une variante publique.');
      return;
    }
    const updated: PieceDef = { ...piece, visibility: vis };
    setState((prev) => ({
      ...prev,
      pieces: prev.pieces.map((p) => (p.id === piece.id ? updated : p)),
      variants: prev.variants.map((v) => ({
        ...v,
        customPieceDefs: (v.customPieceDefs || []).map((cp) =>
          cp.id === piece.id ? { ...cp, visibility: vis } : cp
        ),
      })),
    }));
    if (firebaseUser) {
      void syncPublicPieceToFirestore(
        firebaseUser,
        updated,
        stateRef.current.profile.nickname || 'Créateur'
      ).catch(() => {});
    }
    notify(`Pièce « ${piece.name} » passée en ${vis === 'public' ? 'publique' : 'privée'}.`);
  };

  const handleDeletePiece = (id: string) => {
    setState((prev) => ({
      ...prev,
      pieces: prev.pieces.filter((p) => p.id !== id),
    }));
    notify('Pièce supprimée.');
  };

  const handleSaveBoard = (board: BoardConfig, name: string) => {
    const saved: BoardConfig = {
      ...board,
      id: `brd_${safeUuid().slice(0, 8)}`,
      name,
      visibility: board.visibility || 'private',
    };
    setState((prev) => ({ ...prev, boards: [saved, ...prev.boards] }));
    if (firebaseUser && saved.visibility === 'public') {
      void syncPublicBoardToFirestore(
        firebaseUser,
        saved,
        stateRef.current.profile.nickname || 'Créateur'
      ).catch(() => {});
    }
    notify(`Plateau « ${name} » sauvegardé en bibliothèque.`);
  };

  const handleToggleBoardVisibility = (board: BoardConfig, vis: AssetVisibility) => {
    if (vis === 'private' && board.id && publicVariantBoardIds.includes(board.id)) {
      notify('Impossible : ce plateau est utilisé dans une variante publique.');
      return;
    }
    const updated: BoardConfig = { ...board, visibility: vis };
    setState((prev) => ({
      ...prev,
      boards: prev.boards.map((b) => (b.id === board.id ? updated : b)),
    }));
    if (firebaseUser) {
      void syncPublicBoardToFirestore(
        firebaseUser,
        updated,
        stateRef.current.profile.nickname || 'Créateur'
      ).catch(() => {});
    }
    notify(
      `Plateau « ${board.name || 'Sans nom'} » passé en ${vis === 'public' ? 'public' : 'privé'}.`
    );
  };

  const handleOpenProfileByUid = async (
    targetUid: string | undefined,
    fallbackPlayer: PublicPlayerProfile
  ) => {
    const isSelf =
      targetUid === state.profile.id || (firebaseUser ? targetUid === firebaseUser.uid : false);
    if (isSelf) {
      const card = getBattleCardFromProfile(state.profile, true);
      const selfPublic: PublicPlayerProfile = {
        ...card,
        uid: state.profile.id,
        gamesPlayed: state.profile.gamesPlayed,
        wins: state.profile.wins,
        loginStreak: state.profile.loginStreak || 1,
        bestLoginStreak: state.profile.bestLoginStreak || state.profile.loginStreak || 1,
        goldCoins: state.profile.goldCoins || 0,
        unlockedTitles: getUnlockedTitlesForProfile(state.profile),
        publicVariants: state.variants.filter((v) => v.visibility === 'public'),
        publicPieces: state.pieces.filter((p) => p.visibility === 'public'),
        publicBoards: state.boards.filter((b) => b.visibility === 'public'),
      };
      setProfileModalState({ open: true, loading: false, player: selfPublic });
      return;
    }

    setProfileModalState({
      open: true,
      loading: Boolean(targetUid),
      player: fallbackPlayer,
    });

    if (!targetUid) return;
    const remote = await fetchFullPlayerProfileFirestore(targetUid).catch(() => null);
    setProfileModalState((curr) => {
      if (!curr.open) return curr;
      if (!remote) return { ...curr, loading: false };
      return {
        open: true,
        loading: false,
        player: {
          ...remote,
          isOnline: onlineStatusByUid[targetUid] ?? remote.isOnline,
        },
      };
    });
  };

  const handleOpenProfileFromRecord = (record: GameRecord) => {
    const targetUid = record.opponentUid;
    const fallback: PublicPlayerProfile = {
      uid: targetUid || `opp_${record.id}`,
      nickname: record.opponentName || 'Adversaire',
      avatarColor: record.opponentAvatarColor || '#7ebcff',
      avatarSymbol: record.opponentAvatarSymbol || '♔',
      eol: record.opponentEol || 400,
      gamesPlayed: 1,
      wins: record.result === 'loss' ? 1 : 0,
      title: record.opponentTitle,
      ultraTitle: record.opponentUltraTitle,
      streakPieceSymbol: record.opponentStreakPiece || '♙',
      battleCardStyle: record.opponentBattleCardStyle || 'classic',
      isOnline: targetUid ? Boolean(onlineStatusByUid[targetUid]) : false,
      loginStreak: 1,
      bestLoginStreak: 1,
      goldCoins: 0,
      unlockedTitles: [record.opponentTitle, record.opponentUltraTitle].filter(
        (t): t is string => Boolean(t)
      ),
      publicVariants: publicVariants.filter((v) =>
        targetUid ? v.creatorId === targetUid : v.creator === record.opponentName
      ),
      publicPieces: [],
      publicBoards: [],
    };
    void handleOpenProfileByUid(targetUid, fallback);
  };

  const handleOpenFriendProfile = (uid: string, fallbackFriend?: FriendEntry) => {
    const fallback: PublicPlayerProfile = {
      uid,
      nickname: fallbackFriend?.nickname || 'Ami',
      avatarColor: fallbackFriend?.avatarColor || '#7ebcff',
      avatarSymbol: fallbackFriend?.avatarSymbol || '♔',
      eol: fallbackFriend?.eol || 400,
      gamesPlayed: 0,
      wins: 0,
      title: fallbackFriend?.title,
      ultraTitle: fallbackFriend?.ultraTitle,
      streakPieceSymbol: fallbackFriend?.streakPieceSymbol || '♙',
      streakPieceLabel: fallbackFriend?.streakPieceLabel,
      battleCardStyle: fallbackFriend?.battleCardStyle || 'classic',
      isOnline: onlineStatusByUid[uid] ?? Boolean(fallbackFriend?.isOnline),
      loginStreak: 1,
      bestLoginStreak: 1,
      goldCoins: 0,
      unlockedTitles: [fallbackFriend?.title, fallbackFriend?.ultraTitle].filter(
        (t): t is string => Boolean(t)
      ),
      publicVariants: publicVariants.filter((v) => v.creatorId === uid),
      publicPieces: [],
      publicBoards: [],
    };
    void handleOpenProfileByUid(uid, fallback);
  };

  const handleSendFriendRequest = async (
    targetUid: string | undefined,
    meta?: { nickname?: string }
  ) => {
    if (!targetUid) {
      notify('Impossible d’envoyer une demande d’ami à un adversaire hors-ligne ou à une IA.');
      return;
    }
    if (
      targetUid === state.profile.id ||
      (firebaseUser && targetUid === firebaseUser.uid)
    ) {
      return;
    }
    if (friendsWithOnlineStatus.some((f) => f.uid === targetUid)) {
      notify(`${meta?.nickname || 'Ce joueur'} est déjà dans vos amis.`);
      return;
    }
    if (sentFriendRequestUids.includes(targetUid)) {
      notify('Demande d’ami déjà envoyée.');
      return;
    }

    setSentFriendRequestUids((prev) => [...prev, targetUid]);

    const myCard = getBattleCardFromProfile(state.profile, true);
    const localReq: FriendRequestEntry = {
      id: `fr_${state.profile.id.slice(0, 12)}_${targetUid.slice(0, 12)}`,
      fromUid: state.profile.id,
      fromNickname: myCard.nickname,
      fromAvatarColor: myCard.avatarColor,
      fromAvatarSymbol: myCard.avatarSymbol,
      fromEol: myCard.eol,
      fromTitle: myCard.title,
      fromUltraTitle: myCard.ultraTitle,
      fromStreakPieceSymbol: myCard.streakPieceSymbol,
      fromBattleCardStyle: myCard.battleCardStyle,
      toUid: targetUid,
      status: 'pending',
      createdAt: new Date().toISOString(),
    };

    if (firebaseUser && firebaseUser.emailVerified) {
      void sendFriendRequestFirestore(firebaseUser, state.profile, targetUid).catch(() => {});
    }
    if (presenceWsRef.current && presenceWsRef.current.readyState === WebSocket.OPEN) {
      presenceWsRef.current.send(
        JSON.stringify({
          type: 'friend:request',
          toUid: targetUid,
          request: localReq,
        })
      );
    }
    notify(`Demande d’ami envoyée à ${meta?.nickname || 'ce joueur'} !`);
  };

  useEffect(() => {
    if (!pendingFriendLink || !state.profile.nickname) return;
    const { uid: targetUid, name: targetName } = pendingFriendLink;
    setPendingFriendLink(null);

    try {
      const url = new URL(window.location.href);
      url.searchParams.delete('friend');
      url.searchParams.delete('name');
      window.history.replaceState({}, '', `${url.pathname}${url.search}${url.hash}`);
    } catch {
      // ignore history error
    }

    const isSelf =
      targetUid === state.profile.id || (firebaseUser ? targetUid === firebaseUser.uid : false);
    if (isSelf) {
      notify('C’est votre propre lien d’ami !');
      return;
    }

    setScreen('library');
    const fallback: PublicPlayerProfile = {
      uid: targetUid,
      nickname: targetName || 'Joueur',
      avatarColor: '#7ebcff',
      avatarSymbol: '♔',
      eol: 400,
      gamesPlayed: 0,
      wins: 0,
      streakPieceSymbol: '♙',
      battleCardStyle: 'classic',
      isOnline: onlineStatusByUid[targetUid] ?? true,
      loginStreak: 1,
      bestLoginStreak: 1,
      goldCoins: 0,
      unlockedTitles: [],
      publicVariants: publicVariants.filter((v) => v.creatorId === targetUid),
      publicPieces: [],
      publicBoards: [],
    };
    void handleOpenProfileByUid(targetUid, fallback);
    if (!friendsWithOnlineStatus.some((f) => f.uid === targetUid)) {
      void handleSendFriendRequest(targetUid, { nickname: targetName || 'ce joueur' });
    }
  }, [pendingFriendLink, state.profile.nickname, state.profile.id, firebaseUser?.uid]);

  const handleRespondFriendRequest = async (req: FriendRequestEntry, accept: boolean) => {
    setIncomingFriendRequests((prev) => prev.filter((r) => r.id !== req.id));

    const myCard = getBattleCardFromProfile(state.profile, true);
    const newFriendEntry: FriendEntry = {
      uid: req.fromUid,
      nickname: req.fromNickname,
      avatarColor: req.fromAvatarColor,
      avatarSymbol: req.fromAvatarSymbol,
      eol: req.fromEol,
      title: req.fromTitle,
      ultraTitle: req.fromUltraTitle,
      streakPieceSymbol: req.fromStreakPieceSymbol,
      battleCardStyle: req.fromBattleCardStyle,
      isOnline: onlineStatusByUid[req.fromUid] ?? true,
      addedAt: new Date().toISOString(),
    };

    if (accept) {
      setState((prev) => {
        const existing = prev.profile.friends || [];
        if (existing.some((f) => f.uid === req.fromUid)) return prev;
        return {
          ...prev,
          profile: {
            ...prev.profile,
            friends: [newFriendEntry, ...existing],
          },
        };
      });
      notify(`${req.fromNickname} fait maintenant partie de vos amis !`);
    }

    if (firebaseUser && firebaseUser.emailVerified) {
      void respondFriendRequestFirestore(firebaseUser, state.profile, req, accept).catch(() => {});
    }

    if (presenceWsRef.current && presenceWsRef.current.readyState === WebSocket.OPEN) {
      presenceWsRef.current.send(
        JSON.stringify({
          type: 'friend:response',
          toUid: req.fromUid,
          fromUid: state.profile.id,
          accepted: accept,
          friend: accept
            ? {
                uid: state.profile.id,
                nickname: myCard.nickname,
                avatarColor: myCard.avatarColor,
                avatarSymbol: myCard.avatarSymbol,
                eol: myCard.eol,
                title: myCard.title,
                ultraTitle: myCard.ultraTitle,
                streakPieceSymbol: myCard.streakPieceSymbol,
                streakPieceLabel: myCard.streakPieceLabel,
                battleCardStyle: myCard.battleCardStyle,
                isOnline: true,
                addedAt: new Date().toISOString(),
              }
            : undefined,
        })
      );
    }
  };

  const handleRemoveFriend = (friendUid: string) => {
    setState((prev) => ({
      ...prev,
      profile: {
        ...prev.profile,
        friends: (prev.profile.friends || []).filter((f) => f.uid !== friendUid),
      },
    }));
    if (firebaseUser && firebaseUser.emailVerified) {
      void removeFriendshipFirestore(firebaseUser, friendUid).catch(() => {});
    }
    notify('Ami retiré de votre liste.');
  };

  const handleChallengeFriend = (
    target: { uid: string; nickname: string },
    variant: Variant
  ) => {

    setState((prev) => ({
      ...prev,
      variants: prev.variants.some((v) => v.id === variant.id)
        ? prev.variants
        : [variant, ...prev.variants],
    }));
    setProfileModalState({ open: false, loading: false, player: null });
    clearActiveGameSession();
    setSelectedPlayVariantId(variant.id);
    setPlayInitialMode('online');
    setPlayInitialCompetitive(true);
    setMatchedOnlineRoom(null);
    setInitialJoinRoomCode('');
    setPendingFriendInvite({
      toUid: target.uid,
      toNickname: target.nickname,
      variantId: variant.id,
      nonce: Date.now(),
    });
    navigateToScreen('play');
  };

  const handleRoomCreatedForFriend = (
    target: { toUid: string; toNickname: string },
    roomCode: string,
    variant: Variant
  ) => {
    const invite: GameInviteEntry = {
      id: `inv_${safeUuid().slice(0, 10)}`,
      fromUid: state.profile.id,
      fromNickname: state.profile.nickname || 'Joueur',
      fromAvatarColor: state.profile.avatarColor || '#7ebcff',
      fromAvatarSymbol: state.profile.avatarSymbol || '♔',
      fromEol: state.profile.eol || 400,
      toUid: target.toUid,
      variantId: variant.id,
      variantName: variant.name,
      roomCode,
      createdAt: new Date().toISOString(),
    };

    if (firebaseUser && firebaseUser.emailVerified) {
      void sendGameInviteFirestore(
        firebaseUser,
        state.profile,
        target.toUid,
        { id: variant.id, name: variant.name },
        roomCode
      ).catch(() => {});
    }
    if (presenceWsRef.current && presenceWsRef.current.readyState === WebSocket.OPEN) {
      presenceWsRef.current.send(
        JSON.stringify({
          type: 'friend:invite_game',
          toUid: target.toUid,
          invite,
        })
      );
    }
    setPendingFriendInvite(null);
    notify(`Invitation envoyée à ${target.toNickname} (code ${roomCode}) !`);
  };

  const handleRespondGameInvite = (inv: GameInviteEntry, join: boolean) => {
    setIncomingGameInvites((prev) => prev.filter((i) => i.id !== inv.id));
    if (firebaseUser && firebaseUser.emailVerified) {
      void clearGameInviteFirestore(inv.id).catch(() => {});
    }
    if (!join || !inv.roomCode) return;

    clearActiveGameSession();
    if (inv.variantId) {
      const hasVar = allPlayableVariants.some((v) => v.id === inv.variantId);
      if (hasVar) setSelectedPlayVariantId(inv.variantId);
    }
    setMatchedOnlineRoom(null);
    setPlayInitialMode('online');
    setInitialJoinRoomCode(inv.roomCode);
    navigateToScreen('play');
  };

  const handleFinishGame = (
    record: GameRecord,
    updatedEol?: number,
    extraGoldBonus?: number
  ) => {
    const isCountedRanked =
      (record.mode === 'ai' || record.mode === 'online' || record.mode === 'local') &&
      record.competitive !== false;
    const baseBonusGold =
      typeof extraGoldBonus === 'number' && extraGoldBonus > 0 ? Math.trunc(extraGoldBonus) : 0;

    const dqRes = recordDailyQuestGameOutcome(engagementRef.current, record, {
      playerId: stateRef.current.profile.id,
      playerNickname: stateRef.current.profile.nickname,
      variants: stateRef.current.variants,
    });
    const wqRes = recordWeeklyQuestGameOutcome(dqRes.nextState, record, {
      playerId: stateRef.current.profile.id,
      playerNickname: stateRef.current.profile.nickname,
      variants: stateRef.current.variants,
    });
    const playerEolBefore = record.eolBreakdown?.playerEolBefore ?? stateRef.current.profile.eol;
    const streakRes = recordCompetitiveWinStreakOutcome(
      wqRes.nextState,
      record,
      playerEolBefore
    );
    updateEngagementState(streakRes.nextState);
    const totalQuestGold = dqRes.awardedGold + wqRes.awardedGold;
    const totalQuestBoxes = dqRes.awardedUltraBoxes + wqRes.awardedUltraBoxes;
    const bonusGold = baseBonusGold + totalQuestGold + streakRes.awardedGold;

    if (totalQuestBoxes > 0) {
      setUltraBoxVariant('normal');
      setUltraBoxRewardResult(null);
      setUltraBoxModalOpen(true);
    }

    if (record.mode !== 'analysis') {
      setDismissedFriendReqIds([]);
      setFriendModalAllowed(true);
      setJustFinishedGame(true);
    }

    const totalDoneCount = dqRes.newlyCompleted.length + (wqRes.newlyCompleted ? 1 : 0);
    if (wqRes.newlyCompleted && dqRes.newlyCompleted.length === 0) {
      const done = wqRes.newlyCompleted;
      const prizeLabel =
        done.rewardKind === 'ultra_box'
          ? `${wqRes.awardedUltraBoxes} Boîte${wqRes.awardedUltraBoxes > 1 ? 's' : ''} Mystère Ultra`
          : `+${wqRes.awardedGold} éclat${wqRes.awardedGold > 1 ? 's' : ''} d’or`;
      notify(`Quête hebdomadaire accomplie : « ${done.title} » (${prizeLabel}) !`);
    } else if (totalDoneCount === 1 && dqRes.newlyCompleted.length === 1) {
      const done = dqRes.newlyCompleted[0];
      const prizeLabel =
        done.rewardKind === 'ultra_box'
          ? '1 Boîte Mystère Ultra'
          : `+${dqRes.awardedGold} éclat${dqRes.awardedGold > 1 ? 's' : ''} d’or`;
      notify(`Quête du jour accomplie : « ${done.title} » (${prizeLabel}) !`);
    } else if (totalDoneCount > 1) {
      const parts: string[] = [];
      if (totalQuestGold > 0) {
        parts.push(`+${totalQuestGold} éclats d’or`);
      }
      if (totalQuestBoxes > 0) {
        parts.push(
          `${totalQuestBoxes} Boîte${totalQuestBoxes > 1 ? 's' : ''} Mystère Ultra`
        );
      }
      notify(
        `${totalDoneCount} quêtes accomplies${parts.length ? ` (${parts.join(' + ')})` : ''} !`
      );
    } else if (streakRes.awardedGold > 0) {
      notify('Série de 3 victoires classées ! +1 éclat d’or gagné.');
    }

    setState((prev) => {
      let nextProfile: Profile = evaluateDailyStreak({ ...prev.profile }).nextProfile;
      if (bonusGold > 0) {
        nextProfile = {
          ...nextProfile,
          goldCoins: Math.max(0, Math.trunc(nextProfile.goldCoins || 0)) + bonusGold,
        };
      }
      if (isCountedRanked) {
        nextProfile.gamesPlayed += 1;
        if (record.result === 'win') nextProfile.wins += 1;
        else if (record.result === 'loss') nextProfile.losses += 1;
        else if (record.result === 'draw') nextProfile.draws += 1;

        if (typeof updatedEol === 'number') {
          nextProfile.eol = updatedEol;
        }
        if (record.variantId) {
          nextProfile.variantPlayCounts = {
            ...nextProfile.variantPlayCounts,
            [record.variantId]: (nextProfile.variantPlayCounts?.[record.variantId] || 0) + 1,
          };
          if (!nextProfile.discoveredVariants.includes(record.variantId)) {
            nextProfile.discoveredVariants = [
              ...nextProfile.discoveredVariants,
              record.variantId,
            ];
          }
        }
      }

      if (
        record.mode === 'ai' &&
        record.result === 'win' &&
        record.variantId &&
        isBotChallengeValidWithUndos(record.undosUsed || 0)
      ) {
        const lvl = inferAiLevelFromRecord(record);
        if (lvl && lvl >= 1 && lvl <= 20) {
          const challengeRes = recordBotChallengeWin(nextProfile, record.variantId, lvl);
          nextProfile = challengeRes.nextProfile;
        }
      }

      nextProfile = applyAllBotChallengeBonuses(nextProfile).profile;

      const nextPieces = appendUnlockedBonusPieces(prev.pieces, nextProfile);
      const nextBoards = appendUnlockedUltraBoards(prev.boards, nextProfile);
      let nextVariants = prev.variants.map((v) =>
        v.id === record.variantId && record.mode !== 'analysis'
          ? { ...v, games: (v.games || 0) + 1 }
          : v
      );

      if (
        nextProfile.botRebellionUnlocked ||
        nextProfile.botRebellion16Unlocked ||
        nextProfile.botRespectUnlocked ||
        (nextProfile.goldCoins || 0) >= 280
      ) {
        nextVariants = ensureSecretRebellionVariant(nextVariants, nextProfile);
      }

      return {
        ...prev,
        profile: nextProfile,
        pieces: nextPieces,
        boards: nextBoards,
        variants: nextVariants,
        history: [record, ...prev.history],
      };
    });

    if (record.mode !== 'analysis') {
      recordGameOnServer({
        userId: state.profile.id,
        variantId: record.variantId,
        playerEolAfter: isCountedRanked ? updatedEol : undefined,
        result: isCountedRanked ? record.result : 'saved',
      });
      if (firebaseUser) {
        void recordGameInFirestore(firebaseUser, record).catch(() => {});
        if (record.variantId) {
          void incrementVariantGamesInFirestore(firebaseUser, record.variantId).catch(() => {});
        }
      }
    }
  };

  const handleRateVariant = async (variantId: string, stars: number) => {
    setState((prev) => ({
      ...prev,
      ratings: { ...prev.ratings, [variantId]: stars },
    }));
    const [cloudRes, serverRes] = await Promise.all([
      firebaseUser
        ? rateVariantInFirestore(firebaseUser, variantId, stars).catch(() => null)
        : Promise.resolve(null),
      rateVariantOnServer(variantId, state.profile.id, stars),
    ]);
    const finalRes = cloudRes || serverRes;
    if (finalRes) {
      setState((prev) => ({
        ...prev,
        variants: prev.variants.map((v) =>
          v.id === variantId
            ? { ...v, ratingSum: finalRes.ratingSum, ratingCount: finalRes.ratingCount }
            : v
        ),
      }));
    }
    notify(`Note de ${stars}/5 enregistrée.`);
  };

  const publishUserPublicVariants = async (user: User) => {
    for (const v of stateRef.current.variants.filter(
      (x) =>
        !x.id.startsWith('var_classic') &&
        !x.id.startsWith('var_chaos') &&
        !x.id.startsWith('var_mini') &&
        !x.id.startsWith('var_fortress') &&
        !x.id.startsWith('var_forteresse') &&
        !x.id.startsWith('var_gold_') &&
        !x.id.startsWith('gold_var_') &&
        x.id !== SECRET_REBELLION_VARIANT_ID &&
        x.id !== SECRET_REBELLION_16_VARIANT_ID &&
        x.id !== BOT_RESPECT_VARIANT_ID
    )) {
      await publishVariantToFirestore(user, v).catch(() => {});
    }
  };

  const formatFirebaseAuthError = (err: unknown, context: 'google' | 'email'): string => {
    const code = (err as { code?: string })?.code || '';
    const host = typeof window !== 'undefined' ? window.location.hostname : '';
    const inIframe = typeof window !== 'undefined' && window.self !== window.top;

    if (code === 'auth/unauthorized-domain') {
      return `Domaine (${host}) non autorisé pour la connexion Google dans Firebase Auth → Domaines autorisés. Utilisez la connexion par e-mail ci-dessous ou ouvrez le site principal.`;
    }
    if (
      code === 'auth/popup-blocked' ||
      code === 'auth/operation-not-supported-in-this-environment' ||
      code === 'auth/web-storage-unsupported'
    ) {
      return inIframe
        ? 'Votre navigateur bloque la fenêtre Google dans cet aperçu : utilisez la connexion par e-mail ci-dessous ou ouvrez Chess Lab dans un onglet dédié.'
        : 'La fenêtre Google ou le stockage tiers est bloqué par ce navigateur (navigation privée / bloqueur). Utilisez la connexion par e-mail ci-dessous.';
    }
    if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
      return 'Fenêtre Google fermée avant la fin de la connexion.';
    }
    if (code === 'auth/account-exists-with-different-credential') {
      return 'Un compte existe déjà avec cet e-mail via une autre méthode de connexion (E-mail ou Google).';
    }
    if (code === 'auth/invalid-email') {
      return 'Adresse e-mail invalide.';
    }
    if (code === 'auth/invalid-credential' || code === 'auth/wrong-password' || code === 'auth/user-not-found') {
      return 'E-mail ou mot de passe incorrect.';
    }
    if (code === 'auth/email-already-in-use') {
      return 'Un compte existe déjà avec cet e-mail — passez sur « Se connecter ».';
    }
    if (code === 'auth/weak-password') {
      return 'Mot de passe trop faible (minimum 6 caractères).';
    }
    if (code === 'auth/operation-not-allowed') {
      return 'La connexion par e-mail/mot de passe doit être activée dans Firebase Console → Authentication → Sign-in method.';
    }
    if (code === 'auth/too-many-requests') {
      return 'Trop de tentatives. Patientez quelques instants avant de réessayer.';
    }
    if (code === 'auth/network-request-failed') {
      return 'Connexion impossible : vérifiez votre connexion internet ou votre bloqueur de contenu.';
    }
    if (code) {
      return context === 'google'
        ? `Connexion Google impossible (${code}). Essayez par e-mail ci-dessous.`
        : `Connexion impossible (${code}).`;
    }
    return context === 'google'
      ? 'Connexion Google annulée ou bloquée par le navigateur.'
      : 'Impossible de se connecter pour le moment.';
  };

  const handleConnectGoogleCloud = async () => {
    if (cloudConnecting) return;
    setCloudConnecting(true);
    setCloudAuthError(null);

    let signedInUser: User | null = null;
    try {
      const cred = await signInWithPopup(auth, googleProvider);
      signedInUser = cred.user;
    } catch (err) {
      const code = (err as { code?: string })?.code || '';
      const inIframe = typeof window !== 'undefined' && window.self !== window.top;

      if (
        (code === 'auth/popup-blocked' ||
          code === 'auth/operation-not-supported-in-this-environment') &&
        !inIframe
      ) {
        try {
          await signInWithRedirect(auth, googleProvider);
          return;
        } catch (redirErr) {
          console.error('Firebase redirect fallback error:', redirErr);
        }
      }

      const msg = formatFirebaseAuthError(err, 'google');
      console.error('Firebase auth error:', code, err);
      setCloudAuthError(msg);
      notify(msg);
      setCloudConnecting(false);
      return;
    }

    if (signedInUser) {
      setFirebaseUser(signedInUser);
      try {
        await mergeRemoteProfileForUser(signedInUser);
        if (signedInUser.emailVerified) {
          await publishUserPublicVariants(signedInUser);
        }
        notify(`Cloud Firebase connecté (${signedInUser.displayName || signedInUser.email || 'Google'}).`);
      } catch (syncErr) {
        console.warn('Post-login Firestore sync warning:', syncErr);
        notify(`Google connecté (${signedInUser.displayName || 'OK'}), synchro Cloud en attente — cliquez sur Synchroniser.`);
      }
    }
    setCloudConnecting(false);
  };

  const handleConnectEmailCloud = async (
    rawEmail: string,
    password: string,
    mode: 'login' | 'signup'
  ): Promise<boolean> => {
    if (cloudConnecting) return false;
    const email = rawEmail.trim();
    if (!email || !password) {
      const msg = 'Renseignez un e-mail et un mot de passe (6+ caractères).';
      setCloudAuthError(msg);
      notify(msg);
      return false;
    }
    setCloudConnecting(true);
    setCloudAuthError(null);

    try {
      const cred =
        mode === 'signup'
          ? await createUserWithEmailAndPassword(auth, email, password)
          : await signInWithEmailAndPassword(auth, email, password);
      const user = cred.user;
      setFirebaseUser(user);

      if (!user.emailVerified) {
        try {
          await sendEmailVerification(user);
          notify('Compte connecté ! Vérifiez votre boîte e-mail (et spams) puis cliquez sur Actualiser.');
        } catch {
          notify('Compte connecté — validez votre adresse e-mail pour activer la synchro Cloud.');
        }
        setCloudConnecting(false);
        return true;
      }

      await mergeRemoteProfileForUser(user);
      await publishUserPublicVariants(user);
      notify(`Cloud Firebase connecté (${user.email || 'E-mail'}).`);
      setCloudConnecting(false);
      return true;
    } catch (err) {
      const msg = formatFirebaseAuthError(err, 'email');
      console.error('Firebase email auth error:', err);
      setCloudAuthError(msg);
      notify(msg);
      setCloudConnecting(false);
      return false;
    }
  };

  const handleResendVerificationEmail = async () => {
    if (!auth.currentUser) return;
    try {
      await sendEmailVerification(auth.currentUser);
      notify('E-mail de vérification envoyé ! Pensez à vérifier vos courriers indésirables.');
    } catch (err) {
      const msg = formatFirebaseAuthError(err, 'email');
      setCloudAuthError(msg);
      notify(msg);
    }
  };

  const handleReloadFirebaseUser = async () => {
    if (!auth.currentUser) return;
    setCloudConnecting(true);
    try {
      await reload(auth.currentUser);
      const refreshed = auth.currentUser;
      setFirebaseUser(refreshed ? ({ ...refreshed } as User) : null);
      if (refreshed?.emailVerified) {
        setCloudAuthError(null);
        await mergeRemoteProfileForUser(refreshed);
        await publishUserPublicVariants(refreshed);
        notify('Adresse vérifiée ! Synchronisation Firebase activée.');
      } else {
        notify('E-mail pas encore validé — cliquez d’abord sur le lien reçu par e-mail.');
      }
    } catch (err) {
      const msg = formatFirebaseAuthError(err, 'email');
      setCloudAuthError(msg);
      notify(msg);
    } finally {
      setCloudConnecting(false);
    }
  };

  const handleSendPasswordReset = async (rawEmail: string) => {
    const email = rawEmail.trim();
    if (!email) {
      notify('Entrez d’abord votre adresse e-mail ci-dessus.');
      return;
    }
    try {
      await sendPasswordResetEmail(auth, email);
      notify(`E-mail de réinitialisation envoyé à ${email}.`);
    } catch (err) {
      const msg = formatFirebaseAuthError(err, 'email');
      setCloudAuthError(msg);
      notify(msg);
    }
  };

  const handleDisconnectGoogleCloud = async () => {
    await signOut(auth);
    cloudMergedUidRef.current = null;
    lastSyncedProfileSigRef.current = '';
    setCloudAuthError(null);
    notify('Cloud Firebase déconnecté (jeu local conservé).');
  };

  const allPlayableVariants = useMemo(() => {
    const map = new Map<string, Variant>();
    for (const v of state.variants) {
      map.set(v.id, v);
    }
    for (const pv of publicVariants) {
      if (!map.has(pv.id)) {
        map.set(pv.id, pv);
      }
    }
    return Array.from(map.values());
  }, [state.variants, publicVariants]);

  // First-time profile creation screen (no email, no classic signup)
  if (!state.profile.nickname) {
    return (
      <div className="min-h-screen bg-slate-50 dark:bg-[#0d1118] text-slate-900 dark:text-slate-100 flex items-center justify-center p-4">
        <div className="w-full max-w-md rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#151c27] p-6 sm:p-7 space-y-6 shadow-xl">
          <div className="space-y-2">
            <div className="text-xl font-bold font-display text-sky-400">Chess Lab</div>
            <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-50">
              Créez votre profil
            </h1>
            <p className="text-sm text-slate-600 dark:text-slate-400">
              100 % gratuit, sans publicité, sans e-mail ni inscription. Choisissez simplement un pseudo pour démarrer à 400 ÉOL.
            </p>
          </div>

          <form onSubmit={handleCompleteOnboarding} className="space-y-4">
            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Pseudo
              </span>
              <input
                type="text"
                value={onboardingNick}
                onChange={(e) => setOnboardingNick(e.target.value)}
                placeholder="Ex. Stratège_42"
                autoFocus
                className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0f151f] px-3.5 py-2.5 text-sm"
              />
            </label>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <span className="text-xs font-medium text-slate-500 dark:text-slate-400 block">
                  Emblème
                </span>
                <div className="grid grid-cols-4 gap-1.5">
                  {AVATAR_SYMBOLS.map((sym) => (
                    <button
                      key={sym}
                      type="button"
                      onClick={() => setOnboardingSymbol(sym)}
                      aria-label={`Choisir l’emblème ${sym}`}
                      className={`h-10 rounded-lg border flex items-center justify-center p-1 transition-transform active:scale-95 ${
                        onboardingSymbol === sym
                          ? 'border-sky-500 bg-sky-500/20 ring-2 ring-sky-400/40'
                          : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0f151f]'
                      }`}
                    >
                      <span
                        className="w-7 h-7 rounded-md flex items-center justify-center p-0.5"
                        style={{ backgroundColor: onboardingColor }}
                      >
                        <ChessPieceArtwork
                          symbol={sym}
                          mode="emblem"
                          bgColor={onboardingColor}
                          className="w-5 h-5"
                        />
                      </span>
                    </button>
                  ))}
                </div>
              </div>

              <label className="block space-y-1.5">
                <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  Couleur
                </span>
                <input
                  type="color"
                  value={onboardingColor}
                  onChange={(e) => setOnboardingColor(e.target.value)}
                  className="w-full h-[86px] rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent cursor-pointer"
                />
              </label>
            </div>

            <div className="space-y-2">
              <button
                type="submit"
                className="w-full py-3 px-4 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 font-bold text-sm min-h-[48px]"
              >
                Entrer dans Chess Lab
              </button>
              <button
                type="button"
                onClick={handleGuestEnter}
                className="w-full py-2.5 px-4 rounded-xl border border-slate-300 dark:border-slate-700 hover:border-sky-400 text-slate-700 dark:text-slate-200 font-medium text-xs min-h-[42px]"
              >
                Jouer directement en invité (pseudo automatique)
              </button>
              <p className="text-[11px] text-center text-slate-500 dark:text-slate-400 pt-1">
                Tout public (tous âges) · Modération automatique active · Sans publicité
              </p>
            </div>
          </form>
        </div>

        {toastMsg && (
          <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 px-4 py-2.5 rounded-xl bg-slate-800 border border-slate-700 text-sm text-white shadow-lg">
            {toastMsg}
          </div>
        )}
      </div>
    );
  }

  const navItems: { id: ScreenId; label: string; icon: React.ReactNode }[] = [
    { id: 'home', label: 'Accueil', icon: <Home className="w-5 h-5" /> },
    { id: 'create', label: 'Créer', icon: <Hammer className="w-5 h-5" /> },
    { id: 'discover', label: 'Découvrir', icon: <Compass className="w-5 h-5" /> },
    { id: 'play', label: 'Jouer', icon: <Play className="w-5 h-5" /> },
    { id: 'library', label: 'Bibliothèque', icon: <Library className="w-5 h-5" /> },
  ];

  return (
    <div className="min-h-screen bg-[#f4f6fa] dark:bg-[#0b0f17] text-slate-900 dark:text-slate-100 transition-colors">
      {/* Top Bar Contract : 3 zones (Marque — 5 liens nav — 1 action Paramètres/Profil) */}
      <header className="sticky top-0 z-30 border-b border-slate-200/85 dark:border-slate-800/80 bg-white/90 dark:bg-[#0b0f17]/90 backdrop-blur-md">
        <div className="max-w-6xl mx-auto px-4 h-14 flex items-center justify-between gap-8">
          <button
            type="button"
            onClick={() => navigateToScreen('home')}
            className="text-lg font-extrabold font-display tracking-tight text-slate-900 dark:text-slate-50 whitespace-nowrap shrink-0"
          >
            Chess <span className="text-sky-600 dark:text-sky-400">Lab</span>
          </button>

          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600 dark:text-slate-300">
            <button
              type="button"
              data-tutorial="nav-create"
              onClick={() => navigateToScreen('create')}
              className={`whitespace-nowrap shrink-0 py-1 hover:text-sky-600 dark:hover:text-sky-400 transition-colors ${
                screen === 'create' || screen === 'pieces'
                  ? 'text-sky-600 dark:text-sky-400 font-semibold border-b-2 border-sky-500'
                  : 'border-b-2 border-transparent'
              }`}
            >
              Créer
            </button>
            <button
              type="button"
              data-tutorial="nav-discover"
              onClick={() => navigateToScreen('discover')}
              className={`whitespace-nowrap shrink-0 py-1 hover:text-sky-600 dark:hover:text-sky-400 transition-colors ${
                screen === 'discover'
                  ? 'text-sky-600 dark:text-sky-400 font-semibold border-b-2 border-sky-500'
                  : 'border-b-2 border-transparent'
              }`}
            >
              Découvrir
            </button>
            <button
              type="button"
              data-tutorial="nav-play"
              onClick={() => navigateToScreen('play')}
              className={`whitespace-nowrap shrink-0 py-1 hover:text-sky-600 dark:hover:text-sky-400 transition-colors ${
                screen === 'play'
                  ? 'text-sky-600 dark:text-sky-400 font-semibold border-b-2 border-sky-500'
                  : 'border-b-2 border-transparent'
              }`}
            >
              Jouer
            </button>
            <button
              type="button"
              data-tutorial="nav-history"
              onClick={() => navigateToScreen('history')}
              className={`whitespace-nowrap shrink-0 py-1 hover:text-sky-600 dark:hover:text-sky-400 transition-colors ${
                screen === 'history'
                  ? 'text-sky-600 dark:text-sky-400 font-semibold border-b-2 border-sky-500'
                  : 'border-b-2 border-transparent'
              }`}
            >
              Historique
            </button>
            <button
              type="button"
              data-tutorial="nav-library"
              onClick={() => navigateToScreen('library')}
              className={`whitespace-nowrap shrink-0 py-1 hover:text-sky-600 dark:hover:text-sky-400 transition-colors ${
                screen === 'library'
                  ? 'text-sky-600 dark:text-sky-400 font-semibold border-b-2 border-sky-500'
                  : 'border-b-2 border-transparent'
              }`}
            >
              Bibliothèque
            </button>
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => navigateToScreen('history')}
              aria-label="Historique"
              title="Historique"
              className={`md:hidden inline-flex items-center justify-center w-9 h-9 rounded-lg border transition-colors ${
                screen === 'history'
                  ? 'border-sky-500 bg-sky-500/15 text-sky-600 dark:text-sky-400'
                  : 'border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-[#141b26] text-slate-600 dark:text-slate-300'
              }`}
            >
              <History className="w-4 h-4" />
            </button>
            <PWAInstallButton compact showInfoCorner />
            <button
              type="button"
              data-tutorial="nav-settings"
              onClick={() => navigateToScreen('settings')}
              className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-[#141b26] hover:border-sky-400 text-xs font-semibold whitespace-nowrap shrink-0 min-h-[38px] transition-colors"
            >
              <Settings className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" />
              <span className="font-mono-num">{state.profile.eol} ÉOL</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-6xl mx-auto px-4 pt-5 pb-24 md:pb-12">
        {pwaInstallable && !pwaInstalled && !pwaInIframe && !dismissedInstallBanner && (
          <div className="mb-4 flex items-center justify-between gap-3 rounded-2xl border border-emerald-500/40 bg-emerald-500/10 px-4 py-3">
            <div className="text-xs sm:text-sm text-emerald-800 dark:text-emerald-200 font-medium">
              Chess Lab est prêt à être installé sur votre appareil (gratuit, hors-ligne).
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <PWAInstallButton showInfoCorner customLabel="Installer en 1 clic" />
              <button
                type="button"
                onClick={() => setDismissedInstallBanner(true)}
                className="p-1.5 rounded-lg text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-emerald-500/15 transition-colors"
                aria-label="Masquer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}
        <ErrorBoundary key={screen}>
        {(screen === 'home' || !VALID_SCREENS.includes(screen)) && (
          <HomeView
            profile={state.profile}
            variantsCount={allPlayableVariants.length}
            recentVariants={allPlayableVariants}
            engagementState={engagementState}
            soundEnabled={state.settings.sound}
            soundVolume={state.settings.volume}
            onNavigate={navigateToScreen}
            onOpenChallenges={(tab = 'streak') => setChallengeModalTab(tab)}
            onQuickWidgetAction={triggerQuickWidgetAction}
            onToggleHomeWidget={handleToggleHomeWidget}
            onQuestAction={handleQuestAction}
            onToggleQuestsCard={handleToggleQuestsCard}
            onDailyQuestAction={handleQuestAction}
            onRevealDailyQuest={handleRevealDailyQuest}
            onRevealWeeklyQuest={handleRevealWeeklyQuest}
            onOpenUltraBox={handleOpenUltraBoxModal}
            onOpenSmallUltraBox={handleOpenSmallUltraBoxModal}
            onToggleDailyQuestsCard={handleToggleDailyQuestsCard}
            onPlayVariant={(v) => {
              clearActiveGameSession();
              setSelectedPlayVariantId(v.id);
              setPlayInitialRubric('classic');
              setPlayInitialMode('ai');
              setPlayInitialCompetitive(true);
              navigateToScreen('play');
            }}
          />
        )}

        {screen === 'create' && (
          <VariantCreator
            profile={state.profile}
            pieces={state.pieces}
            settings={state.settings}
            canUseGoldNight={
              (state.profile.goldCoins || 0) >= 100 &&
              state.profile.gold100Choice === 'board_piece'
            }
            creatorMode={variantCreatorMode}
            onChangeCreatorMode={setVariantCreatorMode}
            draft={variantDraft}
            onChangeDraft={setVariantDraft}
            onSaveVariant={handleSaveVariant}
            onSaveBoard={handleSaveBoard}
            onOpenPieceCreator={() => navigateToScreen('pieces')}
            onTestVariantPlay={(built) => {
              clearActiveGameSession();
              setState((prev) => {
                const exists = prev.variants.some((v) => v.id === built.id);
                return {
                  ...prev,
                  variants: exists
                    ? prev.variants.map((v) => (v.id === built.id ? built : v))
                    : [built, ...prev.variants],
                };
              });
              setSelectedPlayVariantId(built.id);
              setPlayInitialRubric('classic');
              setPlayInitialMode('local');
              setPlayInitialCompetitive(false);
              navigateToScreen('play');
              notify('Variante prête pour le test en partie.');
            }}
            onNotify={notify}
          />
        )}

        {screen === 'pieces' && (
          <PieceCreator
            pieces={state.pieces}
            publicVariantPieceIds={publicVariantPieceIds}
            currentVariantBoard={variantDraft.board}
            currentVariant={variantDraft}
            settings={state.settings}
            onSavePiece={handleSavePiece}
            onDeletePiece={handleDeletePiece}
            onBack={() => navigateToScreen('create')}
            onNotify={notify}
          />
        )}

        {screen === 'discover' && (
          <DiscoverView
            localVariants={state.variants}
            externalPublicVariants={publicVariants}
            profile={state.profile}
            customPieces={state.pieces}
            firebaseUser={firebaseUser}
            onPlayAiVariant={(v, competitive) => {
              clearActiveGameSession();
              setState((prev) => ({
                ...prev,
                variants: prev.variants.some((x) => x.id === v.id)
                  ? prev.variants
                  : [v, ...prev.variants],
              }));
              setSelectedPlayVariantId(v.id);
              setPlayInitialRubric('classic');
              setPlayInitialMode('ai');
              setPlayInitialCompetitive(competitive);
              setScreen('play');
            }}
            onOnlineMatched={(payload) => {
              clearActiveGameSession();
              setState((prev) => ({
                ...prev,
                variants: prev.variants.some((x) => x.id === payload.variant.id)
                  ? prev.variants
                  : [payload.variant, ...prev.variants],
              }));
              setSelectedPlayVariantId(payload.variant.id);
              setMatchedOnlineRoom({
                roomId: payload.roomId,
                code: payload.code,
                yourSide: payload.yourSide,
                competitive: payload.competitive,
                opponent: payload.opponent,
                participants: payload.participants,
                aiSeats: payload.aiSeats,
                hostUserId: payload.hostUserId,
                variant: payload.variant,
                ws: payload.ws,
              });
              setPlayInitialMode('online');
              setPlayInitialCompetitive(payload.competitive);
              setScreen('play');
            }}
            onForkVariant={handleForkVariant}
            onUpdateVariant={(updated) => {
              setState((prev) => ({
                ...prev,
                variants: prev.variants.map((v) => (v.id === updated.id ? updated : v)),
              }));
            }}
            onNotify={notify}
          />
        )}

        {screen === 'play' && (
          <GamePlay
            variants={allPlayableVariants}
            selectedVariantId={selectedPlayVariantId}
            initialMode={playInitialMode}
            initialCompetitive={playInitialCompetitive}
            initialRubric={playInitialRubric}
            onChangeRubric={setPlayInitialRubric}
            onChangeLobbyCompetitive={setPlayInitialCompetitive}
            quickLaunchIntent={quickLaunchIntent}
            onConsumeQuickLaunch={() => setQuickLaunchIntent(null)}
            engagementState={engagementState}
            onUpdateEngagement={updateEngagementState}
            initialJoinRoomCode={initialJoinRoomCode}
            autoMatchedRoom={matchedOnlineRoom}
            profile={state.profile}
            customPieces={state.pieces}
            settings={state.settings}
            userRatings={state.ratings}
            onSelectVariantId={setSelectedPlayVariantId}
            onFinishGame={handleFinishGame}
            onRateVariant={handleRateVariant}
            onClearOnlineRoom={() => {
              setMatchedOnlineRoom(null);
              setInitialJoinRoomCode('');
              setPendingFriendInvite(null);
            }}
            onOpenChallenges={(tab = 'bots') => setChallengeModalTab(tab)}
            pendingFriendInvite={pendingFriendInvite}
            onRoomCreatedForFriend={handleRoomCreatedForFriend}
            onNotify={notify}
          />
        )}

        {screen === 'library' && (
          <LibraryView
            variants={state.variants}
            boards={state.boards}
            pieces={state.pieces}
            savedThemes={state.settings.savedThemes || []}
            friends={friendsWithOnlineStatus}
            friendRequests={incomingFriendRequests}
            onlineStatusByUid={onlineStatusByUid}
            myFriendUid={firebaseUser?.uid || state.profile.id}
            myNickname={state.profile.nickname}
            onPlayVariant={(v) => {
              clearActiveGameSession();
              setSelectedPlayVariantId(v.id);
              setPlayInitialRubric('classic');
              setPlayInitialMode('ai');
              setPlayInitialCompetitive(true);
              setScreen('play');
            }}
            onEditVariant={(v) => {
              setVariantDraft(JSON.parse(JSON.stringify(v)));
              setVariantCreatorMode('full');
              setScreen('create');
            }}
            onDuplicateVariant={handleForkVariant}
            onDeleteVariant={(id) => {
              setState((prev) => ({
                ...prev,
                variants: prev.variants.filter((v) => v.id !== id),
              }));
              if (firebaseUser) {
                void deleteVariantFromFirestore(firebaseUser, id).catch(() => {});
              }
              notify('Variante supprimée.');
            }}
            onToggleVisibility={async (v, vis) => {
              const { normalizedVariant: updated, forcedBoardIds, forcedPieceIds } =
                enforcePublicVariantAssets({ ...v, visibility: vis });

              const syncedBoards: BoardConfig[] = [];
              const syncedPieces: PieceDef[] = [];

              setState((prev) => ({
                ...prev,
                variants: prev.variants.map((x) => (x.id === v.id ? updated : x)),
                boards:
                  vis === 'public'
                    ? prev.boards.map((b) => {
                        if (b.id && forcedBoardIds.has(b.id)) {
                          const pb: BoardConfig = { ...b, visibility: 'public' };
                          syncedBoards.push(pb);
                          return pb;
                        }
                        return b;
                      })
                    : prev.boards,
                pieces:
                  vis === 'public'
                    ? prev.pieces.map((p) => {
                        if (forcedPieceIds.has(p.id)) {
                          const pp: PieceDef = { ...p, visibility: 'public' };
                          syncedPieces.push(pp);
                          return pp;
                        }
                        return p;
                      })
                    : prev.pieces,
              }));
              if (vis === 'public') {
                mergePublicIntoList([updated]);
              } else {
                setPublicVariants((prev) => prev.filter((x) => x.id !== v.id));
              }
              if (vis !== 'private') {
                await publishVariantToServer(updated);
              }
              if (firebaseUser) {
                await publishVariantToFirestore(firebaseUser, updated).catch(() => {});
                if (vis === 'public') {
                  const creatorName = stateRef.current.profile.nickname || 'Créateur';
                  if (updated.board.id) {
                    void syncPublicBoardToFirestore(firebaseUser, updated.board, creatorName).catch(() => {});
                  }
                  for (const b of syncedBoards) {
                    void syncPublicBoardToFirestore(firebaseUser, b, creatorName).catch(() => {});
                  }
                  for (const cp of updated.customPieceDefs || []) {
                    void syncPublicPieceToFirestore(firebaseUser, cp, creatorName).catch(() => {});
                  }
                  for (const p of syncedPieces) {
                    void syncPublicPieceToFirestore(firebaseUser, p, creatorName).catch(() => {});
                  }
                }
              }
              notify(
                vis === 'public'
                  ? 'Variante publique : son plateau et ses pièces ont aussi été rendus publics.'
                  : `Visibilité mise à jour : ${vis}.`
              );
            }}
            onLoadBoardIntoCreator={(b) => {
              setVariantDraft((prev) => ({
                ...prev,
                board: JSON.parse(JSON.stringify(b)),
              }));
              setScreen('create');
              notify('Plateau chargé dans l’éditeur.');
            }}
            onToggleBoardVisibility={handleToggleBoardVisibility}
            onDeleteBoard={(id) => {
              setState((prev) => ({
                ...prev,
                boards: prev.boards.filter((b) => b.id !== id),
              }));
              notify('Plateau supprimé.');
            }}
            onOpenPieceCreator={() => navigateToScreen('pieces')}
            onTogglePieceVisibility={handleTogglePieceVisibility}
            onDeletePiece={handleDeletePiece}
            onApplySavedTheme={(t: SavedTheme) => {
              setState((prev) => ({
                ...prev,
                settings: {
                  ...prev.settings,
                  boardTexture: t.boardTexture,
                  pieceTexture: t.pieceTexture,
                  boardLight: t.boardLight,
                  boardDark: t.boardDark,
                  pieceLight: t.pieceLight,
                  pieceDark: t.pieceDark,
                },
              }));
              notify(`Thème « ${t.name} » appliqué.`);
            }}
            onDeleteSavedTheme={(id) => {
              setState((prev) => ({
                ...prev,
                settings: {
                  ...prev.settings,
                  savedThemes: (prev.settings.savedThemes || []).filter((t) => t.id !== id),
                },
              }));
              notify('Thème supprimé.');
            }}
            onOpenFriendProfile={handleOpenFriendProfile}
            onRespondFriendRequest={handleRespondFriendRequest}
            onChallengeFriend={handleChallengeFriend}
            onRemoveFriend={handleRemoveFriend}
            onNotify={notify}
          />
        )}

        {screen === 'history' && (
          <HistoryView
            history={state.history}
            ratings={state.ratings}
            variants={allPlayableVariants}
            customPieces={state.pieces}
            settings={state.settings}
            friends={friendsWithOnlineStatus}
            sentFriendRequestUids={sentFriendRequestUids}
            onRateVariant={handleRateVariant}
            onOpenPlayerProfile={handleOpenProfileFromRecord}
            onSendFriendRequestFromRecord={(rec) =>
              void handleSendFriendRequest(rec.opponentUid, {
                nickname: rec.opponentName,
              })
            }
          />
        )}

        {screen === 'settings' && (
          <SettingsView
            profile={state.profile}
            settings={state.settings}
            firebaseUser={firebaseUser}
            cloudConnecting={cloudConnecting}
            cloudAuthError={cloudAuthError}
            showHomeWidget={engagementState.showHomeWidget}
            onToggleHomeWidget={handleToggleHomeWidget}
            openGoldNonce={openSettingsGoldNonce}
            pendingUltraBoxes={engagementState.pendingUltraBoxes || 0}
            pendingSmallUltraBoxes={engagementState.pendingSmallUltraBoxes || 0}
            ultraBoxesOpened={engagementState.ultraBoxesOpened || 0}
            onOpenUltraBox={handleOpenUltraBoxModal}
            onOpenSmallUltraBox={handleOpenSmallUltraBoxModal}
            onOpenTutorial={() => {
              navigateToScreen('home');
              setShowTutorial(true);
            }}
            onTestBattleIntro={() =>
              setPreviewBattleIntro({
                open: true,
                opponent: {
                  nickname: 'Adversaire Type',
                  avatarColor: '#38bdf8',
                  avatarSymbol: '♘',
                  eol: state.profile.eol || 400,
                  title: 'Stratège',
                  streakPieceSymbol: '♖',
                  battleCardStyle: 'emerald',
                  isOnline: true,
                },
              })
            }
            onConnectCloud={handleConnectGoogleCloud}
            onConnectEmailCloud={handleConnectEmailCloud}
            onResendVerificationEmail={handleResendVerificationEmail}
            onReloadCloudUser={handleReloadFirebaseUser}
            onSendPasswordReset={handleSendPasswordReset}
            onDisconnectCloud={handleDisconnectGoogleCloud}
            onSyncAllNow={async () => {
              if (!firebaseUser) return;
              if (!firebaseUser.emailVerified) {
                notify('Validez d’abord votre adresse e-mail puis cliquez sur Actualiser.');
                return;
              }
              await mergeRemoteProfileForUser(firebaseUser);
              await syncUserProfileToFirestore(firebaseUser, stateRef.current.profile);
              await publishUserPublicVariants(firebaseUser);
              notify('Profil et variantes synchronisés avec Firebase.');
            }}
            onUpdateProfile={(nextProfile) => {
              setState((prev) => {
                const safeProfile: Profile = {
                  ...prev.profile,
                  ...nextProfile,
                  goldCoins: Math.max(
                    Math.max(0, Math.trunc(prev.profile.goldCoins || 0)),
                    Math.max(0, Math.trunc(nextProfile.goldCoins || 0))
                  ),
                };
                return {
                  ...prev,
                  profile: safeProfile,
                  pieces: appendUnlockedBonusPieces(prev.pieces, safeProfile),
                  boards: appendUnlockedUltraBoards(prev.boards, safeProfile),
                  variants: ensureSecretRebellionVariant(prev.variants, safeProfile),
                };
              });
              syncProfileToServer(nextProfile);
            }}
            onUpdateSettings={(nextSettings: AppSettings) =>
              setState((prev) => ({ ...prev, settings: nextSettings }))
            }
            onSaveTheme={(theme) =>
              setState((prev) => ({
                ...prev,
                settings: {
                  ...prev.settings,
                  savedThemes: [theme, ...(prev.settings.savedThemes || [])],
                },
              }))
            }
            onResetAllData={() => {
              const fresh = createBlankState();
              const freshEng = createDefaultEngagementState();
              saveEngagementState(freshEng);
              setEngagementState(freshEng);
              try {
                localStorage.removeItem(TUTORIAL_SEEN_KEY);
              } catch {
                // ignore
              }
              clearSessionNav();
              clearActiveGameSession();
              clearActiveOnlineSession();
              clearPieceDraft();
              suppressNextGoldCelebrationRef.current = true;
              lastKnownGoldCoinsRef.current = 0;
              lastSyncedProfileSigRef.current = '';
              prevBotTierFlagsRef.current = { r8: false, r16: false, r20: false };
              saveLocalState(fresh);
              setPendingGoldRewards([]);
              setState(fresh);
              setVariantDraft(createEmptyDraftVariant(fresh.profile));
              setVariantCreatorMode('express');
              setPlayInitialRubric('classic');
              navigateToScreen('home');
              notify('Données locales réinitialisées.');
            }}
            onNotify={notify}
          />
        )}
        </ErrorBoundary>
      </main>

      {/* Mobile Bottom Tab Bar (Thumb zone, compact height) */}
      <nav className="md:hidden fixed bottom-0 left-0 right-0 z-40 grid grid-cols-5 border-t border-slate-200/85 dark:border-slate-800/90 bg-white/95 dark:bg-[#0e141e]/95 backdrop-blur-md px-1 py-1">
        {navItems.map((item) => {
          const isActive =
            screen === item.id || (item.id === 'create' && screen === 'pieces');
          return (
            <button
              key={item.id}
              type="button"
              data-tutorial={`bottom-${item.id}`}
              onClick={() => navigateToScreen(item.id)}
              className={`flex flex-col items-center justify-center py-1 rounded-lg min-h-[44px] transition-colors ${
                isActive
                  ? 'text-sky-600 dark:text-sky-400 bg-sky-500/12 font-semibold'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              {item.icon}
              <span className="text-[10px] mt-0.5 leading-none">{item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Invitations de partie & rappels discrets si demande mise "Plus tard" */}
      {(() => {
        const activePopupFriendReq =
          friendModalAllowed &&
          (screen !== 'play' || justFinishedGame) &&
          !ultraBoxModalOpen &&
          !profileModalState.open &&
          !showTutorial &&
          pendingGoldRewards.length === 0
            ? incomingFriendRequests.find((r) => !dismissedFriendReqIds.includes(r.id)) || null
            : null;
        const floatingFriendReqs = activePopupFriendReq
          ? []
          : incomingFriendRequests.filter((r) => dismissedFriendReqIds.includes(r.id));

        if (incomingGameInvites.length === 0 && floatingFriendReqs.length === 0) {
          return null;
        }
        return (
          <div className="fixed bottom-16 md:bottom-5 right-3 sm:right-5 z-40 w-[calc(100vw-1.5rem)] max-w-sm space-y-2.5">
            {incomingGameInvites.slice(0, 1).map((inv) => (
              <div
                key={inv.id}
                className="rounded-2xl border border-amber-400/50 bg-[#121925]/95 backdrop-blur-md p-3.5 shadow-2xl space-y-2.5"
              >
                <div className="flex items-center gap-2.5">
                  <div
                    className="w-9 h-9 rounded-xl p-1.5 flex items-center justify-center shrink-0"
                    style={{ backgroundColor: inv.fromAvatarColor || '#7ebcff' }}
                  >
                    <ChessPieceArtwork
                      symbol={inv.fromAvatarSymbol || '♔'}
                      mode="emblem"
                      bgColor={inv.fromAvatarColor || '#7ebcff'}
                      className="w-6 h-6"
                    />
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-slate-100 truncate">
                      {inv.fromNickname} vous propose une partie
                    </div>
                    <div className="text-[11px] text-amber-300 truncate">
                      {inv.variantName} · {inv.fromEol} ÉOL
                    </div>
                  </div>
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => handleRespondGameInvite(inv, true)}
                    className="flex-1 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-bold"
                  >
                    Rejoindre
                  </button>
                  <button
                    type="button"
                    onClick={() => handleRespondGameInvite(inv, false)}
                    className="flex-1 py-2 rounded-xl border border-slate-700 hover:bg-slate-800 text-slate-300 text-xs font-semibold"
                  >
                    Refuser
                  </button>
                </div>
              </div>
            ))}

            {floatingFriendReqs.slice(0, 1).map((req) => (
              <div
                key={req.id}
                className="rounded-2xl border border-sky-500/45 bg-[#121925]/95 backdrop-blur-md p-3.5 shadow-2xl space-y-2.5"
              >
                <div className="flex items-center gap-2.5">
                  <div
                    className="w-9 h-9 rounded-xl p-1.5 flex items-center justify-center shrink-0"
                    style={{ backgroundColor: req.fromAvatarColor || '#7ebcff' }}
                  >
                    <ChessPieceArtwork
                      symbol={req.fromAvatarSymbol || '♔'}
                      mode="emblem"
                      bgColor={req.fromAvatarColor || '#7ebcff'}
                      className="w-6 h-6"
                    />
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-slate-100 truncate">
                      {req.fromNickname} vous demande en ami
                    </div>
                    <div className="text-[11px] text-slate-400 font-mono-num">
                      {req.fromEol} ÉOL
                    </div>
                  </div>
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => void handleRespondFriendRequest(req, true)}
                    className="flex-1 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-bold"
                  >
                    Accepter
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleRespondFriendRequest(req, false)}
                    className="flex-1 py-2 rounded-xl border border-slate-700 hover:bg-slate-800 text-slate-300 text-xs font-semibold"
                  >
                    Refuser
                  </button>
                </div>
              </div>
            ))}
          </div>
        );
      })()}

      <OfflineIndicator />

      <TutorialModal
        open={showTutorial}
        onClose={() => {
          try {
            localStorage.setItem(TUTORIAL_SEEN_KEY, '1');
          } catch {
            // ignore storage quota
          }
          setShowTutorial(false);
          scrollToPageTop();
        }}
      />

      <StreakAndChallengeModal
        open={challengeModalTab !== null}
        initialTab={challengeModalTab || 'streak'}
        profile={state.profile}
        onClose={() => setChallengeModalTab(null)}
        onOpenRebellionScene={(tier = '8bots') => setBotRebellionModalTier(tier)}
      />

      <BotRebellionModal
        open={botRebellionModalTier !== null}
        initialTier={botRebellionModalTier || '8bots'}
        profile={state.profile}
        onClose={() => setBotRebellionModalTier(null)}
        onPlaySecretVariant={(variantId) => {
          setBotRebellionModalTier(null);
          setState((prev) => {
            const nextProf = applyAllBotChallengeBonuses({
              ...prev.profile,
              botRebellionUnlocked:
                prev.profile.botRebellionUnlocked || variantId === SECRET_REBELLION_VARIANT_ID,
              botRebellion16Unlocked:
                prev.profile.botRebellion16Unlocked ||
                variantId === SECRET_REBELLION_16_VARIANT_ID,
              botRespectUnlocked:
                prev.profile.botRespectUnlocked || variantId === BOT_RESPECT_VARIANT_ID,
            }).profile;
            return {
              ...prev,
              profile: nextProf,
              pieces: appendUnlockedBonusPieces(prev.pieces, nextProf),
              variants: ensureSecretRebellionVariant(prev.variants, nextProf),
            };
          });
          clearActiveGameSession();
          setSelectedPlayVariantId(variantId);
          setPlayInitialRubric('classic');
          setPlayInitialMode('ai');
          setPlayInitialCompetitive(false);
          navigateToScreen('play');
        }}
      />

      <PlayerProfileModal
        open={profileModalState.open}
        loading={profileModalState.loading}
        player={profileModalState.player}
        isFriend={Boolean(
          profileModalState.player &&
            friendsWithOnlineStatus.some((f) => f.uid === profileModalState.player!.uid)
        )}
        requestSent={Boolean(
          profileModalState.player &&
            sentFriendRequestUids.includes(profileModalState.player.uid)
        )}
        isSelf={Boolean(
          profileModalState.player &&
            (profileModalState.player.uid === state.profile.id ||
              (firebaseUser && profileModalState.player.uid === firebaseUser.uid))
        )}
        playableVariants={allPlayableVariants}
        onClose={() => setProfileModalState({ open: false, loading: false, player: null })}
        onSendFriendRequest={(player) =>
          void handleSendFriendRequest(player.uid, { nickname: player.nickname })
        }
        onChallengeFriend={(player, variant) =>
          handleChallengeFriend(player, variant)
        }
        onPlayVariant={(v) => {
          clearActiveGameSession();
          setState((prev) => ({
            ...prev,
            variants: prev.variants.some((x) => x.id === v.id)
              ? prev.variants
              : [v, ...prev.variants],
          }));
          setSelectedPlayVariantId(v.id);
          setPlayInitialRubric('classic');
          setPlayInitialMode('ai');
          setPlayInitialCompetitive(true);
          navigateToScreen('play');
        }}
      />

      {previewBattleIntro && (
        <BattleIntroOverlay
          open={previewBattleIntro.open}
          player={getBattleCardFromProfile(state.profile, true)}
          opponent={previewBattleIntro.opponent}
          variantName="Aperçu Carte de Combat"
          onFinish={() => setPreviewBattleIntro(null)}
        />
      )}

      <GoldRewardModal
        rewards={pendingGoldRewards}
        totalGoldCoins={Math.max(0, Math.trunc(state.profile.goldCoins || 0))}
        onOpenSettings={() => {
          setPendingGoldRewards([]);
          setOpenSettingsGoldNonce((n) => n + 1);
          navigateToScreen('settings');
        }}
        onClose={() => setPendingGoldRewards([])}
      />

      <UltraMysteryBoxModal
        open={ultraBoxModalOpen}
        variant={ultraBoxVariant}
        pendingCount={
          ultraBoxVariant === 'small'
            ? Math.max(0, engagementState.pendingSmallUltraBoxes || 0)
            : Math.max(0, engagementState.pendingUltraBoxes || 0)
        }
        rewardResult={ultraBoxRewardResult}
        soundEnabled={state.settings.sound}
        soundVolume={state.settings.volume}
        onRollOpenBox={handleRollOpenUltraBox}
        onEquipTitle={(title) => {
          setState((prev) => ({
            ...prev,
            profile: isUltraChestTitle(title)
              ? { ...prev.profile, equippedUltraTitle: title }
              : { ...prev.profile, equippedTitle: title },
          }));
          notify(`Titre équipé : « ${title} »`);
        }}
        onApplyBoard={(board) => {
          setState((prev) => ({
            ...prev,
            settings: {
              ...prev.settings,
              boardTexture: board.texture,
              boardLight: board.light,
              boardDark: board.dark,
            },
          }));
          notify(`Plateau « ${board.name} » appliqué !`);
        }}
        onClose={() => {
          setUltraBoxModalOpen(false);
          setUltraBoxRewardResult(null);
        }}
      />

      {(() => {
        const popupReq =
          friendModalAllowed &&
          (screen !== 'play' || justFinishedGame) &&
          !ultraBoxModalOpen &&
          !profileModalState.open &&
          !showTutorial &&
          pendingGoldRewards.length === 0
            ? incomingFriendRequests.find((r) => !dismissedFriendReqIds.includes(r.id)) || null
            : null;
        return (
          <FriendRequestModal
            open={Boolean(popupReq)}
            request={popupReq}
            pendingCount={incomingFriendRequests.length}
            onAccept={(req) => {
              if (incomingFriendRequests.length <= 1) setJustFinishedGame(false);
              void handleRespondFriendRequest(req, true);
            }}
            onDecline={(req) => {
              if (incomingFriendRequests.length <= 1) setJustFinishedGame(false);
              void handleRespondFriendRequest(req, false);
            }}
            onLater={(req) => {
              setJustFinishedGame(false);
              setDismissedFriendReqIds((prev) =>
                prev.includes(req.id) ? prev : [...prev, req.id]
              );
            }}
          />
        );
      })()}

      {toastMsg && (
        <div
          role="status"
          className="fixed bottom-16 md:bottom-6 left-1/2 -translate-x-1/2 z-50 px-4 py-2.5 rounded-xl bg-slate-900/95 dark:bg-[#141b26]/95 backdrop-blur-md border border-slate-700/80 text-sm text-white shadow-xl max-w-[90vw] text-center"
        >
          {toastMsg}
        </div>
      )}
    </div>
  );
}
